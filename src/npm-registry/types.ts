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

/** A release named by a {@link ReleaseTierSummary}. */
export interface ReleaseRef {
  version: string;
  releasedDaysAgo: number;
}

/**
 * The releases of one bump tier, newer than the copy it hangs off. `oldest`
 * is what a release-age threshold is measured against; `newest` is what an
 * upgrade within the tier would move to (#24).
 */
export interface ReleaseTierSummary {
  count: number;
  oldest: ReleaseRef;
  newest: ReleaseRef;
}

/** One resolved copy as the JSON reports it (#216). */
export interface ResolvedCopyReport {
  version: string;
  isRoot: boolean;
  /** Newer releases grouped by bump tier, relative to `version`. A tier with
   * nothing newer is absent. */
  tiers: Partial<Record<SemverBump, ReleaseTierSummary>>;
  /** Every newer release, oldest first. Only with `output.releases: 'full'`. */
  newer?: ReleaseInfo[];
}

/** `PackageReleases` as the JSON reports it: one summary per tier, the full
 * list only on request (#216). */
export interface PackageReleasesReport {
  resolved: ResolvedCopyReport[];
  latestVersion?: string;
  latestReleasedDaysAgo?: number;
}

export interface RegistryPackageInfo {
  name: string;
  time: Record<string, string>;
  deprecated?: string;
  versions: Record<string, { deprecated?: string }>;
  'dist-tags'?: Record<string, string>;
  /** The registry's `ETag`, sent back to ask whether the document changed. */
  etag?: string;
}
