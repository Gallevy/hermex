import type { PackageDistribution } from './package-distribution';
import type {
  CoreRuleViolation,
  NoDeprecatedPackagesViolation,
  NoPackagesViolation,
  RuleViolation,
} from '../rules/shared';
import { isPluginViolation } from '../rules/shared';
import { severityColor, severityIcon } from './severity-format';

/** The badge word a package rule contributes. Severity-neutral: the icon
 * beside it says how hard the rule is enforced (#86). */
export type PackageFlagLabel = 'forbidden' | 'deprecated';

export interface PackageFlag {
  ruleId: CoreRuleViolation['ruleId'];
  /** The violation's severity, so a badge can't disagree with its Rules row. */
  severity: RuleViolation['severity'];
  label: PackageFlagLabel;
  /** Long-form context such as the deprecation notice, shown in Notes. */
  detail?: string;
}

/** `undefined` means this rule has nothing to say about this package. */
type Contribute = (
  pkg: PackageDistribution,
  violations: RuleViolation[],
) => Omit<PackageFlag, 'ruleId'> | undefined;

/** Plugin findings are excluded: their rule ids are their own (#102). */
function findForbidViolation(
  packageName: string,
  violations: RuleViolation[],
): NoPackagesViolation | undefined {
  return violations.find(
    (v): v is NoPackagesViolation =>
      !isPluginViolation(v) &&
      v.ruleId === 'no-packages' &&
      v.packageName === packageName,
  );
}

function findDeprecatedViolation(
  packageName: string,
  violations: RuleViolation[],
): NoDeprecatedPackagesViolation | undefined {
  return violations.find(
    (v): v is NoDeprecatedPackagesViolation =>
      !isPluginViolation(v) &&
      v.ruleId === 'no-deprecated-packages' &&
      v.packageName === packageName,
  );
}

const forbiddenFlag: Contribute = (pkg, violations) => {
  const violation = findForbidViolation(pkg.packageName, violations);
  if (!violation) return undefined;
  return { severity: violation.severity, label: 'forbidden' };
};

const deprecatedFlag: Contribute = (pkg, violations) => {
  const violation = findDeprecatedViolation(pkg.packageName, violations);
  if (!violation) return undefined;
  return {
    severity: violation.severity,
    label: 'deprecated',
    detail: violation.deprecated,
  };
};

/**
 * Each package rule's badge, in badge order. `no-outdated-packages` has none:
 * its verdict is the Installed and Minimum target columns.
 */
const PACKAGE_FLAG_CONTRIBUTORS: readonly {
  ruleId: CoreRuleViolation['ruleId'];
  contribute: Contribute;
}[] = [
  { ruleId: 'no-packages', contribute: forbiddenFlag },
  { ruleId: 'no-deprecated-packages', contribute: deprecatedFlag },
];

/** Every badge for one row. `ruleId` comes from the registry entry, so a
 * contributor can't mislabel itself. */
export function collectPackageFlags(
  pkg: PackageDistribution,
  violations: RuleViolation[],
): PackageFlag[] {
  const flags: PackageFlag[] = [];
  for (const { ruleId, contribute } of PACKAGE_FLAG_CONTRIBUTORS) {
    const flag = contribute(pkg, violations);
    if (flag) flags.push({ ruleId, ...flag });
  }
  return flags;
}

/** The Flags cell. Colored is safe: cli-table3 measures width without ANSI. */
export function formatPackageFlags(flags: PackageFlag[]): string {
  return flags
    .map(
      (flag) =>
        `${severityIcon(flag.severity)} ${severityColor(flag.severity)(flag.label)}`,
    )
    .join(' ');
}

/** Notes-line text for badges with long-form context ("deprecated: <notice>"). */
export function describeFlagDetails(flags: PackageFlag[]): string[] {
  return flags
    .filter((flag) => flag.detail !== undefined)
    .map((flag) => `${flag.label}: ${flag.detail}`);
}
