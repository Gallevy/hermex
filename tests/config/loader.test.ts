import { describe, it, expect, afterEach, vi } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { loadConfig } from '../../src/config/loader';

describe('loadConfig', () => {
  const dirs: string[] = [];

  afterEach(() => {
    for (const dir of dirs.splice(0))
      rmSync(dir, { recursive: true, force: true });
  });

  function scratchDir(): string {
    const dir = mkdtempSync(join(tmpdir(), 'hermex-loader-'));
    dirs.push(dir);
    return dir;
  }

  /** Each test needs a uniquely-named file — Node caches ES modules by URL. */
  function writeConfig(dir: string, contents: string): string {
    const path = join(dir, `config-${randomUUID()}.ts`);
    writeFileSync(path, contents, 'utf8');
    return path;
  }

  it('returns the all-defaults config when no config file exists and no explicitPath is given', async () => {
    const cwd = scratchDir();
    const result = await loadConfig(cwd);
    expect(result.includes).toEqual(['**/*.{tsx,jsx,ts,js}']);
  });

  it('throws when explicitPath points at a missing file', async () => {
    const cwd = scratchDir();
    await expect(
      loadConfig(cwd, join(cwd, 'does-not-exist.ts')),
    ).rejects.toThrow(/Config file not found/);
  });

  it('loads a valid config with a default export', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { includes: ['a/**'] };`,
    );
    const result = await loadConfig(cwd, configPath);
    expect(result.includes).toEqual(['a/**']);
  });

  it('throws when the config file has only a named export, no default', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export const config = { includes: ['a/**'] };`,
    );
    await expect(loadConfig(cwd, configPath)).rejects.toThrow(
      /no default export/,
    );
  });

  it('throws a zod error when the config value fails the schema', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { includes: 'not-an-array' };`,
    );
    await expect(loadConfig(cwd, configPath)).rejects.toThrow();
  });

  // `maxSize` is the one config value that is normalized on parse rather
  // than passed through — everything downstream reads whole bytes.
  it('normalizes a max-file-size maxSize string into bytes', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { rules: { 'max-file-size': { severity: 'error', patterns: ['**/*.svg'], maxSize: '200kb' } } };`,
    );
    const result = await loadConfig(cwd, configPath);
    expect(result.rules['max-file-size']).toEqual({
      severity: 'error',
      patterns: ['**/*.svg'],
      maxSize: 204800,
    });
  });

  it('leaves a numeric max-file-size maxSize as bytes', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { rules: { 'max-file-size': [{ severity: 'warn', patterns: ['**/*.png'], maxSize: 4096 }] } };`,
    );
    const result = await loadConfig(cwd, configPath);
    expect(result.rules['max-file-size']).toEqual([
      { severity: 'warn', patterns: ['**/*.png'], maxSize: 4096 },
    ]);
  });

  it('throws, naming the value, when maxSize is not a valid size', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { rules: { 'max-file-size': { severity: 'error', patterns: ['**/*.svg'], maxSize: '200 gigabytes' } } };`,
    );
    await expect(loadConfig(cwd, configPath)).rejects.toThrow(
      /Invalid file size .*200 gigabytes/,
    );
  });

  it('throws when the config has an unrecognized key', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(cwd, `export default { rulez: {} };`);
    await expect(loadConfig(cwd, configPath)).rejects.toThrow(
      /[Uu]nrecognized|unknown/,
    );
  });

  it('accepts a custom npm registry under releaseAge.registry (#205)', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { releaseAge: { registry: 'https://artifactory.example/api/npm/npm' } };`,
    );
    const result = await loadConfig(cwd, configPath);
    expect(result.releaseAge.registry).toBe(
      'https://artifactory.example/api/npm/npm',
    );
  });

  it('rejects a releaseAge.registry that is not a URL', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { releaseAge: { registry: 'not a url' } };`,
    );
    await expect(loadConfig(cwd, configPath)).rejects.toThrow();
  });

  it('leaves releaseAge.registry unset by default', async () => {
    const cwd = scratchDir();
    const result = await loadConfig(cwd);
    expect(result.releaseAge.registry).toBeUndefined();
  });

  it('defaults parser to swc when the config does not set one', async () => {
    const cwd = scratchDir();
    const result = await loadConfig(cwd);
    expect(result.parser).toBe('swc');
  });

  it('accepts parser: oxc-experimental', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { parser: 'oxc-experimental' };`,
    );
    const result = await loadConfig(cwd, configPath);
    expect(result.parser).toBe('oxc-experimental');
  });

  it('rejects a parser name that is not a known front-end', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(cwd, `export default { parser: 'babel' };`);
    await expect(loadConfig(cwd, configPath)).rejects.toThrow();
  });

  // The deprecated-key migration runs inside loadConfig, before Zod — these
  // pin the seam itself, not just `migrateDeprecatedConfig` in isolation
  // (tests/config/deprecations.test.ts covers the migration rules).
  it('migrates a legacy `release-age` rule and warns on stderr', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { rules: { 'release-age': [{ severity: 'error', patterns: ['moment'] }] } };`,
    );
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await loadConfig(cwd, configPath);

    expect(result.rules['no-outdated-packages']).toEqual([
      expect.objectContaining({ severity: 'error', patterns: ['moment'] }),
    ]);
    // Warnings go to stderr so `--format json` on stdout stays parseable.
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0][0]).toContain("rules['release-age']");
    warn.mockRestore();
  });

  it('loads a config using the current rule key without warning', async () => {
    const cwd = scratchDir();
    const configPath = writeConfig(
      cwd,
      `export default { rules: { 'no-outdated-packages': [{ severity: 'warn', patterns: ['**'] }] } };`,
    );
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await loadConfig(cwd, configPath);

    expect(result.rules['no-outdated-packages']).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
