import type { UsageReport } from '../swc-parser';
import type { ResolvedHermexConfig } from '../config/types';
import type { LockfileResolutionMap, MultiVersionMap } from '../lock-parser';
import type { RuleViolation } from '../rules/evaluator';
import type {
  ComponentUsage,
  PackageDistribution,
} from './package-distribution';
import {
  calculatePackageDistribution,
  collectImportedPackages,
  findComponentSource,
} from './package-distribution';
import type {
  DeclaredPackages,
  PackageInventoryEntry,
} from './package-inventory';
import { buildPackageInventory } from './package-inventory';
import type { PatternCount } from './pattern-counter';
import { countPatterns, getPatternDisplayName } from './pattern-counter';
import type { VersusResult } from './versus';
import { calculateVersusResults } from './versus';

/**
 * What the run observed, before any rule has judged it. `aggregateReports`
 * returns this and nothing more: the package inventory is a *fact*, and the
 * rules that read it belong to the rule layer (`src/rules/run.ts`), not to
 * aggregation (#84).
 */
export interface AnalysisFacts {
  filesAnalyzed: number;
  totalImports: number;
  totalComponents: number;
  totalUsagePatterns: number;
  patternCounts: PatternCount[];
  componentUsage: Map<string, ComponentUsage>;
  topComponents: ComponentUsage[];
  /** Every package known to this run, on all three axes — the list every rule and view below is derived from. */
  packageInventory: PackageInventoryEntry[];
  packageDistribution: PackageDistribution[];
  versusResults: VersusResult[];
  reports: UsageReport[];
}

/**
 * Facts plus every verdict reached about them. Constructed exactly once, at
 * the end of `runPipeline`, and never reassigned after (#84).
 */
export interface AggregatedReport extends AnalysisFacts {
  /** Every rule hit, `no-packages` and plugin findings included (#77) — one list, no second field to remember to read. */
  ruleViolations: RuleViolation[];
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
  // Package name → the scanned files importing it. A set per package, so a
  // file pulling in five date-fns helpers counts once, and so a versus side
  // pooling several packages can count a file importing two of them once
  // too (#206). The inventory only needs the sizes.
  const importingFiles = new Map<string, Set<string>>();
  let totalImports = 0;
  let totalUsagePatterns = 0;
  const patternCountMap = new Map<string, number>();

  // A Set, not the key array: `findComponentSource` runs once per JSX
  // element and resolves with a single hash probe against it.
  const availablePackages = new Set(Object.keys(versions));

  for (const report of reports) {
    totalImports += report.summary.totalImports;
    totalUsagePatterns += report.summary.totalUsagePatterns;

    // The imported axis, counted alongside the rendered one below rather than
    // derived from it: the two answer different questions, and for a package
    // consumed as a function or a hook only this one has an answer (#174).
    for (const packageName of collectImportedPackages(
      report,
      availablePackages,
    )) {
      const files = importingFiles.get(packageName);
      if (files) files.add(report.filePath);
      else importingFiles.set(packageName, new Set([report.filePath]));
    }

    for (const jsx of report.patterns.usage.jsx) {
      // Keyed by (source, name), not name alone — the same component name
      // (e.g. `Button`) can be imported from two different packages across
      // a repo, and a name-only key would collapse them into one entry,
      // silently attributing every usage to whichever source was seen
      // first.
      const source = findComponentSource(
        jsx.component,
        report,
        availablePackages,
      );
      // For a named/aliased import, `jsx.component` is the local JSX
      // identifier (e.g. `ArcCard`), not the package's actual export name
      // (e.g. `Card`) — resolve back to the canonical export so the same
      // export used under different local aliases aggregates as one
      // component instead of fragmenting into several. Default imports have
      // no canonical export name (the module path is the real identity), so
      // they never have an `aliased` entry and pass through unchanged.
      const aliasedImport = report.patterns.imports.aliased.find(
        (imp) => imp.local === jsx.component,
      );
      const canonicalName = aliasedImport
        ? aliasedImport.imported
        : jsx.component;
      const key = `${source}::${canonicalName}`;
      const existing = componentUsageMap.get(key);

      if (existing) {
        existing.count++;
        existing.files.add(report.filePath);
      } else {
        componentUsageMap.set(key, {
          name: canonicalName,
          source,
          count: 1,
          files: new Set([report.filePath]),
        });
      }
    }

    countPatterns(report, patternCountMap);
  }

  const topComponents = Array.from(componentUsageMap.values()).sort(
    (a, b) => b.count - a.count,
  );

  const patternCounts = Array.from(patternCountMap.entries())
    .map(([type, count]) => ({
      patternType: type,
      displayName: getPatternDisplayName(type),
      count,
    }))
    .sort((a, b) => b.count - a.count);

  // Built once, here: every package rule and every reported view below
  // reads this same list, differing only in which axis it selects.
  const packageInventory = buildPackageInventory({
    versions,
    multiVersions,
    resolutions,
    declared: declaredPackages,
    componentUsage: componentUsageMap,
    importingFiles: new Map(
      Array.from(importingFiles, ([name, files]) => [name, files.size]),
    ),
    config,
  });

  const packageDistribution = calculatePackageDistribution(
    packageInventory,
    config,
  );

  // The inventory, not `packageDistribution`: versus selects the imported
  // axis, and the distribution is the packages-table view — see
  // `calculateVersusResults` for why routing through it is wrong (#174).
  const versusResults = calculateVersusResults(
    packageInventory,
    config?.versus ?? [],
    importingFiles,
  );

  return {
    filesAnalyzed: reports.length,
    totalImports,
    totalComponents: componentUsageMap.size,
    totalUsagePatterns,
    patternCounts,
    componentUsage: componentUsageMap,
    topComponents,
    packageInventory,
    packageDistribution,
    versusResults,
    reports,
  };
}
