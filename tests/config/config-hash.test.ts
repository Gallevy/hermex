import { describe, expect, it } from 'vitest';
import { hashConfig } from '../../src/config/config-hash';
import { HermexConfigSchema } from '../../src/config/schema';

const hash = (config: unknown) => hashConfig(HermexConfigSchema.parse(config));

const severity = 'error';
const plugin = { name: 'p', hooks: { onRunComplete() {} } };
const base = { rules: { 'no-files': { severity, patterns: ['*.js'] } } };

describe('hashConfig', () => {
  it('is the same for the same settings', () => {
    expect(hash(base)).toBe(hash(structuredClone(base)));
    expect(hash(base)).toMatch(/^[0-9a-f]{12}$/);
  });

  it('ignores how results are shown and fetched, so a rotated token keeps it', () => {
    expect(
      hash({
        ...base,
        output: { format: 'json' },
        registry: { authToken: 'secret', url: 'https://npm.example.com' },
      }),
    ).toBe(hash(base));
  });

  it.each([
    ['a rule', { rules: { 'no-files': { severity, patterns: ['*.ts'] } } }],
    ['an override', { ...base, overrides: [{ match: ['a'], rules: {} }] }],
    ['the scanned files', { ...base, includes: ['src/**/*.ts'] }],
    ['the ignored packages', { ...base, packages: { ignore: ['react'] } }],
    ['the plugins', { ...base, plugins: [plugin] }],
  ])('changes with %s', (_what, changed) => {
    expect(hash(changed)).not.toBe(hash(base));
  });
});
