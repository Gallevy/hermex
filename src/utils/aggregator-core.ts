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
  resolvePackageFromImportPath,
} from './package-distribution';
import type {
  DeclaredPackages,
  FunctionUsage,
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
}

/** Facts plus every verdict. Built once at the end of `runPipeline` (#84). */
export interface AggregatedReport extends AnalysisFacts {
  /** Every rule hit, `no-packages` and plugin findings included (#77). */
  ruleViolations: RuleViolation[];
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
  let totalImports = 0;
  let totalUsagePatterns = 0;
  const patternCountMap = new Map<string, number>();

  const availablePackages = new Set(Object.keys(versions));

  for (const report of reports) {
    totalImports += report.summary.totalImports;
    totalUsagePatterns += report.summary.totalUsagePatterns;

    // Files, counted separately from uses: a migration is done per file (#174).
    for (const packageName of collectImportedPackages(
      report,
      availablePackages,
    )) {
      const files = importingFiles.get(packageName);
      if (files) files.add(report.filePath);
      else importingFiles.set(packageName, new Set([report.filePath]));
    }

    const addComponent = (name: string, source: string, count: number) => {
      // Keyed by source and name: `Button` from two packages is two components.
      const key = `${source}::${name}`;
      const existing = componentUsageMap.get(key);
      if (existing) {
        existing.count += count;
        existing.files.add(report.filePath);
      } else {
        componentUsageMap.set(key, {
          name,
          source,
          count,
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
      addComponent(jsx.component, 'unknown', jsx.offsets.length);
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
    totalImports,
    totalComponents: componentUsageMap.size,
    totalUsagePatterns,
    patternCounts,
    componentUsage: componentUsageMap,
    topComponents,
    packageInventory,
    packageDistribution,
    versusResults,
  };
}
