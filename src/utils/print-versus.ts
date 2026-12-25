import chalk from 'chalk';
import type { AggregatedReport, VersusEntry, VersusResult } from './aggregator';
import { drawBar } from './chart-renderer';
import { formatNoun } from './format-utils';

/** The versus bars. Each bar counts the files importing a side (#174). */
const BAR_WIDTH = 30;

/**
 * The counts behind one bar: files, then each kind of use there is. A zero is
 * left out, because `0 renders` for a hook library reads as a finding.
 */
function describeEntry(
  entry: Pick<
    VersusEntry,
    'importingFileCount' | 'renderCount' | 'callCount' | 'otherCount'
  >,
): string {
  const parts = [
    formatNoun(entry.importingFileCount, { one: 'file', other: 'files' }),
  ];
  if (entry.renderCount > 0)
    parts.push(
      formatNoun(entry.renderCount, { one: 'render', other: 'renders' }),
    );
  if (entry.callCount > 0)
    parts.push(formatNoun(entry.callCount, { one: 'call', other: 'calls' }));
  if (entry.otherCount > 0)
    parts.push(
      formatNoun(entry.otherCount, { one: 'other use', other: 'other uses' }),
    );
  return `(${parts.join(', ')})`;
}

/**
 * A pooled or named side's breakdown (#206), one gray row per package. Counts only:
 * a file importing two members counts for both, so rows needn't add up.
 */
function printMembers(entry: VersusEntry): void {
  const members = entry.members ?? [];
  if (members.length === 0) return;
  const width = Math.max(...members.map((m) => m.packageName.length));
  for (const member of members) {
    console.log(
      chalk.gray(
        `    ↳ ${member.packageName.padEnd(width)}  ${describeEntry(member)}`,
      ),
    );
  }
}

function printVersusResult(result: VersusResult) {
  console.log(chalk.bold(`  ${result.name}`));
  console.log(chalk.gray(`  ${'─'.repeat(50)}`));

  const labelOf = (entry: VersusEntry) => entry.name ?? entry.packageName;
  const maxLabelLen = Math.max(...result.entries.map((e) => labelOf(e).length));

  for (const entry of result.entries) {
    const label = labelOf(entry).padEnd(maxLabelLen);
    const bar = drawBar(entry.percentage / 100, BAR_WIDTH, chalk.cyan);
    const pct = chalk.bold(`${entry.percentage.toFixed(1)}%`);
    // Named per entry: when the other side is non-zero the footer never
    // fires, and a typo would read as "0% migrated" (#174).
    const detail = entry.present
      ? describeEntry(entry)
      : '(not found in this repo)';

    console.log(`  ${label}  ${bar} ${pct} ${chalk.gray(detail)}`);

    printMembers(entry);
  }

  if (result.totalImportingFileCount === 0) {
    console.log(
      chalk.gray(
        result.entries.some((e) => e.present)
          ? '  No imports detected for any package in this group.'
          : '  None of these packages was found in this repo.',
      ),
    );
  }

  console.log();
}

export function printVersus(aggregated: AggregatedReport) {
  if (aggregated.versusResults.length === 0) return;

  console.log(chalk.magentaBright.bold('\n⚖️ Versus\n'));

  for (const result of aggregated.versusResults) {
    printVersusResult(result);
  }
}
