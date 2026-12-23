import { basename } from 'node:path';
import { NpmLockfileAdapter } from './patterns/npm';
import { PnpmLockfileAdapter } from './patterns/pnpm';
import { YarnLockfileAdapter } from './patterns/yarn';
import {
  maxSemver,
  type LockfileAdapter,
  type LockfileResolutionMap,
  type MultiVersionMap,
} from './lock-file-adapter';

export type {
  MultiVersionMap,
  LockfileResolutionMap,
  PackageResolution,
} from './lock-file-adapter';

export interface LockfileResult {
  /** Complete per-package resolution data — root version (if determinable) and every resolved copy. */
  resolutions: LockfileResolutionMap;
  /**
   * One installed version per package: `rootVersion` when known, otherwise
   * the highest of `allVersions`.
   */
  versions: Record<string, string>;
  multiVersions: MultiVersionMap;
  lockfileType: 'npm' | 'yarn' | 'pnpm' | null;
  lockfilePath: string | null;
  /** The lockfile exists but couldn't be parsed, so the maps are empty. */
  parseFailed: boolean;
  supportedVersions: string[];
}

const LOCKFILE_ADAPTERS: LockfileAdapter[] = [
  new NpmLockfileAdapter(),
  new YarnLockfileAdapter(),
  new PnpmLockfileAdapter(),
];

/**
 * Find and parse the appropriate lockfile in a directory
 * @param projectPath - Path to the project directory
 * @returns Object with versions map and lockfile type
 */
export function findAndParseLockfile(projectPath: string): LockfileResult {
  for (const adapter of LOCKFILE_ADAPTERS) {
    const lockfilePath = adapter.detect(projectPath);
    if (lockfilePath) {
      let resolutions: LockfileResolutionMap = {};
      let parseFailed = false;
      try {
        resolutions = adapter.resolve(lockfilePath, projectPath);
      } catch (error: unknown) {
        // Not fatal: `scan` still reports what the source shows. The flag
        // keeps `comply` from passing on it (#129).
        const message = error instanceof Error ? error.message : String(error);
        console.warn(
          `Warning: Could not parse ${basename(lockfilePath)}: ${message}`,
        );
        parseFailed = true;
      }

      const versions: Record<string, string> = {};
      const multiVersions: MultiVersionMap = {};
      for (const [packageName, resolution] of Object.entries(resolutions)) {
        multiVersions[packageName] = resolution.allVersions;
        const effective =
          resolution.rootVersion ?? maxSemver(resolution.allVersions);
        if (effective) versions[packageName] = effective;
      }

      return {
        resolutions,
        versions,
        multiVersions,
        lockfileType: adapter.name as 'npm' | 'yarn' | 'pnpm',
        lockfilePath,
        parseFailed,
        supportedVersions: adapter.supportedVersions,
      };
    }
  }

  throw new Error('No supported lockfile found');
}
