import { isPluginViolation } from './shared';
import type { CoreRuleViolation, RuleViolation } from './shared';

/**
 * Whether a rule's result can change without a commit, because it also depends
 * on the registry or the date. `--from` runs those rules again and keeps the
 * saved result of the others.
 *
 * Every rule must be listed, so a new one can't be left out by accident. One
 * marked `true` belongs in `runLiveRules`, and may read only what the JSON
 * report saves.
 */
export const CHANGES_WITHOUT_COMMIT: Record<
  CoreRuleViolation['ruleId'],
  boolean
> = {
  'no-files': false,
  'require-files': false,
  'max-file-size': false,
  'require-packages': false,
  'no-packages': false,
  'no-deprecated-packages': true,
  'require-scripts': false,
  'require-package-fields': false,
  'no-package-fields': false,
  'require-engine-version': false,
  'require-codeowners': false,
  'no-outdated-packages': true,
};

/** The saved violations that still hold for the same commit. Plugin findings
 * are among them, because `--from` doesn't run plugins. */
export function keepSavedViolations(violations: RuleViolation[]): {
  core: RuleViolation[];
  plugin: RuleViolation[];
} {
  return {
    core: violations.filter(
      (v) => !isPluginViolation(v) && !CHANGES_WITHOUT_COMMIT[v.ruleId],
    ),
    plugin: violations.filter(isPluginViolation),
  };
}
