import { z } from 'zod';
import { KNOWN_HOOKS } from '../plugins/types';
import type { HermexPlugin } from '../plugins/types';
import { parseByteSize } from '../utils/byte-size';

// ── Sub-schemas ────────────────────────────────────────────────────────────────

// 'off' disables a rule anywhere it is authored, as in ESLint. `resolveRules`
// drops it before any evaluator runs.
const RuleSeveritySchema = z.enum(['error', 'warn', 'info', 'off']);

const RuleConfigSchema = z
  .object({
    severity: RuleSeveritySchema,
    patterns: z.array(z.string()),
    message: z.string().optional(),
  })
  .strict();

const RuleConfigOrArraySchema = z.union([
  RuleConfigSchema,
  z.array(RuleConfigSchema),
]);

const PackageFieldRuleSchema = RuleConfigSchema.extend({
  /** Optional micromatch patterns the field's stringified value must match */
  values: z.array(z.string()).optional(),
}).strict();

const PackageFieldRuleOrArraySchema = z.union([
  PackageFieldRuleSchema,
  z.array(PackageFieldRuleSchema),
]);

/**
 * A file size: a byte count (`204800`) or a string with a binary unit
 * (`'200kb'`, `'1.5mb'`, 1 KB = 1024 B). Normalizes to whole bytes.
 */
const ByteSizeSchema = z
  .union([z.number(), z.string()])
  .transform((value, ctx) => {
    const bytes = parseByteSize(value);
    if (bytes === null) {
      ctx.addIssue({
        code: 'custom',
        message:
          `Invalid file size ${JSON.stringify(value)} — use a positive byte ` +
          `count (204800) or a size with a unit ("200kb", "1.5mb").`,
      });
      return z.NEVER;
    }
    return bytes;
  });

const MaxFileSizeRuleSchema = RuleConfigSchema.extend({
  /** Files matching `patterns` may not exceed this size */
  maxSize: ByteSizeSchema,
}).strict();

const MaxFileSizeRuleOrArraySchema = z.union([
  MaxFileSizeRuleSchema,
  z.array(MaxFileSizeRuleSchema),
]);

const RequireUsageRuleSchema = RuleConfigSchema.extend({
  /** The matching packages' pooled `usageCount` must reach this */
  minUsage: z.number().int().positive(),
}).strict();

const RequireUsageRuleOrArraySchema = z.union([
  RequireUsageRuleSchema,
  z.array(RequireUsageRuleSchema),
]);

const EngineVersionRuleSchema = z
  .object({
    severity: RuleSeveritySchema,
    range: z.string(),
    message: z.string().optional(),
  })
  .strict();

const CodeownersRuleSchema = z
  .object({
    severity: RuleSeveritySchema,
    message: z.string().optional(),
    /** If set, matched files must be owned by at least one of these owner strings (exact match against CODEOWNERS entries, e.g. "@org/team"). */
    requiredOwners: z.array(z.string()).optional(),
  })
  .strict();

const ThresholdSchema = z.union([z.number(), z.literal(false)]);

/**
 * A release-age policy for the packages matching `patterns`. Each entry
 * carries its own defaulted `thresholds` and `scope`; when several match a
 * package, the last one wins (`resolveReleaseAgeRule`).
 */
const ReleaseAgeRuleConfigSchema = RuleConfigSchema.extend({
  thresholds: z
    .object({
      patch: ThresholdSchema.default(30),
      minor: ThresholdSchema.default(45),
      major: ThresholdSchema.default(60),
    })
    .strict()
    .default(() => ({ patch: 30, minor: 45, major: 60 })),
  // 'root' checks only the direct dependency's version; 'tree' checks every
  // resolved copy. Either way nested copies stay visible as advisory data.
  scope: z.enum(['root', 'tree']).default('root'),
  // Which compliant release the Minimum target names: 'oldest' is the most
  // battle-tested one that clears the breach (#21); 'latest-patch' takes the
  // newest patch on that same line (#198).
  target: z.enum(['oldest', 'latest-patch']).default('oldest'),
}).strict();

const ReleaseAgeRuleOrArraySchema = z.union([
  ReleaseAgeRuleConfigSchema,
  z.array(ReleaseAgeRuleConfigSchema),
]);

// The same rule schemas as base `rules`, 'off' included.
const OverrideRulesSchema = z
  .object({
    'no-files': RuleConfigOrArraySchema.optional(),
    'require-files': RuleConfigOrArraySchema.optional(),
    'max-file-size': MaxFileSizeRuleOrArraySchema.optional(),
    'no-packages': RuleConfigOrArraySchema.optional(),
    'no-deprecated-packages': RuleConfigOrArraySchema.optional(),
    'require-packages': RuleConfigOrArraySchema.optional(),
    'require-usage': RequireUsageRuleOrArraySchema.optional(),
    'require-scripts': RuleConfigOrArraySchema.optional(),
    'require-package-fields': PackageFieldRuleOrArraySchema.optional(),
    'no-package-fields': PackageFieldRuleOrArraySchema.optional(),
    'require-engine-version': z
      .union([EngineVersionRuleSchema, z.array(EngineVersionRuleSchema)])
      .optional(),
    'require-codeowners': CodeownersRuleSchema.optional(),
    'no-outdated-packages': ReleaseAgeRuleOrArraySchema.optional(),
  })
  .strict()
  .default(() => ({}));

const OverrideSchema = z
  .object({
    /** Micromatch patterns checked against the current repo's package.json "name" */
    match: z.array(z.string()).min(1),
    rules: OverrideRulesSchema,
  })
  .strict();

// ── Plugins ────────────────────────────────────────────────────────────────────

// A plugin holds functions, so `z.custom` carries the type and the refinement
// checks it by hand. Such a config is not JSON-serializable.
const PluginSchema = z.custom<HermexPlugin>().superRefine((value, ctx) => {
  const fail = (message: string, path: (string | number)[] = []) =>
    ctx.addIssue({ code: 'custom', message, path });

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail('Plugin must be an object with `name` and `hooks`.');
    return;
  }

  const plugin = value as Partial<HermexPlugin>;

  if (typeof plugin.name !== 'string' || plugin.name.trim() === '') {
    fail('Plugin `name` must be a non-empty string.', ['name']);
  }

  if (
    typeof plugin.hooks !== 'object' ||
    plugin.hooks === null ||
    Array.isArray(plugin.hooks)
  ) {
    fail('Plugin `hooks` must be an object.', ['hooks']);
    return;
  }

  const hooks = plugin.hooks as Record<string, unknown>;
  const declared = Object.keys(hooks);

  for (const key of declared) {
    // Rejected, not ignored: a plugin built for a newer hermex must fail
    // loudly rather than half-run.
    if (!(KNOWN_HOOKS as readonly string[]).includes(key)) {
      fail(
        `Unknown hook \`${key}\`. This version of hermex supports: ${KNOWN_HOOKS.join(', ')}. ` +
          `If the plugin targets a newer hermex, upgrade rather than removing the hook.`,
        ['hooks', key],
      );
      continue;
    }
    if (typeof hooks[key] !== 'function') {
      fail(`Hook \`${key}\` must be a function.`, ['hooks', key]);
    }
  }

  if (declared.length === 0) {
    fail(
      `Plugin "${plugin.name ?? '<unnamed>'}" declares no hooks, so it can never run. ` +
        `Implement one of: ${KNOWN_HOOKS.join(', ')}.`,
      ['hooks'],
    );
  }
});

// A plugin's identity is its own `name`, so a duplicate is a config error
// rather than two merged sources of the same finding.
const PluginsSchema = z.array(PluginSchema).superRefine((plugins, ctx) => {
  const seen = new Set<string>();
  plugins.forEach((plugin, index) => {
    const name = (plugin as Partial<HermexPlugin>)?.name;
    if (typeof name !== 'string') return;
    if (seen.has(name)) {
      ctx.addIssue({
        code: 'custom',
        message: `Duplicate plugin name "${name}". Plugin names must be unique — hermex de-duplicates by name, not by object identity.`,
        path: [index, 'name'],
      });
    }
    seen.add(name);
  });
});

// ── Main schema with defaults ──────────────────────────────────────────────────

export const HermexConfigSchema = z
  .object({
    includes: z.array(z.string()).default(['**/*.{tsx,jsx,ts,js}']),
    excludes: z
      .array(z.string())
      .default(['**/node_modules/**', '**/dist/**', '**/build/**']),

    packages: z
      .object({
        ignore: z.array(z.string()).default([]),
      })
      .strict()
      .default(() => ({ ignore: [] })),

    /**
     * Head-to-head comparisons, one bar per group. Each item of `packages` is
     * one side: an exact package name, a micromatch glob (`'@acme/*'`), or an
     * array of names/globs pooled into a single side
     * (`['@acme/ui', '@acme/core']`, negations allowed) — so a migration away
     * from a family of packages reads as the family vs its replacement (#206).
     */
    versus: z
      .array(
        z
          .object({
            name: z.string(),
            packages: z
              .array(z.union([z.string(), z.array(z.string()).min(1)]))
              .min(2),
          })
          .strict(),
      )
      .default([]),

    /**
     * Repo-scoped rule adjustments. When the repo's package.json "name"
     * matches `match`, its `rules` are upserted into the base `rules`, keyed
     * by `patterns` (or `range` for require-engine-version): new patterns add
     * a rule, matching ones replace it, and severity 'off' removes it.
     */
    overrides: z.array(OverrideSchema).default([]),

    /**
     * Plugins run other tools and fold their findings into this run (#102).
     * Each is a plain object with a `name` and `hooks`. Declare them inline
     * so the config still loads under `npx` with no `node_modules`.
     * Granularity and severity are configured in the plugin itself.
     */
    plugins: PluginsSchema.default([]),

    rules: z
      .object({
        'no-files': RuleConfigOrArraySchema.default([]),
        'require-files': RuleConfigOrArraySchema.default([]),
        'max-file-size': MaxFileSizeRuleOrArraySchema.default([]),
        'no-packages': RuleConfigOrArraySchema.default([]),
        /**
         * Judges each package's registry deprecation notice. `patterns`
         * match package names. One entry governs each package, last match
         * wins, over an implicit `['**']` entry at severity 'info', so 'off'
         * exempts a package.
         */
        'no-deprecated-packages': RuleConfigOrArraySchema.default([]),
        'require-packages': RuleConfigOrArraySchema.default([]),
        /**
         * Fails when the packages matching `patterns` are used fewer than
         * `minUsage` times in total, counted as in `usageCount`. Whether
         * they are installed is `require-packages`' question, not this one.
         */
        'require-usage': RequireUsageRuleOrArraySchema.default([]),
        'require-scripts': RuleConfigOrArraySchema.default([]),
        'require-package-fields': PackageFieldRuleOrArraySchema.default([]),
        'no-package-fields': PackageFieldRuleOrArraySchema.default([]),
        'require-engine-version': z
          .union([EngineVersionRuleSchema, z.array(EngineVersionRuleSchema)])
          .optional(),
        'require-codeowners': CodeownersRuleSchema.optional(),
        'no-outdated-packages': ReleaseAgeRuleOrArraySchema.default([]),
      })
      .strict()
      .default(() => ({
        'no-files': [] as RuleConfig[],
        'require-files': [] as RuleConfig[],
        'max-file-size': [] as MaxFileSizeRule[],
        'no-packages': [] as RuleConfig[],
        'no-deprecated-packages': [] as RuleConfig[],
        'require-packages': [] as RuleConfig[],
        'require-usage': [] as RequireUsageRule[],
        'require-scripts': [] as RuleConfig[],
        'require-package-fields': [] as PackageFieldRule[],
        'no-package-fields': [] as PackageFieldRule[],
        'no-outdated-packages': [] as ReleaseAgeRuleConfig[],
      })),

    output: z
      .object({
        summary: z.union([z.literal('log'), z.literal(false)]).default('log'),
        components: z
          .union([z.enum(['table', 'chart']), z.literal(false)])
          .default('table'),
        packages: z
          .union([z.enum(['table', 'chart']), z.literal(false)])
          .default('table'),
        patterns: z
          .union([z.enum(['table', 'chart']), z.literal(false)])
          .default('table'),
        details: z.boolean().default(false),
        versus: z.boolean().default(true),
        rules: z.boolean().default(true),
        format: z.enum(['human', 'json']).default('human'),
        /** JSON only: `'full'` adds every newer release to
         * `packages[].releases` on top of the per-tier summary (#216). */
        releases: z.enum(['summary', 'full']).default('summary'),
      })
      .strict()
      .default(() => ({
        summary: 'log' as const,
        components: 'table' as const,
        packages: 'table' as const,
        patterns: 'table' as const,
        details: false,
        versus: true,
        rules: true,
        format: 'human' as const,
        releases: 'summary' as const,
      })),

    /**
     * Connection settings for `no-outdated-packages` and
     * `no-deprecated-packages`. Whether they run is decided by `rules`.
     * `registry` points lookups at an npm-compatible mirror. hermex doesn't
     * read `NPM_CONFIG_REGISTRY` itself; pass it here from the config (#205).
     * `concurrency` caps requests in flight (default 16); lower it for a
     * registry that rate-limits.
     */
    releaseAge: z
      .object({
        registry: z.url().optional(),
        authToken: z.string().optional(),
        cacheTtlMs: z.number().int().positive().optional(),
        cacheDisabled: z.boolean().default(false),
        concurrency: z.number().int().positive().optional(),
      })
      .strict()
      .default(() => ({ cacheDisabled: false })),
  })
  .strict();

// ── Derived types ──────────────────────────────────────────────────────────────

/** Config as returned after parsing — all defaults applied, all fields required */
export type HermexConfig = z.infer<typeof HermexConfigSchema>;

/** Config as accepted by the user — everything optional */
export type HermexConfigInput = z.input<typeof HermexConfigSchema>;

// Sub-types derived from the output shape so they can never drift from the schema
export type RuleSeverity = z.infer<typeof RuleSeveritySchema>;
export type RuleConfig = z.infer<typeof RuleConfigSchema>;
export type PackageFieldRule = z.infer<typeof PackageFieldRuleSchema>;
/** `maxSize` is normalized to whole bytes on parse — authored as `number | string`, read as `number`. */
export type MaxFileSizeRule = z.infer<typeof MaxFileSizeRuleSchema>;
export type RequireUsageRule = z.infer<typeof RequireUsageRuleSchema>;
export type EngineVersionRule = z.infer<typeof EngineVersionRuleSchema>;
export type CodeownersRule = z.infer<typeof CodeownersRuleSchema>;
export type ReleaseAgeRuleConfig = z.infer<typeof ReleaseAgeRuleConfigSchema>;
export type PackagesConfig = HermexConfig['packages'];
export type VersusConfig = HermexConfig['versus'][number];
export type RulesConfig = HermexConfig['rules'];
export type OverrideConfig = HermexConfig['overrides'][number];
export type OutputConfig = HermexConfig['output'];
export type PluginsConfig = HermexConfig['plugins'];
/** Connection/infra settings only — policy lives on each `ReleaseAgeRuleConfig` entry instead. */
export type ReleaseAgeConfig = HermexConfig['releaseAge'];
export type ReleaseAgeThresholds = ReleaseAgeRuleConfig['thresholds'];
