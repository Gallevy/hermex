import micromatch from 'micromatch';
import type { ResolvedHermexConfig } from '../config/types';
import type { LockfileResolutionMap, MultiVersionMap } from '../lock-parser';

/** A `package.json` field that declares dependencies. */
export type DependencyBucket =
  | 'dependencies'
  | 'devDependencies'
  | 'peerDependencies'
  | 'optionalDependencies';

/** Package name → the manifest buckets that declare it. */
export type DeclaredPackages = Record<string, DependencyBucket[]>;

export interface ComponentUsage {
  name: string;
  source: string;
  renderCount: number;
  files: Set<string>;
}

/**
 * One package, with every axis hermex knows about it. A package can be
 * present on any combination of the three:
 *
 * - **declared** — listed in the root or a workspace `package.json` (`declaredIn`).
 * - **installed** — present in the lockfile, as a direct dependency
 *   (`rootVersion`) and/or as one or more resolved copies (`allVersions`).
 *   This is the `root` vs `tree` distinction the release-age rule's `scope` field already
 *   exposes to users.
 * - **used** — imported by scanned source. Measured on two axes:
 *   `importingFileCount` counts the files that import the package, and
 *   `usageCount` counts the places those files use it (#193).
 *
 * A transitive dependency is installed but neither declared nor used; a
 * build tool run via `npx` is declared and installed but not used; a phantom
 * dependency is used but neither declared nor installed.
 */
export interface PackageInventoryEntry {
  packageName: string;
  /** Manifest buckets declaring this package; empty when undeclared. */
  declaredIn: DependencyBucket[];
  /** Effective installed version — `rootVersion` when known, else the highest resolved copy. `null` when not installed. */
  version: string | null;
  /** The direct dependency's version, the root's own first; `null` when the package is purely transitive. */
  rootVersion: string | null;
  /** Every version the root and workspaces depend on directly, when they differ. */
  directVersions?: string[];
  /** Every resolved copy in the lockfile — the `tree` axis. */
  allVersions: string[];
  hasVersionConflict: boolean;
  /** Matches `packages.ignore`. Kept in the inventory rather than filtered out at construction so each consumer can decide — the packages table and forbid rules skip these, `require-packages` deliberately does not. */
  ignored: boolean;
  /**
   * How many times scanned source uses this package: `renderCount` +
   * `callCount` + `otherCount`. Unused and type-only imports count 0 (#193).
   */
  usageCount: number;
  /** JSX renders: `<Button />`, `<Ds.Button />`. */
  renderCount: number;
  /** `x()`, `new X()`, tagged templates and decorators. Hooks are calls. */
  callCount: number;
  /**
   * Every other use: `extends X`, `styled(X)`, `onClick={x}`, `Enum.Red`,
   * and loading the package with `import()`, `require()` or `export … from`.
   */
  otherCount: number;
  /** How many distinct components this package supplies. The names live in the aggregator's component list (#79). */
  componentCount: number;
  /**
   * How many scanned files import this package, once per file however many
   * specifiers it imports. Files are the unit a migration is done in (#174).
   * The full imported axis is #163.
   */
  importingFileCount: number;
}

/** A package's non-JSX uses; renders come from its components. */
export interface FunctionUsage {
  callCount: number;
  otherCount: number;
}

export interface BuildInventoryInput {
  /** Effective installed version per package, from the lockfile layer. */
  versions?: Record<string, string>;
  multiVersions?: MultiVersionMap;
  resolutions?: LockfileResolutionMap;
  /** Manifest declarations, from `collectDeclaredPackages`. */
  declared?: DeclaredPackages;
  /** Component usage keyed by `source::component`, from the aggregator. */
  componentUsage?: Map<string, ComponentUsage>;
  /** Package name → its calls and other uses, from the aggregator. */
  functionUsage?: ReadonlyMap<string, FunctionUsage>;
  /** Package name → how many scanned files import it, from the aggregator. */
  importingFiles?: ReadonlyMap<string, number>;
  config?: ResolvedHermexConfig;
}

/** The source of anything imported by a relative or absolute path. */
export const LOCAL_SOURCE = 'local';
/** The source of anything that matched no known package. */
export const UNKNOWN_SOURCE = 'unknown';

/** Whether a component's or use's `source` names a package. */
export function isPackageSource(source: string): boolean {
  return source !== LOCAL_SOURCE && source !== UNKNOWN_SOURCE;
}

/** Compiles the globs once: `micromatch.isMatch` re-parses them on every
 * call, and the inventory spans the whole lockfile. */
function createGlobMatcher(patterns: string[]): (name: string) => boolean {
  if (patterns.length === 0) return () => false;
  const matchers = patterns.map((pattern) => micromatch.matcher(pattern));
  return (name) => matchers.some((match) => match(name));
}

function getPackageVersion(
  packageName: string,
  versions: Record<string, string>,
): string | null {
  if (versions[packageName]) return versions[packageName];

  if (packageName.includes('/')) {
    const parts = packageName.split('/');
    if (packageName.startsWith('@') && parts.length > 2) {
      const basePackage = `${parts[0]}/${parts[1]}`;
      if (versions[basePackage]) return versions[basePackage];
    }
    if (!packageName.startsWith('@') && parts.length > 1) {
      if (versions[parts[0]]) return versions[parts[0]];
    }
  }

  return null;
}

// Like getPackageVersion, but the direct-dependency version only. `null`
// tells `scope: 'root'` the package was never a direct dependency.
function getRootVersion(
  packageName: string,
  resolutions: LockfileResolutionMap,
): string | null {
  if (resolutions[packageName]) return resolutions[packageName].rootVersion;

  if (packageName.includes('/')) {
    const parts = packageName.split('/');
    if (packageName.startsWith('@') && parts.length > 2) {
      const basePackage = `${parts[0]}/${parts[1]}`;
      if (resolutions[basePackage]) return resolutions[basePackage].rootVersion;
    }
    if (!packageName.startsWith('@') && parts.length > 1) {
      if (resolutions[parts[0]]) return resolutions[parts[0]].rootVersion;
    }
  }

  return null;
}

/**
 * The single list of packages every rule and view reads, so they differ
 * only in which axis they select, never in what they can see (#75).
 */
export function buildPackageInventory(
  input: BuildInventoryInput = {},
): PackageInventoryEntry[] {
  const {
    versions = {},
    multiVersions = {},
    resolutions = {},
    declared = {},
    componentUsage,
    functionUsage,
    importingFiles,
    config,
  } = input;

  const isIgnored = createGlobMatcher(config?.packages.ignore ?? []);

  // Fold component usage up to one record per package first — several
  // components can come from the same source.
  const usage = new Map<
    string,
    { renderCount: number; componentCount: number }
  >();
  for (const component of componentUsage?.values() ?? []) {
    if (!isPackageSource(component.source)) continue;

    const existing = usage.get(component.source);
    if (existing) {
      existing.renderCount += component.renderCount;
      existing.componentCount++;
    } else {
      usage.set(component.source, {
        renderCount: component.renderCount,
        componentCount: 1,
      });
    }
  }

  // Insertion order ranks the tail: the sort below is by `usageCount` alone,
  // so everything unused ties at 0. Imported packages come before the rest.
  const names = new Set<string>([
    ...usage.keys(),
    ...(importingFiles?.keys() ?? []),
    ...Object.keys(declared),
    ...Object.keys(versions),
    ...Object.keys(resolutions),
  ]);

  const entries: PackageInventoryEntry[] = [];
  for (const packageName of names) {
    const packageUsage = usage.get(packageName);
    const renderCount = packageUsage?.renderCount ?? 0;
    const { callCount = 0, otherCount = 0 } =
      functionUsage?.get(packageName) ?? {};
    const allVersions = multiVersions[packageName] ?? [];

    entries.push({
      packageName,
      declaredIn: declared[packageName] ?? [],
      version: getPackageVersion(packageName, versions),
      rootVersion: getRootVersion(packageName, resolutions),
      directVersions: resolutions[packageName]?.directVersions,
      allVersions,
      hasVersionConflict: allVersions.length > 1,
      ignored: isIgnored(packageName),
      usageCount: renderCount + callCount + otherCount,
      renderCount,
      callCount,
      otherCount,
      componentCount: packageUsage?.componentCount ?? 0,
      importingFileCount: importingFiles?.get(packageName) ?? 0,
    });
  }

  // Stable sort — equal usage keeps insertion order, so the usage-ranked
  // head is deterministic and the tail stays in discovery order.
  return entries.sort((a, b) => b.usageCount - a.usageCount);
}

/** Declared in the root or a workspace `package.json`, in any dependency bucket. */
export function isDeclared(entry: PackageInventoryEntry): boolean {
  return entry.declaredIn.length > 0;
}

/**
 * Used by scanned source in any way: rendered, called or otherwise
 * referenced. An import that is never used doesn't count.
 */
export function isUsed(entry: PackageInventoryEntry): boolean {
  return entry.usageCount > 0;
}

/**
 * Present in the lockfile. `root` counts only direct dependencies; `tree`
 * counts any resolved copy, including purely transitive ones — the same
 * axis the release-age rule's `scope` field exposes.
 */
export function isInstalled(
  entry: PackageInventoryEntry,
  scope: 'root' | 'tree' = 'tree',
): boolean {
  if (scope === 'root') return entry.rootVersion !== null;
  return entry.version !== null || entry.allVersions.length > 0;
}

/**
 * Packages this repo can add or remove: declared in `package.json`, a direct
 * dependency in the lockfile, or used (a phantom dependency is still the
 * repo's to remove). Excludes purely transitive and ignored packages.
 */
export function isOwnedByRepo(entry: PackageInventoryEntry): boolean {
  return (
    !entry.ignored &&
    (isDeclared(entry) || isInstalled(entry, 'root') || isUsed(entry))
  );
}
