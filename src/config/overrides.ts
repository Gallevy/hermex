import micromatch from 'micromatch';
import { readPackageJson, toArray, isEnabled } from '../rules/shared';
import type {
  HermexConfig,
  RulesConfig,
  RuleConfig,
  PackageFieldRule,
  MaxFileSizeRule,
  EngineVersionRule,
  CodeownersRule,
  ReleaseAgeRuleConfig,
} from './schema';

/**
 * A rule with severity 'off' resolved away. 'off' is only a valid input;
 * `resolveRules` drops it, so nothing downstream handles it.
 */
type Resolved<T extends { severity: string }> = T & {
  severity: Exclude<T['severity'], 'off'>;
};

export type ResolvedRuleConfig = Resolved<RuleConfig>;
export type ResolvedPackageFieldRule = Resolved<PackageFieldRule>;
export type ResolvedMaxFileSizeRule = Resolved<MaxFileSizeRule>;
export type ResolvedEngineVersionRule = Resolved<EngineVersionRule>;
export type ResolvedCodeownersRule = Resolved<CodeownersRule>;
/**
 * Keeps 'off' entries. Release-age picks one governing entry per package, so
 * an 'off' entry must stay matchable to exempt a package; dropped, the
 * package would fall through to the baseline instead.
 */
export type ResolvedReleaseAgeRuleConfig = ReleaseAgeRuleConfig;

/** Keeps 'off' entries, for the same reason as `ResolvedReleaseAgeRuleConfig`. */
export type ResolvedDeprecatedPackagesRuleConfig = RuleConfig;

/** The shape `RulesConfig` resolves to after `applyOverrides` — see `ResolvedRuleConfig`. */
export interface ResolvedRulesConfig {
  'no-files': ResolvedRuleConfig[];
  'require-files': ResolvedRuleConfig[];
  'max-file-size': ResolvedMaxFileSizeRule[];
  'no-packages': ResolvedRuleConfig[];
  'no-deprecated-packages': ResolvedDeprecatedPackagesRuleConfig[];
  'require-packages': ResolvedRuleConfig[];
  'require-scripts': ResolvedRuleConfig[];
  'require-package-fields': ResolvedPackageFieldRule[];
  'no-package-fields': ResolvedPackageFieldRule[];
  'require-engine-version': ResolvedEngineVersionRule[];
  'require-codeowners': ResolvedCodeownersRule | undefined;
  'no-outdated-packages': ResolvedReleaseAgeRuleConfig[];
}

/** What `applyOverrides` returns: `HermexConfig` with `rules` resolved. */
export type ResolvedHermexConfig = Omit<HermexConfig, 'rules'> & {
  rules: ResolvedRulesConfig;
};

/** Order-independent, so reordering `patterns` still names the same rule. */
function samePatterns(
  a: { patterns: string[] },
  b: { patterns: string[] },
): boolean {
  const setA = new Set(a.patterns);
  const setB = new Set(b.patterns);
  return setA.size === setB.size && [...setA].every((p) => setB.has(p));
}

/** `require-engine-version` has no `patterns`. */
function sameRange(a: { range: string }, b: { range: string }): boolean {
  return a.range === b.range;
}

/**
 * Upserts each rule into `base`, like ESLint's per-rule override: one with
 * the same identity is replaced, anything else is appended.
 */
function upsert<T>(
  base: T[],
  rules: T | T[] | undefined,
  isSame: (a: T, b: T) => boolean,
): T[] {
  let result = base;
  for (const rule of toArray(rules)) {
    result = [...result.filter((r) => !isSame(r, rule)), rule];
  }
  return result;
}

/**
 * Layers rule sets on top of each other, in order. 'off' entries drop out at
 * the end, except where one entry governs each package (see
 * `ResolvedReleaseAgeRuleConfig`).
 */
function resolveRules(layers: Partial<RulesConfig>[]): ResolvedRulesConfig {
  const merge = <T>(
    pick: (layer: Partial<RulesConfig>) => T | T[] | undefined,
    isSame: (a: T, b: T) => boolean,
  ): T[] =>
    layers.reduce<T[]>((base, layer) => upsert(base, pick(layer), isSame), []);

  const enabledByPatterns = <
    T extends { severity: string; patterns: string[] },
  >(
    pick: (layer: Partial<RulesConfig>) => T | T[] | undefined,
  ): Resolved<T>[] => merge(pick, samePatterns).filter(isEnabled);

  // Holds a single rule, so the last layer to set it wins.
  const codeowners = layers
    .map((layer) => layer['require-codeowners'])
    .filter((rule) => rule !== undefined)
    .at(-1);

  return {
    'no-files': enabledByPatterns((l) => l['no-files']),
    'require-files': enabledByPatterns((l) => l['require-files']),
    'max-file-size': enabledByPatterns((l) => l['max-file-size']),
    'no-packages': enabledByPatterns((l) => l['no-packages']),
    'no-deprecated-packages': merge(
      (l) => l['no-deprecated-packages'],
      samePatterns,
    ),
    'require-packages': enabledByPatterns((l) => l['require-packages']),
    'require-scripts': enabledByPatterns((l) => l['require-scripts']),
    'require-package-fields': enabledByPatterns(
      (l) => l['require-package-fields'],
    ),
    'no-package-fields': enabledByPatterns((l) => l['no-package-fields']),
    'require-engine-version': merge(
      (l) => l['require-engine-version'],
      sameRange,
    ).filter(isEnabled),
    'require-codeowners':
      codeowners && isEnabled(codeowners) ? codeowners : undefined,
    'no-outdated-packages': merge(
      (l) => l['no-outdated-packages'],
      samePatterns,
    ),
  };
}

/**
 * The final `rules` for the repo at `repoPath`: `rules`, then every
 * `overrides` entry whose `match` hits the repo's package.json "name", in
 * order.
 */
export function applyOverrides(
  config: HermexConfig,
  repoPath: string,
): ResolvedHermexConfig {
  // Read only when needed: most configs have no overrides.
  const name =
    config.overrides.length > 0 ? readPackageJson(repoPath)?.name : undefined;
  return applyOverridesByName(config, name);
}

/** `applyOverrides` for a repo that isn't on disk. */
export function applyOverridesByName(
  config: HermexConfig,
  name: unknown,
): ResolvedHermexConfig {
  return {
    ...config,
    rules: resolveRules([
      config.rules,
      ...matchingOverrides(config, name).map((override) => override.rules),
    ]),
  };
}

function matchingOverrides(
  { overrides }: HermexConfig,
  name: unknown,
): HermexConfig['overrides'] {
  if (typeof name !== 'string' || name === '') return [];
  return overrides.filter(({ match }) => micromatch.isMatch(name, match));
}

/**
 * The policy for packages no authored entry matches, so a repo with
 * release-age on checks everything by default.
 */
const RELEASE_AGE_BASELINE: ResolvedReleaseAgeRuleConfig = {
  severity: 'warn',
  patterns: ['**'],
  thresholds: { patch: 30, minor: 45, major: 60 },
  scope: 'root',
  target: 'oldest',
};

/**
 * The one `no-outdated-packages` entry that governs `packageName`: last
 * match wins, like ESLint's `overrides`, against an implicit `['**']`
 * baseline. A package can't be 'error' under one entry and 'warn' under
 * another. Overrides land at the end of the resolved array, so they win.
 *
 * Call only when the rule is on (`resolvedRules.length > 0`): an empty list
 * means off, not "check everything".
 */
export function resolveReleaseAgeRule(
  packageName: string,
  resolvedRules: ResolvedReleaseAgeRuleConfig[],
): ResolvedReleaseAgeRuleConfig {
  let winner = RELEASE_AGE_BASELINE;
  for (const rule of [RELEASE_AGE_BASELINE, ...resolvedRules]) {
    if (micromatch.isMatch(packageName, rule.patterns)) winner = rule;
  }
  return winner;
}

/**
 * The policy for packages no authored entry matches: reported at 'info',
 * never enforced. It only applies to packages the registry was already asked
 * about, so it never turns the rule on by itself.
 */
const DEPRECATED_PACKAGES_BASELINE: ResolvedDeprecatedPackagesRuleConfig = {
  severity: 'info',
  patterns: ['**'],
};

/** The one `no-deprecated-packages` entry that governs `packageName`, last
 * match wins, as in `resolveReleaseAgeRule`. */
export function resolveDeprecatedPackagesRule(
  packageName: string,
  resolvedRules: ResolvedDeprecatedPackagesRuleConfig[],
): ResolvedDeprecatedPackagesRuleConfig {
  let winner = DEPRECATED_PACKAGES_BASELINE;
  for (const rule of [DEPRECATED_PACKAGES_BASELINE, ...resolvedRules]) {
    if (micromatch.isMatch(packageName, rule.patterns)) winner = rule;
  }
  return winner;
}
