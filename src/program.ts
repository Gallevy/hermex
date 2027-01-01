import { Command } from 'commander';
import { registerScanCommand } from './commands/scan';
import { registerComplyCommand } from './commands/comply';
import { getVersion } from './utils/version';

/** The `hermex` command line, apart from `cli.ts` so the e2e tests can run it in-process. */
export function createProgram(): Command {
  const program = new Command()
    .name('hermex')
    .description('Analyze React component usage patterns in your codebase')
    .version(getVersion());

  registerScanCommand(program);
  registerComplyCommand(program);

  return program;
}
