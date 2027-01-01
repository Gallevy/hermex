import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ora from 'ora';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildReport } from '../../src/commands/pipeline';
import {
  readSavedReport,
  runFromSavedReport,
} from '../../src/commands/saved-report';
import { hashConfig } from '../../src/config/config-hash';
import { HermexConfigSchema } from '../../src/config/schema';
import type { HermexConfigInput } from '../../src/config/schema';
import type {
  RuleViolation,
  HermexScanPackage,
  HermexScanResult,
} from '../../src/index';
import { printJson } from '../../src/utils/print-json';
import { getVersion } from '../../src/utils/version';
import { createMockPackage } from '../helpers/mock-reports';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-06-01T00:00:00.000Z');
const thresholds = { patch: 30, minor: 45, major: 90 };

const spinner = ora({ isSilent: true });
const parse = (input: HermexConfigInput) => HermexConfigSchema.parse(input);

const releaseAge = parse({
  registry: { cacheDisabled: true },
  rules: {
    'no-files': { severity: 'warn', patterns: ['*.js'] },
    'no-outdated-packages': {
      severity: 'error',
      patterns: ['react'],
      thresholds,
    },
    'no-deprecated-packages': { severity: 'warn', patterns: ['**'] },
  },
});

/** A registry where react 19.1.0 came out 40 days before NOW. */
function stubRegistry(deprecated?: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json({
        name: url.split('/').at(-1),
        'dist-tags': { latest: '19.1.0' },
        time: {
          '19.0.0': new Date(NOW - 200 * DAY).toISOString(),
          '19.1.0': new Date(NOW - 40 * DAY).toISOString(),
        },
        versions: { '19.0.0': { deprecated }, '19.1.0': {} },
      }),
    ),
  );
}

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'hermex-saved-report-'));
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  stubRegistry();
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function save(content: unknown): string {
  const file = join(dir, 'scan.json');
  writeFileSync(
    file,
    typeof content === 'string' ? content : JSON.stringify(content),
  );
  return file;
}

function savedReport(
  config = releaseAge,
  overrides: Partial<HermexScanResult> = {},
): HermexScanResult {
  const react = createMockPackage('react', { version: '19.0.0' });
  return {
    version: getVersion(),
    packageName: '@acme/checkout',
    commit: '65d0ecd9010eb5aaba3e504ca7c5bf851e36489e',
    configHash: hashConfig(config),
    summary: {
      filesAnalyzed: 3,
      filesFailed: 0,
      lockfileFailed: false,
      registryLookupsFailed: 0,
      registryPackagesNotFound: 0,
      packages: 1,
      externalComponents: 2,
      totalUsages: 1,
    },
    packages: [react as HermexScanPackage],
    components: [],
    versus: [],
    ruleViolations: [],
    pendingUpgrades: [],
    failedRegistryLookups: [],
    compliance: {
      status: 'compliant',
      compliant: true,
      counts: { errorRuleViolations: 0, warningRuleViolations: 0 },
    },
    ...overrides,
  };
}

const refresh = async (report: HermexScanResult, config = releaseAge) =>
  (await runFromSavedReport(config, save(report), spinner)).aggregated;

describe('runFromSavedReport', () => {
  it('gives the JSON a full run gives, for the same repo and config', async () => {
    const config = parse({
      ...releaseAge,
      includes: ['src/cli.ts', 'src/config/*.ts'],
      rules: {
        'no-files': { severity: 'warn', patterns: ['*.ts'] },
        'require-packages': { severity: 'error', patterns: ['left-pad'] },
        'no-outdated-packages': { severity: 'warn', patterns: ['**'] },
        'no-deprecated-packages': { severity: 'warn', patterns: ['zod'] },
      },
      plugins: [
        {
          name: 'p',
          hooks: {
            onRunComplete: ({ violations }) =>
              violations.add({
                ruleId: 'found',
                severity: 'warn',
                message: 'from a plugin',
              }),
          },
        },
      ],
    });
    stubRegistry('gone');
    const written = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const jsonOf = async (from?: string) => {
      const { aggregated } = await buildReport(config, spinner, true, from);
      written.mockClear();
      printJson(aggregated, config.output);
      return written.mock.calls[0][0] as string;
    };

    const full = await jsonOf();
    const parsed = JSON.parse(full) as HermexScanResult;
    expect(parsed.ruleViolations.length).toBeGreaterThan(5);
    expect(parsed.packages?.length).toBeGreaterThan(5);
    expect(await jsonOf(save(full))).toBe(full);
  });

  it('counts the days since, so a pending upgrade becomes overdue', async () => {
    const before = await refresh(savedReport());
    expect(before.pendingUpgrades).toMatchObject([{ daysRemaining: 5 }]);
    expect(before.ruleViolations).toEqual([]);

    vi.setSystemTime(NOW + 6 * DAY);
    const after = await refresh(savedReport());
    expect(after.pendingUpgrades).toEqual([]);
    expect(after.ruleViolations).toMatchObject([
      { ruleId: 'no-outdated-packages', packageName: 'react', daysOverdue: 1 },
    ]);
  });

  it('replaces the saved registry results and keeps the rest', async () => {
    stubRegistry('Use something else.');
    const kept: RuleViolation = {
      ruleId: 'no-files',
      severity: 'warn',
      patterns: ['*.js'],
      matchedFile: 'old.js',
    };
    const { ruleViolations } = await refresh(
      savedReport(releaseAge, {
        ruleViolations: [
          kept,
          {
            ruleId: 'no-deprecated-packages',
            severity: 'warn',
            patterns: ['**'],
            packageName: 'react',
            deprecated: 'An older notice.',
          },
        ],
      }),
    );

    expect(ruleViolations).toMatchObject([
      kept,
      { ruleId: 'no-deprecated-packages', deprecated: 'Use something else.' },
    ]);
  });

  it('never shows old registry data when a lookup fails', async () => {
    const stale = createMockPackage('react', {
      version: '19.0.0',
      deprecated: 'An older notice.',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 401 }),
    );
    const { packageDistribution, coverage } = await refresh(
      savedReport(releaseAge, { packages: [stale as HermexScanPackage] }),
    );

    expect(packageDistribution[0]).not.toHaveProperty('deprecated');
    expect(packageDistribution[0]).not.toHaveProperty('releases');
    expect(coverage).toMatchObject({
      failedLookups: ['react'],
      enforcedLookupsFailed: 1,
    });
  });

  it('drops a saved lookup failure once the registry answers', async () => {
    stubRegistry();
    const { coverage } = await refresh(
      savedReport(releaseAge, { failedRegistryLookups: ['react'] }),
    );
    expect(coverage.failedLookups).toEqual([]);
  });

  it('restores the components, with their files', async () => {
    const { topComponents } = await refresh(
      savedReport(releaseAge, {
        components: [
          { name: 'Button', source: 'ui', renderCount: 2, files: ['a.tsx'] },
        ],
      }),
    );
    expect(topComponents).toEqual([
      {
        name: 'Button',
        source: 'ui',
        renderCount: 2,
        files: new Set(['a.tsx']),
      },
    ]);
  });

  it('says which commit it is still about', async () => {
    const { origin } = await refresh(savedReport());
    expect(origin).toMatchObject({
      packageName: '@acme/checkout',
      commit: '65d0ecd9010eb5aaba3e504ca7c5bf851e36489e',
    });
  });

  it('accepts a report with no package name, commit or hidden sections', async () => {
    const config = parse({ output: { components: false, versus: false } });
    const { origin, topComponents, versusResults } = await refresh(
      savedReport(config, {
        packageName: undefined,
        commit: undefined,
        components: undefined,
        versus: undefined,
      }),
      config,
    );
    expect(origin).toEqual({ configHash: hashConfig(config) });
    expect(topComponents).toEqual([]);
    expect(versusResults).toEqual([]);
  });

  it('asks nothing when no rule needs the registry', async () => {
    const config = parse({});
    await refresh(savedReport(config), config);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('applies the overrides that match the saved package name', async () => {
    const config = parse({
      registry: { cacheDisabled: true },
      overrides: [
        {
          match: ['@acme/checkout'],
          rules: {
            'no-outdated-packages': {
              severity: 'error',
              patterns: ['react'],
              thresholds: { patch: 1, minor: 1, major: 1 },
            },
          },
        },
      ],
    });
    const matching = await refresh(savedReport(config), config);
    expect(matching.ruleViolations).toHaveLength(1);

    const other = await refresh(
      savedReport(config, { packageName: '@acme/other' }),
      config,
    );
    expect(other.ruleViolations).toEqual([]);
  });

  it('still reports what the scan could not read', async () => {
    const { summary } = savedReport();
    const { coverage } = await refresh(
      savedReport(releaseAge, {
        summary: { ...summary, filesAnalyzed: 0, lockfileFailed: true },
      }),
    );
    expect(coverage).toMatchObject({
      noFilesMatched: true,
      lockfileFailed: true,
    });
  });
});

describe('readSavedReport', () => {
  const read = (content: unknown, config = releaseAge) =>
    readSavedReport(save(content), config);

  it.each([
    [
      'another hermex version',
      { version: '2.0.0' },
      /written by hermex 2\.0\.0/,
    ],
    ['another config', { configHash: 'other' }, /different config/],
    ['no packages', { packages: undefined }, /no `packages`/],
    ['no components', { components: undefined }, /no `components`/],
  ])('refuses a report with %s', (_what, overrides, message) => {
    expect(() => read(savedReport(releaseAge, overrides))).toThrow(message);
  });

  it('accepts a missing section that this run does not show', () => {
    const config = {
      ...releaseAge,
      output: { ...releaseAge.output, components: false as const },
    };
    const report = savedReport(config, { components: undefined });
    expect(read(report, config).summary.externalComponents).toBe(2);
  });

  it.each(['{', '[]', 'null', '{}'])('refuses %s', (content) => {
    expect(() => read(content)).toThrow(
      /Could not read the saved report|is not a hermex JSON report/,
    );
  });
});
