import micromatch from 'micromatch';
import { readPackageJson, toArray, isEnabled } from '../rules/shared';
import type {
  HermexConfig,
  RulesConfig,
  RuleConfig,
  PackageFieldRule,
  MaxFileSizeRule,
  RequireUsageRule,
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
export type ResolvedRequireUsageRule = Resolved<RequireUsageRule>;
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
  'require-usage': ResolvedRequireUsageRule[];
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

function patternsMatch(a: string[], b: string[]): boolean {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size !== setB.size) return false;
  for (const p of setA) if (!setB.has(p)) return false;
  return true;
}

/**
 * Upserts each rule into `base`, keyed by an order-independent match on
 * `patterns`, like ESLint's per-rule override: a match replaces, anything
 * else appends. Drops severity 'off'.
 */
function upsertPatternRules<T extends { severity: string; patterns: string[] }>(
  base: Resolved<T>[],
  overrides: T[],
): Resolved<T>[] {
  let result = base;
  for (const rule of overrides) {
    result = result.filter((r) => !patternsMatch(r.patterns, rule.patterns));
    if (isEnabled(rule)) {
      result = [...result, rule];
    }
  }
  return result;
}

/** {@link upsertPatternRules} without dropping 'off', for the families that
 * pick one governing entry per package. */
function upsertGoverningRules<T extends { patterns: string[] }>(
  base: T[],
  overrides: T[],
): T[] {
  let result = base;
  for (const rule of overrides) {
    result = result.filter((r) => !patternsMatch(r.patterns, rule.patterns));
    result = [...result, rule];
  }
  return result;
}

/** Same upsert semantics as {@link upsertPatternRules}, keyed by `range` instead of `patterns` (require-engine-version has no patterns). */
function upsertEngineVersionRules<
  T extends { severity: string; range: string },
>(base: Resolved<T>[], overrides: T[]): Resolved<T>[] {
  let result = base;
  for (const rule of overrides) {
    result = result.filter((r) => r.range !== rule.range);
    if (isEnabled(rule)) {
      result = [...result, rule];
    }
  }
  return result;
}

/** `require-codeowners` only ever holds one rule, so 'off' simply clears it. */
function resolveCodeowners<T extends { severity: string }>(
  rule: T | undefined,
): Resolved<T> | undefined {
  if (rule === undefined) return undefined;
  if (!isEnabled(rule)) return undefined;
  return rule;
}

/**
 * Resolves `rules` against itself with the same upsert `applyOverrides`
 * uses, so a rule authored in `rules` and one layered in by `overrides`
 * behave the same: 'off' drops it, and a repeated identity keeps the last.
 */
function resolveRules(rules: RulesConfig): ResolvedRulesConfig {
  return {
    'no-files': upsertPatternRules([], toArray(rules['no-files'])),
    'require-files': upsertPatternRules([], toArray(rules['require-files'])),
    'max-file-size': upsertPatternRules([], toArray(rules['max-file-size'])),
    'no-packages': upsertPatternRules([], toArray(rules['no-packages'])),
    'no-deprecated-packages': upsertGoverningRules(
      [],
      toArray(rules['no-deprecated-packages']),
    ),
    'require-packages': upsertPatternRules(
      [],
      toArray(rules['require-packages']),
    ),
    'require-usage': upsertPatternRules([], toArray(rules['require-usage'])),
    'require-scripts': upsertPatternRules(
      [],
      toArray(rules['require-scripts']),
    ),
    'require-package-fields': upsertPatternRules(
      [],
      toArray(rules['require-package-fields']),
    ),
    'no-package-fields': upsertPatternRules(
      [],
      toArray(rules['no-package-fields']),
    ),
    'require-engine-version': upsertEngineVersionRules(
      [],
      toArray(rules['require-engine-version']),
    ),
    'require-codeowners': resolveCodeowners(rules['require-codeowners']),
    'no-outdated-packages': upsertGoverningRules(
      [],
      toArray(rules['no-outdated-packages']),
    ),
  };
}

/**
 * The final `rules` for the repo at `repoPath`: `rules` resolved against
 * itself, then every `overrides` entry whose `match` hits the repo's
 * package.json "name" upserted on top, in order. No resolved rule has
 * severity 'off'.
 */
export function applyOverrides(
  config: HermexConfig,
  repoPath: string,
): ResolvedHermexConfig {
  const rules = resolveRules(config.rules);

  if (config.overrides.length > 0) {
    const pkg = readPackageJson(repoPath);
    const repoName = typeof pkg?.name === 'string' ? pkg.name : undefined;

    if (repoName) {
      const matching = config.overrides.filter((override) =>
        micromatch.isMatch(repoName, override.match),
      );

      for (const override of matching) {
        const o = override.rules;
        if (o['no-files'] !== undefined) {
          rules['no-files'] = upsertPatternRules(
            rules['no-files'],
            toArray(o['no-files']),
          );
        }
        if (o['require-files'] !== undefined) {
          rules['require-files'] = upsertPatternRules(
            rules['require-files'],
            toArray(o['require-files']),
          );
        }
        if (o['max-file-size'] !== undefined) {
          rules['max-file-size'] = upsertPatternRules(
            rules['max-file-size'],
            toArray(o['max-file-size']),
          );
        }
        if (o['no-packages'] !== undefined) {
          rules['no-packages'] = upsertPatternRules(
            rules['no-packages'],
            toArray(o['no-packages']),
          );
        }
        if (o['no-deprecated-packages'] !== undefined) {
          rules['no-deprecated-packages'] = upsertGoverningRules(
            rules['no-deprecated-packages'],
            toArray(o['no-deprecated-packages']),
          );
        }
        if (o['require-packages'] !== undefined) {
          rules['require-packages'] = upsertPatternRules(
            rules['require-packages'],
            toArray(o['require-packages']),
          );
        }
        if (o['require-usage'] !== undefined) {
          rules['require-usage'] = upsertPatternRules(
            rules['require-usage'],
            toArray(o['require-usage']),
          );
        }
        if (o['require-scripts'] !== undefined) {
          rules['require-scripts'] = upsertPatternRules(
            rules['require-scripts'],
            toArray(o['require-scripts']),
          );
        }
        if (o['require-package-fields'] !== undefined) {
          rules['require-package-fields'] = upsertPatternRules(
            rules['require-package-fields'],
            toArray(o['require-package-fields']),
          );
        }
        if (o['no-package-fields'] !== undefined) {
          rules['no-package-fields'] = upsertPatternRules(
            rules['no-package-fields'],
            toArray(o['no-package-fields']),
          );
        }
        if (o['require-engine-version'] !== undefined) {
          rules['require-engine-version'] = upsertEngineVersionRules(
            rules['require-engine-version'],
            toArray(o['require-engine-version']),
          );
        }
        if (o['require-codeowners'] !== undefined) {
          rules['require-codeowners'] = resolveCodeowners(
            o['require-codeowners'],
          );
        }
        if (o['no-outdated-packages'] !== undefined) {
          rules['no-outdated-packages'] = upsertGoverningRules(
            rules['no-outdated-packages'],
            toArray(o['no-outdated-packages']),
          );
        }
      }
    }
  }

  return { ...config, rules };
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
