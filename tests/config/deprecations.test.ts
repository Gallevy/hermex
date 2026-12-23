import { describe, expect, it } from 'vitest';
import { migrateDeprecatedConfig } from '../../src/config/deprecations';

describe('migrateDeprecatedConfig — output.patterns and output.details', () => {
  it('drops both, warns once per key, and keeps the other output settings', () => {
    const { config, warnings } = migrateDeprecatedConfig({
      output: { patterns: 'chart', details: false, packages: 'chart' },
    });

    expect(config).toEqual({ output: { packages: 'chart' } });
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain('`output.patterns` is deprecated');
    expect(warnings[1]).toContain('`output.details` is deprecated');
  });

  it('leaves a config without them untouched, by reference', () => {
    const input = { output: { packages: 'chart' } };
    const { config, warnings } = migrateDeprecatedConfig(input);

    expect(config).toBe(input);
    expect(warnings).toEqual([]);
  });

  // Anything malformed is the schema's error to report, not this module's —
  // it must fall through rather than throwing a less useful error first.
  it('passes non-object and malformed shapes straight through', () => {
    expect(migrateDeprecatedConfig(undefined).config).toBeUndefined();
    expect(migrateDeprecatedConfig('nope').config).toBe('nope');
    expect(migrateDeprecatedConfig({ output: 'nope' })).toEqual({
      config: { output: 'nope' },
      warnings: [],
    });
  });
});
