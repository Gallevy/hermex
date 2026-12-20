import micromatch from 'micromatch';
import type { VersusConfig } from '../config/types';
import type { PackageInventoryEntry } from './package-inventory';

function toPercentage(count: number, total: number): number {
  return total > 0 ? (count / total) * 100 : 0;
}

/**
 * One package inside a pooled side: its own share of the side, so a reader
 * sees `@acme/*` vs `@new/ds` *and* how the old side splits across
 * `@acme/ui`, `@acme/core`, … (#206).
 *
 * No percentage on purpose. A file importing two members counts for both
 * here but once for the side, so member counts can sum to more than the
 * side's `count`, and a percentage would read as a split that adds to 100%
 * when it does not.
 */
export interface VersusMember {
  packageName: string;
  /** Files importing this package — its `importingFileCount`. */
  count: number;
  /** This package's JSX renders — its `usageCount`. */
  renderCount: number;
}

export interface VersusEntry {
  /**
   * The side's label. For a side configured as one exact name this is that
   * package's name, exactly as before #206. For a glob or a pooled array it
   * is the configured patterns, joined.
   */
  packageName: string;
  /**
   * Per-package breakdown of a pooled side — a glob or an array (#206) —
   * sorted by `count`, then name. Only the packages the side matched; absent
   * for a side that is one exact name, where it would only repeat the entry.
   */
  members?: VersusMember[];
  /**
   * How many scanned files import this package — `importingFileCount`, not
   * `usageCount`.
   *
   * Until #174 this read `usageCount`, which counts JSX component renders.
   * Every migration versus is actually used for is function-only — `moment` →
   * `date-fns`, `lodash` → `es-toolkit`, `redux` → `zustand` — and on that
   * axis both sides read 0, so a migration 80% finished rendered identically
   * to one never started. Component-library pairs were the only ones that
   * worked, which is exactly what the fixtures covered.
   *
   * Files also make the two sides commensurable, which renders alone never
   * were: one unit for every group, rather than a number that silently means
   * something different depending on how each package happens to be consumed.
   *
   * For a side that matches several packages (#206) this is the number of
   * *distinct* files importing any of them: a file importing both `@acme/ui`
   * and `@acme/core` depends on the old family once, so pooling a family must
   * not inflate its side.
   */
  count: number;
  percentage: number;
  /**
   * How many times this package's components are rendered — `usageCount`,
   * the number `count` used to be.
   *
   * Kept beside `count` rather than replaced by it, because the two measure
   * different things and a migration owner wants both. Files are progress:
   * 7 of 15 converted is about half done. Renders are effort: the same repo
   * can be half converted by file and still have most of the call sites left,
   * because the old library is used densely in the files nobody has touched.
   *
   * The *split* is driven by `count` alone and never by this, because this
   * axis is 0 for anything not rendered as a component — a group with a hook
   * or function library on one side would produce a confident percentage
   * measured one way on the left and another on the right (#174).
   *
   * Summed across a pooled side's packages, which cannot double count: every
   * render resolves to exactly one source package.
   */
  renderCount: number;
  /**
   * Whether hermex found this package in the repo at all — on any axis.
   *
   * `count: 0` conflates two answers that call for opposite reactions: a
   * package that is really here and nobody has imported yet (a migration at
   * 0%), and a package that is not here at all — misspelled in the config, or
   * excluded by `packages.ignore`. The lookup is an exact-name match, so both
   * land on 0 and the bar reports a confident number that means nothing
   * (#174). This separates them.
   */
  present: boolean;
}

export interface VersusResult {
  name: string;
  /** One label per side, in configured order — the same strings as `entries[].packageName`. */
  packages: string[];
  entries: VersusEntry[];
  totalCount: number;
}

/**
 * A side, normalized: an exact name or glob becomes a one-item list.
 */
function toPatterns(side: string | string[]): string[] {
  return typeof side === 'string' ? [side] : side;
}

function toLabel(patterns: string[]): string {
  return patterns.join(', ');
}

/**
 * Whether a side can stand for more than one package: an array, or a glob.
 * A glob that happens to match one package still gets its breakdown, since
 * its label does not say which package that was.
 */
function isPooled(patterns: string[]): boolean {
  return patterns.length > 1 || micromatch.scan(patterns[0]).isGlob;
}

function toMembers(matched: PackageInventoryEntry[]): VersusMember[] {
  return matched
    .map((p) => ({
      packageName: p.packageName,
      count: p.importingFileCount,
      renderCount: p.usageCount,
    }))
    .sort(
      (a, b) => b.count - a.count || a.packageName.localeCompare(b.packageName),
    );
}

/**
 * Distinct files importing any of `packages`. A single package reads its
 * inventory count directly — the union of one set is that set — so only a
 * pooled side needs the per-file sets.
 */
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
 * Each configured group's split across its sides.
 *
 * A side is an exact package name, a micromatch glob (`@acme/*`), or an array
 * of either pooled together, negations included (`['@acme/*', '!@acme/icons']`)
 * — so a migration away from a whole family of packages reads as one bar
 * against its replacement rather than as an N-way split (#206). Patterns are
 * matched against the inventory, so an exact name behaves exactly as it did
 * when this was a plain lookup.
 *
 * Reads the **inventory** rather than `packageDistribution`, which is the
 * packages-table view. Two reasons, and the second is a correctness one:
 *
 * - The inventory is the single list every consumer selects an axis from, and
 *   versus selects the imported one. Routing versus through the table's view
 *   is how it inherited that view's JSX-only axis to begin with (#174).
 * - `packageDistribution` drops purely transitive packages (`isOwnedByRepo`),
 *   and `isUsed` — the clause that keeps an undeclared package in — counts
 *   renders. So a package imported as a *function* without being declared is
 *   absent from the distribution while the repo demonstrably imports it, and
 *   versus would have reported the one thing it must never report: "not here"
 *   about something it just counted imports of.
 *
 * `packages.ignore` is the one filter versus does share with the table: an
 * ignored package is deliberately out of the reported surface, so it reads as
 * absent rather than silently rejoining it through this section — and a glob
 * does not match it either.
 *
 * @param importingFilesByPackage Package name → the scanned files importing
 *   it. Only consulted for a side that matches more than one package, to
 *   count each file once.
 */
export function calculateVersusResults(
  inventory: PackageInventoryEntry[],
  versusConfigs: VersusConfig[],
  importingFilesByPackage: ReadonlyMap<string, ReadonlySet<string>> = new Map(),
): VersusResult[] {
  const known = inventory.filter((p) => !p.ignored);
  const knownNames = known.map((p) => p.packageName);

  return versusConfigs.map((vc) => {
    const entries: VersusEntry[] = vc.packages.map((side) => {
      const patterns = toPatterns(side);
      const matchedSet = new Set(micromatch(knownNames, patterns));
      const matched = known.filter((p) => matchedSet.has(p.packageName));
      return {
        packageName: toLabel(patterns),
        ...(isPooled(patterns) ? { members: toMembers(matched) } : {}),
        count: countImportingFiles(matched, importingFilesByPackage),
        renderCount: matched.reduce((sum, p) => sum + p.usageCount, 0),
        percentage: 0,
        present: matched.length > 0,
      };
    });

    const totalCount = entries.reduce((sum, e) => sum + e.count, 0);

    for (const entry of entries) {
      entry.percentage = toPercentage(entry.count, totalCount);
    }

    entries.sort((a, b) => b.count - a.count);

    return {
      name: vc.name,
      packages: vc.packages.map((side) => toLabel(toPatterns(side))),
      entries,
      totalCount,
    };
  });
}
