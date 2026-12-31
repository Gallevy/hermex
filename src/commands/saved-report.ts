import { readFileSync } from 'node:fs';
import chalk from 'chalk';
import type { Ora } from 'ora';
import type { HermexScanResult } from '../index';
import { hashConfig } from '../config/config-hash';
import { applyOverridesByName } from '../config/overrides';
import type { HermexConfig } from '../config/types';
import { keepSavedViolations } from '../rules/reruns';
import { runLiveRules } from '../rules/run';
import { sortViolationsBySeverity } from '../utils/severity-format';
import { getVersion } from '../utils/version';
import type { PipelineResult } from './pipeline';
import { registryProgress } from './registry-progress';

type SavedReport = HermexScanResult &
  Required<Pick<HermexScanResult, 'packages'>>;

/**
 * Reads a `--format json` report. Throws when its results can't stand in for a
 * scan made now: most are reused as they are, so a mismatch would otherwise
 * show old answers without a word.
 */
export function readSavedReport(
  file: string,
  config: HermexConfig,
): SavedReport {
  const fail = (reason: string) =>
    new Error(`${file} ${reason}. Scan the repo again.`);

  let report: Partial<HermexScanResult> | null;
  try {
    report = JSON.parse(readFileSync(file, 'utf8')) as typeof report;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read the saved report ${file}: ${message}`);
  }

  if (!report?.version || !report.summary || !report.ruleViolations) {
    throw fail('is not a hermex JSON report');
  }
  if (report.version !== getVersion()) {
    throw fail(
      `was written by hermex ${report.version}, and this is ${getVersion()}`,
    );
  }
  if (report.configHash !== hashConfig(config)) {
    throw fail('was made with a different config');
  }
  // `packages` is what the live rules read. The others matter only if shown.
  for (const section of ['packages', 'components', 'versus'] as const) {
    const needed = section === 'packages' || config.output[section];
    if (needed && !report[section]) {
      throw fail(
        `has no \`${section}\`, because it was made with \`output.${section}: false\``,
      );
    }
  }
  return report as SavedReport;
}

/**
 * The pipeline without the repo: what the scan found comes from a saved
 * report, and only the rules that can change without a commit run again.
 */
export async function runFromSavedReport(
  config: HermexConfig,
  file: string,
  spinner: Ora,
): Promise<PipelineResult> {
  const report = readSavedReport(file, config);
  const { packageName, commit, configHash, summary } = report;
  const resolvedConfig = applyOverridesByName(config, packageName);

  spinner.succeed(
    chalk.blue(
      `Read ${file}: ${packageName ?? 'unnamed repo'}${commit ? ` at ${commit.slice(0, 7)}` : ''}`,
    ),
  );

  // Dropped before the lookup, so a failed one can't leave old data in place.
  const packages = report.packages.map(
    ({ releases: _releases, deprecated: _deprecated, ...pkg }) => pkg,
  );
  const live = await runLiveRules(
    packages,
    resolvedConfig,
    registryProgress(spinner),
  );
  const saved = keepSavedViolations(report.ruleViolations);

  return {
    aggregated: {
      origin: { packageName, commit, configHash },
      filesAnalyzed: summary.filesAnalyzed,
      externalComponents: summary.externalComponents,
      componentUsage: new Map(),
      topComponents: (report.components ?? []).map((component) => ({
        ...component,
        files: new Set(component.files),
      })),
      packageInventory: [],
      packageDistribution: live.packages,
      versusResults: report.versus ?? [],
      // The order a full run builds them in, which decides ties.
      ruleViolations: sortViolationsBySeverity([
        ...saved.core,
        ...live.violations,
        ...saved.plugin,
      ]),
      pendingUpgrades: live.pendingUpgrades,
      coverage: {
        noFilesMatched: summary.filesAnalyzed + summary.filesFailed === 0,
        filesFailed: summary.filesFailed,
        lockfileFailed: summary.lockfileFailed,
        registryLookupsFailed: live.lookupsFailed,
        registryPackagesNotFound: live.notFound,
        enforcedLookupsFailed: live.enforcedLookupsFailed,
      },
    },
    resolvedConfig,
  };
}
