import type { PackageDistribution } from './package-distribution';
import type { CoreRuleViolation, RuleViolation } from '../rules/shared';
import type { ResolvedReleaseAgeRuleConfig } from '../config/types';

/**
 * What a column contributor may consult beyond the row. Includes the rule
 * entries because an 'off' entry still renders a recommendation without any
 * violation (#189).
 */
export interface PackageColumnContext {
  violations: RuleViolation[];
  /** The repo's resolved `no-outdated-packages` entries. Empty when the
   * rule is off, in which case no contributor keyed to it applies. */
  rules: ResolvedReleaseAgeRuleConfig[];
}

/**
 * How a package rule contributes columns to the Packages table, for output
 * that doesn't fit a badge (`PACKAGE_FLAG_CONTRIBUTORS`). `no-outdated-packages`
 * needs columns: its answer is a version comparison, not an annotation.
 */
export interface PackageColumnContributor {
  ruleId: CoreRuleViolation['ruleId'];
  /** Column headers, left to right. `cells` must return exactly this many. */
  headers: readonly string[];
  /**
   * Whether these columns appear in this run. Needs both the rule configured
   * and data to show: registry facts also exist for a
   * `no-deprecated-packages`-only run (#189).
   */
  applies: (
    packages: PackageDistribution[],
    ctx: PackageColumnContext,
  ) => boolean;
  cells: (pkg: PackageDistribution, ctx: PackageColumnContext) => string[];
}

/** The version column when no contributor applies: one plain `Version`. */
export const DEFAULT_VERSION_COLUMNS = {
  headers: ['Version'] as const,
  cells: (pkg: PackageDistribution): string[] => [pkg.version || 'N/A'],
};
