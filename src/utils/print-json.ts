import type { AggregatedReport } from './aggregator';
import type { ComplianceResult } from './compliance';
import type { OutputConfig } from '../config/types';
import type { HermexScanResult } from '../index';
import { computeCompliance } from './compliance';
import { countSummary } from './summary-counts';
import { getVersion } from './version';
import { toReleasesReport } from '../npm-registry/release-report';

/**
 * Emits the scan/comply JSON. `compliance` is the official verdict (#55);
 * `ruleViolations` is the single list of every rule hit (#77).
 *
 * `output.*` toggles omit datasets as they do in the terminal (#63, #91).
 * `version`, `summary`, `ruleViolations`, `pendingUpgrades`,
 * `failedRegistryLookups` and `compliance` are never gated: they are the rules' results, and honouring `output.rules`
 * would let a config blind CI.
 */
export function printJson(
  aggregated: AggregatedReport,
  output: OutputConfig,
  compliance: ComplianceResult = computeCompliance(aggregated),
): void {
  const { filesAnalyzed, ...counts } = countSummary(aggregated);
  const result = {
    version: getVersion(),
    ...aggregated.origin,
    summary: {
      filesAnalyzed,
      filesFailed: aggregated.coverage.filesFailed,
      lockfileFailed: aggregated.coverage.lockfileFailed,
      registryLookupsFailed: aggregated.coverage.failedLookups.length,
      registryPackagesNotFound: aggregated.coverage.registryPackagesNotFound,
      ...counts,
    },
    ...(output.packages
      ? {
          packages: aggregated.packageDistribution.map(
            ({ releases, ...pkg }) => ({
              ...pkg,
              ...(releases
                ? { releases: toReleasesReport(releases, output.releases) }
                : {}),
            }),
          ),
        }
      : {}),
    ...(output.components
      ? {
          components: aggregated.topComponents.map((c) => ({
            ...c,
            files: [...c.files],
          })),
        }
      : {}),
    ...(output.versus ? { versus: aggregated.versusResults } : {}),
    ruleViolations: aggregated.ruleViolations,
    pendingUpgrades: aggregated.pendingUpgrades,
    failedRegistryLookups: aggregated.coverage.failedLookups,
    compliance: {
      status: compliance.status,
      compliant: compliance.compliant,
      counts: {
        errorRuleViolations: compliance.errorRuleViolations.length,
        warningRuleViolations: compliance.warningRuleViolations.length,
      },
    },
  } satisfies HermexScanResult;
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}
