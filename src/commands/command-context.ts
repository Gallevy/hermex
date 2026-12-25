import { Option } from 'commander';
import type { Command } from 'commander';
import ora from 'ora';
import type { Ora } from 'ora';
import chalk from 'chalk';
import { getVersion } from '../utils/version';
import { applyColorLevel, resolveColorLevel } from '../utils/severity-format';
import type { HermexConfig } from '../config/types';

export interface CommandContext {
  isJson: boolean;
  spinner: Ora;
}

export interface CommandContextOptions {
  /** Overrides config.output.format when set (from --format). */
  format?: 'human' | 'json';
  /** Set to false when --no-color is passed. */
  color?: boolean;
}

export interface CommonOptions extends CommandContextOptions {
  /** Path to the config file (from --config). */
  config?: string;
}

/** Declares the options every command takes, {@link CommonOptions}. */
export function addCommonOptions(command: Command): Command {
  return command
    .option(
      '--config <path>',
      'Path to hermex config file (overrides CWD discovery)',
    )
    .addOption(
      new Option(
        '--format <format>',
        'Output format, overrides output.format in the config file',
      ).choices(['human', 'json']),
    )
    .option('--no-color', 'Disable colored output (see also NO_COLOR env var)');
}

/**
 * Shared command preamble: routes human-readable chrome (version line,
 * spinner) to stderr when the command emits JSON on stdout.
 */
export function createCommandContext(
  config: HermexConfig,
  options: CommandContextOptions = {},
): CommandContext {
  applyColorLevel(
    resolveColorLevel({
      colorFlag: options.color === false ? false : undefined,
      noColorEnv: process.env['NO_COLOR'],
    }),
  );

  const isJson = (options.format ?? config.output.format) === 'json';
  const stream = isJson ? process.stderr : process.stdout;
  stream.write(chalk.gray(`hermex v${getVersion()}\n`));
  const spinner = ora({ text: 'Parsing lockfile...', stream }).start();
  return { isJson, spinner };
}
