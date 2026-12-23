import type { UsageReport } from '../analyzer/types';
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
 * What the run observed, before any rule judged it. Rules live in
 * `src/rules/run.ts`, not in aggregation (#84).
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

/** Facts plus every verdict. Built once at the end of `runPipeline` (#84). */
export interface AggregatedReport extends AnalysisFacts {
  /** Every rule hit, `no-packages` and plugin findings included (#77). */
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
  // Package name → the files importing it. Sets, so a file counts once per
  // package, and once per pooled versus side (#206).
  const importingFiles = new Map<string, Set<string>>();
  let totalImports = 0;
  let totalUsagePatterns = 0;
  const patternCountMap = new Map<string, number>();

  // A Set: `findComponentSource` probes it once per JSX element.
  const availablePackages = new Set(Object.keys(versions));

  for (const report of reports) {
    totalImports += report.summary.totalImports;
    totalUsagePatterns += report.summary.totalUsagePatterns;

    // The imported axis, counted separately because function-only packages
    // render nothing (#174).
    for (const packageName of collectImportedPackages(
      report,
      availablePackages,
    )) {
      const files = importingFiles.get(packageName);
      if (files) files.add(report.filePath);
      else importingFiles.set(packageName, new Set([report.filePath]));
    }

    for (const jsx of report.patterns.usage.jsx) {
      // Keyed by source and name: `Button` from two packages is two components.
      const source = findComponentSource(
        jsx.component,
        report,
        availablePackages,
      );
      // `jsx.component` is the local alias (`ArcCard`); resolve it to the
      // export name (`Card`) so aliases aggregate as one component. Default
      // imports have no export name and pass through.
      const aliasedImport = report.patterns.imports.aliased.find(
        (imp) => imp.local === jsx.component,
      );
      const canonicalName = aliasedImport
        ? aliasedImport.imported
        : jsx.component;
      const key = `${source}::${canonicalName}`;
      const existing = componentUsageMap.get(key);

      if (existing) {
        existing.count += jsx.count;
        existing.files.add(report.filePath);
      } else {
        componentUsageMap.set(key, {
          name: canonicalName,
          source,
          count: jsx.count,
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

  // The inventory, not `packageDistribution`: see `calculateVersusResults`.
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
