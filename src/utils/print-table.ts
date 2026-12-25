import Table from 'cli-table3';

/**
 * A report table in hermex's standard style: cyan header, gray borders and no
 * lines between rows, which made up most of the output on a large repo.
 */
export function createReportTable(head: string[]): Table.Table {
  return new Table({
    head,
    style: { head: ['cyan'], border: ['gray'], compact: true },
  });
}
