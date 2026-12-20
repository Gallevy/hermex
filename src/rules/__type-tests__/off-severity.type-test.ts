// Compile-time check that severity 'off' can't reach evaluators or package
// rules: they take the resolved config types, and `resolveRules` strips 'off'.
// If an `@ts-expect-error` below stops erroring, `pnpm run typecheck` fails.
//
// `no-outdated-packages` and `no-deprecated-packages` are absent: they keep
// 'off' entries on purpose (see `ResolvedReleaseAgeRuleConfig`), and each
// evaluator's own `severity === 'off'` check is unit-tested.
//
// Keep each check on one line: `@ts-expect-error` covers only the next line.

import { evaluateFileRules } from '../file-rules';
import { evaluateMaxFileSize } from '../max-file-size';
import { evaluateScriptRules } from '../script-rules';
import { evaluatePackageFieldRules } from '../package-field-rules';
import { evaluateEngineVersion } from '../engine-version';
import { evaluateCodeowners } from '../codeowners';
import { evaluateRules } from '../evaluator';
import {
  detectForbiddenPackages,
  detectRequiredPackages,
} from '../../utils/package-rules';
import type { RulesConfig } from '../../config/types';
import type { HermexConfig } from '../../config/schema';

declare const resolvedRules: import('../../config/types').ResolvedRulesConfig;
declare const resolvedConfig: import('../../config/types').ResolvedHermexConfig;

// The resolved shape is accepted, so the failures below come from the
// resolved-vs-raw difference and nothing else.
evaluateFileRules('.', resolvedRules, []);
evaluateMaxFileSize('.', resolvedRules, []);
evaluateScriptRules('.', resolvedRules);
evaluatePackageFieldRules('.', resolvedRules);
evaluateEngineVersion('.', resolvedRules);
evaluateCodeowners('.', resolvedRules, []);
evaluateRules('.', resolvedRules, []);
detectForbiddenPackages([], resolvedConfig);
detectRequiredPackages([], resolvedConfig);

// An unresolved config must be rejected at every entry point.
declare const wideRules: RulesConfig;
declare const wideConfig: HermexConfig;
// @ts-expect-error — evaluateFileRules must require ResolvedRulesConfig
evaluateFileRules('.', wideRules, []);
// @ts-expect-error — evaluateMaxFileSize must require ResolvedRulesConfig
evaluateMaxFileSize('.', wideRules, []);
// @ts-expect-error — evaluateScriptRules must require ResolvedRulesConfig
evaluateScriptRules('.', wideRules);
// @ts-expect-error — evaluatePackageFieldRules must require ResolvedRulesConfig
evaluatePackageFieldRules('.', wideRules);
// @ts-expect-error — evaluateEngineVersion must require ResolvedRulesConfig
evaluateEngineVersion('.', wideRules);
// @ts-expect-error — evaluateCodeowners must require ResolvedRulesConfig
evaluateCodeowners('.', wideRules, []);
// @ts-expect-error — evaluateRules must require ResolvedRulesConfig
evaluateRules('.', wideRules, []);
// @ts-expect-error — detectForbiddenPackages must require ResolvedHermexConfig
detectForbiddenPackages([], wideConfig);
// @ts-expect-error — detectRequiredPackages must require ResolvedHermexConfig
detectRequiredPackages([], wideConfig);
