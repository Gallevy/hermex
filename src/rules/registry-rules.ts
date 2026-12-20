import type {
  ResolvedHermexConfig,
  ResolvedRulesConfig,
} from '../config/types';
import type { PackageDistribution } from '../utils/aggregator';
import { enrichFromRegistry } from '../npm-registry/enricher';
import { detectDeprecatedPackages } from '../utils/package-rules';
import {
  evaluateOutdatedPackages,
  releaseAgeConnection,
} from './no-outdated-packages';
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
 * Runs both registry-backed rules off one enrichment pass, one request per
 * installed package (#107). The pass records facts only; each rule judges
 * them (#189). Call only when `needsRegistry` is true.
 */
export async function evaluateRegistryRules(
  packages: PackageDistribution[],
  config: ResolvedHermexConfig,
): Promise<{
  enriched: PackageDistribution[];
  violations: RuleViolation[];
  skipped: number;
}> {
  const releaseAgeRules = config.rules['no-outdated-packages'];

  const { enriched, skipped } = await enrichFromRegistry(
    packages,
    releaseAgeConnection(config.releaseAge),
  );

  return {
    enriched,
    violations: [
      ...evaluateOutdatedPackages(enriched, releaseAgeRules),
      ...detectDeprecatedPackages(
        enriched,
        config.rules['no-deprecated-packages'],
      ),
    ],
    skipped,
  };
}
