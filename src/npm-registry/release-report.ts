import type {
  PackageReleases,
  PackageReleasesReport,
  ReleaseTierSummary,
  ResolvedCopy,
  ResolvedCopyReport,
  SemverBump,
} from './types';

const BUMPS: readonly SemverBump[] = ['patch', 'minor', 'major'];

function summarizeTiers(copy: ResolvedCopy): ResolvedCopyReport['tiers'] {
  const tiers: ResolvedCopyReport['tiers'] = {};
  for (const bump of BUMPS) {
    let summary: ReleaseTierSummary | undefined;
    for (const { version, releasedDaysAgo, semverBump } of copy.newer) {
      if (semverBump !== bump) continue;
      const ref = { version, releasedDaysAgo };
      if (!summary) {
        summary = { count: 1, oldest: ref, newest: ref };
        continue;
      }
      summary.count++;
      // Ties go to the later entry, so same-day releases name the higher one
      // as newest, matching `newer`'s order.
      if (releasedDaysAgo > summary.oldest.releasedDaysAgo)
        summary.oldest = ref;
      if (releasedDaysAgo <= summary.newest.releasedDaysAgo)
        summary.newest = ref;
    }
    if (summary) tiers[bump] = summary;
  }
  return tiers;
}

/**
 * The JSON form of `releases`: per copy, each bump tier's count, oldest and
 * newest release. Enough to re-apply any thresholds; the full `newer` list
 * is opt-in because it dominates the payload (#216).
 */
export function toReleasesReport(
  releases: PackageReleases,
  mode: 'summary' | 'full',
): PackageReleasesReport {
  return {
    resolved: releases.resolved.map((copy) => ({
      version: copy.version,
      isRoot: copy.isRoot,
      tiers: summarizeTiers(copy),
      ...(mode === 'full' ? { newer: copy.newer } : {}),
    })),
    latestVersion: releases.latestVersion,
    latestReleasedDaysAgo: releases.latestReleasedDaysAgo,
  };
}
