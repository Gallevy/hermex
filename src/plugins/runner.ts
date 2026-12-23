import chalk from 'chalk';
import type { ResolvedHermexConfig } from '../config/overrides';
import type { RuleViolation } from '../rules/shared';
import type { AnalysisFacts } from '../utils/aggregator';
import { sortViolationsBySeverity } from '../utils/severity-format';
import type {
  HermexPlugin,
  PluginContext,
  PluginInventoryView,
  PluginViolation,
  PluginViolationInput,
} from './types';

/**
 * Thrown when a plugin's hook fails, naming the plugin. A plugin failure
 * aborts the run: a lint plugin that silently didn't run while CI stayed
 * green is the worst outcome for a governance tool (#102).
 */
export class PluginError extends Error {
  constructor(
    readonly pluginName: string,
    readonly cause: unknown,
  ) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`Plugin "${pluginName}" failed: ${detail}`);
    this.name = 'PluginError';
  }
}

/**
 * Prefixes a plugin's rule id with its name, unless it already is, so
 * `no-unused-vars` and `oxlint/no-unused-vars` both become the latter.
 */
function namespaceRuleId(pluginName: string, ruleId: string): string {
  const prefix = `${pluginName}/`;
  return ruleId.startsWith(prefix) ? ruleId : `${prefix}${ruleId}`;
}

function buildInventoryView(
  facts: AnalysisFacts,
  hermexViolations: readonly RuleViolation[],
  pluginViolations: readonly PluginViolation[],
): PluginInventoryView {
  return {
    summary: {
      filesAnalyzed: facts.filesAnalyzed,
      totalImports: facts.totalImports,
      totalComponents: facts.totalComponents,
    },
    packages: facts.packageDistribution,
    components: facts.topComponents,
    versus: facts.versusResults,
    // Rebuilt per plugin, so a reporter running last sees earlier plugins'
    // findings too. Sorted like the Rules table and the JSON (#166).
    violations: sortViolationsBySeverity([
      ...hermexViolations,
      ...pluginViolations,
    ]),
  };
}

export interface RunPluginsOptions {
  plugins: readonly HermexPlugin[];
  facts: AnalysisFacts;
  /** Every violation hermex computed, complete before the first plugin runs. */
  violations: readonly RuleViolation[];
  config: ResolvedHermexConfig;
  cwd: string;
  files: readonly string[];
  /** Suppressed under `--format json`, where stdout is the payload. */
  quiet?: boolean;
}

/**
 * Runs every plugin's `onRunComplete` sequentially, in array order, and
 * returns what they contributed. Sequential so output order is deterministic.
 */
export async function runPlugins({
  plugins,
  facts,
  violations,
  config,
  cwd,
  files,
  quiet = false,
}: RunPluginsOptions): Promise<PluginViolation[]> {
  const collected: PluginViolation[] = [];
  if (plugins.length === 0) return collected;

  const meta = new Map<string, unknown>();

  for (const plugin of plugins) {
    const hook = plugin.hooks.onRunComplete;
    if (!hook) continue;

    const ctx: PluginContext = {
      cwd,
      config,
      files,
      inventory: buildInventoryView(facts, violations, collected),
      violations: {
        add(violation: PluginViolationInput) {
          collected.push({
            ...violation,
            ruleId: namespaceRuleId(plugin.name, violation.ruleId),
            plugin: plugin.name,
          });
        },
      },
      meta: {
        set: (key, value) => void meta.set(key, value),
        get: (key) => meta.get(key),
      },
      logger: {
        info: (message) => {
          if (!quiet) console.log(chalk.gray(`[${plugin.name}] ${message}`));
        },
        warn: (message) => {
          if (!quiet) console.warn(chalk.yellow(`[${plugin.name}] ${message}`));
        },
      },
    };

    try {
      await hook(ctx);
    } catch (error: unknown) {
      throw new PluginError(plugin.name, error);
    }
  }

  return collected;
}
