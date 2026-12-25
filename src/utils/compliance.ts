import type { AggregatedReport, RunCoverage } from './aggregator';
import type { RuleViolation } from '../rules/evaluator';
import { formatNoun } from './format-utils';
import { groupBySeverity } from './severity-format';

/**
 * The published verdict, so consumers don't invent their own
 * mapping and disagree with `comply` (#55):
 *
 * - `non-compliant`: at least one error-severity violation; `comply` exits 1.
 * - `incomplete`: none found, but part of the repo couldn't be read, so there
 *   may be one; `comply` exits 2 (#129).
 * - `warning`: passes `comply`, with at least one warn-severity violation.
 * - `compliant`: neither.
 */
export type ComplianceStatus =
  | 'compliant'
  | 'warning'
  | 'incomplete'
  | 'non-compliant';

export interface ComplianceResult {
  compliant: boolean;
  status: ComplianceStatus;
  /** Every error-severity rule violation. */
  errorRuleViolations: RuleViolation[];
  /** Every warn-severity rule violation, whatever its `type`. */
  warningRuleViolations: RuleViolation[];
  /** What couldn't be checked, one readable line each. Empty on a full run. */
  unverified: string[];
}

/** Only gaps that could hide an error-severity violation. */
function describeUnverified(coverage: RunCoverage): string[] {
  const { noFilesMatched, filesFailed, lockfileFailed, enforcedLookupsFailed } =
    coverage;
  const reasons: string[] = [];
  if (noFilesMatched) reasons.push('No files matched `includes`');
  if (lockfileFailed) reasons.push('The lockfile could not be parsed');
  if (filesFailed > 0) {
    reasons.push(
      `${formatNoun(filesFailed, { one: 'file', other: 'files' })} could not be parsed`,
    );
  }
  if (enforcedLookupsFailed > 0) {
    reasons.push(
      `${formatNoun(enforcedLookupsFailed, { one: 'package', other: 'packages' })} could not be checked against the registry`,
    );
  }
  return reasons;
}

/**
 * The verdict, decided by severity alone, never by rule or tier: an enforced
 * minor-tier breach fails like a major one (#28). Advisory data such as a
 * pending upgrade doesn't make a run `warning` (#55). A found error outranks
 * a gap, which stays listed in `unverified`.
 */
export function computeCompliance(
  aggregated: AggregatedReport,
): ComplianceResult {
  const { error: errorRuleViolations, warn: warningRuleViolations } =
    groupBySeverity(aggregated.ruleViolations);

  const unverified = describeUnverified(aggregated.coverage);

  let status: ComplianceStatus = 'compliant';
  if (errorRuleViolations.length > 0) status = 'non-compliant';
  else if (unverified.length > 0) status = 'incomplete';
  else if (warningRuleViolations.length > 0) status = 'warning';

  return {
    compliant: status === 'compliant' || status === 'warning',
    status,
    errorRuleViolations,
    warningRuleViolations,
    unverified,
  };
}

/** The `comply` exit code: 0 passed, 1 failed, 2 couldn't tell. */
export function complianceExitCode(result: ComplianceResult): 0 | 1 | 2 {
  if (result.status === 'incomplete') return 2;
  return result.compliant ? 0 : 1;
}

/** The count on the "N mandatory violations found" line. */
export function countMandatoryViolations(result: ComplianceResult): number {
  return result.errorRuleViolations.length;
}
