import type { Ora } from 'ora';
import chalk from 'chalk';
import type { RuleRunEvents } from '../rules/run';

/** Shows the registry phase on the spinner. */
export function registryProgress(spinner: Ora): RuleRunEvents {
  return {
    onRegistryStart: ({ forReleaseAge }) => {
      if (spinner.isEnabled)
        spinner.start(
          forReleaseAge
            ? 'Fetching release age from registry...'
            : 'Checking the registry for deprecated packages...',
        );
    },
    onRegistryFinish: ({ forReleaseAge, notFound, lookupsFailed }) => {
      const notes = [
        ...(notFound > 0 ? [`${notFound} not found in the registry`] : []),
        ...(lookupsFailed > 0
          ? [`${lookupsFailed} lookup${lookupsFailed > 1 ? 's' : ''} failed`]
          : []),
      ];
      spinner.succeed(
        chalk.blue(
          `${forReleaseAge ? 'Release age fetched' : 'Registry checked'}${notes.length > 0 ? chalk.gray(` (${notes.join(', ')})`) : ''}`,
        ),
      );
    },
  };
}
