import { writeFileSync } from 'node:fs';
import type { AggregatedReport } from './aggregator';
import type { ComplianceResult } from './compliance';
import { countMandatoryViolations } from './compliance';
import { formatNoun } from './format-utils';
import { buildRuleRows } from './print-rules';
import {
  assessmentFor,
  describeMinimumTarget,
  resolveInstalledVersion,
} from './print-packages';
import type { ResolvedReleaseAgeRuleConfig } from '../config/types';
import { collectPackageFlags, formatPackageFlags } from './package-flags';
import {
  formatSeverityTally,
  severityIcon,
  stripAnsi,
} from './severity-format';

function buildRulesSection(aggregated: AggregatedReport): string {
  // No info rows: a PR comment should show only what's enforceable (#31).
  const ruleViolations = aggregated.ruleViolations.filter(
    (v) => v.severity !== 'info',
  );

  // No section when nothing failed; the verdict already says so.
  if (ruleViolations.length === 0) {
    return '';
  }

  const rows = buildRuleRows(ruleViolations);
  if (rows.length === 0) return '';

  const lines: string[] = [
    '### Rules',
    '',
    '| | Rule | Description |',
    '|---|---|---|',
  ];

  // The icon gets its own column, like the Packages table below.
  for (const row of rows) {
    lines.push(
      `| ${severityIcon(row.severity)} | ${row.rule} | ${row.description} |`,
    );
  }

  // Tally the rendered rows so the count matches the table (#88).
  lines.push('', formatSeverityTally(rows));

  return lines.join('\n') + '\n';
}

// Error-severity release-age failures only. Banned and deprecated packages
// already have rows in Rules, and info-level ones aren't enforceable (#31).
// Advisory context is left out: in a surface that gates CI, any colored row
// reads as a failure (#59).
function buildPackagesSection(
  aggregated: AggregatedReport,
  rules: ResolvedReleaseAgeRuleConfig[],
): string {
  const failingPackageNames = new Set(
    aggregated.ruleViolations
      .filter(
        (v): v is Extract<typeof v, { ruleId: 'no-outdated-packages' }> =>
          v.ruleId === 'no-outdated-packages' && v.severity === 'error',
      )
      .map((v) => v.packageName),
  );
  if (failingPackageNames.size === 0) return '';

  const mandatory = aggregated.packageDistribution.filter((pkg) =>
    failingPackageNames.has(pkg.packageName),
  );

  const lines: string[] = [
    '### Packages',
    '',
    '| | Package | Installed | Minimum target | Flags |',
    '|---|---|---|---|---|',
  ];
  // Same target function as the human table, so both recommend the same
  // version (#57).
  for (const pkg of mandatory) {
    const flags = formatPackageFlags(
      collectPackageFlags(pkg, aggregated.ruleViolations),
    );
    const assessment = assessmentFor(pkg, rules);
    lines.push(
      `| ${severityIcon('error')} | \`${pkg.packageName}\` | ${resolveInstalledVersion(pkg, assessment)} | ${describeMinimumTarget(assessment)} | ${flags} |`,
    );
  }

  return lines.join('\n') + '\n';
}

// The verdict leads: in a PR comment the exit code isn't visible. The count
// stays with `verdict: false`, for callers that show their own badge.
function buildVerdictSection(
  compliance: ComplianceResult,
  showVerdict: boolean,
): string {
  if (compliance.compliant) {
    return showVerdict ? `### ${severityIcon('success')} Compliant\n` : '';
  }

  // Like the count, the reasons stay with `verdict: false`.
  const reasons = compliance.unverified.map((reason) => `- ${reason}\n`);
  const gaps = reasons.join('');

  if (compliance.status === 'incomplete') {
    return showVerdict
      ? `### ${severityIcon('warn')} Could not verify\n\n${gaps}`
      : gaps;
  }

  const count = `${formatNoun(countMandatoryViolations(compliance), { one: 'mandatory violation', other: 'mandatory violations' })} found\n`;

  const body = gaps ? `${count}\n${gaps}` : count;

  return showVerdict
    ? `### ${severityIcon('error')} Not compliant\n\n${body}`
    : body;
}

export const DEFAULT_SUMMARY_TITLE = 'Hermex Compliance Report';

export interface SummaryFileOptions {
  /** Heading text, or `false` to omit the heading (default: {@link DEFAULT_SUMMARY_TITLE}). */
  title?: string | false;
  /** Whether to write the verdict heading (default: `true`). */
  verdict?: boolean;
  rules?: ResolvedReleaseAgeRuleConfig[];
}

/**
 * Writes an ANSI-free markdown summary (title, verdict, rules, mandatory
 * package failures) for a PR comment or job summary (#31). `title: false`
 * and `verdict: false` are for callers that embed it under their own heading
 * and badge; with both off, a compliant run writes an empty file.
 */
export function writeSummaryFile(
  path: string,
  aggregated: AggregatedReport,
  compliance: ComplianceResult,
  {
    title = DEFAULT_SUMMARY_TITLE,
    verdict = true,
    rules = [],
  }: SummaryFileOptions = {},
): void {
  const sections = [
    title === false ? '' : `# ${title}\n`,
    buildVerdictSection(compliance, verdict),
    buildRulesSection(aggregated),
    buildPackagesSection(aggregated, rules),
  ].filter((section) => section.length > 0);

  writeFileSync(path, stripAnsi(sections.join('\n')));
}
