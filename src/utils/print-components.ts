import chalk from 'chalk';
import type { AggregatedReport, ComponentUsage } from './aggregator';
import { renderBarChart } from './chart-renderer';
import { createReportTable } from './print-table';
import { isPackageSource } from './package-inventory';

export function printComponents(
  aggregated: AggregatedReport,
  mode: 'table' | 'chart',
) {
  console.log(chalk.magenta.bold('\n⚛️ Components\n'));

  const components = aggregated.topComponents.filter((comp) =>
    isPackageSource(comp.source),
  );
  if (components.length === 0) {
    console.log(chalk.gray('  No external components found'));
    return;
  }

  if (mode === 'table') printComponentsTable(components);
  else printComponentsChart(components);
}

function printComponentsTable(components: ComponentUsage[]) {
  const table = createReportTable(['Component', 'Package', 'Count']);

  components.forEach((comp) => {
    table.push([comp.name, comp.source, comp.renderCount.toString()]);
  });

  console.log(table.toString());
}

function printComponentsChart(components: ComponentUsage[]) {
  const data = components.map((comp) => ({
    label: comp.name,
    value: comp.renderCount,
  }));

  renderBarChart(data, { maxWidth: 50 });
}
