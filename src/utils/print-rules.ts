import chalk from 'chalk';
import Table from 'cli-table3';
import type { AggregatedReport } from './aggregator';
import type { RuleViolation } from '../rules/evaluator';
import type { CoreRuleViolation } from '../rules/shared';
import { isPluginViolation, groupKeyFor } from '../rules/shared';
import type { PluginViolation } from '../plugins/types';
import { formatBytes } from './byte-size';
import { formatTruncatedList } from './format-utils';
import { formatSeverityTally, severityIcon } from './severity-format';

export function formatRuleType(violation: RuleViolation): string {
  // Plugin rule ids pass through untouched (#102).
  if (isPluginViolation(violation)) return violation.ruleId;

  switch (violation.ruleId) {
    case 'no-files':
      return 'no-files';
    case 'require-files':
      return 'require-files';
    case 'max-file-size':
      return 'max-file-size';
    case 'require-packages':
      return 'require-packages';
    case 'no-packages':
      return 'no-packages';
    case 'no-deprecated-packages':
      return 'no-deprecated-packages';
    case 'require-scripts':
      return 'require-scripts';
    case 'require-package-fields':
      return 'package-fields';
    case 'no-package-fields':
      return 'package-fields';
    case 'require-engine-version':
      return 'require-engine-version';
    case 'require-codeowners':
      return 'require-codeowners';
    case 'no-outdated-packages':
      return 'no-outdated-packages';
  }
}

function basename(file: string): string {
  const parts = file.replace(/\\/g, '/').split('/');
  return parts[parts.length - 1];
}

/**
 * One row for a group of violations from the same rule entry. A group shares
 * `ruleId`, `patterns` and `severity`, so reading those off `group[0]` is safe.
 */
function describeGroup(group: CoreRuleViolation[]): string {
  const v0 = group[0];
  const patterns = v0.patterns.join(', ');
  const suffix = v0.message ? chalk.gray(` — ${v0.message}`) : '';

  switch (v0.ruleId) {
    case 'no-files': {
      const files = (
        group as (CoreRuleViolation & { ruleId: 'no-files' })[]
      ).map((v) => basename(v.matchedFile));
      return `${patterns} detected (${formatTruncatedList(files, 'file')})${suffix}`;
    }

    case 'require-files':
      return `${patterns} not found${suffix}`;

    case 'max-file-size': {
      const items = group as (CoreRuleViolation & {
        ruleId: 'max-file-size';
      })[];
      // Largest first: the worst offender is the one worth naming.
      const sorted = [...items].sort(
        (a, b) => b.oversizeFile.sizeBytes - a.oversizeFile.sizeBytes,
      );
      const files = sorted.map((v) => basename(v.oversizeFile.file));
      const ceiling = `${patterns} over ${formatBytes(v0.maxSizeBytes)}`;
      const largest = sorted[0]?.oversizeFile;
      if (!largest)
        return `${ceiling} (${formatTruncatedList(files, 'file')})${suffix}`;
      if (files.length === 1)
        return `${ceiling} (${files[0]} at ${formatBytes(largest.sizeBytes)})${suffix}`;
      return `${ceiling} (${formatTruncatedList(files, 'file')}, largest ${formatBytes(largest.sizeBytes)})${suffix}`;
    }

    case 'require-packages':
      return `${patterns} not installed${suffix}`;

    case 'require-scripts':
      return `script ${patterns} missing in package.json${suffix}`;

    case 'require-package-fields':
      if (v0.fieldPath && v0.actualValue !== undefined)
        return `field ${v0.fieldPath} is ${chalk.yellow(v0.actualValue)}, does not match required value${suffix}`;
      return `field ${patterns} missing in package.json${suffix}`;

    case 'require-engine-version':
      if (!v0.installedRange)
        return `engines.node not specified (required ${v0.requiredRange})${suffix}`;
      return `engines.node is ${chalk.yellow(v0.installedRange)}, required ${chalk.cyan(v0.requiredRange)}${suffix}`;

    case 'require-codeowners': {
      if (v0.reason === 'missing-file')
        return `CODEOWNERS not found (looked in ${patterns})${suffix}`;
      const files = (
        group as (CoreRuleViolation & { ruleId: 'require-codeowners' })[]
      ).map((v) => v.matchedFile!);
      const label =
        v0.reason === 'wrong-owner' ? 'have the wrong owner' : 'have no owner';
      return `${files.length} scanned file(s) ${label}: ${formatTruncatedList(files, 'file')}${suffix}`;
    }

    default:
      return `${patterns} not present${suffix}`;
  }
}

/** One row per violation: each forbidden package or field is its own fix. */
function describeIndividual(v: CoreRuleViolation): string {
  const patterns = v.patterns.join(', ');
  const suffix = v.message ? chalk.gray(` — ${v.message}`) : '';

  if (v.ruleId === 'no-packages')
    return `${v.packageName ?? patterns} is forbidden${suffix}`;
  // The publisher's notice stands in only when the author wrote no message,
  // and must show here because Rules is the only place `--summary-file`
  // carries it.
  if (v.ruleId === 'no-deprecated-packages')
    return `${v.packageName} is deprecated${suffix || chalk.gray(` — ${v.deprecated}`)}`;
  if (v.ruleId === 'no-package-fields')
    return `field ${v.fieldPath ?? patterns} is forbidden in package.json${suffix}`;

  return describeGroup([v]);
}

/** A plugin finding is one row with the wrapped tool's own message. */
function describePlugin(v: PluginViolation): string {
  const where = v.location
    ? `${v.location.file}${v.location.line !== undefined ? `:${v.location.line}` : ''}`
    : v.files && v.files.length > 0
      ? formatTruncatedList(v.files, 'file')
      : '';
  return where ? `${v.message} ${chalk.gray(`(${where})`)}` : v.message;
}

/** Rules that render one row per violation. The rest fold into one row per
 * group, and `no-outdated-packages` renders only in the Packages table. */
const ONE_ROW_PER_VIOLATION = new Set<CoreRuleViolation['ruleId']>([
  'no-packages',
  'no-deprecated-packages',
  'no-package-fields',
]);

export interface Row {
  rule: string;
  /** Without the severity icon: each surface places it differently. */
  description: string;
  severity: RuleViolation['severity'];
}

/**
 * Describes a single violation on its own, as if it were the only member of
 * its group.
 */
export function describeViolation(v: RuleViolation): string {
  if (isPluginViolation(v)) return describePlugin(v);
  if (ONE_ROW_PER_VIOLATION.has(v.ruleId)) return describeIndividual(v);
  return describeGroup([v]);
}

/**
 * Turns atomic violations into display rows: one per group for fold-style
 * rules, one per violation for `ONE_ROW_PER_VIOLATION` and plugins, none for
 * `no-outdated-packages`. Shared by `printRules` and `--summary-file` so both
 * show the same rows. Keeps the order of `violations`, which the pipeline
 * already sorted (#147).
 */
export function buildRuleRows(violations: RuleViolation[]): Row[] {
  const rows: Row[] = [];
  const seenGroups = new Set<string>();

  for (const v of violations) {
    if (isPluginViolation(v)) {
      rows.push({
        rule: formatRuleType(v),
        description: describePlugin(v),
        severity: v.severity,
      });
      continue;
    }

    if (v.ruleId === 'no-outdated-packages') continue;

    if (ONE_ROW_PER_VIOLATION.has(v.ruleId)) {
      rows.push({
        rule: formatRuleType(v),
        description: describeIndividual(v),
        severity: v.severity,
      });
      continue;
    }

    const key = groupKeyFor(v);
    if (seenGroups.has(key)) continue; // already rendered as part of its group
    seenGroups.add(key);

    const group = violations.filter(
      (other) => !isPluginViolation(other) && groupKeyFor(other) === key,
    ) as CoreRuleViolation[];

    rows.push({
      rule: formatRuleType(v),
      description: describeGroup(group),
      severity: v.severity,
    });
  }

  return rows;
}

export function printRules(aggregated: AggregatedReport): void {
  const { ruleViolations } = aggregated;

  // No section at all when nothing failed: the verdict already says so.
  if (ruleViolations.length === 0) return;

  const rows = buildRuleRows(ruleViolations);
  if (rows.length === 0) return; // everything present was release-age

  console.log(chalk.blueBright.bold('\n🔍 Rules\n'));

  const table = new Table({
    head: ['Rule', 'Description'],
    style: { head: ['cyan'], border: ['gray'] },
  });

  for (const row of rows) {
    table.push([row.rule, `${severityIcon(row.severity)} ${row.description}`]);
  }

  console.log(table.toString());

  // Tally the rendered rows, not `ruleViolations`, so the count matches the
  // table (#88). Release-age hits have no rows here.
  console.log(
    chalk.gray(`\n${formatSeverityTally(rows, { includeInfo: true })}`),
  );
}
