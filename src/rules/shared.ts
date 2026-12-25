import { globSync } from 'glob';
import { load } from 'js-yaml';
import fs from 'fs';
import path from 'path';
import type {
  DeclaredPackages,
  DependencyBucket,
} from '../utils/package-inventory';
import type { OverdueTier, SemverBump } from '../npm-registry/types';
// Type-only: `RuleViolation` includes `PluginViolation` while
// `PluginInventoryView` exposes `RuleViolation`. The cycle is legal for
// types and erased at runtime.
import type { PluginViolation } from '../plugins/types';

interface BaseViolation<T extends string> {
  ruleId: T;
  severity: 'error' | 'warn' | 'info';
  patterns: string[];
  message?: string;
}

/**
 * Every violation is atomic: one record per file or package, never a bundle.
 * `groupKeyFor` folds them back into rows at render time.
 */
export interface NoFilesViolation extends BaseViolation<'no-files'> {
  matchedFile: string;
}
export type RequireFilesViolation = BaseViolation<'require-files'>;
export type RequirePackagesViolation = BaseViolation<'require-packages'>;
export type RequireScriptsViolation = BaseViolation<'require-scripts'>;

export interface RequireCodeownersViolation extends BaseViolation<'require-codeowners'> {
  /** Which of the three problems this is. Also the grouping key, since this
   * single rule has no `patterns` identity. */
  reason: 'missing-file' | 'unowned' | 'wrong-owner';
  /** Absent only for `reason: 'missing-file'`, which has no file subject. */
  matchedFile?: string;
}

/**
 * The package that matched `patterns`. A package's identity is what the
 * packages table joins on.
 */
export interface NoPackagesViolation extends BaseViolation<'no-packages'> {
  packageName?: string;
}

/**
 * One violation per deprecated package, carrying the publisher's notice.
 * The fact lives on `PackageDistribution.deprecated`; this is the judgment
 * (#107).
 */
export interface NoDeprecatedPackagesViolation extends BaseViolation<'no-deprecated-packages'> {
  packageName: string;
  deprecated: string;
}

export interface OversizeFile {
  file: string;
  sizeBytes: number;
}

/** One violation per oversize file, with its size so a JSON consumer needn't
 * re-stat it. */
export interface MaxFileSizeViolation extends BaseViolation<'max-file-size'> {
  /** The rule's `maxSize`, normalized to whole bytes by the config schema. */
  maxSizeBytes: number;
  oversizeFile: OversizeFile;
}

export interface RequirePackageFieldsViolation extends BaseViolation<'require-package-fields'> {
  fieldPath?: string;
  actualValue?: string;
}

export interface NoPackageFieldsViolation extends BaseViolation<'no-package-fields'> {
  fieldPath?: string;
  actualValue?: string;
}

export interface RequireEngineVersionViolation extends BaseViolation<'require-engine-version'> {
  installedRange?: string;
  requiredRange?: string;
}

/**
 * One violation per overdue package. Rendered only in the Packages table:
 * the Rules renderer for it returns no rows.
 */
export interface NoOutdatedPackagesViolation extends BaseViolation<'no-outdated-packages'> {
  packageName: string;
  /** The version the verdict was measured against — the root copy under
   * `scope: 'root'`, the worst offending copy under `'tree'` (#57). */
  measuredVersion: string;
  /** Which semver tier is overdue: the verdict itself (#189). */
  overdueTier: OverdueTier;
  /** How far past its threshold the governing tier is. */
  daysOverdue: number;
  /** What to upgrade to, per the entry's `target` strategy (#216). Always
   * clears the breach (#228). */
  target: { version: string; semverBump: SemverBump; releasedDaysAgo: number };
  /** Which copies the verdict counted: 'root' only the direct dependency,
   * 'tree' every resolved copy (#57). */
  scope: 'root' | 'tree';
}

/**
 * hermex's own violations — the rules it implements itself. Each has a
 * literal `ruleId` and may carry rule-specific fields.
 */
export type CoreRuleViolation =
  | NoFilesViolation
  | RequireFilesViolation
  | MaxFileSizeViolation
  | RequirePackagesViolation
  | NoPackagesViolation
  | NoDeprecatedPackagesViolation
  | RequireScriptsViolation
  | RequirePackageFieldsViolation
  | NoPackageFieldsViolation
  | RequireEngineVersionViolation
  | RequireCodeownersViolation
  | NoOutdatedPackagesViolation;

/**
 * Everything the rules table and the verdict see, hermex's rules and plugin
 * findings alike (#102). Narrow with `'plugin' in violation`.
 */
export type RuleViolation = CoreRuleViolation | PluginViolation;

/**
 * The key that folds atomic violations back into one row per rule entry:
 * `ruleId` plus the entry's identity as `src/config/overrides.ts` upserts it
 * (`patterns`, order-independent, or `range`). Plugin violations aren't
 * grouped.
 */
export function groupKeyFor(v: CoreRuleViolation): string {
  if (v.ruleId === 'require-engine-version') {
    return `require-engine-version:${v.requiredRange ?? ''}`;
  }
  if (v.ruleId === 'require-codeowners') {
    return `require-codeowners:${v.reason}`;
  }
  return `${v.ruleId}:${[...v.patterns].sort().join(',')}`;
}

/** True for findings contributed by a plugin rather than by a hermex rule. */
export function isPluginViolation(
  violation: RuleViolation,
): violation is PluginViolation {
  return 'plugin' in violation;
}

export function toArray<T>(val: T | T[] | undefined): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

/** Narrows `severity` to 'error' | 'warn' | 'info' by dropping 'off' rules. */
export function isEnabled<T extends { severity: string }>(
  rule: T,
): rule is T & { severity: Exclude<T['severity'], 'off'> } {
  return rule.severity !== 'off';
}

/**
 * Repo-relative, forward-slash paths of the files matching any of `patterns`,
 * deduplicated and sorted, because glob's walk order varies by platform.
 */
export function findMatches(
  patterns: string[],
  repoPath: string,
  ignore: string[],
): string[] {
  const matches: string[] = [];
  for (const pattern of patterns) {
    const found = globSync(pattern, { cwd: repoPath, nodir: true, ignore });
    matches.push(...found.map((f) => f.replace(/\\/g, '/')));
  }
  return [...new Set(matches)].sort();
}

export function readPackageJson(
  repoPath: string,
): Record<string, unknown> | null {
  try {
    const content = fs.readFileSync(
      path.join(repoPath, 'package.json'),
      'utf-8',
    );
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    return null;
  }
}

const DEPENDENCY_FIELDS: DependencyBucket[] = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
];

/**
 * The globs that name the repo's workspace folders: `packages` in
 * `pnpm-workspace.yaml`, else `workspaces` in `package.json`, which Yarn also
 * accepts as `{ packages: [...] }`.
 */
function workspaceGlobs(
  repoPath: string,
  root: Record<string, unknown> | null,
): string[] {
  let globs: unknown;
  try {
    const content = fs.readFileSync(
      path.join(repoPath, 'pnpm-workspace.yaml'),
      'utf-8',
    );
    globs = (load(content) as { packages?: unknown } | null)?.packages;
  } catch {
    // Missing or malformed: not a pnpm workspace.
  }
  globs ??= root?.['workspaces'];
  if (typeof globs === 'object' && globs !== null && 'packages' in globs) {
    globs = globs.packages;
  }
  return Array.isArray(globs)
    ? globs.filter((glob) => typeof glob === 'string')
    : [];
}

export interface RepoManifest {
  /** Repo-relative folder with forward slashes; `.` for the root. */
  dir: string;
  manifest: Record<string, unknown>;
}

/** The root `package.json` and every workspace package's, root first. */
export function readRepoManifests(repoPath: string): RepoManifest[] {
  const root = readPackageJson(repoPath);
  const toManifestGlob = (glob: string) =>
    path.posix.join(glob, 'package.json');

  const globs = workspaceGlobs(repoPath, root);
  const included = globs.filter((glob) => !glob.startsWith('!'));
  const excluded = globs.filter((glob) => glob.startsWith('!'));
  const dirs = findMatches(included.map(toManifestGlob), repoPath, [
    '**/node_modules/**',
    ...excluded.map((glob) => toManifestGlob(glob.slice(1))),
  ])
    .map((file) => path.posix.dirname(file))
    .filter((dir) => dir !== '.');

  const manifests: RepoManifest[] = root ? [{ dir: '.', manifest: root }] : [];
  for (const dir of dirs) {
    const manifest = readPackageJson(path.join(repoPath, dir));
    if (manifest) manifests.push({ dir, manifest });
  }
  return manifests;
}

/**
 * Every package the repo's manifests declare, root and workspaces alike, with
 * the buckets any of them uses.
 */
export function collectDeclaredPackages(repoPath: string): DeclaredPackages {
  const manifests = readRepoManifests(repoPath);

  // Null prototype: a dependency named `__proto__` must be a key, not a
  // prototype assignment.
  const declared: DeclaredPackages = Object.create(null) as DeclaredPackages;
  for (const field of DEPENDENCY_FIELDS) {
    for (const { manifest } of manifests) {
      const bucket = manifest[field];
      // A malformed bucket in the manifest must not take the scan down.
      if (
        typeof bucket !== 'object' ||
        bucket === null ||
        Array.isArray(bucket)
      )
        continue;
      for (const name of Object.keys(bucket)) {
        declared[name] ??= [];
        if (!declared[name].includes(field)) declared[name].push(field);
      }
    }
  }
  return declared;
}
