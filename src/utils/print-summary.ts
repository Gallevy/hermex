import chalk from 'chalk';
import type { AggregatedReport } from './aggregator';
import { formatCount } from './format-utils';
import { countSummary } from './summary-counts';
import { createReportTable } from './print-table';

function printHeader() {
  console.log(chalk.green.bold('\n📊 Summary\n'));
}

export function printSummary(aggregated: AggregatedReport) {
  printHeader();

  const table = createReportTable(['Metric', 'Count']);

  const counts = countSummary(aggregated);

  table.push(
    ['Files Analyzed', formatCount(counts.filesAnalyzed)],
    // Every package the repo owns, used or not (#78).
    ['Packages', formatCount(counts.packages)],
    ['External Components', formatCount(counts.externalComponents)],
    ['Total Usages', formatCount(counts.totalUsages)],
  );

  console.log(table.toString());
}
