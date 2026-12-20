/**
 * Which semver tier a package is overdue on: the `no-outdated-packages`
 * verdict, carried only on the violation (#189). A breached patch tier
 * reports 'minor': the tier says whether the upgrade is breaking.
 */
export type OverdueTier = 'minor' | 'major';

export type SemverBump = 'patch' | 'minor' | 'major';

/** One published release, newer than the installed copy it hangs off. */
export interface ReleaseInfo {
  version: string;
  releasedDaysAgo: number;
  /** Relative to the resolved copy this sits under, not to any other. */
  semverBump: SemverBump;
  isLatest?: boolean;
}

/**
 * One installed copy of a package, root or nested, with everything published
 * after it. Which copies count is the rule's `scope` (#189).
 */
export interface ResolvedCopy {
  version: string;
  /** Whether this is the version the root/direct dependency resolved to.
   * `false` for a nested duplicate reachable only transitively (#62). */
  isRoot: boolean;
  /** Every published release newer than `version`, oldest first, without
   * prereleases. */
  newer: ReleaseInfo[];
}

/**
 * What the registry says about one package relative to what is installed.
 * Policy-free: identical whatever the thresholds, severity or scope (#189).
 * Absent when no registry-backed rule ran. `assessPackage` derives the
 * verdict from it.
 */
export interface PackageReleases {
  /** Every distinct installed copy, the root one first when there is one. */
  resolved: ResolvedCopy[];
  latestVersion?: string;
  latestReleasedDaysAgo?: number;
}

export interface RegistryPackageInfo {
  name: string;
  time: Record<string, string>;
  deprecated?: string;
  versions: Record<string, { deprecated?: string }>;
  'dist-tags'?: Record<string, string>;
}
