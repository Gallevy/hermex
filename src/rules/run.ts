import type { ResolvedHermexConfig } from '../config/types';
import type { PackageDistribution } from '../utils/package-distribution';
import type { PackageInventoryEntry } from '../utils/package-inventory';
import {
  detectForbiddenPackages,
  detectRequiredPackages,
} from '../utils/package-rules';
import { evaluateRules } from './evaluator';
import { evaluateRegistryRules, needsRegistry } from './registry-rules';
import type { PendingUpgradeEntry } from './no-outdated-packages';
import type { RuleViolation } from './shared';

/**
 * Progress hooks for the registry phase. Callbacks rather than an `Ora`, so
 * the rule layer imports no spinner and runs without a terminal.
 */
export interface RuleRunEvents {
  onRegistryStart?(info: { forReleaseAge: boolean }): void;
  onRegistryFinish?(info: {
    forReleaseAge: boolean;
    notFound: number;
    lookupsFailed: number;
  }): void;
}

export interface RunRulesOptions {
  repoPath: string;
  config: ResolvedHermexConfig;
  files: string[];
  inventory: PackageInventoryEntry[];
  packages: PackageDistribution[];
  events?: RuleRunEvents;
}

export interface RuleRunResult {
  /** Only hermex's own: plugins append theirs later. */
  violations: RuleViolation[];
  /** Upgrades coming due under `no-outdated-packages`; empty when it didn't run. */
  pendingUpgrades: PendingUpgradeEntry[];
  /** Registry-enriched when a registry-backed rule ran; the input list unchanged otherwise. */
  packages: PackageDistribution[];
  /** Packages the registry doesn't have; 0 when no rule needed the registry. */
  notFound: number;
  /** Packages whose registry lookup failed; empty when no rule needed the registry. */
  failedLookups: string[];
  /** How many of `failedLookups` could have failed `comply` (#129). */
  enforcedLookupsFailed: number;
}

/**
 * Evaluates every rule hermex ships against one set of facts. This file is
 * the only place that lists the rule families (#84). The order here is the
 * tiebreak within each severity after the pipeline's stable sort (#147), so
 * changing it changes output.
 */
export async function runRules({
  repoPath,
  config,
  files,
  inventory,
  packages,
  events,
}: RunRulesOptions): Promise<RuleRunResult> {
  const violations: RuleViolation[] = [
    ...detectForbiddenPackages(inventory, config),
    ...detectRequiredPackages(inventory, config),
    ...evaluateRules(repoPath, config.rules, config.excludes, files),
  ];
  const live = await runLiveRules(packages, config, events);

  return { ...live, violations: [...violations, ...live.violations] };
}

/**
 * The rules whose result can change without a commit (`CHANGES_WITHOUT_COMMIT`).
 * They read the package list and never the repo, so `--from` can run them on a
 * saved report.
 */
export async function runLiveRules(
  packages: PackageDistribution[],
  config: ResolvedHermexConfig,
  events?: RuleRunEvents,
): Promise<RuleRunResult> {
  // A non-empty rule list is what enables a rule. Both registry-backed
  // families share one enrichment pass, so the gate is whether either needs
  // the registry (#107).
  if (!needsRegistry(config.rules)) {
    return {
      violations: [],
      pendingUpgrades: [],
      packages,
      notFound: 0,
      failedLookups: [],
      enforcedLookupsFailed: 0,
    };
  }

  const forReleaseAge = config.rules['no-outdated-packages'].length > 0;
  events?.onRegistryStart?.({ forReleaseAge });

  const { enriched, ...result } = await evaluateRegistryRules(packages, config);

  events?.onRegistryFinish?.({
    forReleaseAge,
    notFound: result.notFound,
    lookupsFailed: result.failedLookups.length,
  });

  return { ...result, packages: enriched };
}
