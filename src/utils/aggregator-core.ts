import type { UsageReport } from '../analyzer/types';
import type { ResolvedHermexConfig } from '../config/types';
import type { LockfileResolutionMap, MultiVersionMap } from '../lock-parser';
import type { RuleViolation } from '../rules/evaluator';
import type { PendingUpgradeEntry } from '../rules/no-outdated-packages';
import type {
  ComponentUsage,
  PackageDistribution,
} from './package-distribution';
import {
  calculatePackageDistribution,
  collectImportedPackages,
  resolvePackageFromImportPath,
} from './package-distribution';
import type {
  DeclaredPackages,
  FunctionUsage,
  PackageInventoryEntry,
} from './package-inventory';
import { buildPackageInventory, UNKNOWN_SOURCE } from './package-inventory';
import type { VersusResult } from './versus';
import { calculateVersusResults } from './versus';

/**
 * What the run observed, before any rule judged it. Rules live in
 * `src/rules/run.ts`, not in aggregation (#84).
 */
export interface AnalysisFacts {
  filesAnalyzed: number;
  componentUsage: Map<string, ComponentUsage>;
  topComponents: ComponentUsage[];
  /** The saved count, for a report whose components weren't saved. */
  externalComponents?: number;
  /** Every package known to this run, on all three axes — the list every rule and view below is derived from. */
  packageInventory: PackageInventoryEntry[];
  packageDistribution: PackageDistribution[];
  versusResults: VersusResult[];
}

/** What the run couldn't read, so a pass can't be mistaken for a check (#129). */
export interface RunCoverage {
  /** `includes` matched no files, so no source was checked (#272). */
  noFilesMatched: boolean;
  /** Files that matched `includes` but couldn't be parsed. */
  filesFailed: number;
  /** The lockfile exists but couldn't be parsed. */
  lockfileFailed: boolean;
  /** Registry lookups that failed. A 404 isn't one: the registry answered. */
  registryLookupsFailed: number;
  /** Packages the registry doesn't have (404). Never changes the verdict. */
  registryPackagesNotFound: number;
  /** Those of `registryLookupsFailed` that an `error` rule entry governs. */
  enforcedLookupsFailed: number;
}

/** Which repo, commit and config a report describes. */
export interface ReportOrigin {
  /** The root `package.json` name; absent when it has none. */
  packageName?: string;
  /** See `readCommit`; only looked up for JSON, the one place it is shown. */
  commit?: string;
  configHash: string;
}

/** Facts plus every verdict. Built once at the end of `runPipeline` (#84). */
export interface AggregatedReport extends AnalysisFacts {
  origin: ReportOrigin;
  /** Every rule hit, `no-packages` and plugin findings included (#77). */
  ruleViolations: RuleViolation[];
  /** Upgrades coming due, soonest first. Never part of the verdict (#232). */
  pendingUpgrades: PendingUpgradeEntry[];
  coverage: RunCoverage;
}

/** The names a file's imports are bound to: the alias where there is one. */
export function importedLocalNames(report: UsageReport): Set<string> {
  const {
    default: defaults,
    named,
    namespace,
    aliased,
  } = report.patterns.imports;
  return new Set([
    ...[...defaults, ...named, ...namespace].map((imp) => imp.name),
    ...aliased.map((imp) => imp.local),
  ]);
}

export function aggregateReports(
  reports: UsageReport[],
  versions: Record<string, string> = {},
  config?: ResolvedHermexConfig,
  multiVersions: MultiVersionMap = {},
  resolutions: LockfileResolutionMap = {},
  declaredPackages: DeclaredPackages = {},
): AnalysisFacts {
  const componentUsageMap = new Map<string, ComponentUsage>();
  // Package name → the files importing it. Sets, so a file counts once per
  // package, and once per pooled versus side (#206).
  const importingFiles = new Map<string, Set<string>>();
  const functionUsage = new Map<string, FunctionUsage>();

  const availablePackages = new Set(Object.keys(versions));

  for (const report of reports) {
    // Files, counted separately from uses: a migration is done per file (#174).
    for (const packageName of collectImportedPackages(
      report,
      availablePackages,
    )) {
      const files = importingFiles.get(packageName);
      if (files) files.add(report.filePath);
      else importingFiles.set(packageName, new Set([report.filePath]));
    }

    const addComponent = (
      name: string,
      source: string,
      renderCount: number,
    ) => {
      // Keyed by source and name: `Button` from two packages is two components.
      const key = `${source}::${name}`;
      const existing = componentUsageMap.get(key);
      if (existing) {
        existing.renderCount += renderCount;
        existing.files.add(report.filePath);
      } else {
        componentUsageMap.set(key, {
          name,
          source,
          renderCount,
          files: new Set([report.filePath]),
        });
      }
    };

    for (const use of report.uses) {
      const source = resolvePackageFromImportPath(
        use.source,
        availablePackages,
      );
      if (use.kind === 'render') {
        addComponent(use.component ?? '', source, use.offsets.length);
        continue;
      }
      const usage = functionUsage.get(source) ?? {
        callCount: 0,
        otherCount: 0,
      };
      if (use.kind === 'call') usage.callCount += use.offsets.length;
      else usage.otherCount += use.offsets.length;
      functionUsage.set(source, usage);
    }

    // Components with no import of their own, such as `const Fancy = Button`.
    const imported = importedLocalNames(report);
    for (const jsx of report.patterns.usage.jsx) {
      if (imported.has(jsx.component.split('.')[0])) continue;
      addComponent(jsx.component, UNKNOWN_SOURCE, jsx.offsets.length);
    }
  }

  const topComponents = Array.from(componentUsageMap.values()).sort(
    (a, b) => b.renderCount - a.renderCount,
  );

  const packageInventory = buildPackageInventory({
    versions,
    multiVersions,
    resolutions,
    declared: declaredPackages,
    componentUsage: componentUsageMap,
    functionUsage,
    importingFiles: new Map(
      Array.from(importingFiles, ([name, files]) => [name, files.size]),
    ),
    config,
  });

  const packageDistribution = calculatePackageDistribution(
    packageInventory,
    config,
  );

  // The inventory, not `packageDistribution`: see `calculateVersusResults`.
  const versusResults = calculateVersusResults(
    packageInventory,
    config?.versus ?? [],
    importingFiles,
  );

  return {
    filesAnalyzed: reports.length,
    componentUsage: componentUsageMap,
    topComponents,
    packageInventory,
    packageDistribution,
    versusResults,
  };
}
