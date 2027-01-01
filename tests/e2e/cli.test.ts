import { describe, it, expect, beforeAll } from 'vitest';
import { spawnSync, execSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import {
  mkdtempSync,
  rmSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import packageJson from '../../package.json';
import { run as runInProcess } from './run';

const ROOT = resolve(__dirname, '../..');
const CLI = join(ROOT, 'dist', 'cli.mjs');
const FIXTURES = join(ROOT, 'fixtures');

beforeAll(() => {
  execSync('pnpm run build', { cwd: ROOT, encoding: 'utf8' });
});

const run = (args: string[], cwd = FIXTURES) => runInProcess(args, cwd);

/** Starts the built CLI as its own process, as a user does. About 0.3 s each. */
function spawnCli(args: string[], env = process.env) {
  return spawnSync('node', [CLI, ...args], {
    cwd: FIXTURES,
    encoding: 'utf8',
    env,
  });
}

describe('CLI smoke tests', () => {
  it('--version prints the correct version', () => {
    const result = spawnCli(['--version']);
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe(packageJson.version);
  });

  it('--help exits cleanly and mentions hermex', () => {
    const result = spawnCli(['--help']);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/hermex/i);
  });

  it('scan completes without error', () => {
    const result = spawnCli(['scan']);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/Analysis complete/);
  });

  it('scan output includes the current version', async () => {
    const result = await run(['scan']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(`hermex v${packageJson.version}`);
  });

  it('--config loads an explicit config file', async () => {
    const configPath = join(FIXTURES, 'hermex.config.ts');
    const result = await run(['scan', '--config', configPath], ROOT);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/Analysis complete/);
  });

  it('--config throws when the file does not exist', async () => {
    const result = await run([
      'scan',
      '--config',
      '/nonexistent/hermex.config.ts',
    ]);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/Config file not found/);
  });

  it('import type in config is erased at runtime (no ERR_MODULE_NOT_FOUND)', () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-importtype.config.ts',
    );
    const result = spawnCli(['scan', '--config', configPath]);
    expect(result.status).toBe(0);
    expect(result.stderr).not.toMatch(/ERR_MODULE_NOT_FOUND/);
    expect(result.stdout).toMatch(/Analysis complete/);
  });

  it('a config authored with defineConfig loads and runs (#19)', () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-defineconfig.config.ts',
    );
    const result = spawnCli(['scan', '--config', configPath]);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/Analysis complete/);
  });

  it('output.format json emits valid JSON to stdout', async () => {
    const configPath = join(ROOT, 'tests', 'e2e', 'hermex-json.config.ts');
    const result = await run(['scan', '--config', configPath]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.version).toBe(packageJson.version);
    expect(parsed.packageName).toBe(
      JSON.parse(readFileSync(join(FIXTURES, 'package.json'), 'utf8')).name,
    );
    expect(parsed).toHaveProperty('summary');
    expect(parsed).toHaveProperty('packages');
    expect(parsed).toHaveProperty('components');
    expect(parsed.summary).toHaveProperty('filesAnalyzed');
    // `summary` is part of the public contract, so a new key is deliberate.
    expect(Object.keys(parsed.summary)).toEqual([
      'filesAnalyzed',
      'filesFailed',
      'lockfileFailed',
      'registryLookupsFailed',
      'registryPackagesNotFound',
      'packages',
      'externalComponents',
      'totalUsages',
    ]);
    // scan --format json carries the same official compliance verdict as
    // comply, so consumers get a canonical status off either command (#55).
    expect(parsed).toHaveProperty('compliance');
    expect(parsed.compliance).toHaveProperty('status');
    expect(['compliant', 'warning', 'incomplete', 'non-compliant']).toContain(
      parsed.compliance.status,
    );
  });

  // #63/#91: output.* used to gate only the human printers, so `components:
  // false` still shipped a full components[] — the largest part of a stored
  // scan file — and consumers had to strip it downstream.
  it('output.* section toggles omit the matching fields from --format json', async () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-json-trimmed.config.ts',
    );
    const result = await run(['scan', '--config', configPath]);
    expect(result.status).toBe(0);

    const parsed = JSON.parse(result.stdout);
    expect(parsed).not.toHaveProperty('components');
    expect(parsed).not.toHaveProperty('packages');
    expect(parsed).not.toHaveProperty('versus');
    // The counters and the verdict are never gated — CI reads those.
    expect(parsed.summary).toHaveProperty('filesAnalyzed');
    expect(parsed).toHaveProperty('ruleViolations');
    expect(parsed).toHaveProperty('compliance');
  });

  it('keeps ruleViolations in comply --format json even with output.rules false', async () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-json-trimmed.config.ts',
    );
    const result = await run(['comply', '--config', configPath]);
    expect(result.status).toBe(1);

    const parsed = JSON.parse(result.stdout);
    expect(parsed.compliance.status).toBe('non-compliant');
    expect(
      parsed.ruleViolations.some(
        (v: { ruleId: string }) => v.ruleId === 'require-files',
      ),
    ).toBe(true);
  });

  it('skips .d.ts files instead of reporting them as parse errors (#22)', async () => {
    const configPath = join(ROOT, 'tests', 'e2e', 'hermex-dts.config.ts');
    const result = await run(['scan', '--config', configPath]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    // Only consumer.tsx is analyzed — shim.d.ts is excluded, not parsed and
    // not reported as a parse error.
    expect(parsed.summary.filesAnalyzed).toBe(1);
  });

  it('scan stdout has no "failed to parse" warning for a .d.ts-only fixture', async () => {
    const configPath = join(ROOT, 'tests', 'e2e', 'hermex-dts.config.ts');
    const result = await run(['scan', '--config', configPath]);
    expect(result.stdout + result.stderr).not.toMatch(/failed to parse/i);
  });

  it('routes parse-error diagnostics to stderr under output.format json, leaving stdout pure JSON (#23)', async () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-broken-json.config.ts',
    );
    const result = await run(['scan', '--config', configPath]);
    expect(result.status).toBe(0);
    // stdout must be valid JSON on its own, no leading diagnostic text
    expect(() => JSON.parse(result.stdout)).not.toThrow();
    const parsed = JSON.parse(result.stdout);
    expect(parsed).toHaveProperty('summary');
    // the diagnostic must have gone to stderr instead
    expect(result.stderr).toMatch(/failed to parse/i);
    expect(result.stderr).toMatch(/unparseable\.tsx/);
  });

  it('keeps parse-error diagnostics on stdout in human (non-JSON) mode', async () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-broken-human.config.ts',
    );
    const result = await run(['scan', '--config', configPath]);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/failed to parse/i);
  });

  it('--format json overrides a human-format config and emits valid JSON', async () => {
    const result = await run(['scan', '--format', 'json']);
    expect(result.status).toBe(0);
    expect(() => JSON.parse(result.stdout)).not.toThrow();
    const parsed = JSON.parse(result.stdout);
    expect(parsed).toHaveProperty('summary');
  });

  it('--format bogus exits non-zero with a clear message', async () => {
    const result = await run(['scan', '--format', 'bogus']);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/human|json/i);
  });

  it('NO_COLOR=1 strips all ANSI escape codes from stdout, even when color would otherwise be forced on', () => {
    const result = spawnCli(['scan'], {
      ...process.env,
      FORCE_COLOR: '1',
      NO_COLOR: '1',
    });
    expect(result.status).toBe(0);
    // oxlint-disable-next-line no-control-regex -- asserting the ANSI escape byte is absent
    expect(result.stdout).not.toMatch(/\x1b\[/);
  });

  it('--no-color strips all ANSI escape codes from stdout, even when color would otherwise be forced on', () => {
    const env: NodeJS.ProcessEnv = { ...process.env, FORCE_COLOR: '1' };
    delete env.NO_COLOR;
    const result = spawnCli(['scan', '--no-color'], env);
    expect(result.status).toBe(0);
    // oxlint-disable-next-line no-control-regex -- asserting the ANSI escape byte is absent
    expect(result.stdout).not.toMatch(/\x1b\[/);
  });
});

describe('comply command', () => {
  // The Packages table belongs to `no-outdated-packages`, so it appears
  // exactly when that rule is on — not merely when the registry was
  // consulted. Those were the same thing only while release facts were
  // gated on the policy; they are not any more (#189), and a
  // `no-deprecated-packages`-only run briefly grew a table because of it.
  it('prints the Packages table only when no-outdated-packages is on', async () => {
    const deprecatedOnly = await run([
      'comply',
      '--config',
      'configs/deprecated-packages.config.ts',
    ]);
    expect(deprecatedOnly.stdout).not.toContain('📦 Packages');

    const outdated = await run([
      'comply',
      '--config',
      'configs/release-age.config.ts',
    ]);
    expect(outdated.stdout).toContain('📦 Packages');
    expect(outdated.stdout).toContain('Minimum target');
  });

  // `scan` gates the table on `output.packages`, not on any rule, so it is
  // the path where facts-without-a-rule actually reaches the renderer. The
  // columns belong to `no-outdated-packages`; with it off they must not
  // appear, however much registry data another rule caused to be fetched.
  it('scan shows the plain Version column when only no-deprecated-packages is on', async () => {
    const result = await run([
      'scan',
      '--config',
      'configs/deprecated-packages.config.ts',
    ]);
    expect(result.stdout).toContain('📦 Packages');
    expect(result.stdout).toContain('Version');
    expect(result.stdout).not.toContain('Minimum target');
    expect(result.stdout).not.toContain('Installed');
  });

  it('scan prints the sections it shares with comply in the same order', async () => {
    const sections = ['🔍 Rules', '📦 Packages', '⚖️ Versus'];
    for (const command of ['scan', 'comply']) {
      const { stdout } = await run([
        command,
        '--config',
        'configs/release-age.config.ts',
      ]);
      const positions = sections.map((section) => stdout.indexOf(section));
      expect(positions, command).not.toContain(-1);
      expect(positions, command).toEqual([...positions].sort((a, b) => a - b));
    }
  });

  it('exits 1 when an error-severity rule violation is present', () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-comply-fail.config.ts',
    );
    const result = spawnCli(['comply', '--config', configPath]);
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/Not compliant/);
  });

  it('exits 0 when there are no mandatory violations', async () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-comply-pass.config.ts',
    );
    const result = await run(['comply', '--config', configPath]);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/Compliant/);
  });

  it('exits 2, not 0, when a file cannot be parsed (#129)', async () => {
    const config = join(ROOT, 'tests', 'e2e', 'hermex-broken-human.config.ts');
    const human = await run(['comply', '--config', config]);
    expect(human.status).toBe(2);
    expect(human.stdout).toContain('Could not verify');
    expect(human.stdout).not.toContain('Compliant');

    const json = await run(['comply', '--config', config, '--format', 'json']);
    expect(json.status).toBe(2);
    const parsed = JSON.parse(json.stdout);
    expect(parsed.compliance.status).toBe('incomplete');
    expect(parsed.summary.filesFailed).toBe(1);
  });

  describe('when no files match includes (#272)', () => {
    const config = join(ROOT, 'tests/e2e/hermex-comply-nofiles.config.ts');
    const failing = join(
      ROOT,
      'tests/e2e/hermex-comply-nofiles-fail.config.ts',
    );

    it('comply exits 2 and says why', async () => {
      const result = await run(['comply', '--config', config]);
      expect(result.status).toBe(2);
      expect(result.stdout).toContain('Could not verify');
      expect(result.stdout).toContain('No files matched `includes`');
      expect(result.stdout).not.toContain('Analysis complete');
    });

    it.each([
      ['scan', 0],
      ['comply', 2],
    ])('%s prints the JSON report and exits %i', async (command, status) => {
      const result = await run([
        command,
        '--config',
        config,
        '--format',
        'json',
      ]);
      expect(result.status).toBe(status);
      const parsed = JSON.parse(result.stdout);
      expect(parsed.summary.filesAnalyzed).toBe(0);
      expect(parsed.packages.length).toBeGreaterThan(0);
      expect(parsed.compliance.status).toBe('incomplete');
    });

    it('comply still finds a forbidden package and exits 1', async () => {
      const result = await run([
        'comply',
        '--config',
        failing,
        '--format',
        'json',
      ]);
      expect(result.status).toBe(1);
      const parsed = JSON.parse(result.stdout);
      expect(parsed.compliance.status).toBe('non-compliant');
      expect(parsed.ruleViolations).toMatchObject([
        { ruleId: 'no-packages', packageName: 'react' },
      ]);
    });
  });

  it('output.format json emits valid JSON and still exits non-zero on violations', async () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-comply-json.config.ts',
    );
    const result = await run(['comply', '--config', configPath]);
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    expect(parsed).toHaveProperty('ruleViolations');
    expect(parsed.ruleViolations).toHaveLength(1);
    expect(parsed.ruleViolations[0].severity).toBe('error');
  });

  it("json output carries the official compliance verdict: 'non-compliant' on an error rule, matching the exit code (#55)", async () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-comply-json.config.ts',
    );
    const result = await run(['comply', '--config', configPath]);
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.compliance.status).toBe('non-compliant');
    expect(parsed.compliance.compliant).toBe(false);
    expect(parsed.compliance.counts.errorRuleViolations).toBe(1);
  });

  it("json output reports status 'warning' for a warn-severity rule while still exiting 0 — the key #55 case consumers mis-mapped", async () => {
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-comply-warning.config.ts',
    );
    const result = await run(['comply', '--config', configPath]);
    // A warn-severity rule is advisory: comply still passes (exit 0)...
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    // ...but the official status distinguishes it from a clean 'compliant'.
    expect(parsed.compliance.status).toBe('warning');
    expect(parsed.compliance.compliant).toBe(true);
    expect(parsed.compliance.counts.warningRuleViolations).toBe(1);
  });

  it("json output reports status 'compliant' when the only signals are info/advisory, not 'warning' (#55)", async () => {
    // hermex-comply-pass has only an info no-files rule (matches
    // fixtures/hermex.config.ts), so nothing is at error or warn severity.
    const configPath = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-comply-pass.config.ts',
    );
    const result = await run([
      'comply',
      '--config',
      configPath,
      '--format',
      'json',
    ]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.compliance.status).toBe('compliant');
    expect(parsed.compliance.compliant).toBe(true);
  });

  it('runs the full pipeline and reports all violations, not just the first', async () => {
    // fixtures/hermex.config.ts has multiple error-severity rules configured
    // and none of the required conditions are met — comply must not fail fast.
    const result = await run(['comply']);
    expect(result.status).toBe(1);
    const errorLines = result.stdout
      .split('\n')
      .filter((line) => line.includes('🔴'));
    expect(errorLines.length).toBeGreaterThan(1);
  });

  it('includes the Versus section, same as scan', async () => {
    // fixtures/hermex.config.ts also configures a `versus` comparison —
    // comply should show it too, not just scan.
    const result = await run(['comply']);
    expect(result.stdout).toMatch(/Versus/);
    expect(result.stdout).toContain('Design System Migration');
  });

  it('--summary-file writes an ANSI-free markdown summary alongside the normal report (#31)', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'hermex-summary-e2e-'));
    try {
      const summaryPath = join(tempDir, 'summary.md');
      const configPath = join(
        ROOT,
        'tests',
        'e2e',
        'hermex-comply-fail.config.ts',
      );
      const result = await run([
        'comply',
        '--config',
        configPath,
        '--summary-file',
        summaryPath,
      ]);
      expect(result.status).toBe(1);
      expect(result.stdout).toMatch(/Not compliant/); // full report on stdout, unchanged
      expect(existsSync(summaryPath)).toBe(true);
      const content = readFileSync(summaryPath, 'utf8');
      // oxlint-disable-next-line no-control-regex -- asserting the ANSI escape byte is absent
      expect(content).not.toMatch(/\x1b\[/);
      expect(content).toMatch(/Not compliant/);
      expect(content).not.toMatch(/Versus/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('--summary-file writes a Compliant summary when there are no mandatory violations', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'hermex-summary-e2e-'));
    try {
      const summaryPath = join(tempDir, 'summary.md');
      const configPath = join(
        ROOT,
        'tests',
        'e2e',
        'hermex-comply-pass.config.ts',
      );
      const result = await run([
        'comply',
        '--config',
        configPath,
        '--summary-file',
        summaryPath,
      ]);
      expect(result.status).toBe(0);
      expect(existsSync(summaryPath)).toBe(true);
      const content = readFileSync(summaryPath, 'utf8');
      expect(content).toMatch(/Compliant/);
      expect(content).not.toMatch(/Not compliant/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('--summary-title overrides the default heading in the --summary-file output', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'hermex-summary-e2e-'));
    try {
      const summaryPath = join(tempDir, 'summary.md');
      const configPath = join(
        ROOT,
        'tests',
        'e2e',
        'hermex-comply-pass.config.ts',
      );
      const result = await run([
        'comply',
        '--config',
        configPath,
        '--summary-file',
        summaryPath,
        '--summary-title',
        'Custom CI Title',
      ]);
      expect(result.status).toBe(0);
      const content = readFileSync(summaryPath, 'utf8');
      expect(content).toContain('# Custom CI Title');
      expect(content).not.toContain('# Hermex Compliance Report');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  // The embedding case (#197): a caller with its own heading and pass/fail
  // badge drops both, and the violation count still says how much failed.
  it('--no-summary-title and --no-summary-verdict leave only the detail and the count', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'hermex-summary-e2e-'));
    try {
      const summaryPath = join(tempDir, 'summary.md');
      const configPath = join(
        ROOT,
        'tests',
        'e2e',
        'hermex-comply-fail.config.ts',
      );
      const result = await run([
        'comply',
        '--config',
        configPath,
        '--summary-file',
        summaryPath,
        '--no-summary-title',
        '--no-summary-verdict',
      ]);
      expect(result.status).toBe(1);
      expect(result.stdout).toMatch(/Not compliant/); // terminal verdict unchanged
      const content = readFileSync(summaryPath, 'utf8');
      expect(content).not.toMatch(/^# /m);
      expect(content).not.toMatch(/Not compliant/);
      expect(content).toMatch(/mandatory violations? found/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('rejects an empty --summary-title and points at --no-summary-title', async () => {
    const result = await run(['comply', '--summary-title', '']);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('--no-summary-title');
  });

  it('--summary-file still writes the file when the primary format is json', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'hermex-summary-e2e-'));
    try {
      const summaryPath = join(tempDir, 'summary.md');
      const configPath = join(
        ROOT,
        'tests',
        'e2e',
        'hermex-comply-json.config.ts',
      );
      const result = await run([
        'comply',
        '--config',
        configPath,
        '--summary-file',
        summaryPath,
      ]);
      expect(result.status).toBe(1);
      expect(() => JSON.parse(result.stdout)).not.toThrow();
      expect(existsSync(summaryPath)).toBe(true);
      const content = readFileSync(summaryPath, 'utf8');
      expect(content).toMatch(/Not compliant/);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

describe('rule overrides (repo-scoped rules)', () => {
  const configPath = join(ROOT, 'tests', 'e2e', 'hermex-overrides.config.ts');

  it('applies the override rule on top of the base rule when the repo package.json name matches', async () => {
    const cwd = join(ROOT, 'tests', 'e2e', 'overrides-fixture'); // package.json name: @acme/checkout
    const result = await run(
      ['comply', '--config', configPath, '--format', 'json'],
      cwd,
    );
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    const messages = parsed.ruleViolations.map(
      (v: { message?: string }) => v.message,
    );
    expect(messages).toContain('base rule');
    expect(messages).toContain('override rule');
  });

  it('does not apply the override rule when the repo package.json name does not match', async () => {
    const cwd = join(ROOT, 'tests', 'e2e', 'overrides-fixture-other'); // package.json name: @acme/other-app
    const result = await run(
      ['comply', '--config', configPath, '--format', 'json'],
      cwd,
    );
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    const messages = parsed.ruleViolations.map(
      (v: { message?: string }) => v.message,
    );
    expect(messages).toContain('base rule');
    expect(messages).not.toContain('override rule');
  });

  it('applies overrides when the config is discovered from cwd, not passed via --config', async () => {
    const cwd = join(ROOT, 'tests', 'e2e', 'overrides-fixture'); // has its own hermex.config.ts
    const result = await run(['comply', '--format', 'json'], cwd);
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    const messages = parsed.ruleViolations.map(
      (v: { message?: string }) => v.message,
    );
    expect(messages).toContain('base rule');
    expect(messages).toContain('override rule');
  });
});

describe('rule overrides — severity "off" and downgrade', () => {
  const configPath = join(
    ROOT,
    'tests',
    'e2e',
    'hermex-overrides-severity.config.ts',
  );

  it('an override with severity "off" fully exempts a repo from an org-wide error rule', async () => {
    const cwd = join(ROOT, 'tests', 'e2e', 'overrides-fixture-off'); // package.json name: @acme/legacy-off, no @acme/shell installed
    const result = await run(
      ['comply', '--config', configPath, '--format', 'json'],
      cwd,
    );
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ruleViolations).toEqual([]);
    expect(parsed.compliance.status).toBe('compliant');
  });

  it('an override with a different severity downgrades an org-wide error rule to warn', async () => {
    const cwd = join(ROOT, 'tests', 'e2e', 'overrides-fixture-warn'); // package.json name: @acme/legacy-warn, no @acme/shell installed
    const result = await run(
      ['comply', '--config', configPath, '--format', 'json'],
      cwd,
    );
    expect(result.status).toBe(0); // warn-severity violations never fail comply
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ruleViolations).toHaveLength(1);
    expect(parsed.ruleViolations[0]).toMatchObject({
      severity: 'warn',
      message: 'shell required (downgraded for this repo)',
    });
    expect(parsed.compliance.status).toBe('warning');
  });

  it('a repo matching neither override still gets the full-severity org-wide rule', async () => {
    const cwd = join(ROOT, 'tests', 'e2e', 'overrides-fixture-other'); // package.json name: @acme/other-app
    const result = await run(
      ['comply', '--config', configPath, '--format', 'json'],
      cwd,
    );
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ruleViolations).toHaveLength(1);
    expect(parsed.ruleViolations[0]).toMatchObject({
      severity: 'error',
      message: 'shell required',
    });
  });
});

describe('rule severity "off" authored directly in the base config (no overrides at all)', () => {
  it('a base rule with severity "off" never produces a violation, with zero overrides configured', async () => {
    const configPath = join(ROOT, 'tests', 'e2e', 'hermex-base-off.config.ts');
    const cwd = join(ROOT, 'tests', 'e2e', 'overrides-fixture-other'); // any repo works — no overrides involved
    const result = await run(
      ['comply', '--config', configPath, '--format', 'json'],
      cwd,
    );
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ruleViolations).toEqual([]);
    expect(parsed.compliance.status).toBe('compliant');
  });
});

// End-to-end coverage of the package inventory's axes. These run the real
// CLI against fixtures/package.json + fixtures/pnpm-lock.yaml, which are
// built so each axis has a package of its own — the wiring in
// src/commands/pipeline.ts (reading the manifest, threading it into the
// aggregator) exists only in the spawned process, so unit tests cannot
// reach it.
describe('package inventory axes (end to end)', () => {
  const inventoryConfig = (name: string) =>
    join(ROOT, 'tests', 'e2e', `hermex-inventory-${name}.config.ts`);

  it('forbids a package declared in package.json but never imported (#75)', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('declared'),
    ]);
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ruleViolations).toEqual([
      {
        ruleId: 'no-packages',
        severity: 'error',
        patterns: ['moment'],
        message: 'Use date-fns',
        packageName: 'moment',
      },
    ]);
    expect(parsed.compliance.status).toBe('non-compliant');
  });

  // #77: the whole point of the merge — a consumer reading only
  // `ruleViolations` used to miss every no-packages hit.
  it('emits no separate bannedPackageViolations field', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('declared'),
    ]);
    const parsed = JSON.parse(result.stdout);
    expect(parsed).not.toHaveProperty('bannedPackageViolations');
    // Depends on whether this checkout has changes; git-commit.test.ts covers it.
    delete parsed.commit;
    expect(Object.keys(parsed)).toEqual([
      'version',
      'packageName',
      'configHash',
      'summary',
      'packages',
      'components',
      'versus',
      'ruleViolations',
      'pendingUpgrades',
      'failedRegistryLookups',
      'compliance',
    ]);
  });

  // Before #78 this package was absent from packages[] entirely — it has no
  // measured usage, and that array only held used packages. It is a real
  // dependency of the fixture repo, so it now has a row proving the declared
  // axis reached the reported view, not just the rule.
  it('gives that declared-but-unimported package a zero-usage packages[] row', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('declared'),
    ]);
    const parsed = JSON.parse(result.stdout);
    const moment = parsed.packages.find(
      (p: { packageName: string }) => p.packageName === 'moment',
    );
    expect(moment).toMatchObject({
      packageName: 'moment',
      declaredIn: ['devDependencies'],
      usageCount: 0,
      componentCount: 0,
    });
  });

  // A purely transitive dependency is in the lockfile but is not the repo's
  // to add or remove, so `packages[]` stays the repo's own dependency
  // surface rather than the whole lockfile.
  it('leaves a purely transitive dependency out of packages[]', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('transitive'),
    ]);
    const parsed = JSON.parse(result.stdout);
    expect(
      parsed.packages.map((p: { packageName: string }) => p.packageName),
    ).not.toContain('js-tokens');
  });

  it('names the forbidden package in the human-readable Rules table', async () => {
    const result = await run(['comply']); // fixtures/hermex.config.ts forbids moment
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/no-packages/);
    expect(result.stdout).toMatch(/moment is forbidden/);
  });

  it('does not forbid a purely transitive dependency the repo cannot remove', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('transitive'),
    ]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ruleViolations).toEqual([]);
    expect(parsed.compliance.status).toBe('compliant');
  });

  it('forbids a package that is imported without being declared', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('undeclared'),
    ]);
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ruleViolations).toHaveLength(1);
    expect(parsed.ruleViolations[0].ruleId).toBe('no-packages');
    expect(parsed.ruleViolations[0].packageName).toBe('react-dom');
  });

  it('packages.ignore drops a package from no-packages while it still satisfies require-packages', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('ignored'),
    ]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ruleViolations).toEqual([]);
  });

  it('a declared but uninstalled package is forbiddable yet does not satisfy require-packages', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('uninstalled'),
    ]);
    expect(result.status).toBe(1);
    const parsed = JSON.parse(result.stdout);
    // Both rules fire on the same package, from different axes, into the
    // same list — no-packages reads the declared axis (eslint is in
    // package.json), require-packages the installed axis (it is not in the
    // lockfile, so the requirement is genuinely unsatisfied).
    expect(
      parsed.ruleViolations.map((v: { ruleId: string }) => v.ruleId),
    ).toEqual(['no-packages', 'require-packages']);
    expect(parsed.ruleViolations[0].packageName).toBe('eslint');
  });

  // #77 regression guard, end to end: the `uninstalled` fixture is the only
  // one producing an error no-packages hit AND another error rule
  // violation at once — the shape that double-reported while the verdict
  // still added a separate banned-package bucket on top of the rule bucket.
  it('counts a coinciding forbidden package and failing rule once each', async () => {
    const result = await run([
      'comply',
      '--config',
      inventoryConfig('uninstalled'),
    ]);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.compliance.counts).toEqual({
      errorRuleViolations: 2,
      warningRuleViolations: 0,
    });
  });
});

describe('plugins (end to end)', () => {
  const pluginConfig = join(ROOT, 'tests', 'e2e', 'hermex-plugin.config.ts');
  const throwingConfig = join(
    ROOT,
    'tests',
    'e2e',
    'hermex-plugin-throws.config.ts',
  );

  it('loads a config declaring an inline plugin and runs it', async () => {
    const result = await run(['scan', '--config', pluginConfig]);
    expect(result.status).toBe(0);
    expect(result.stderr).not.toMatch(/ERR_MODULE_NOT_FOUND/);
    expect(result.stdout).toMatch(/Analysis complete/);
  });

  it('names the plugins that ran, so foreign code is attributable', async () => {
    // hermex does not sandbox plugins, which makes visibility the
    // obligation instead (#102).
    const result = await run(['scan', '--config', pluginConfig]);
    expect(result.stdout).toMatch(/Ran 1 plugin\(s\): fake-linter/);
    expect(result.stdout).toMatch(/3 finding\(s\)/);
  });

  it('renders plugin findings in the rules table under namespaced ids', async () => {
    const result = await run(['scan', '--config', pluginConfig]);
    expect(result.stdout).toContain('fake-linter/no-debugger');
    expect(result.stdout).toContain('fake-linter/no-unused-vars');
    expect(result.stdout).toContain('debugger statement');
    // location renders as file:line
    expect(result.stdout).toMatch(/patterns[/\\]imports\.tsx:12/);
  });

  it('an error-severity plugin finding fails comply through the ordinary verdict path', async () => {
    // There is no separate verdict channel — a plugin fails the run by
    // reporting an error violation, so the verdict always carries a reason.
    const result = await run(['comply', '--config', pluginConfig]);
    expect(result.status).toBe(1);
  });

  it('counts plugin findings alongside hermex-authored ones in the verdict', async () => {
    const result = await run([
      'comply',
      '--config',
      pluginConfig,
      '--format',
      'json',
    ]);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.compliance.status).toBe('non-compliant');
    expect(parsed.compliance.counts.errorRuleViolations).toBe(1);
    expect(parsed.compliance.counts.warningRuleViolations).toBe(1);
  });

  it('emits plugin findings in the JSON ruleViolations array', async () => {
    const result = await run([
      'scan',
      '--config',
      pluginConfig,
      '--format',
      'json',
    ]);
    const parsed = JSON.parse(result.stdout);
    const ids = parsed.ruleViolations.map((v: { ruleId: string }) => v.ruleId);
    expect(ids).toContain('fake-linter/no-debugger');
    // JSON stays full-fidelity: the info-severity row is present too.
    expect(ids).toContain('fake-linter/prefer-const');
    const finding = parsed.ruleViolations.find(
      (v: { ruleId: string }) => v.ruleId === 'fake-linter/no-debugger',
    );
    expect(finding.plugin).toBe('fake-linter');
  });

  // #147: the list is sorted once, on the way into AggregatedReport, so every
  // consumer inherits one order. Plugin findings are appended before that sort
  // rather than after it — a plugin's error is not ranked below hermex's info
  // merely for having been produced last.
  //
  // The ordering fixture makes detection order and severity order disagree:
  // hermex contributes warn then info, the plugin contributes the only error,
  // last. An unsorted list would come back warn → info → error.
  it('sorts ruleViolations by severity, plugin findings interleaved', async () => {
    const orderingConfig = join(
      ROOT,
      'tests',
      'e2e',
      'hermex-plugin-ordering.config.ts',
    );
    const result = await run([
      'scan',
      '--config',
      orderingConfig,
      '--format',
      'json',
    ]);
    const parsed = JSON.parse(result.stdout);

    expect(
      parsed.ruleViolations.map(
        (v: { ruleId: string; severity: string }) =>
          `${v.severity}:${v.ruleId}`,
      ),
    ).toEqual([
      'error:late-linter/no-debugger',
      'warn:require-files',
      'info:require-files',
    ]);
  });

  it('aborts with exit 2 when a plugin throws', async () => {
    // Not a degradation (#129 does not model this): a run that could not
    // complete every declared plugin reports neither pass nor fail.
    const result = await run(['comply', '--config', throwingConfig]);
    expect(result.status).toBe(2);
    // The spinner reports to stdout in human mode (it only moves to stderr
    // under --format json, where stdout is the payload).
    expect(result.stdout).toMatch(/Plugin "broken-linter" failed/);
    expect(result.stdout).toMatch(/spawn oxlint ENOENT/);
  });

  it('reports the plugin failure on stderr under --format json', async () => {
    const result = await run([
      'comply',
      '--config',
      throwingConfig,
      '--format',
      'json',
    ]);
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/Plugin "broken-linter" failed/);
  });

  it('rejects an unknown hook at config-parse time', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hermex-plugin-hook-'));
    const configPath = join(dir, 'hermex.config.ts');
    writeFileSync(
      configPath,
      `export default {
         plugins: [{ name: 'p', hooks: { onFileParsed() {} } }],
       };\n`,
      'utf8',
    );

    const result = await run(['scan', '--config', configPath]);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toMatch(/Unknown hook `onFileParsed`/);
    rmSync(dir, { recursive: true, force: true });
  });
});
