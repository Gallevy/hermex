import semver from 'semver';
import type { PackageDistribution } from '../utils/aggregator';
import type {
  PackageReleases,
  RegistryPackageInfo,
  ReleaseInfo,
  ResolvedCopy,
} from './types';
import { getPackageInfo, type CacheOptions } from './cache';
import { classifyBump } from './semver-bump';
import { mapPool } from '../utils/pool';

/** Where lookups go when `registry.url` is not set. */
export const DEFAULT_NPM_REGISTRY_URL = 'https://registry.npmjs.org';

/**
 * The registry to query: `registry.url`, else npmjs (#205).
 * `HERMEX_FIXTURE_REGISTRY` is internal and undocumented: it points the
 * output review at its mock server, so it wins over config.
 */
export function resolveRegistryUrl(connection: RegistryConnection): string {
  return (
    process.env['HERMEX_FIXTURE_REGISTRY'] ??
    connection.url ??
    DEFAULT_NPM_REGISTRY_URL
  );
}

/** Requests in flight when `registry.concurrency` is not set. */
export const DEFAULT_REGISTRY_CONCURRENCY = 16;

function daysSince(dateStr: string): number {
  const ms = Date.now() - new Date(dateStr).getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

/**
 * Every published release newer than `installedVersion`, oldest first. No
 * policy: which ones are overdue is the rule's question (#189). Prereleases
 * are dropped because npm doesn't treat them as upgrade candidates.
 */
function releasesNewerThan(
  installedVersion: string,
  timeMap: Record<string, string>,
  latestVersion: string | undefined,
): ReleaseInfo[] {
  const newer: ReleaseInfo[] = [];
  // Parsed once: a package can have thousands of releases, and every semver
  // helper parses a string argument again.
  const installed = semver.parse(installedVersion);
  if (!installed) return newer;

  for (const [version, dateStr] of Object.entries(timeMap)) {
    if (version === 'created' || version === 'modified') continue;
    const release = semver.parse(version);
    if (!release || release.prerelease.length > 0) continue;
    if (semver.lte(release, installed)) continue;

    const semverBump = classifyBump(installed, release);
    if (!semverBump) continue;

    newer.push({
      version,
      releasedDaysAgo: daysSince(dateStr),
      semverBump,
      ...(version === latestVersion ? { isLatest: true } : {}),
    });
  }

  // Oldest first: consumers look for the longest-waiting release.
  return newer.sort((a, b) => b.releasedDaysAgo - a.releasedDaysAgo);
}

/**
 * The facts for one package: every resolved copy, root and nested, and what
 * was published after each. Choosing which copy counts is the rule's `scope`
 * (#189).
 */
export function computePackageReleases(
  installedVersion: string,
  allVersions: string[],
  rootVersion: string | null | undefined,
  timeMap: Record<string, string>,
  distTags: Record<string, string> | undefined,
  directVersions: string[] = [],
): PackageReleases {
  const candidates =
    allVersions.length > 0
      ? Array.from(new Set(allVersions))
      : [installedVersion];
  if (!candidates.includes(installedVersion)) candidates.push(installedVersion);

  const latestVersion = distTags?.['latest'];
  const latestEntry = latestVersion ? timeMap[latestVersion] : undefined;

  // `undefined` means unknown, assume root; only an explicit `null` from
  // the lockfile layer means not a direct dependency (#62).
  const isRootCopy = (version: string) =>
    rootVersion === null
      ? false
      : rootVersion === undefined
        ? version === installedVersion
        : version === rootVersion || directVersions.includes(version);

  // A linked or git copy has no place on the registry's timeline.
  const published = candidates.filter((version) => semver.valid(version));

  const resolved: ResolvedCopy[] = published.map((version) => ({
    version,
    isRoot: isRootCopy(version),
    newer: releasesNewerThan(version, timeMap, latestVersion),
  }));

  // Root first, so a reader meets the copy they declared first.
  resolved.sort((a, b) => Number(b.isRoot) - Number(a.isRoot));

  return {
    resolved,
    latestVersion,
    latestReleasedDaysAgo: latestEntry ? daysSince(latestEntry) : undefined,
  };
}

/** Connection settings for the registry, mirroring the `registry` config block. */
export interface RegistryConnection {
  /** npm-compatible registry base URL; npmjs when unset. */
  url?: string;
  authToken?: string;
  cacheTtlMs?: number;
  cacheDisabled: boolean;
  /** Registry requests in flight at once; {@link DEFAULT_REGISTRY_CONCURRENCY} when unset. */
  concurrency?: number;
}

/** One package's lookup. `found` is whether the registry returned release
 * data; the reason it didn't is counted in `EnrichmentResult`. */
interface RegistryResult {
  pkg: PackageDistribution;
  found: boolean;
  deprecated?: string;
  releases?: PackageReleases;
}

export interface EnrichmentResult {
  enriched: PackageDistribution[];
  /** Packages the registry doesn't have (404), usually private ones. */
  notFound: number;
  /** Packages whose lookup failed, so their state is unknown (#129). */
  failed: string[];
}

/**
 * One registry pass that records two facts and no verdicts: the deprecation
 * notice and the release timeline. Both registry-backed rules read it, so
 * they cost one request per package between them (#107), and `packages[]`
 * is the same whatever the thresholds (#189).
 */
export async function enrichFromRegistry(
  packages: PackageDistribution[],
  connection: RegistryConnection,
): Promise<EnrichmentResult> {
  const registryUrl = resolveRegistryUrl(connection);
  const authToken =
    connection.authToken ?? process.env['HERMEX_REGISTRY_AUTH_TOKEN'];
  // Skips packages with no registry copy, such as linked workspace packages.
  const targets = packages.filter(
    (p) =>
      p.version && [p.version, ...p.allVersions].some((v) => semver.valid(v)),
  );
  const enriched = [...packages];
  const failed: string[] = [];
  let notFound = 0;

  const envTtl = Number(process.env['HERMEX_REGISTRY_CACHE_TTL_MS']);
  const cacheOptions: CacheOptions = {
    ttlMs:
      Number.isFinite(envTtl) && envTtl > 0 ? envTtl : connection.cacheTtlMs,
    disabled:
      process.env['HERMEX_REGISTRY_CACHE_DISABLED'] === '1' ||
      connection.cacheDisabled === true,
  };

  const results = await mapPool(
    targets,
    connection.concurrency ?? DEFAULT_REGISTRY_CONCURRENCY,
    async (pkg): Promise<RegistryResult> => {
      let info: RegistryPackageInfo | null;
      try {
        info = await getPackageInfo(
          pkg.packageName,
          registryUrl,
          authToken,
          cacheOptions,
        );
      } catch {
        failed.push(pkg.packageName);
        return { pkg, found: false };
      }
      if (!info) {
        notFound++;
        return { pkg, found: false };
      }
      // Some registries omit `time`. Without it no release has an age.
      if (!info.time) {
        failed.push(pkg.packageName);
        return { pkg, found: false };
      }

      const deprecated =
        [pkg.version!, ...(pkg.directVersions ?? [])]
          .map((version) => info.versions?.[version]?.deprecated)
          .find(Boolean) ?? info.deprecated;

      return {
        pkg,
        found: true,
        deprecated: typeof deprecated === 'string' ? deprecated : undefined,
        releases: computePackageReleases(
          pkg.version!,
          pkg.allVersions,
          pkg.rootVersion,
          info.time,
          info['dist-tags'],
          pkg.directVersions,
        ),
      };
    },
  );

  const indexByName = new Map<string, number>();
  packages.forEach((p, i) => {
    if (!indexByName.has(p.packageName)) indexByName.set(p.packageName, i);
  });

  // A package the registry answered for records both facts, even if no
  // rule judges either (#107).
  for (const result of results) {
    if (!result.found) continue;
    const idx = indexByName.get(result.pkg.packageName);
    if (idx === undefined) continue;
    enriched[idx] = {
      ...enriched[idx],
      ...(result.deprecated !== undefined
        ? { deprecated: result.deprecated }
        : {}),
      ...(result.releases ? { releases: result.releases } : {}),
    };
  }

  return { enriched, notFound, failed };
}
