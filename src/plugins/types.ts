// The plugin surface (#102). Imports are type-only so loading a config with
// inline plugins pulls in no runtime code.

import type { ResolvedHermexConfig } from '../config/overrides';
import type { RuleViolation } from '../rules/shared';
import type {
  PackageDistribution,
  ComponentUsage,
} from '../utils/package-distribution';
import type { VersusResult } from '../utils/versus';

/**
 * Every hook hermex knows. The config schema rejects any other key, so a
 * plugin written for a newer hermex fails loudly instead of half-running.
 */
export const KNOWN_HOOKS = ['onRunComplete'] as const;

export type KnownHook = (typeof KNOWN_HOOKS)[number];

export interface HermexPluginHooks {
  /**
   * The only hook in 3.0. Runs once after the inventory and hermex's own
   * rules are complete, and before anything is rendered — so a plugin sees
   * the finished picture and whatever it contributes still reaches the
   * verdict.
   */
  onRunComplete?(ctx: PluginContext): void | Promise<void>;
}

/**
 * A plugin is a plain object, declarable inline in `hermex.config.ts`. The
 * `hooks` envelope lets the API grow without a breaking change.
 */
export interface HermexPlugin {
  /**
   * Canonical identity, declared by the plugin and never by the config
   * author. hermex de-duplicates by this name and namespaces the plugin's
   * violations under it. Two plugins sharing a name is a config error.
   */
  readonly name: string;
  readonly hooks: HermexPluginHooks;
}

/** Where a finding sits in the source, when the wrapped tool reports it. */
export interface PluginViolationLocation {
  file: string;
  line?: number;
  column?: number;
}

/**
 * A finding contributed by a plugin. Uniform in shape, since hermex doesn't
 * model the wrapped tool's domain. `plugin` separates these from hermex's
 * own violations; narrow with `'plugin' in v`.
 */
export interface PluginViolation {
  /**
   * `${plugin.name}/${foreignRuleId}`. The second half is the wrapped tool's
   * id, which hermex neither parses nor lets the config address (#102).
   */
  ruleId: string;
  severity: 'error' | 'warn' | 'info';
  message: string;
  /** Canonical name of the contributing plugin. Set by hermex, not the plugin. */
  plugin: string;
  files?: string[];
  location?: PluginViolationLocation;
}

/** What a plugin may report. `plugin` is stamped on by hermex. */
export type PluginViolationInput = Omit<PluginViolation, 'plugin'>;

/**
 * The read-only view of the run handed to a plugin. Not `AggregatedReport`,
 * so the pipeline's internals stay free to change (#104, #115).
 */
export interface PluginInventoryView {
  readonly summary: {
    readonly filesAnalyzed: number;
    readonly packages: number;
    readonly externalComponents: number;
    readonly totalUsages: number;
  };
  readonly packages: readonly PackageDistribution[];
  readonly components: readonly ComponentUsage[];
  readonly versus: readonly VersusResult[];
  /**
   * Everything found so far: hermex's violations plus earlier plugins',
   * errors first, then warnings, then info.
   */
  readonly violations: readonly RuleViolation[];
}

/**
 * Read-only data plus write channels. No host capabilities such as
 * `resolve()` or `emitFile()`: the one hook runs last, so there is nothing
 * to re-enter (#102).
 */
export interface PluginContext {
  readonly cwd: string;
  readonly config: ResolvedHermexConfig;
  /** In-scope files, post-exclude and post-`.d.ts` filtering. */
  readonly files: readonly string[];
  readonly inventory: PluginInventoryView;

  readonly violations: {
    /**
     * Contribute a finding, at whatever granularity suits the wrapped tool.
     * An `error` fails the run through the ordinary compliance verdict.
     */
    add(violation: PluginViolationInput): void;
  };

  /**
   * Scratch space shared across plugins for one run. Not in the JSON output
   * yet (#115).
   */
  readonly meta: {
    set(key: string, value: unknown): void;
    get(key: string): unknown;
  };

  readonly logger: {
    info(message: string): void;
    warn(message: string): void;
  };
}
