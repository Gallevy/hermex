import fs from 'fs';
import semver from 'semver';

export type MultiVersionMap = Record<string, string[]>;

export interface PackageResolution {
  /**
   * The root project's direct dependency version. `null` when the package is
   * purely transitive or the root can't be determined (yarn without a
   * readable package.json).
   */
  rootVersion: string | null;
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
  resolve(lockfilePath: string, projectPath: string): LockfileResolutionMap;
}

/**
 * Reads a lockfile and parses it with `parseFn`, returning `fallback` and
 * warning to the console if the file can't be read or `parseFn` throws.
 */
export function readAndParseLockfile<T>(
  lockFilePath: string,
  parseFn: (content: string) => T,
  fallback: T,
  warnLabel: string,
): T {
  try {
    const content = fs.readFileSync(lockFilePath, 'utf8');
    return parseFn(content);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Warning: Could not parse ${warnLabel}: ${message}`);
    return fallback;
  }
}

/**
 * Collects every resolved version per package, and which one is the root's,
 * during an adapter's single pass over its lockfile.
 */
export function createResolutionAccumulator(): {
  addVersion(pkgName: string, version: string): void;
  setRoot(pkgName: string, version: string): void;
  build(): LockfileResolutionMap;
} {
  const versionSets: Record<string, Set<string>> = {};
  const roots: Record<string, string> = {};

  return {
    addVersion(pkgName, version) {
      (versionSets[pkgName] ??= new Set()).add(version);
    },
    setRoot(pkgName, version) {
      roots[pkgName] = version;
    },
    build() {
      const result: LockfileResolutionMap = {};
      for (const [pkgName, versions] of Object.entries(versionSets)) {
        result[pkgName] = {
          rootVersion: roots[pkgName] ?? null,
          allVersions: Array.from(versions).sort(compareVersions),
        };
      }
      return result;
    },
  };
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
