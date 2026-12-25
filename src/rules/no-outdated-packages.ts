import semver from 'semver';
import { resolveReleaseAgeRule } from '../config/overrides';
import type {
  ResolvedReleaseAgeRuleConfig,
  RegistryConfig,
  ReleaseAgeThresholds,
} from '../config/types';
import type { PackageDistribution } from '../utils/aggregator';
import { classifyBump } from '../npm-registry/semver-bump';
import type { RegistryConnection } from '../npm-registry/enricher';
import type {
  OverdueTier,
  PackageReleases,
  ReleaseInfo,
  ResolvedCopy,
  SemverBump,
} from '../npm-registry/types';
import type { RuleViolation } from './shared';

export { resolveReleaseAgeRule };

/** The connection fields of the `registry` block, for the registry layer. */
export function registryConnection(config: RegistryConfig): RegistryConnection {
  return {
    url: config.url,
    authToken: config.authToken,
    cacheTtlMs: config.cacheTtlMs,
    cacheDisabled: config.cacheDisabled,
    concurrency: config.concurrency,
  };
}

/** A bump tier whose longest-waiting release has aged past its threshold. */
export interface BreachedTier {
  tier: OverdueTier;
  semverBump: SemverBump;
  /** Newest release in the tier. */
  version: string;
  /** How far past the threshold the tier's longest-waiting release is. */
  daysOverdue: number;
  /** Age of that newest release — what ranks tiers against each other. */
  newestReleasedDaysAgo: number;
}

/** An upgrade that exists but has not yet aged past its tier's threshold. */
export interface PendingUpgrade {
  version: string;
  semverBump: SemverBump;
  releasedDaysAgo: number;
  thresholdDays: number;
  daysRemaining: number;
}

/** Thresholds applied to one installed copy. */
interface CopyVerdict {
  version: string;
  /** Worst tier first. */
  breaches: BreachedTier[];
  pendingUpgrade?: PendingUpgrade;
  /**
   * The release to move to. Always leaves the copy compliant once installed
   * (#198), and always set when `breaches` isn't empty (#228).
   */
  minimumUpgrade?: {
    version: string;
    semverBump: SemverBump;
    releasedDaysAgo: number;
  };
}

const TIER_RANK: Record<OverdueTier, number> = { minor: 1, major: 2 };

function tierOf(bump: SemverBump): OverdueTier {
  return bump === 'major' ? 'major' : 'minor';
}

/** The most severe tier breached by one copy, `null` when none is. */
function worstTier(verdict: CopyVerdict): OverdueTier | null {
  if (verdict.breaches.some((b) => b.tier === 'major')) return 'major';
  return verdict.breaches.length > 0 ? 'minor' : null;
}

function groupByBump(copy: ResolvedCopy) {
  const byBump = new Map<SemverBump, { version: string; daysAgo: number }[]>();
  for (const release of copy.newer) {
    const list = byBump.get(release.semverBump) ?? [];
    list.push({ version: release.version, daysAgo: release.releasedDaysAgo });
    byBump.set(release.semverBump, list);
  }
  return byBump;
}

function newestOf(versions: { version: string; daysAgo: number }[]) {
  return versions.reduce((a, b) => (a.daysAgo < b.daysAgo ? a : b));
}

/**
 * The soonest upcoming deadline, when nothing has breached yet. A package
 * already in violation on one tier does not also need an "N days remaining"
 * note about another.
 */
function pendingFor(
  byBump: Map<SemverBump, { version: string; daysAgo: number }[]>,
  thresholds: ReleaseAgeThresholds,
): PendingUpgrade | undefined {
  let pending: PendingUpgrade | undefined;
  for (const [bump, versions] of byBump.entries()) {
    const threshold = thresholds[bump];
    if (threshold === false || threshold === undefined) continue;

    const oldest = Math.max(...versions.map((v) => v.daysAgo));
    const daysRemaining = threshold - oldest;
    if (daysRemaining <= 0) continue;

    if (!pending || daysRemaining < pending.daysRemaining) {
      const newest = newestOf(versions);
      pending = {
        version: newest.version,
        semverBump: bump,
        releasedDaysAgo: newest.daysAgo,
        thresholdDays: threshold,
        daysRemaining,
      };
    }
  }
  return pending;
}

type Candidate = { version: string; daysAgo: number };
type TargetStrategy = ResolvedReleaseAgeRuleConfig['target'];
type ByBump = Map<SemverBump, Candidate[]>;

/** Every tier whose oldest release has aged past its threshold. */
function breachesOf(
  byBump: ByBump,
  thresholds: ReleaseAgeThresholds,
): BreachedTier[] {
  const breaches: BreachedTier[] = [];
  for (const [bump, versions] of byBump.entries()) {
    const threshold = thresholds[bump];
    if (threshold === false || threshold === undefined) continue;

    const oldest = Math.max(...versions.map((v) => v.daysAgo));
    if (oldest > threshold) {
      const newest = newestOf(versions);
      breaches.push({
        tier: tierOf(bump),
        semverBump: bump,
        version: newest.version,
        daysOverdue: oldest - threshold,
        newestReleasedDaysAgo: newest.daysAgo,
      });
    }
  }
  return breaches;
}

/**
 * Whether adopting `candidate` would leave the copy compliant: the releases
 * newer than it, re-classified against it rather than against the installed
 * version, breach no tier.
 *
 * Being inside its window relative to the *installed* version is not
 * enough. Moving 1.0.0 to 2.4.0 is a major bump, but once 2.4.0 is
 * installed a 48-day-old 2.5.0 is a minor one, and may already be past the
 * minor threshold (#198).
 *
 * `highestFirst` is sorted by version so an outdated candidate fails on the
 * first few releases. Packages with thousands of releases need that.
 */
function clearsBreach(
  candidate: string,
  highestFirst: ReleaseInfo[],
  thresholds: ReleaseAgeThresholds,
): boolean {
  for (const release of highestFirst) {
    if (!semver.gt(release.version, candidate)) return true;
    const bump = classifyBump(candidate, release.version);
    const threshold = bump ? thresholds[bump] : false;
    if (threshold !== false && release.releasedDaysAgo > threshold) {
      return false;
    }
  }
  return true;
}

/**
 * The oldest release that would leave the copy compliant once adopted — the
 * most battle-tested thing you could move to and pass the next run (#21,
 * #198). Releases still inside their tier's window come first; when none of
 * those clears the breach, the ones past it are tried too (#228).
 *
 * A breached copy always has one: nothing enforced is newer than its highest
 * release in an enforced tier.
 */
function minimumUpgradeOf(
  copy: ResolvedCopy,
  thresholds: ReleaseAgeThresholds,
  strategy: TargetStrategy,
): CopyVerdict['minimumUpgrade'] {
  // Oldest first; on a same-day tie, the lower version is the smaller move.
  const ordered = [...copy.newer].sort(
    (a, b) =>
      b.releasedDaysAgo - a.releasedDaysAgo ||
      semver.compare(a.version, b.version),
  );

  const inWindow: ReleaseInfo[] = [];
  const pastWindow: ReleaseInfo[] = [];
  for (const release of ordered) {
    const threshold = thresholds[release.semverBump];
    if (threshold === false || threshold === undefined) continue;
    (release.releasedDaysAgo <= threshold ? inWindow : pastWindow).push(
      release,
    );
  }

  const highestFirst = [...copy.newer].sort((a, b) =>
    semver.rcompare(a.version, b.version),
  );
  const clears = (release: ReleaseInfo) =>
    clearsBreach(release.version, highestFirst, thresholds);
  const found = inWindow.find(clears) ?? pastWindow.find(clears);
  if (!found) return undefined;

  const chosen =
    strategy === 'latest-patch' ? latestPatchOf(found, copy) : found;
  return {
    version: chosen.version,
    semverBump: chosen.semverBump,
    releasedDaysAgo: chosen.releasedDaysAgo,
  };
}

/**
 * The newest release on `base`'s `major.minor` line.
 *
 * Always compliant when `base` is: everything newer than it is a subset of
 * what is newer than `base`, and every release outside the line classifies
 * the same against either. Only the line's own later patches drop out, and
 * those are exactly what this strategy is for (#198).
 */
function latestPatchOf(base: ReleaseInfo, copy: ResolvedCopy): ReleaseInfo {
  const line = `${semver.major(base.version)}.${semver.minor(base.version)}`;
  return copy.newer
    .filter(
      (release) =>
        `${semver.major(release.version)}.${semver.minor(release.version)}` ===
        line,
    )
    .reduce(
      (best, release) =>
        semver.gt(release.version, best.version) ? release : best,
      base,
    );
}

/**
 * Applies thresholds to one installed copy.
 *
 * A tier is breached when its *oldest* available release has aged past the
 * threshold — how long something has been sitting there unclaimed — while
 * the version reported is the tier's *newest*, which is what you would
 * actually upgrade to (#24).
 */
function assessCopy(
  copy: ResolvedCopy,
  thresholds: ReleaseAgeThresholds,
  strategy: TargetStrategy,
): CopyVerdict {
  const byBump = groupByBump(copy);
  const breaches = breachesOf(byBump, thresholds);

  // Rank by the age of each tier's newest release, so the tier that has gone
  // longest without anyone taking even its freshest option leads.
  breaches.sort((a, b) => b.newestReleasedDaysAgo - a.newestReleasedDaysAgo);

  return {
    version: copy.version,
    breaches,
    minimumUpgrade: minimumUpgradeOf(copy, thresholds, strategy),
    pendingUpgrade:
      breaches.length === 0 ? pendingFor(byBump, thresholds) : undefined,
  };
}

/**
 * One package's verdict, and the only place policy is decided. The rule and
 * the Packages table both call it, so `PackageDistribution.releases` stays
 * free of policy (#189).
 */
export interface PackageAssessment {
  /** The copy the verdict was measured against — the root one under
   * `scope: 'root'`, the worst offending one under `'tree'` (#57). */
  measuredVersion: string;
  /** `null` when nothing is overdue. */
  overdueTier: OverdueTier | null;
  /** How far past its threshold the governing tier is. 0 when compliant. */
  daysOverdue: number;
  /** Every breached tier of the governing copy, worst first — the detail
   * behind `overdueTier`, for callers that need to say *which* tiers. */
  breaches: BreachedTier[];
  /** What to upgrade to: the oldest release that clears the breach or, under
   * `target: 'latest-patch'`, the newest patch on its line. Always set when
   * something is overdue. */
  target?: {
    version: string;
    semverBump: SemverBump;
    releasedDaysAgo: number;
  };
  pendingUpgrade?: PendingUpgrade;
  /** Overdue copies the scope excludes. They never block `comply` but stay
   * visible (#57). */
  advisoryBreaches: { version: string; tier: OverdueTier }[];
}

/** Ranks two copies: worse tier first, then further past its threshold. */
function worseOf(a: CopyVerdict, b: CopyVerdict): CopyVerdict {
  const rank = (v: CopyVerdict) => {
    const tier = worstTier(v);
    return tier ? TIER_RANK[tier] : 0;
  };
  if (rank(a) !== rank(b)) return rank(a) > rank(b) ? a : b;
  return (a.breaches[0]?.daysOverdue ?? 0) >= (b.breaches[0]?.daysOverdue ?? 0)
    ? a
    : b;
}

export function assessPackage(
  releases: PackageReleases,
  policy: {
    thresholds: ReleaseAgeThresholds;
    scope: 'root' | 'tree';
    /** Defaults to `'oldest'`, the schema's own default. */
    target?: TargetStrategy;
  },
): PackageAssessment {
  const verdicts = releases.resolved.map((copy) =>
    assessCopy(copy, policy.thresholds, policy.target ?? 'oldest'),
  );

  // Scope is applied here, not upstream, so the same facts serve 'root' and
  // 'tree' (#189).
  const enforcedIndexes = releases.resolved
    .map((copy, i) => ({ copy, i }))
    .filter(({ copy }) => policy.scope === 'tree' || copy.isRoot)
    .map(({ i }) => i);

  const enforced = enforcedIndexes.map((i) => verdicts[i]);

  const advisoryBreaches = verdicts
    .filter((_, i) => !enforcedIndexes.includes(i))
    .flatMap((verdict) => {
      const tier = worstTier(verdict);
      return tier ? [{ version: verdict.version, tier }] : [];
    });

  // Nothing enforced, e.g. `scope: 'root'` on a purely transitive package
  // (#62). The advisory list still shows its overdue copies.
  if (enforced.length === 0) {
    return {
      measuredVersion: releases.resolved[0]?.version ?? '',
      overdueTier: null,
      daysOverdue: 0,
      breaches: [],
      advisoryBreaches,
    };
  }

  const governing = enforced.reduce(worseOf);
  const top = governing.breaches[0];

  return {
    measuredVersion: governing.version,
    overdueTier: worstTier(governing),
    daysOverdue: top?.daysOverdue ?? 0,
    breaches: governing.breaches,
    target: governing.minimumUpgrade,
    pendingUpgrade: governing.pendingUpgrade,
    advisoryBreaches,
  };
}

/**
 * An upgrade coming due under the governing `no-outdated-packages` entry:
 * the "due in N days" countdown, for packages with nothing overdue yet. A
 * policy judgment, so it is reported beside `ruleViolations` and never in
 * `packages[]` (#189); it never changes the verdict (#232).
 */
export interface PendingUpgradeEntry {
  packageName: string;
  /** The governing entry's severity, which the upgrade will carry once due. */
  severity: 'error' | 'warn' | 'info';
  /** The installed copy the countdown is measured against. */
  measuredVersion: string;
  /** The newest release in the tier coming due. */
  version: string;
  semverBump: SemverBump;
  /** The governing entry's threshold for that tier. */
  thresholdDays: number;
  /** Days until the tier's oldest release passes `thresholdDays`. */
  daysRemaining: number;
}

export interface OutdatedPackagesResult {
  violations: RuleViolation[];
  /** Soonest first. */
  pendingUpgrades: PendingUpgradeEntry[];
}

/**
 * Evaluates `no-outdated-packages` over packages already enriched with
 * registry facts: one violation per package whose governing entry is
 * breached, one pending upgrade per package with a countdown running, and
 * nothing for an 'off' entry. Pure; the registry I/O is in
 * `enrichFromRegistry`.
 */
export function assessOutdatedPackages(
  packages: PackageDistribution[],
  rules: ResolvedReleaseAgeRuleConfig[],
): OutdatedPackagesResult {
  const violations: RuleViolation[] = [];
  const pendingUpgrades: PendingUpgradeEntry[] = [];
  if (rules.length === 0) return { violations, pendingUpgrades };

  for (const pkg of packages) {
    if (!pkg.releases) continue;

    // An 'off' entry still has release data for the table, but no verdict.
    const rule = resolveReleaseAgeRule(pkg.packageName, rules);
    if (rule.severity === 'off') continue;

    const assessment = assessPackage(pkg.releases, rule);
    const pending = assessment.pendingUpgrade;
    if (pending) {
      pendingUpgrades.push({
        packageName: pkg.packageName,
        severity: rule.severity,
        measuredVersion: assessment.measuredVersion,
        version: pending.version,
        semverBump: pending.semverBump,
        thresholdDays: pending.thresholdDays,
        daysRemaining: pending.daysRemaining,
      });
    }

    // A breach always yields a target (#228).
    if (assessment.overdueTier === null || !assessment.target) continue;

    violations.push({
      ruleId: 'no-outdated-packages',
      severity: rule.severity,
      patterns: rule.patterns,
      message: rule.message,
      packageName: pkg.packageName,
      measuredVersion: assessment.measuredVersion,
      overdueTier: assessment.overdueTier,
      daysOverdue: assessment.daysOverdue,
      target: assessment.target,
      scope: rule.scope,
    });
  }

  pendingUpgrades.sort(
    (a, b) =>
      a.daysRemaining - b.daysRemaining ||
      a.packageName.localeCompare(b.packageName),
  );
  return { violations, pendingUpgrades };
}

/** The violations half of `assessOutdatedPackages`. */
export function evaluateOutdatedPackages(
  packages: PackageDistribution[],
  rules: ResolvedReleaseAgeRuleConfig[],
): RuleViolation[] {
  return assessOutdatedPackages(packages, rules).violations;
}
