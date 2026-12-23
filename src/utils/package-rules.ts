import micromatch from 'micromatch';
import type {
  ResolvedDeprecatedPackagesRuleConfig,
  ResolvedHermexConfig,
} from '../config/types';
import { resolveDeprecatedPackagesRule } from '../config/overrides';
import type { RuleViolation } from '../rules/evaluator';
import type { PackageDistribution } from './package-distribution';
import type { PackageInventoryEntry } from './package-inventory';
import { isInstalled, isOwnedByRepo, isUsed } from './package-inventory';

/**
 * One violation per package this repo owns (`isOwnedByRepo`) that matches a
 * `no-packages` entry. Ownership rather than usage, so a build tool that is
 * never imported is still caught (#75); purely transitive packages are out,
 * since the repo can't remove them.
 */
export function detectForbiddenPackages(
  inventory: PackageInventoryEntry[],
  config?: ResolvedHermexConfig,
): RuleViolation[] {
  const forbidRules = config?.rules['no-packages'] ?? [];
  if (forbidRules.length === 0) {
    return [];
  }

  const violations: RuleViolation[] = [];
  for (const entry of inventory) {
    if (!isOwnedByRepo(entry)) continue;

    for (const rule of forbidRules) {
      if (micromatch.isMatch(entry.packageName, rule.patterns)) {
        violations.push({
          ruleId: 'no-packages',
          severity: rule.severity,
          patterns: rule.patterns,
          message: rule.message,
          packageName: entry.packageName,
        });
        break;
      }
    }
  }
  return violations;
}

/**
 * Checks the installed axis, plus used for a phantom dependency. Not
 * `isOwnedByRepo`: a transitive copy makes a package available, and an
 * ignored package is excluded from reporting, not uninstalled.
 */
export function detectRequiredPackages(
  inventory: PackageInventoryEntry[],
  config?: ResolvedHermexConfig,
): RuleViolation[] {
  const requireRules = config?.rules['require-packages'] ?? [];
  if (requireRules.length === 0) return [];

  const installedNames = inventory
    .filter((entry) => isInstalled(entry) || isUsed(entry))
    .map((entry) => entry.packageName);

  const violations: RuleViolation[] = [];
  for (const rule of requireRules) {
    const satisfied = rule.patterns.some((p) =>
      installedNames.some((name) => micromatch.isMatch(name, p)),
    );
    if (!satisfied) {
      violations.push({
        ruleId: 'require-packages',
        severity: rule.severity,
        patterns: rule.patterns,
        message: rule.message,
      });
    }
  }
  return violations;
}

/**
 * Pools `usageCount` over every package matching an entry's `patterns` and
 * compares it with `minUsage`. Usage alone decides: a phantom dependency
 * passes, and `ignored` packages still count, as in `detectRequiredPackages`.
 */
export function detectRequiredUsage(
  inventory: PackageInventoryEntry[],
  config?: ResolvedHermexConfig,
): RuleViolation[] {
  const usageRules = config?.rules['require-usage'] ?? [];
  if (usageRules.length === 0) return [];

  const violations: RuleViolation[] = [];
  for (const rule of usageRules) {
    let usage = 0;
    for (const entry of inventory) {
      if (micromatch.isMatch(entry.packageName, rule.patterns)) {
        usage += entry.usageCount;
      }
    }
    if (usage < rule.minUsage) {
      violations.push({
        ruleId: 'require-usage',
        severity: rule.severity,
        patterns: rule.patterns,
        message: rule.message,
        usage,
        minUsage: rule.minUsage,
      });
    }
  }
  return violations;
}

/**
 * Judges the deprecation notice enrichment recorded on each package (#107).
 * Takes `PackageDistribution[]` because `deprecated` only exists after
 * `enrichFromRegistry` runs. One entry governs each package, last match
 * wins over an implicit `['**']` at 'info', so a deprecated package stays
 * visible with no rule authored and 'off' exempts it.
 */
export function detectDeprecatedPackages(
  packages: PackageDistribution[],
  rules: ResolvedDeprecatedPackagesRuleConfig[],
): RuleViolation[] {
  const violations: RuleViolation[] = [];
  for (const pkg of packages) {
    if (!pkg.deprecated) continue;

    const rule = resolveDeprecatedPackagesRule(pkg.packageName, rules);
    if (rule.severity === 'off') continue;

    violations.push({
      ruleId: 'no-deprecated-packages',
      severity: rule.severity,
      patterns: rule.patterns,
      message: rule.message,
      packageName: pkg.packageName,
      deprecated: pkg.deprecated,
    });
  }
  return violations;
}
