import micromatch from 'micromatch';
import type { VersusConfig } from '../config/types';
import type { PackageInventoryEntry } from './package-inventory';

function toPercentage(count: number, total: number): number {
  return total > 0 ? (count / total) * 100 : 0;
}

/**
 * One package inside a pooled side and its own share, so the breakdown of
 * `@acme/*` is visible (#206). No percentage: a file importing two members
 * counts for both, so member counts can sum to more than the side's `importingFileCount`.
 */
export interface VersusMember {
  packageName: string;
  /** Files importing this package, as on its `packages[]` row. */
  importingFileCount: number;
  /** This package's `usageCount`: `renderCount` + `callCount` + `otherCount`. */
  usageCount: number;
  renderCount: number;
  callCount: number;
  otherCount: number;
}

export interface VersusEntry {
  /**
   * The package name for a one-name side, otherwise the configured patterns,
   * joined. Not affected by `name`.
   */
  packageName: string;
  /** The side's configured name (#274). Absent when the config gives none. */
  name?: string;
  /**
   * Per-package breakdown of a glob, array or named side, sorted by `importingFileCount`,
   * then package name. Absent for a side that is one plain package name, where
   * it would repeat the entry.
   */
  members?: VersusMember[];
  /**
   * How many scanned files import this side. Files, not uses: a migration is
   * done one file at a time (#174). For a pooled side,
   * distinct files importing any member, so pooling a family doesn't inflate it.
   */
  importingFileCount: number;
  percentage: number;
  /**
   * How many times this side is used: `renderCount` + `callCount` +
   * `otherCount`. Files measure progress, uses measure the effort left, so
   * both are reported. The split uses `importingFileCount` only.
   */
  usageCount: number;
  /** JSX renders of this side's components. */
  renderCount: number;
  /** Function and hook calls, `new`, tagged templates and decorators. */
  callCount: number;
  /** Every other use, such as `extends X`, `fn(X)` or `import()`. */
  otherCount: number;
  /**
   * Whether the package is in the repo at all. Separates "nobody imports it
   * yet" from "not here" (a typo, or `packages.ignore`), which both read as
   * `importingFileCount: 0`.
   */
  present: boolean;
}

export interface VersusResult {
  name: string;
  /** One string per side, in configured order — the same strings as `entries[].packageName`. */
  packages: string[];
  entries: VersusEntry[];
  /** The sum of the sides' `importingFileCount`, which percentages are a share of. */
  totalImportingFileCount: number;
}

type VersusSide = VersusConfig['packages'][number];

/**
 * A side, normalized: an exact name or glob becomes a one-item list.
 */
function toSide(side: VersusSide): { name?: string; patterns: string[] } {
  if (typeof side === 'string') return { patterns: [side] };
  if (Array.isArray(side)) return { patterns: side };
  return { name: side.name, patterns: side.packages };
}

function toLabel(patterns: string[]): string {
  return patterns.join(', ');
}

/**
 * Whether a side can stand for more than one package: an array, or a glob.
 * A glob matching one package still gets a breakdown, since its label
 * doesn't name the package.
 */
function isPooled(patterns: string[]): boolean {
  return patterns.length > 1 || micromatch.scan(patterns[0]).isGlob;
}

function sumUsage(packages: PackageInventoryEntry[]) {
  const sum = (
    field: 'usageCount' | 'renderCount' | 'callCount' | 'otherCount',
  ) => packages.reduce((total, p) => total + p[field], 0);
  return {
    usageCount: sum('usageCount'),
    renderCount: sum('renderCount'),
    callCount: sum('callCount'),
    otherCount: sum('otherCount'),
  };
}

function toMembers(matched: PackageInventoryEntry[]): VersusMember[] {
  return matched
    .map((p) => ({
      packageName: p.packageName,
      importingFileCount: p.importingFileCount,
      ...sumUsage([p]),
    }))
    .sort(
      (a, b) =>
        b.importingFileCount - a.importingFileCount ||
        a.packageName.localeCompare(b.packageName),
    );
}

/** Distinct files importing any of `packages`. */
function countImportingFiles(
  packages: PackageInventoryEntry[],
  importingFilesByPackage: ReadonlyMap<string, ReadonlySet<string>>,
): number {
  if (packages.length === 1) return packages[0].importingFileCount;
  const files = new Set<string>();
  for (const pkg of packages) {
    for (const file of importingFilesByPackage.get(pkg.packageName) ?? []) {
      files.add(file);
    }
  }
  return files.size;
}

/**
 * Each configured group's split across its sides. A side is a package name,
 * a micromatch glob, or an array of either pooled together, negations
 * included (`['@acme/*', '!@acme/icons']`) (#206), or such an array with a
 * name (`{ name, packages }`) (#274).
 *
 * Reads the inventory, not `packageDistribution`: that view drops an
 * undeclared package that is imported but never used, which versus would then
 * report as absent while counting its imports. Ignored packages read as
 * absent and globs don't match them.
 *
 * @param importingFilesByPackage Package name → the scanned files importing
 *   it. Used only to count each file once on a pooled side.
 */
export function calculateVersusResults(
  inventory: PackageInventoryEntry[],
  versusConfigs: VersusConfig[],
  importingFilesByPackage: ReadonlyMap<string, ReadonlySet<string>> = new Map(),
): VersusResult[] {
  const known = inventory.filter((p) => !p.ignored);
  const knownNames = known.map((p) => p.packageName);

  return versusConfigs.map((vc) => {
    const sides = vc.packages.map(toSide);
    const entries: VersusEntry[] = sides.map(({ name, patterns }) => {
      const matchedSet = new Set(micromatch(knownNames, patterns));
      const matched = known.filter((p) => matchedSet.has(p.packageName));
      return {
        packageName: toLabel(patterns),
        ...(name === undefined ? {} : { name }),
        // A name hides which package is behind it, so even a one-package side
        // gets the breakdown.
        ...(name !== undefined || isPooled(patterns)
          ? { members: toMembers(matched) }
          : {}),
        importingFileCount: countImportingFiles(
          matched,
          importingFilesByPackage,
        ),
        ...sumUsage(matched),
        percentage: 0,
        present: matched.length > 0,
      };
    });

    const totalImportingFileCount = entries.reduce(
      (sum, e) => sum + e.importingFileCount,
      0,
    );

    for (const entry of entries) {
      entry.percentage = toPercentage(
        entry.importingFileCount,
        totalImportingFileCount,
      );
    }

    entries.sort((a, b) => b.importingFileCount - a.importingFileCount);

    return {
      name: vc.name,
      packages: sides.map(({ patterns }) => toLabel(patterns)),
      entries,
      totalImportingFileCount,
    };
  });
}
