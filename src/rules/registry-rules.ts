import {
  resolveDeprecatedPackagesRule,
  resolveReleaseAgeRule,
} from '../config/overrides';
import type {
  ResolvedHermexConfig,
  ResolvedRulesConfig,
} from '../config/types';
import type { PackageDistribution } from '../utils/aggregator';
import { enrichFromRegistry } from '../npm-registry/enricher';
import { detectDeprecatedPackages } from '../utils/package-rules';
import {
  assessOutdatedPackages,
  registryConnection,
} from './no-outdated-packages';
import type { PendingUpgradeEntry } from './no-outdated-packages';
import type { RuleViolation } from './shared';

/**
 * Whether this repo's rules need the npm registry: the gate on network
 * calls. Only an authored entry counts; the implicit `['**']` defaults never
 * trigger a request, so an unconfigured scan makes none.
 */
export function needsRegistry(rules: ResolvedRulesConfig): boolean {
  return (
    rules['no-outdated-packages'].length > 0 ||
    rules['no-deprecated-packages'].length > 0
  );
}

/**
 * Whether a violation on this package would fail `comply`. A failed lookup
 * matters to the verdict only then: under a `warn` entry, or none, the missing
 * data couldn't have changed it (#129).
 */
function isEnforced(packageName: string, rules: ResolvedRulesConfig): boolean {
  return (
    resolveReleaseAgeRule(packageName, rules['no-outdated-packages'])
      .severity === 'error' ||
    resolveDeprecatedPackagesRule(packageName, rules['no-deprecated-packages'])
      .severity === 'error'
  );
}

export interface RegistryRulesResult {
  enriched: PackageDistribution[];
  violations: RuleViolation[];
  pendingUpgrades: PendingUpgradeEntry[];
  /** Packages the registry doesn't have. */
  notFound: number;
  /** Packages whose lookup failed. */
  lookupsFailed: number;
  /** Those of `lookupsFailed` that an `error` entry governs. */
  enforcedLookupsFailed: number;
}

/**
 * Runs both registry-backed rules off one enrichment pass, one request per
 * installed package (#107). The pass records facts only; each rule judges
 * them (#189). Call only when `needsRegistry` is true.
 */
export async function evaluateRegistryRules(
  packages: PackageDistribution[],
  config: ResolvedHermexConfig,
): Promise<RegistryRulesResult> {
  const releaseAgeRules = config.rules['no-outdated-packages'];

  const { enriched, notFound, failed } = await enrichFromRegistry(
    packages,
    registryConnection(config.registry),
  );

  const outdated = assessOutdatedPackages(enriched, releaseAgeRules);

  return {
    enriched,
    violations: [
      ...outdated.violations,
      ...detectDeprecatedPackages(
        enriched,
        config.rules['no-deprecated-packages'],
      ),
    ],
    pendingUpgrades: outdated.pendingUpgrades,
    notFound,
    lookupsFailed: failed.length,
    enforcedLookupsFailed: failed.filter((name) =>
      isEnforced(name, config.rules),
    ).length,
  };
}
