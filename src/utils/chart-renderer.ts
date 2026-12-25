import chalk from 'chalk';
import { formatCount } from './format-utils';

export interface ChartData {
  label: string;
  value: number;
}

const CHART_WIDTH = 50;

/** A bar of `width` cells, `share` (0 to 1) of them filled. */
export function drawBar(
  share: number,
  width: number,
  color: (text: string) => string = chalk.green,
): string {
  const filled = Math.round(share * width);
  return color('█'.repeat(filled)) + chalk.gray('░'.repeat(width - filled));
}

export function renderBarChart(data: ChartData[]) {
  if (data.length === 0) {
    console.log(chalk.gray('  No data to display'));
    return;
  }

  const maxValue = Math.max(...data.map((d) => d.value));
  if (maxValue === 0) {
    console.log(chalk.gray('  All values are zero'));
    return;
  }

  const maxLabelLength = Math.max(...data.map((d) => d.label.length));
  for (const { label, value } of data) {
    const bar = drawBar(value / maxValue, CHART_WIDTH);
    console.log(
      `${label.padEnd(maxLabelLength)} ${bar} ${formatCount(value)}\n`,
    );
  }
}
