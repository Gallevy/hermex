// Library entry point, safe to import from `hermex.config.ts`: `defineConfig`
// is the only runtime export, and it pulls in no CLI code.

export type {
  HermexConfig,
  HermexConfigInput,
  RuleSeverity,
  RuleConfig,
  PackageFieldRule,
  MaxFileSizeRule,
  EngineVersionRule,
  CodeownersRule,
  ReleaseAgeRuleConfig,
  PackagesConfig,
  VersusConfig,
  RulesConfig,
  OverrideConfig,
  OutputConfig,
  RegistryConfig,
  ReleaseAgeThresholds,
} from './config/types';
import type { HermexConfigInput } from './config/types';

/**
 * Returns its argument unchanged, for type inference and autocomplete in
 * `hermex.config.ts`, like Vite's and Vitest's `defineConfig`. Optional: a
 * plain object default export works too.
 */
export function defineConfig(config: HermexConfigInput): HermexConfigInput {
  return config;
}

/**
 * The plugin surface (#102). A plugin is a plain object, so it can be
 * declared inline in `hermex.config.ts` with no import, which keeps the
 * config loadable under `npx` in a repo with nothing installed.
 */
export type {
  HermexPlugin,
  HermexPluginHooks,
  PluginContext,
  PluginInventoryView,
  PluginViolation,
  PluginViolationInput,
  PluginViolationLocation,
} from './plugins/types';

export type {
  ComponentUsage,
  PackageDistribution,
} from './utils/package-distribution';
export type { VersusResult, VersusEntry, VersusMember } from './utils/versus';
export type { RuleViolation } from './rules/evaluator';
export type { PendingUpgradeEntry } from './rules/no-outdated-packages';
export type {
  PackageReleasesReport,
  ResolvedCopyReport,
  ReleaseTierSummary,
  ReleaseRef,
  ReleaseInfo,
  SemverBump,
} from './npm-registry/types';
export type { ComplianceStatus } from './utils/compliance';

/** Shape of a single entry in `components` — same as `ComponentUsage`, but with `files` as an array (JSON has no `Set`) */
export interface HermexScanComponent extends Omit<
  import('./utils/package-distribution').ComponentUsage,
  'files'
> {
  files: string[];
}

/**
 * Shape of an entry in `packages`: `PackageDistribution` with `releases`
 * summarized per bump tier. `output.releases: 'full'` adds every newer
 * release back (#216).
 */
export interface HermexScanPackage extends Omit<
  import('./utils/package-distribution').PackageDistribution,
  'releases'
> {
  releases?: import('./npm-registry/types').PackageReleasesReport;
}

/**
 * Shape of the JSON emitted by `hermex scan --format json`. The optional
 * fields are present by default and omitted, not emptied, when an
 * `output.*` toggle switches them off (#63, #91).
 */
export interface HermexScanResult {
  version: string;
  /** The `name` in the root `package.json`, which `overrides` match on. Absent when it has none. */
  packageName?: string;
  /**
   * The git commit the repo was at. Absent when tracked files had uncommitted
   * changes or git couldn't tell.
   */
  commit?: string;
  /**
   * Identifies the config, without its `output` and `registry` blocks. Two
   * reports with the same hash were judged by the same settings; the code of
   * inline plugins isn't covered.
   */
  configHash: string;
  summary: {
    filesAnalyzed: number;
    /** Files that couldn't be parsed. Nothing in them is in this report. */
    filesFailed: number;
    /** The lockfile couldn't be parsed, so installed versions are missing. */
    lockfileFailed: boolean;
    /** Registry lookups that failed on every try. A package the registry doesn't have isn't one. */
    registryLookupsFailed: number;
    /**
     * Packages the registry doesn't have (404): private ones, usually because
     * the auth token is missing or wrong. No registry rule could check them,
     * and they don't change the verdict (#276).
     */
    registryPackagesNotFound: number;
    /** The number of entries in `packages`. */
    packages: number;
    /** Components traced to a package. Local and `unknown` ones aren't counted. */
    externalComponents: number;
    /** The sum of `usageCount` over `packages`. */
    totalUsages: number;
  };
  /**
   * Every package this repo owns: declared in the root or a workspace `package.json`, a direct
   * dependency in the lockfile, or imported by scanned source (#78). Purely
   * transitive packages are excluded. `usageCount` counts every use and
   * splits into `renderCount`, `callCount` and `otherCount` (#193);
   * `importingFileCount` counts the files importing it (#174). Omitted when `output.packages: false`.
   */
  packages?: HermexScanPackage[];
  /**
   * Every component found, with the package it came from (#79). Omitted
   * when `output.components: false`.
   */
  components?: HermexScanComponent[];
  /**
   * Each versus group's split. `importingFileCount`, which the percentages use, is the
   * number of files importing a side; `usageCount` is how often it is used. See
   * `VersusEntry` (#174). Omitted when `output.versus: false`.
   */
  versus?: import('./utils/versus').VersusResult[];
  /**
   * Every rule hit, in one list; filter on `ruleId`. Always present, since
   * it is part of the verdict.
   */
  ruleViolations: import('./rules/evaluator').RuleViolation[];
  /**
   * `no-outdated-packages` upgrades coming due: the "due in N days"
   * countdown, one per package with nothing overdue yet, soonest first.
   * Empty when the rule didn't run. Never counted in `compliance` (#232).
   */
  pendingUpgrades: import('./rules/no-outdated-packages').PendingUpgradeEntry[];
  /**
   * Names of the packages whose registry lookup failed on every try, sorted.
   * `no-outdated-packages` and `no-deprecated-packages` couldn't check them,
   * so one with no violation isn't known to be fine.
   * `summary.registryLookupsFailed` is how many there are.
   */
  failedRegistryLookups: string[];
  /**
   * The compliance verdict; read `status` rather than re-deriving it (#55).
   * `compliant` is true exactly when `comply` exits 0; `status: 'warning'`
   * doesn't change that. `'incomplete'` is exit 2: no error was found, but
   * part of the repo couldn't be read (#129).
   */
  compliance: {
    status: import('./utils/compliance').ComplianceStatus;
    compliant: boolean;
    counts: {
      errorRuleViolations: number;
      warningRuleViolations: number;
    };
  };
}
