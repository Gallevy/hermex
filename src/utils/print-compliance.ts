import chalk from 'chalk';
import type { ComplianceResult } from './compliance';
import { countMandatoryViolations } from './compliance';
import { formatNoun } from './format-utils';
import { severityIcon } from './severity-format';

/**
 * Prints only the bottom-line verdict — the Rules and Packages sections
 * printed above this already itemize every violation (rule and release-age
 * alike), so repeating them here would just restate the same 🔴 rows.
 */
export function printComplianceVerdict(result: ComplianceResult): void {
  const mandatoryCount = countMandatoryViolations(result);

  if (result.compliant) {
    console.log(
      chalk.greenBright.bold(`\n${severityIcon('success')} Compliant\n`),
    );
    return;
  }

  if (result.status === 'incomplete') {
    console.log(
      chalk.yellowBright.bold(`\n${severityIcon('warn')} Could not verify`),
    );
    printUnverified(result);
    console.log();
    return;
  }

  console.log(chalk.redBright.bold(`\n${severityIcon('error')} Not compliant`));
  console.log(
    chalk.red(
      `  ${formatNoun(mandatoryCount, { one: 'mandatory violation', other: 'mandatory violations' })} found`,
    ),
  );
  printUnverified(result);
  console.log();
}

function printUnverified(result: ComplianceResult): void {
  for (const reason of result.unverified) {
    console.log(chalk.yellow(`  ${reason}`));
  }
}
