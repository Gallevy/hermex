/**
 * Config keys hermex still accepts but no longer documents. They are migrated
 * before the schema sees the config, so `HermexConfigSchema` stays
 * `.strict()` and describes only current keys.
 */

/** `output` keys whose section is gone. */
const REMOVED_OUTPUT_KEYS = ['patterns', 'details'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Drops the removed keys from a raw config. Anything malformed passes through
 * untouched, for the schema to report.
 */
export function migrateDeprecatedConfig(config: unknown): {
  config: unknown;
  warnings: string[];
} {
  if (!isRecord(config)) return { config, warnings: [] };

  const authoredOutput = config['output'];
  if (!isRecord(authoredOutput)) return { config, warnings: [] };

  const removedKeys = REMOVED_OUTPUT_KEYS.filter(
    (key) => key in authoredOutput,
  );
  if (removedKeys.length === 0) return { config, warnings: [] };

  const output = { ...authoredOutput };
  for (const key of removedKeys) delete output[key];
  const warnings = removedKeys.map(
    (key) =>
      `\`output.${key}\` is deprecated — hermex has no such section any more, so remove the key. ` +
      'It is ignored for now and will be rejected in a later release.',
  );
  return { config: { ...config, output }, warnings };
}
