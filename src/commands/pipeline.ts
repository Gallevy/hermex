import type { Ora } from 'ora';
import chalk from 'chalk';
import { parseFile } from '../oxc-parser';
import type { UsageReport, ParseError } from '../analyzer/types';
import { aggregateReports } from '../utils/aggregator';
import type { AggregatedReport, AnalysisFacts } from '../utils/aggregator';
import { printErrors } from '../utils/print-errors';
import { sortViolationsBySeverity } from '../utils/severity-format';
import { writeUsageTrace } from '../utils/usage-trace';
import { readCommit } from '../utils/git-commit';
import { findFiles } from '../utils/file-utils';
import { findAndParseLockfile } from '../lock-parser';
import { collectDeclaredPackages, readPackageJson } from '../rules/shared';
import type { RuleViolation } from '../rules/shared';
import { runRules } from '../rules/run';
import { hashConfig } from '../config/config-hash';
import { applyOverrides } from '../config/overrides';
import { runPlugins } from '../plugins';
import type { HermexConfig, ResolvedHermexConfig } from '../config/types';

const DECLARATION_FILE_RE = /\.d\.(ts|mts|cts)$/;

function isDeclarationFile(filePath: string): boolean {
  return DECLARATION_FILE_RE.test(filePath);
}

/**
 * The report, plus the resolved config: the Packages table recomputes each
 * row's recommendation from the governing entry, which only the resolved
 * config has, with `overrides[]` applied (#189).
 */
export interface PipelineResult {
  aggregated: AggregatedReport;
  resolvedConfig: ResolvedHermexConfig;
}

/**
 * Runs the shared parse → aggregate → rules → registry pipeline used by
 * both `scan` and `comply`. Throws on unexpected errors. Finding no files
 * isn't one: rules about packages and the repo don't need source files (#272).
 */
export async function runPipeline(
  config: HermexConfig,
  spinner: Ora,
  isJson: boolean,
): Promise<PipelineResult> {
  // Git runs while the files are analyzed, so it costs almost no time.
  const commitLookup = isJson ? readCommit(process.cwd()) : undefined;

  // Overrides resolve against the repo being analyzed (cwd), not the config
  // file's location, which `--config` can point elsewhere.
  const resolvedConfig = applyOverrides(config, process.cwd());

  const lockfileResult = findAndParseLockfile(process.cwd());
  const declaredPackages = collectDeclaredPackages(process.cwd());

  spinner.succeed(
    chalk.blue(
      `Found ${lockfileResult.lockfileType} lockfile (supports: ${lockfileResult.supportedVersions.join(', ')}) - ${Object.keys(lockfileResult.versions).length} packages`,
    ),
  );

  if (spinner.isEnabled) spinner.start('Finding files...');
  const discovered = await findFiles(
    resolvedConfig.includes,
    resolvedConfig.excludes,
  );
  const files = discovered.filter((f) => !isDeclarationFile(f));

  if (files.length === 0) {
    spinner.fail(
      chalk.red(
        `No files found matching includes: ${resolvedConfig.includes.join(', ')}`,
      ),
    );
  } else {
    spinner.succeed(chalk.green(`Found ${files.length} files`));
    if (spinner.isEnabled) spinner.start('Analyzing files...');
  }

  const reports: UsageReport[] = [];
  const parseErrors: ParseError[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (spinner.isEnabled)
      spinner.text = `Analyzing files... (${i + 1}/${files.length})`;

    try {
      const report = parseFile(file);
      if (report) {
        reports.push(report);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      parseErrors.push({ file, message });
    }
  }

  if (files.length > 0) {
    spinner.succeed(
      chalk.green(
        `Analysis complete! Analyzed ${reports.length}/${files.length} files`,
      ),
    );
  }

  printErrors(parseErrors, isJson);

  const analysis = aggregateReports(
    reports,
    lockfileResult.versions,
    resolvedConfig,
    lockfileResult.multiVersions,
    lockfileResult.resolutions,
    declaredPackages,
  );

  const tracePath = process.env['HERMEX_FIXTURE_USAGE_TRACE'];
  if (tracePath) writeUsageTrace(tracePath, reports, lockfileResult.versions);

  // The rule layer reports progress through callbacks, so the spinner stays
  // here (#84).
  const {
    violations,
    pendingUpgrades,
    packages,
    notFound,
    lookupsFailed,
    enforcedLookupsFailed,
  } = await runRules({
    repoPath: process.cwd(),
    config: resolvedConfig,
    files,
    inventory: analysis.packageInventory,
    packages: analysis.packageDistribution,
    events: {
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
    },
  });

  const facts: AnalysisFacts = { ...analysis, packageDistribution: packages };

  const pluginViolations = await runPluginPhase(
    resolvedConfig,
    facts,
    violations,
    files,
    spinner,
    isJson,
  );

  const packageName = readPackageJson(process.cwd())?.name;
  const commit = await commitLookup;

  // Built once and never mutated, so no caller sees a partial violation list
  // (#84). Sorted once here (#147), with plugin findings included, so they
  // interleave by severity.
  return {
    aggregated: {
      ...facts,
      origin: {
        ...(typeof packageName === 'string' && packageName !== ''
          ? { packageName }
          : {}),
        ...(commit ? { commit } : {}),
        configHash: hashConfig(config),
      },
      ruleViolations: sortViolationsBySeverity([
        ...violations,
        ...pluginViolations,
      ]),
      pendingUpgrades,
      coverage: {
        noFilesMatched: files.length === 0,
        filesFailed: parseErrors.length,
        lockfileFailed: lockfileResult.parseFailed,
        registryLookupsFailed: lookupsFailed,
        registryPackagesNotFound: notFound,
        enforcedLookupsFailed,
      },
    },
    resolvedConfig,
  };
}

/**
 * Plugins run after everything hermex computes and before rendering, so they
 * see the whole picture and their findings reach the verdict (#102). A no-op
 * when none are configured.
 */
async function runPluginPhase(
  resolvedConfig: ResolvedHermexConfig,
  facts: AnalysisFacts,
  violations: RuleViolation[],
  files: string[],
  spinner: Ora,
  isJson: boolean,
): Promise<RuleViolation[]> {
  if (resolvedConfig.plugins.length === 0) return [];

  if (spinner.isEnabled) spinner.start('Running plugins...');

  const pluginViolations = await runPlugins({
    plugins: resolvedConfig.plugins,
    facts,
    violations,
    config: resolvedConfig,
    cwd: process.cwd(),
    files,
    quiet: isJson,
  });

  // Name the third-party code that just ran. hermex doesn't sandbox plugins
  // (the config is already arbitrary code), so it makes them visible (#102).
  spinner.succeed(
    chalk.blue(
      `Ran ${resolvedConfig.plugins.length} plugin(s): ${resolvedConfig.plugins.map((p) => p.name).join(', ')}` +
        (pluginViolations.length > 0
          ? chalk.gray(` — ${pluginViolations.length} finding(s)`)
          : ''),
    ),
  );

  return pluginViolations;
}
