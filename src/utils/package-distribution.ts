import type { UsageReport } from '../analyzer/types';
import type { PackageReleases } from '../npm-registry/types';
import type { ResolvedHermexConfig } from '../config/types';
import { resolveReleaseAgeRule } from '../config/overrides';
import type {
  DependencyBucket,
  PackageInventoryEntry,
} from './package-inventory';
import { isInstalled, isOwnedByRepo } from './package-inventory';

export type { ComponentUsage } from './package-inventory';

export interface PackageDistribution {
  packageName: string;
  version: string | null;
  /**
   * The `package.json` buckets declaring this package; empty when the repo
   * imports it without declaring it (a phantom dependency) or the lockfile
   * alone records it as a direct dependency.
   */
  declaredIn: DependencyBucket[];
  componentCount: number;
  usageCount: number;
  /** How many scanned files import this package (#174). */
  importingFileCount: number;
  /** Share of total measured component usage. 0 for a package that is never rendered as a component — which includes every package used only as a function. */
  percentage: number;
  hasVersionConflict: boolean;
  allVersions: string[];
  /**
   * The direct dependency's resolved version, or `null` when the package is
   * purely transitive, which makes `scope: 'root'` skip it. `undefined`
   * means unknown and is treated as root.
   */
  rootVersion?: string | null;
  /**
   * npm's deprecation notice for the installed version, else the package's.
   * Recorded whenever the registry is consulted, whichever rule asked (#107).
   * Set by `enrichFromRegistry`; judged by `no-deprecated-packages`.
   */
  deprecated?: string;
  /**
   * Registry release facts: every resolved copy and what was published after
   * it. Policy-free; verdicts live on violations (#189). Absent when no
   * registry-backed rule ran.
   */
  releases?: PackageReleases;
}

/**
 * The package name an import path belongs to: its first segment, or first
 * two when scoped. Reading it off the path turns resolution into one hash
 * lookup instead of a prefix scan of the lockfile.
 */
function packageNameFromImportPath(importPath: string): string | null {
  if (importPath.length === 0) return null;

  const firstSlash = importPath.indexOf('/');
  // Bare specifier, or a lone `@scope`, which then misses the package set.
  if (firstSlash === -1) return importPath;

  if (importPath.charCodeAt(0) === 64 /* @ */) {
    const secondSlash = importPath.indexOf('/', firstSlash + 1);
    // `@scope/name` exactly; there is no subpath to trim.
    return secondSlash === -1 ? importPath : importPath.slice(0, secondSlash);
  }

  return importPath.slice(0, firstSlash);
}

/**
 * Sources that name no package at all — a relative import, or one that
 * resolved against no known package name.
 */
const LOCAL_SOURCE = 'local';
const UNKNOWN_SOURCE = 'unknown';

export function resolvePackageFromImportPath(
  importPath: string,
  availablePackages: ReadonlySet<string>,
): string {
  if (importPath.startsWith('.') || importPath.startsWith('/')) {
    return LOCAL_SOURCE;
  }

  const packageName = packageNameFromImportPath(importPath);
  if (packageName !== null && availablePackages.has(packageName)) {
    return packageName;
  }

  return UNKNOWN_SOURCE;
}

/**
 * The packages one file imports, deduplicated. Counts static imports,
 * `React.lazy` and dynamic `import()`. Skips `aliased`, which repeats
 * entries already in `named`. Only packages the lockfile knows resolve, so
 * this never adds a package to the inventory.
 */
export function collectImportedPackages(
  report: UsageReport,
  availablePackages: ReadonlySet<string>,
): Set<string> {
  const imported = new Set<string>();

  const add = (source: string): void => {
    const resolved = resolvePackageFromImportPath(source, availablePackages);
    if (resolved === LOCAL_SOURCE || resolved === UNKNOWN_SOURCE) return;
    imported.add(resolved);
  };

  for (const imp of report.patterns.imports.default) add(imp.source);
  for (const imp of report.patterns.imports.named) add(imp.source);
  for (const imp of report.patterns.imports.namespace) add(imp.source);
  for (const imp of report.patterns.advanced.lazy) add(imp.source);
  for (const imp of report.patterns.advanced.dynamic) add(imp.source);

  return imported;
}

export function findComponentSource(
  componentName: string,
  report: UsageReport,
  availablePackages: ReadonlySet<string>,
): string {
  const namedImport = report.patterns.imports.named.find(
    (imp) => imp.name === componentName,
  );
  if (namedImport)
    return resolvePackageFromImportPath(namedImport.source, availablePackages);

  const defaultImport = report.patterns.imports.default.find(
    (imp) => imp.name === componentName,
  );
  if (defaultImport)
    return resolvePackageFromImportPath(
      defaultImport.source,
      availablePackages,
    );

  const aliasedImport = report.patterns.imports.aliased.find(
    (imp) => imp.local === componentName,
  );
  if (aliasedImport)
    return resolvePackageFromImportPath(
      aliasedImport.source,
      availablePackages,
    );

  return 'unknown';
}

/** The package a rendered component comes from, and its export name there. */
export function resolveRender(
  component: string,
  report: UsageReport,
  availablePackages: ReadonlySet<string>,
): { source: string; name: string } {
  // `component` is the local alias (`ArcCard`); resolve it to the export name
  // (`Card`) so aliases aggregate as one component. Default imports have no
  // export name and pass through.
  const aliased = report.patterns.imports.aliased.find(
    (imp) => imp.local === component,
  );
  return {
    source: findComponentSource(component, report, availablePackages),
    name: aliased ? aliased.imported : component,
  };
}

/**
 * The packages table and JSON `packages[]`: the packages this repo owns
 * (`isOwnedByRepo`), whether rendered, imported or only declared (#78).
 *
 * Purely transitive packages stay out, except one whose governing
 * `no-outdated-packages` entry is `error` with `scope: 'tree'`: dropping it
 * would exempt a package the author made mandatory. Under `scope: 'root'` a
 * transitive package can't fail `comply`, so pulling it in would only add a
 * registry lookup, which on `['**']` means the whole lockfile (#219).
 *
 * Release-age enrichment looks up every package here that is installed (#171).
 */
export function calculatePackageDistribution(
  inventory: PackageInventoryEntry[],
  config?: ResolvedHermexConfig,
): PackageDistribution[] {
  const releaseAgeRules = config?.rules['no-outdated-packages'] ?? [];
  const enforcesUnownedPackages = releaseAgeRules.some(
    (r) => r.severity === 'error' && r.scope === 'tree',
  );

  const distribution = inventory
    .filter((entry) => {
      if (entry.ignored) return false;
      if (isOwnedByRepo(entry)) return true;
      // Transitive, but explicitly made mandatory. Needs an installed version
      // to have a release date to check.
      if (!enforcesUnownedPackages || !isInstalled(entry)) return false;
      const governing = resolveReleaseAgeRule(
        entry.packageName,
        releaseAgeRules,
      );
      return governing.severity === 'error' && governing.scope === 'tree';
    })
    .map((entry) => ({
      packageName: entry.packageName,
      version: entry.version,
      rootVersion: entry.rootVersion,
      declaredIn: entry.declaredIn,
      componentCount: entry.componentCount,
      usageCount: entry.usageCount,
      importingFileCount: entry.importingFileCount,
      percentage: 0,
      hasVersionConflict: entry.hasVersionConflict,
      allVersions: entry.allVersions,
    }));

  const totalExternalUsage = distribution.reduce(
    (sum, pkg) => sum + pkg.usageCount,
    0,
  );

  for (const pkg of distribution) {
    pkg.percentage =
      totalExternalUsage > 0 ? (pkg.usageCount / totalExternalUsage) * 100 : 0;
  }

  // Don't rely on the inventory's order. The sort is stable, so the
  // zero-usage tail keeps discovery order.
  return distribution.sort((a, b) => b.usageCount - a.usageCount);
}
