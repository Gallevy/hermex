import path from 'node:path';
import semver from 'semver';

export type MultiVersionMap = Record<string, string[]>;

export interface PackageResolution {
  /**
   * The direct dependency's version: the root project's own, else the highest
   * one a workspace package declares. `null` when the package is purely
   * transitive or that can't be determined (yarn without a readable
   * package.json).
   */
  rootVersion: string | null;
  /**
   * Every version the root or a workspace package depends on directly,
   * sorted. Set only when they differ; otherwise `rootVersion` is the one.
   */
  directVersions?: string[];
  /**
   * Every distinct version resolved anywhere in the lockfile for this
   * package, sorted. Always includes `rootVersion` when it is non-null.
   */
  allVersions: string[];
}

export type LockfileResolutionMap = Record<string, PackageResolution>;

export interface LockfileAdapter {
  name: string;
  supportedVersions: string[];
  detect(projectPath: string): string | null;
  /** Throws when the lockfile can't be read or parsed. */
  resolve(lockfilePath: string, projectPath: string): LockfileResolutionMap;
}

/**
 * Collects every resolved version per package, and which ones are direct
 * dependencies, while an adapter reads its lockfile.
 */
export function createResolutionAccumulator(): {
  addVersion(pkgName: string, version: string): void;
  /** Records the root project's own direct dependency. */
  setRoot(pkgName: string, version: string): void;
  /** Records a workspace package's direct dependency. */
  addDirect(pkgName: string, version: string): void;
  build(): LockfileResolutionMap;
} {
  const versionSets: Record<string, Set<string>> = {};
  const directSets: Record<string, Set<string>> = {};
  const roots: Record<string, string> = {};

  const addVersion = (pkgName: string, version: string) => {
    (versionSets[pkgName] ??= new Set()).add(version);
  };
  const addDirect = (pkgName: string, version: string) => {
    addVersion(pkgName, version);
    (directSets[pkgName] ??= new Set()).add(version);
  };

  return {
    addVersion,
    addDirect,
    setRoot(pkgName, version) {
      addDirect(pkgName, version);
      roots[pkgName] = version;
    },
    build() {
      const result: LockfileResolutionMap = {};
      for (const [pkgName, versions] of Object.entries(versionSets)) {
        const direct = Array.from(directSets[pkgName] ?? []).sort(
          compareVersions,
        );
        result[pkgName] = {
          rootVersion:
            roots[pkgName] ?? maxSemver(direct) ?? direct.at(-1) ?? null,
          ...(direct.length > 1 ? { directVersions: direct } : {}),
          allVersions: Array.from(versions).sort(compareVersions),
        };
      }
      return result;
    },
  };
}

/**
 * The version recorded for a dependency on another workspace package: its
 * folder, relative to the repo root so that every dependent records the same.
 */
export function linkVersion(importerDir: string, target: string): string {
  return `link:${path.posix.normalize(path.posix.join(importerDir, target))}`;
}

/**
 * Orders versions by semver, with non-semver strings (git URLs, `file:`,
 * workspace protocol) last in lexicographic order. `semver.compare` alone
 * throws on those.
 */
export function compareVersions(a: string, b: string): number {
  const aValid = semver.valid(a);
  const bValid = semver.valid(b);
  if (aValid && bValid) return semver.compare(a, b);
  if (aValid) return -1;
  if (bValid) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Highest valid semver among `versions`, or `undefined` if none are valid. */
export function maxSemver(versions: string[]): string | undefined {
  return versions
    .filter((v) => semver.valid(v))
    .sort(semver.compare)
    .at(-1);
}
