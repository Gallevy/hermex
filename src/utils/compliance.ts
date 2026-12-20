import type { AggregatedReport } from './aggregator';
import type { RuleViolation } from '../rules/evaluator';
import { groupBySeverity } from './severity-format';

/**
 * The published three-state verdict, so consumers don't invent their own
 * mapping and disagree with `comply` (#55):
 *
 * - `non-compliant`: at least one error-severity violation; `comply` fails.
 * - `warning`: passes `comply`, with at least one warn-severity violation.
 * - `compliant`: neither.
 */
export type ComplianceStatus = 'compliant' | 'warning' | 'non-compliant';

export interface ComplianceResult {
  compliant: boolean;
  status: ComplianceStatus;
  /** Every error-severity rule violation. */
  errorRuleViolations: RuleViolation[];
  /** Every warn-severity rule violation, whatever its `type`. */
  warningRuleViolations: RuleViolation[];
}

/**
 * The verdict, decided by severity alone, never by rule or tier: an enforced
 * minor-tier breach fails like a major one (#28). Advisory data such as a
 * pending upgrade doesn't make a run `warning` (#55).
 */
export function computeCompliance(
  aggregated: AggregatedReport,
): ComplianceResult {
  const { error: errorRuleViolations, warn: warningRuleViolations } =
    groupBySeverity(aggregated.ruleViolations);

  const compliant = errorRuleViolations.length === 0;

  const status: ComplianceStatus = !compliant
    ? 'non-compliant'
    : warningRuleViolations.length > 0
      ? 'warning'
      : 'compliant';

  return {
    compliant,
    status,
    errorRuleViolations,
    warningRuleViolations,
  };
}

/** The count on the "N mandatory violations found" line. */
export function countMandatoryViolations(result: ComplianceResult): number {
  return result.errorRuleViolations.length;
}
