import { InvalidArgumentError } from 'commander';
import type { Command } from 'commander';
import chalk from 'chalk';
import { printJson } from '../utils/print-json';
import { printRules } from '../utils/print-rules';
import { printPackages } from '../utils/print-packages';
import { printVersus } from '../utils/print-versus';
import { printComplianceVerdict } from '../utils/print-compliance';
import { complianceExitCode, computeCompliance } from '../utils/compliance';
import {
  writeSummaryFile,
  DEFAULT_SUMMARY_TITLE,
} from '../utils/write-summary-file';
import type { SummaryFileOptions } from '../utils/write-summary-file';
import { loadConfig } from '../config/loader';
import { runPipeline } from './pipeline';
import { addCommonOptions, createCommandContext } from './command-context';
import type { CommandContextOptions, CommonOptions } from './command-context';
import type { HermexConfig } from '../config/types';

export function registerComplyCommand(program: Command) {
  addCommonOptions(program.command('comply'))
    .description(
      'Check compliance with hermex.config.ts rules and release-age policy (exits 1 if not compliant, 2 if it could not be verified)',
    )
    .option(
      '--summary-file <path>',
      'Write a concise, ANSI-free markdown summary (verdict, rules, flagged packages) to this path, for a CI job summary or PR comment',
    )
    .option(
      '--summary-title <text>',
      'Title/heading for the --summary-file markdown output',
      parseSummaryTitle,
      DEFAULT_SUMMARY_TITLE,
    )
    .option(
      '--no-summary-title',
      'Omit the heading from the --summary-file markdown output',
    )
    .option(
      '--no-summary-verdict',
      'Omit the verdict heading from the --summary-file markdown output (the violation count stays)',
    )
    .action(
      async (
        options: CommonOptions & {
          summaryFile?: string;
          summaryTitle: string | false;
          summaryVerdict: boolean;
        },
      ) => {
        const config = await loadConfig(process.cwd(), options.config);
        await executeComply(config, options, options.summaryFile, {
          title: options.summaryTitle,
          verdict: options.summaryVerdict,
        });
      },
    );
}

// An empty title would write a bare `# ` heading. Asking for no heading is
// what `--no-summary-title` is for, so say so instead of guessing.
function parseSummaryTitle(value: string): string {
  if (value.trim() === '') {
    throw new InvalidArgumentError(
      'must not be empty. Use --no-summary-title to omit the heading.',
    );
  }
  return value;
}

export async function executeComply(
  config: HermexConfig,
  contextOptions: CommandContextOptions = {},
  summaryFile?: string,
  summaryOptions: Omit<SummaryFileOptions, 'rules'> = {},
) {
  const { isJson, spinner } = createCommandContext(config, contextOptions);

  try {
    // Runs the full pipeline to completion regardless of violations found —
    // comply must report everything in one pass, not fail on the first issue.
    const { aggregated, resolvedConfig } = await runPipeline(
      config,
      spinner,
      isJson,
    );
    const rules = resolvedConfig.rules['no-outdated-packages'];

    const compliance = computeCompliance(aggregated);

    if (isJson) {
      printJson(aggregated, config.output, compliance);
    } else {
      printRules(aggregated);
      // Ask the resolved rules, so an `overrides[]` entry counts. Release
      // data alone isn't proof: a `no-deprecated-packages`-only run has it
      // too (#189).
      if (rules.length > 0) {
        printPackages(aggregated, 'table', rules);
      }
      if (config.output.versus) {
        printVersus(aggregated);
      }
      printComplianceVerdict(compliance);
    }

    if (summaryFile) {
      writeSummaryFile(summaryFile, aggregated, compliance, {
        ...summaryOptions,
        rules,
      });
    }

    process.exitCode = complianceExitCode(compliance);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    spinner.fail(chalk.red('Compliance check failed: ' + message));
    process.exitCode = 2;
  }
}
