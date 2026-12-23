/**
 * Config keys hermex still accepts but no longer documents. They are migrated
 * before the schema sees the config, so `HermexConfigSchema` stays
 * `.strict()` and describes only current keys.
 */

/** Legacy rule key → the rule id that replaced it. */
const RENAMED_RULES: Record<string, string> = {
  // `minimumReleaseAge` in Renovate and pnpm means the opposite check, so
  // the old name inverted the meaning for people coming from those tools.
  'release-age': 'no-outdated-packages',
};

/** `output` keys whose section is gone. */
const REMOVED_OUTPUT_KEYS = ['patterns', 'details'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Rewrites one `rules` object, returning the same reference when nothing is
 * deprecated. Authoring both spellings is an error rather than a silent
 * precedence choice.
 */
function migrateRules(
  rules: Record<string, unknown>,
  where: string,
  warnings: string[],
): Record<string, unknown> {
  const present = Object.keys(RENAMED_RULES).filter((old) => old in rules);
  if (present.length === 0) return rules;

  const migrated = { ...rules };
  for (const old of present) {
    const replacement = RENAMED_RULES[old];
    if (replacement in migrated) {
      throw new Error(
        `Config sets both \`${where}['${old}']\` and \`${where}['${replacement}']\`. ` +
          `\`${old}\` is the old name for \`${replacement}\` — keep one, not both.`,
      );
    }
    migrated[replacement] = migrated[old];
    delete migrated[old];
    warnings.push(
      `\`${where}['${old}']\` is deprecated — rename it to \`${where}['${replacement}']\`. ` +
        `The old key still works for now and behaves identically.`,
    );
  }
  return migrated;
}

/**
 * Applies the renames to a raw config's `rules` and every
 * `overrides[].rules`. Anything malformed passes through untouched, for the
 * schema to report.
 */
export function migrateDeprecatedConfig(config: unknown): {
  config: unknown;
  warnings: string[];
} {
  if (!isRecord(config)) return { config, warnings: [] };

  const warnings: string[] = [];
  let next = config;

  // Every value is dropped: oxc-parser is the only parser, so `'swc'` and
  // `'oxc-experimental'` both scan the same way now (#218).
  if ('parser' in config) {
    const { parser: _parser, ...rest } = config;
    next = rest;
    warnings.push(
      '`parser` is deprecated — hermex always parses with oxc-parser now, so remove the key. ' +
        'It is ignored for now and will be rejected in a later release.',
    );
  }

  const authoredOutput = config['output'];
  const removedKeys = isRecord(authoredOutput)
    ? REMOVED_OUTPUT_KEYS.filter((key) => key in authoredOutput)
    : [];
  if (isRecord(authoredOutput) && removedKeys.length > 0) {
    const output = { ...authoredOutput };
    for (const key of removedKeys) {
      delete output[key];
      warnings.push(
        `\`output.${key}\` is deprecated — hermex has no such section any more, so remove the key. ` +
          'It is ignored for now and will be rejected in a later release.',
      );
    }
    next = { ...next, output };
  }

  if (isRecord(config['rules'])) {
    const rules = migrateRules(config['rules'], 'rules', warnings);
    if (rules !== config['rules']) next = { ...next, rules };
  }

  if (Array.isArray(config['overrides'])) {
    let changed = false;
    const overrides = config['overrides'].map((override, index) => {
      if (!isRecord(override) || !isRecord(override['rules'])) return override;
      const rules = migrateRules(
        override['rules'],
        `overrides[${index}].rules`,
        warnings,
      );
      if (rules === override['rules']) return override;
      changed = true;
      return { ...override, rules };
    });
    if (changed) next = { ...next, overrides };
  }

  return { config: next, warnings };
}
