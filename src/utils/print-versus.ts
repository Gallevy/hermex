import chalk from 'chalk';
import type { AggregatedReport, VersusEntry, VersusResult } from './aggregator';

/**
 * The versus bars: each group's split across the packages it names.
 *
 * The number behind every bar is how many scanned *files import* each
 * side's packages, not how many times they are rendered — see
 * `VersusEntry.count` for why that changed in #174.
 */
const BAR_WIDTH = 30;

/**
 * The counts behind one bar: files first, because that is what the split is
 * measured in, then renders when there are any.
 *
 * Renders are shown rather than dropped because the two answer different
 * questions — files are how much of the migration is done, renders are how
 * much editing is left — and a package used densely in a few files looks very
 * different on the two. They are omitted for a package that renders nothing,
 * which is every function-only package, rather than printing a `0 renders`
 * that reads as a finding instead of as "not applicable".
 */
function describeEntry(entry: VersusEntry): string {
  const files = `${entry.count} ${entry.count === 1 ? 'file' : 'files'}`;
  if (entry.renderCount === 0) return `(${files})`;
  const renders = `${entry.renderCount} ${
    entry.renderCount === 1 ? 'render' : 'renders'
  }`;
  return `(${files}, ${renders})`;
}

/**
 * Whether the label alone does not say which packages a side counted: a glob,
 * a negation, or a pooled array naming a package the repo does not have
 * (#206). Those get the matched names printed under the bar, because `@acme/*`
 * reading 60% says nothing about whether it caught the four packages the
 * reader meant or a fifth they forgot about. A side whose label already lists
 * exactly what it matched — any plain name, or an array of names all found —
 * would only print itself twice, and a side that matched nothing already
 * says so on its own line.
 */
function needsMatchedList(entry: VersusEntry): boolean {
  if (entry.matchedPackages.length === 0) return false;
  const matched = new Set(entry.matchedPackages);
  return !(
    entry.patterns.length === matched.size &&
    entry.patterns.every((p) => matched.has(p))
  );
}

function renderBar(percentage: number): string {
  const filled = Math.round((percentage / 100) * BAR_WIDTH);
  const empty = BAR_WIDTH - filled;
  return chalk.cyan('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
}

function printVersusResult(result: VersusResult) {
  console.log(chalk.bold(`  ${result.name}`));
  console.log(chalk.gray(`  ${'─'.repeat(50)}`));

  const maxNameLen = Math.max(
    ...result.entries.map((e) => e.packageName.length),
  );

  for (const entry of result.entries) {
    const name = entry.packageName.padEnd(maxNameLen);
    const bar = renderBar(entry.percentage);
    const pct = chalk.bold(`${entry.percentage.toFixed(1)}%`);
    // Named per entry rather than only in the footer below: in a group where
    // one side is a real dependency and the other is a typo, the totals are
    // non-zero, so the footer never fires and the missing package silently
    // reads as "0% migrated" instead of "not here at all" (#174).
    const detail = entry.present
      ? describeEntry(entry)
      : '(not found in this repo)';

    console.log(`  ${name}  ${bar} ${pct} ${chalk.gray(detail)}`);

    if (needsMatchedList(entry)) {
      console.log(
        chalk.gray(
          `  ${' '.repeat(maxNameLen)}  ↳ ${entry.matchedPackages.join(', ')}`,
        ),
      );
    }
  }

  if (result.totalCount === 0) {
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
