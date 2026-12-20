import chalk from 'chalk';
import Table from 'cli-table3';
import type { AggregatedReport, PackageDistribution } from './aggregator';
import type { RuleViolation } from '../rules/evaluator';
import type { PackageAssessment } from '../rules/no-outdated-packages';
import {
  assessPackage,
  resolveReleaseAgeRule,
} from '../rules/no-outdated-packages';
import { formatDaysOverdue, formatDaysRemaining } from './format-utils';
import { formatSeverityTally, severityIcon } from './severity-format';
import type { PackageFlag } from './package-flags';
import {
  collectPackageFlags,
  describeFlagDetails,
  formatPackageFlags,
} from './package-flags';
import type {
  PackageColumnContext,
  PackageColumnContributor,
} from './package-columns';
import type { ResolvedReleaseAgeRuleConfig } from '../config/types';
import { DEFAULT_VERSION_COLUMNS } from './package-columns';
import type { NoOutdatedPackagesViolation } from '../rules/shared';
import { isPluginViolation } from '../rules/shared';

function printHeader() {
  console.log(chalk.blueBright.bold('\n📦 Packages\n'));
}

/**
 * This row's `no-outdated-packages` hit, if any. Plugin findings are excluded
 * first because a plugin's rule ids are its own namespace (#102).
 */
function findOutdatedViolation(
  packageName: string,
  violations: RuleViolation[],
): NoOutdatedPackagesViolation | undefined {
  return violations.find(
    (v): v is NoOutdatedPackagesViolation =>
      !isPluginViolation(v) &&
      v.ruleId === 'no-outdated-packages' &&
      v.packageName === packageName,
  );
}

/**
 * This package's assessment, or `undefined` when the rule is off or the
 * registry never answered. Uses the rule's own `assessPackage`, so the table,
 * `--summary-file` and the violations always agree.
 */
export function assessmentFor(
  pkg: PackageDistribution,
  rules: ResolvedReleaseAgeRuleConfig[],
): PackageAssessment | undefined {
  if (!pkg.releases || rules.length === 0) return undefined;
  return assessPackage(
    pkg.releases,
    resolveReleaseAgeRule(pkg.packageName, rules),
  );
}

// The day count is how long the breached tier has been out of compliance
// (from its oldest breaching release), not the age of the target (#24).
export function describeUpgradeTarget(assessment: PackageAssessment): string {
  if (!assessment.target) return '';
  const { version, semverBump } = assessment.target;
  return `${version} (${semverBump}, ${formatDaysOverdue(assessment.daysOverdue)})`;
}

// Overdue nested copies the policy doesn't enforce (e.g. under
// `scope: 'root'`). They don't block `comply` but stay visible. Versions
// aren't listed because `describeBundleImpact` already names every copy.
export function describeAdvisoryBreaches(
  assessment?: PackageAssessment,
): string | undefined {
  const n = assessment?.advisoryBreaches.length ?? 0;
  if (n === 0) return undefined;
  return `${n} nested ${n > 1 ? 'copies' : 'copy'} overdue, not enforced but recommended to resolve`;
}

// The one version the verdict was measured against. Under `scope: 'tree'`
// that can be a nested copy rather than the root version.
export function resolveInstalledVersion(
  pkg: PackageDistribution,
  assessment?: PackageAssessment,
): string {
  return assessment?.measuredVersion || pkg.version || 'N/A';
}

export function describeBundleImpact(
  pkg: PackageDistribution,
): string | undefined {
  if (!pkg.hasVersionConflict) return undefined;
  return `${pkg.allVersions.length} versions installed (bundle impact): ${pkg.allVersions.join(', ')}`;
}

/** Separator between facts on a Notes line. A real arrow: "->" only renders
 * as one in ligature fonts. */
export const NOTE_ARROW = '→';

export interface PackageNote {
  /** Always the info icon: notes are advisory and never part of the verdict. */
  icon: string;
  /** Each individual fact, to be joined with `NOTE_ARROW` by the caller. */
  facts: string[];
}

// The note below the human table. Stdout only: in `--summary-file`, which
// gates CI, non-blocking context would read as a failure (#59).
export function describePackageNotes(
  pkg: PackageDistribution,
  flags: PackageFlag[] = [],
  assessment?: PackageAssessment,
): PackageNote | undefined {
  const facts = [
    describeBundleImpact(pkg),
    describeAdvisoryBreaches(assessment),
    // Last: it elaborates on the Flags column, not on the installed copies.
    ...describeFlagDetails(flags),
  ].filter((fact): fact is string => Boolean(fact));
  if (facts.length === 0) return undefined;
  return { icon: severityIcon('info'), facts };
}

/**
 * The recommended upgrade as text, with no icon: the most conservative
 * version that clears the breach, or the countdown for one coming due. Empty
 * when there is nothing to recommend. Shared with `--summary-file`.
 */
export function describeMinimumTarget(assessment?: PackageAssessment): string {
  if (!assessment) return '';

  if (assessment.overdueTier === null) {
    const pending = assessment.pendingUpgrade;
    return pending
      ? `${pending.version} (${pending.semverBump}, ${formatDaysRemaining(pending.daysRemaining)})`
      : '';
  }

  return describeUpgradeTarget(assessment);
}

/** No verdict: nothing installed to check, or the registry never answered.
 * Not 🟢, which would claim hermex looked and found nothing to do. */
const NO_TARGET = '—';

/**
 * The "Minimum target" cell. The icon is the rule's verdict, so an entry at
 * severity 'off' gets none. A pending upgrade keeps 🟢: nothing is overdue
 * yet.
 */
export function formatMinimumTargetCell(
  pkg: PackageDistribution,
  violations: RuleViolation[],
  assessment?: PackageAssessment,
): string {
  if (!assessment) return NO_TARGET;
  const description = describeMinimumTarget(assessment);

  if (assessment.overdueTier === null) {
    const ok = severityIcon('success');
    return description ? `${ok} ${description}` : ok;
  }

  // The icon comes from the violation, so the cell can't disagree with the
  // Rules table. No violation means the governing entry is 'off'.
  const violation = findOutdatedViolation(pkg.packageName, violations);
  if (!violation) return description;

  // Severity, not tier: an enforced minor breach fails comply too (#28).
  return `${severityIcon(violation.severity)} ${description}`;
}

/**
 * `no-outdated-packages`'s Installed and Minimum target columns. Declared here
 * rather than in `./package-columns.ts` to avoid an import cycle. `applies`
 * checks the data, not the config, so a run where the registry answered for
 * nothing keeps the plain table.
 */
const outdatedPackagesColumns: PackageColumnContributor = {
  ruleId: 'no-outdated-packages',
  // "Minimum": the cell names the most conservative fix, never the latest
  // release (#24, #26).
  headers: ['Installed', 'Minimum target'],
  applies: (packages, { rules }) =>
    rules.length > 0 && packages.some((p) => p.releases !== undefined),
  cells: (pkg, { violations, rules }) => {
    const assessment = assessmentFor(pkg, rules);
    return [
      resolveInstalledVersion(pkg, assessment),
      formatMinimumTargetCell(pkg, violations, assessment),
    ];
  },
};

/** Rules that contribute version columns, in table order. When none
 * applies, the table shows `DEFAULT_VERSION_COLUMNS`. */
const PACKAGE_COLUMN_CONTRIBUTORS: readonly PackageColumnContributor[] = [
  outdatedPackagesColumns,
];

/** `rules` is the repo's resolved `no-outdated-packages` entries, which a
 * row's recommendation is derived from. */
export function printPackages(
  aggregated: AggregatedReport,
  mode: 'table' | 'chart',
  rules: ResolvedReleaseAgeRuleConfig[] = [],
) {
  const packages = aggregated.packageDistribution;
  const violations = aggregated.ruleViolations;

  // No packages: print no section at all rather than an empty one.
  if (packages.length === 0) return;

  if (mode === 'table') {
    printPackagesTable(packages, { violations, rules });
  } else if (mode === 'chart') {
    printPackagesChart(packages, violations);
  }
}

// `packages` is non-empty: printPackages returns early otherwise.
function printPackagesTable(
  packages: PackageDistribution[],
  ctx: PackageColumnContext,
) {
  const { violations } = ctx;
  printHeader();

  const flags = packages.map((pkg) => collectPackageFlags(pkg, violations));
  // No column of blanks when no package has a flag.
  const hasFlags = flags.some((rowFlags) => rowFlags.length > 0);

  const versionColumns =
    PACKAGE_COLUMN_CONTRIBUTORS.find((c) => c.applies(packages, ctx)) ??
    DEFAULT_VERSION_COLUMNS;

  const head = ['Package', ...versionColumns.headers];
  if (hasFlags) head.push('Flags');

  const table = new Table({
    head,
    style: {
      head: ['cyan'],
      border: ['gray'],
    },
  });

  packages.forEach((pkg, index) => {
    const row = [pkg.packageName, ...versionColumns.cells(pkg, ctx)];
    if (hasFlags) row.push(formatPackageFlags(flags[index]));
    table.push(row);
  });

  console.log(table.toString());

  // Context that isn't part of the verdict goes below the table, not in a cell.
  const notes = packages
    .map((pkg, index) => ({
      pkg,
      note: describePackageNotes(
        pkg,
        flags[index],
        assessmentFor(pkg, ctx.rules),
      ),
    }))
    .filter(
      (entry): entry is { pkg: PackageDistribution; note: PackageNote } =>
        entry.note !== undefined,
    );
  if (notes.length > 0) {
    console.log(chalk.gray('\nNotes:'));
    for (const { pkg, note } of notes) {
      const facts = note.facts.map((fact) => `${NOTE_ARROW} ${fact}`).join(' ');
      console.log(chalk.gray(`  ${note.icon} ${pkg.packageName} ${facts}`));
    }
  }

  // Counts only release-age hits: the Rules tally already counts the rest,
  // so the two tallies add up to the overall count.
  const releaseAgeViolations = violations.filter(
    (v) => v.ruleId === 'no-outdated-packages',
  );
  const tally = formatSeverityTally(releaseAgeViolations, {
    includeInfo: true,
  });
  if (tally) {
    console.log(chalk.gray(`\n${tally}`));
  }
}

// `packages` is non-empty: printPackages returns early otherwise.
function printPackagesChart(
  packages: PackageDistribution[],
  violations: RuleViolation[],
) {
  // Unused packages would be empty bars, and with no usage at all
  // `maxPercentage` is 0 and every bar length NaN.
  const charted = packages.filter((p) => p.usageCount > 0);
  if (charted.length === 0) return;

  printHeader();

  const maxBarWidth = 40;
  const maxPercentage = Math.max(...charted.map((p) => p.percentage));
  const maxLabelLength = Math.max(...charted.map((p) => p.packageName.length));

  charted.forEach((pkg) => {
    const barLength = Math.round(
      (pkg.percentage / maxPercentage) * maxBarWidth,
    );
    const emptyLength = maxBarWidth - barLength;
    // Badges go at the end: as a prefix, their ANSI codes broke the padding (#86).
    const label = pkg.packageName.padEnd(maxLabelLength, ' ');

    const bar =
      chalk.green('█'.repeat(barLength)) + chalk.gray('░'.repeat(emptyLength));

    const badges = formatPackageFlags(collectPackageFlags(pkg, violations));

    console.log(
      `${label} ${bar} ${chalk.bold(pkg.percentage.toFixed(1) + '%')} (${pkg.usageCount})${badges ? ` ${badges}` : ''}`,
    );
  });
}
