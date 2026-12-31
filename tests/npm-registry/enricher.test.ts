import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import semver from 'semver';
import micromatch from 'micromatch';
import {
  enrichFromRegistry,
  type RegistryConnection,
} from '../../src/npm-registry/enricher';
import { PermanentLookupError } from '../../src/npm-registry/retry';
import type { PackageDistribution } from '../../src/utils/aggregator';
import type { ReleaseAgeThresholds } from '../../src/config/types';
import { createMockPackage } from '../helpers/mock-reports';
import {
  assessPackage,
  assessOutdatedPackages,
} from '../../src/rules/no-outdated-packages';
import type { ResolvedReleaseAgeRuleConfig } from '../../src/config/types';

// Mock the cache module â€” no network or disk I/O in tests
vi.mock('../../src/npm-registry/cache', () => ({
  getPackageInfo: vi.fn(),
}));

import { getPackageInfo } from '../../src/npm-registry/cache';

const mockFetch = getPackageInfo as ReturnType<typeof vi.fn>;

const DEFAULT_THRESHOLDS = { patch: 30, minor: 45, major: 60 };

/**
 * This file covers the registry → rule path end to end.
 *
 * `enrichFromRegistry` takes no policy at all now (#189): it records a
 * release timeline, and every threshold-, scope- and severity-derived
 * answer comes from `assessPackage`/`assessOutdatedPackages` on top of
 * it. The cases below predate that split and are kept whole rather than
 * halved, because each one pins a specific reported regression (#24, #26,
 * #29, #57) that only means anything with both layers in play.
 * `tests/rules/no-outdated-packages.test.ts` unit-tests the assessment on
 * its own.
 *
 * `callEnrich` adapts this file's older `enforceOn`/`scope`/
 * `scopeExceptions` shape onto resolved rule entries so those cases did not
 * have to be rewritten to keep asserting what they always asserted.
 */
const BASE_CONFIG = {
  enabled: true,
  registry: 'https://registry.npmjs.org',
  thresholds: DEFAULT_THRESHOLDS,
  enforceOn: [] as string[],
  scope: 'root' as 'root' | 'tree',
  scopeExceptions: [] as string[],
};

type LegacyConfig = {
  thresholds: ReleaseAgeThresholds;
  enforceOn: string[];
  scope: 'root' | 'tree';
  scopeExceptions: string[];
};

/** Per-package scope, flipped for anything `scopeExceptions` names. */
function scopeFor(packageName: string, config: LegacyConfig): 'root' | 'tree' {
  return config.scopeExceptions.length > 0 &&
    micromatch.isMatch(packageName, config.scopeExceptions)
    ? config.scope === 'root'
      ? 'tree'
      : 'root'
    : config.scope;
}

/**
 * The rule entries this file's `enforceOn` shape corresponds to, ordered so
 * last-match-wins reproduces it: a `['**']` baseline at warn, then the
 * enforced globs at error. Severity is no longer an enricher input (#189),
 * so the tests that assert on it run the rule and read the violation.
 */
function rulesFor(config: LegacyConfig): ResolvedReleaseAgeRuleConfig[] {
  return [
    {
      severity: 'warn',
      patterns: ['**'],
      thresholds: config.thresholds,
      scope: config.scope,
      target: 'oldest',
    },
    {
      severity: 'error',
      patterns: config.enforceOn,
      thresholds: config.thresholds,
      scope: config.scope,
      target: 'oldest',
    },
  ];
}

async function callEnrich(
  packages: PackageDistribution[],
  config: LegacyConfig = BASE_CONFIG,
  connection: RegistryConnection = { cacheDisabled: false },
) {
  const { enriched, notFound, failed } = await enrichFromRegistry(
    packages,
    connection,
  );
  const { violations } = assessOutdatedPackages(enriched, rulesFor(config));

  /** What the rule concludes about one package — the threshold- and
   * scope-derived answers that used to sit on the enriched entry. */
  const assess = (packageName: string) => {
    const pkg = enriched.find((p) => p.packageName === packageName);
    if (!pkg?.releases) return undefined;
    return assessPackage(pkg.releases, {
      thresholds: config.thresholds,
      scope: scopeFor(packageName, config),
    });
  };

  return {
    enriched,
    notFound,
    failed,
    violations,
    assess,
    /** Shorthand for the single-package cases below. */
    first: () => assess(packages[0].packageName),
    /** The `no-outdated-packages` hit for one package, if the rule emitted one. */
    violationFor: (packageName: string) =>
      violations.find(
        (v) => 'packageName' in v && v.packageName === packageName,
      ),
  };
}

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('enrichFromRegistry â€” skipped packages', () => {
  it('skips packages with no version', async () => {
    const pkg = createMockPackage('react', { version: null });
    const { enriched } = await callEnrich([pkg], BASE_CONFIG);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(enriched[0].releases).toBeUndefined();
  });

  // #171: enrichment follows `packages[]` (#78) exactly. It used to gate on
  // `usageCount > 0`, which counts JSX component rendering — irrelevant to
  // whether an installed version is stale, and so a silent exemption for
  // every dependency consumed as functions or hooks.
  //
  // Severity still follows `enforceOn`, which is empty here — so the newly
  // visible package is advisory, not a new mandatory failure.
  it('looks up a declared-but-unused package even when enforceOn is empty', async () => {
    const used = createMockPackage('react', {
      version: '18.0.0',
      usageCount: 3,
    });
    const declaredOnly = createMockPackage('eslint', {
      version: '9.0.0',
      usageCount: 0,
    });
    mockFetch.mockResolvedValue({
      name: 'pkg',
      time: { created: daysAgo(500), '9.0.0': daysAgo(400) },
      versions: {},
    });

    const { enriched } = await callEnrich([used, declaredOnly], BASE_CONFIG);

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls.map((c) => c[0])).toEqual(['react', 'eslint']);
    // Enriched at all is the point of #171. Nothing newer than 9.0.0 exists
    // here, so there is no breach and therefore no violation to read a
    // severity off — which is exactly the split #189 introduced.
    expect(
      enriched.find((p) => p.packageName === 'eslint')?.releases,
    ).toBeDefined();
  });

  // A package with no installed version is the one real exemption: there is
  // no release date to check without one.
  it('does not look up a declared-but-uninstalled package', async () => {
    const uninstalled = createMockPackage('eslint', {
      version: null,
      usageCount: 0,
    });

    await callEnrich([uninstalled], BASE_CONFIG);

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('looks up an unused package that enforceOn names explicitly', async () => {
    const enforced = createMockPackage('@acme-ui/pulse-styles', {
      version: '2.1.0',
      usageCount: 0,
    });
    mockFetch.mockResolvedValue({
      name: 'pkg',
      time: { created: daysAgo(500), modified: daysAgo(1) },
      versions: {},
    });

    await callEnrich([enforced], {
      ...BASE_CONFIG,
      enforceOn: ['@acme-ui/*'],
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  // #171: usage counts JSX component rendering, so a package imported only
  // as functions/hooks reads 0 and used to get a blank Target cell next to
  // its JSX siblings' advisory rows. With enforceOn set, everything it does
  // not name is severity 'warn', so enriching those costs nothing but a
  // lookup and the verdict can't move.
  it('looks up an owned function-only package when enforceOn is non-empty', async () => {
    const jsx = createMockPackage('@acme/ui', {
      version: '18.3.1',
      usageCount: 4,
    });
    const functionOnly = createMockPackage('@acme/toolkit', {
      version: '2.11.2',
      usageCount: 0,
    });
    mockFetch.mockResolvedValue({
      name: 'pkg',
      time: { created: daysAgo(500), '2.11.2': daysAgo(400) },
      versions: {},
    });

    const { enriched } = await callEnrich([jsx, functionOnly], {
      ...BASE_CONFIG,
      enforceOn: ['@other/*'],
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls.map((c) => c[0])).toEqual([
      '@acme/ui',
      '@acme/toolkit',
    ]);
    // Enriched, i.e. the lookup reached it — which is what #171 is about.
    // How hard it is enforced is the rule's answer now, not the entry's
    // (#189), and is covered by the severity-scoping block below.
    expect(
      enriched.find((p) => p.packageName === '@acme/toolkit')?.releases,
    ).toBeDefined();
  });

  it('counts a package the registry does not have as not found, not as failed', async () => {
    const pkg = createMockPackage('@acme/private', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce(null);
    const { notFound, failed } = await callEnrich([pkg], BASE_CONFIG);
    expect(notFound).toBe(1);
    expect(failed).toEqual([]);
  });

  it('names each package whose lookup failed and still enriches the rest (#129)', async () => {
    mockFetch.mockRejectedValueOnce(new PermanentLookupError('401'));
    mockFetch.mockResolvedValueOnce({
      name: 'lodash',
      time: { '1.0.0': daysAgo(10) },
      versions: {},
    });
    const { notFound, failed, enriched } = await callEnrich(
      [
        createMockPackage('react', { version: '18.0.0' }),
        createMockPackage('lodash', { version: '1.0.0' }),
      ],
      BASE_CONFIG,
    );
    expect(failed).toEqual(['react']);
    expect(notFound).toBe(0);
    expect(enriched[1].releases).toBeDefined();
  });

  it('keeps a package whose lookup only fails the first time (#330)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      mockFetch.mockRejectedValueOnce(new Error('network error'));
      mockFetch.mockResolvedValueOnce({
        name: 'react',
        time: { '18.0.0': daysAgo(100), '19.0.0': daysAgo(90) },
        versions: {},
      });
      const pending = callEnrich(
        [createMockPackage('react', { version: '18.0.0' })],
        BASE_CONFIG,
      );
      await vi.runAllTimersAsync();
      const { failed, enriched } = await pending;
      expect(failed).toEqual([]);
      expect(enriched[0].releases).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('counts a package whose document has no time field as failed', async () => {
    const pkg = createMockPackage('react', { version: '18.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: null,
      versions: {},
    });
    const { failed } = await callEnrich([pkg], BASE_CONFIG);
    expect(failed).toEqual(['react']);
  });
});

describe('enrichFromRegistry â€” upgrade detection', () => {
  it('no upgrade when all newer versions are within threshold', async () => {
    const pkg = createMockPackage('react', { version: '18.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: { '18.0.0': daysAgo(100), '18.0.1': daysAgo(10) },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBeNull();
    expect(first()?.breaches).toHaveLength(0);
  });

  it('detects minor_overdue when patch version exceeds threshold', async () => {
    const pkg = createMockPackage('react', { version: '18.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: { '18.0.0': daysAgo(200), '18.0.1': daysAgo(35) },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('minor');
    expect(first()?.breaches[0].semverBump).toBe('patch');
    // 35-day-old patch against the 30-day patch threshold.
    expect(first()?.breaches[0].daysOverdue).toBe(5);
  });

  it('detects major_overdue when major version exceeds threshold', async () => {
    const pkg = createMockPackage('react', { version: '17.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: { '17.0.0': daysAgo(500), '18.0.0': daysAgo(90) },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('major');
    // 90-day-old major against the 60-day major threshold.
    expect(first()?.breaches[0].daysOverdue).toBe(30);
  });

  it('sets pendingUpgrade with daysRemaining when an upgrade is approaching but has not breached its threshold', async () => {
    const pkg = createMockPackage('axios', { version: '1.5.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'axios',
      // minor threshold is 45d; this candidate is 33d old, so 12 days remain
      time: { '1.5.0': daysAgo(200), '1.6.0': daysAgo(33) },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBeNull();
    expect(first()?.pendingUpgrade).toEqual({
      version: '1.6.0',
      semverBump: 'minor',
      releasedDaysAgo: 33,
      thresholdDays: 45,
      daysRemaining: 12,
    });
  });

  it('does not set pendingUpgrade when the package already has a violation on another tier', async () => {
    const pkg = createMockPackage('mixed-lib', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'mixed-lib',
      time: {
        '1.0.0': daysAgo(500),
        // major candidate breaches the 60-day threshold â†’ major_overdue
        '2.0.0': daysAgo(90),
        // minor candidate is still within its 45-day threshold
        '1.5.0': daysAgo(33),
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('major');
    expect(first()?.pendingUpgrade).toBeUndefined();
  });

  it('records a version-specific deprecation notice as an inventory fact, not on releaseAge (#107)', async () => {
    const pkg = createMockPackage('old-pkg', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'old-pkg',
      time: { '1.0.0': daysAgo(500) },
      versions: { '1.0.0': { deprecated: 'Use new-pkg instead' } },
    });
    const { enriched } = await callEnrich([pkg], BASE_CONFIG);
    expect(enriched[0].deprecated).toBe('Use new-pkg instead');
    // It used to ride along on the release-age entry, which is exactly the
    // coupling #107 removed.
    expect('deprecated' in (enriched[0].releases ?? {})).toBe(false);
  });

  it('falls back to the package-level deprecation notice when the installed version has none', async () => {
    const pkg = createMockPackage('old-pkg', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'old-pkg',
      time: { '1.0.0': daysAgo(500) },
      deprecated: 'this package is no longer maintained',
      versions: { '1.0.0': {} },
    });
    const { enriched } = await callEnrich([pkg], BASE_CONFIG);
    expect(enriched[0].deprecated).toBe('this package is no longer maintained');
  });

  it('ignores a non-string deprecated field (npm historically used booleans)', async () => {
    const pkg = createMockPackage('old-pkg', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'old-pkg',
      time: { '1.0.0': daysAgo(500) },
      deprecated: true,
      versions: { '1.0.0': {} },
    });
    const { enriched } = await callEnrich([pkg], BASE_CONFIG);
    expect(enriched[0].deprecated).toBeUndefined();
  });

  it('checks every direct copy when workspaces differ, and reports the worst (#271)', async () => {
    const pkg = createMockPackage('dayjs', {
      version: '1.11.0',
      directVersions: ['1.10.0', '1.11.0'],
      allVersions: ['1.9.0', '1.10.0', '1.11.0'],
    });
    mockFetch.mockResolvedValueOnce({
      name: 'dayjs',
      time: {
        '1.9.0': daysAgo(900),
        '1.10.0': daysAgo(800),
        '1.11.0': daysAgo(500),
      },
      versions: { '1.10.0': { deprecated: 'broken build' }, '1.11.0': {} },
    });
    const { enriched } = await enrichFromRegistry([pkg], {
      cacheDisabled: false,
    });
    expect(enriched[0].deprecated).toBe('broken build');
    expect(
      enriched[0].releases?.resolved.map((c) => [c.version, c.isRoot]),
    ).toEqual([
      ['1.10.0', true],
      ['1.11.0', true],
      ['1.9.0', false],
    ]);
    const {
      violations: [violation],
    } = assessOutdatedPackages(enriched, [
      {
        severity: 'error',
        patterns: ['dayjs'],
        thresholds: { patch: 30, minor: 45, major: 60 },
        scope: 'root',
        target: 'oldest',
      },
    ]);
    expect(violation).toMatchObject({
      severity: 'error',
      measuredVersion: '1.10.0',
    });
  });

  it('looks up only packages with a registry copy, and compares only those copies', async () => {
    mockFetch.mockResolvedValueOnce({
      name: 'mixed',
      time: { '1.0.0': daysAgo(500) },
      versions: {},
    });
    const { enriched, notFound, failed } = await enrichFromRegistry(
      [
        createMockPackage('@acme/ui', {
          version: 'link:packages/ui',
          allVersions: ['link:packages/ui'],
        }),
        createMockPackage('mixed', {
          version: 'link:packages/mixed',
          allVersions: ['1.0.0', 'link:packages/mixed'],
        }),
      ],
      { cacheDisabled: false },
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect({ notFound, failed }).toEqual({ notFound: 0, failed: [] });
    expect(enriched[0].releases).toBeUndefined();
    expect(enriched[1].releases?.resolved.map((c) => c.version)).toEqual([
      '1.0.0',
    ]);
  });

  it('records deprecation with no release-age policy at all — the #107 core', async () => {
    const pkg = createMockPackage('old-pkg', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'old-pkg',
      time: { '1.0.0': daysAgo(500) },
      versions: { '1.0.0': { deprecated: 'Use new-pkg instead' } },
    });
    // The pass takes no policy at all now (#189), so "release-age is off"
    // is not something it can know. It records both facts it found;
    // `no-deprecated-packages` and `no-outdated-packages` each decide
    // whether to judge theirs. Turning one off used to silently take the
    // other's data with it (#107) — it structurally cannot now.
    const { enriched } = await enrichFromRegistry([pkg], {
      cacheDisabled: false,
    });
    expect(enriched[0].deprecated).toBe('Use new-pkg instead');
    expect(enriched[0].releases?.resolved).toEqual([
      { version: '1.0.0', isRoot: true, newer: [] },
    ]);
    // ...and with no rules configured, nothing judges those facts.
    expect(assessOutdatedPackages(enriched, []).violations).toEqual([]);
  });

  it('records neither deprecation nor releaseAge when the fetch itself fails', async () => {
    const pkg = createMockPackage('old-pkg', { version: '1.0.0' });
    mockFetch.mockRejectedValueOnce(new PermanentLookupError('401'));
    const { enriched, failed } = await callEnrich([pkg], BASE_CONFIG);
    expect(failed).toEqual(['old-pkg']);
    expect(enriched[0].deprecated).toBeUndefined();
    expect(enriched[0].releases).toBeUndefined();
  });
});

describe('enrichFromRegistry â€” batching', () => {
  it('processes multiple packages and returns all enriched', async () => {
    const packages = [
      createMockPackage('react', { version: '18.0.0' }),
      createMockPackage('lodash', { version: '4.17.0' }),
    ];
    mockFetch.mockResolvedValue({
      name: 'pkg',
      time: { created: daysAgo(500), modified: daysAgo(1) },
      versions: {},
    });
    const { enriched, failed } = await callEnrich(packages, BASE_CONFIG);
    expect(enriched).toHaveLength(2);
    expect(failed).toEqual([]);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('keeps package order when a slow lookup finishes last', async () => {
    const packages = ['slow', 'fast-a', 'fast-b'].map((name) =>
      createMockPackage(name, { version: '1.0.0' }),
    );
    mockFetch.mockImplementation(async (name: string) => {
      if (name === 'slow') await new Promise((r) => setTimeout(r, 20));
      return {
        name,
        time: { '1.0.0': daysAgo(500), '1.0.1': daysAgo(100) },
        versions: {},
      };
    });
    const { enriched } = await callEnrich(packages, BASE_CONFIG, {
      cacheDisabled: false,
      concurrency: 2,
    });
    expect(enriched.map((p) => p.packageName)).toEqual([
      'slow',
      'fast-a',
      'fast-b',
    ]);
    expect(enriched.every((p) => p.releases)).toBe(true);
    mockFetch.mockReset();
  });

  it('never has more lookups in flight than registry.concurrency', async () => {
    const packages = Array.from({ length: 10 }, (_, i) =>
      createMockPackage(`pkg-${i}`, { version: '1.0.0' }),
    );
    let inFlight = 0;
    let peak = 0;
    mockFetch.mockImplementation(async () => {
      peak = Math.max(peak, ++inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return { name: 'pkg', time: { '1.0.0': daysAgo(10) }, versions: {} };
    });
    await callEnrich(packages, BASE_CONFIG, {
      cacheDisabled: false,
      concurrency: 3,
    });
    expect(peak).toBe(3);
    expect(mockFetch).toHaveBeenCalledTimes(10);
    mockFetch.mockReset();
  });
});

describe('enrichFromRegistry â€” latest version reporting (#14)', () => {
  it('surfaces the newest stable release per tier, not the original alpha/rc', async () => {
    const pkg = createMockPackage('react-router-dom', { version: '5.3.4' });
    mockFetch.mockResolvedValueOnce({
      name: 'react-router-dom',
      time: {
        '5.3.4': daysAgo(2000),
        '6.0.0': daysAgo(90),
        '6.30.1-rc.0': daysAgo(5),
        '6.30.1': daysAgo(12),
      },
      'dist-tags': { latest: '6.30.1' },
      versions: {},
    });
    const { enriched, first } = await callEnrich([pkg], BASE_CONFIG);
    const upgrade = first()?.breaches.find((u) => u.semverBump === 'major');
    expect(upgrade?.version).toBe('6.30.1');
    expect(upgrade?.newestReleasedDaysAgo).toBe(12);
    // isLatest is a fact about the release, so it is read off the facts.
    expect(
      enriched[0].releases?.resolved[0].newer.find(
        (r) => r.version === '6.30.1',
      )?.isLatest,
    ).toBe(true);
  });

  it('reflects dist-tags.latest exactly via latestVersion/latestReleasedDaysAgo', async () => {
    const pkg = createMockPackage('lucide-react', { version: '0.545.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'lucide-react',
      time: {
        '0.545.0': daysAgo(300),
        '1.0.0-rc.0': daysAgo(104),
        '1.2.0': daysAgo(2),
      },
      'dist-tags': { latest: '1.2.0' },
      versions: {},
    });
    const { enriched } = await callEnrich([pkg], BASE_CONFIG);
    expect(enriched[0].releases?.latestVersion).toBe('1.2.0');
    expect(enriched[0].releases?.latestReleasedDaysAgo).toBe(2);
  });

  it('latestVersion is always >= any version in upgrades (semver order)', async () => {
    const pkg = createMockPackage('react', { version: '17.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: {
        '17.0.0': daysAgo(900),
        '18.0.0': daysAgo(500),
        '19.0.0': daysAgo(90),
      },
      'dist-tags': { latest: '19.0.0' },
      versions: {},
    });
    const { enriched, first } = await callEnrich([pkg], BASE_CONFIG);
    const entry = first()!;
    const latest = enriched[0].releases!.latestVersion!;
    for (const breach of entry.breaches) {
      expect(semver.gte(latest, breach.version)).toBe(true);
    }
  });
});

describe('enrichFromRegistry â€” prerelease exclusion (#20)', () => {
  it('minCompliantVersion skips a prerelease even when it is the most recent qualifying version', async () => {
    const pkg = createMockPackage('@acme-ui/localize', { version: '4.1.12' });
    mockFetch.mockResolvedValueOnce({
      name: '@acme-ui/localize',
      time: {
        '4.1.12': daysAgo(200),
        '4.1.16-alpha.218.0': daysAgo(5),
        '4.1.16': daysAgo(10),
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.target?.version).toBe('4.1.16');
    expect(first()?.target?.releasedDaysAgo).toBe(10);
  });

  it('upgrades[] never targets a prerelease as the newest-in-tier version', async () => {
    const pkg = createMockPackage('react', { version: '18.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: {
        '18.0.0': daysAgo(200),
        '18.0.1': daysAgo(40),
        '18.0.2-alpha.0': daysAgo(5),
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    const upgrade = first()?.breaches.find((u) => u.semverBump === 'patch');
    expect(upgrade?.version).toBe('18.0.1');
  });

  it('does not fall back to a prerelease when no stable version is within threshold', async () => {
    const pkg = createMockPackage('react', { version: '18.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: {
        '18.0.0': daysAgo(200),
        '18.0.1-alpha.0': daysAgo(5),
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.target?.version).toBeUndefined();
    expect(first()?.target?.releasedDaysAgo).toBeUndefined();
  });
});

describe('enrichFromRegistry â€” minCompliantVersion for all bump tiers (#21)', () => {
  it('finds a compliant release inside an intermediate major line, not just the latest', async () => {
    // A real-world shape: installed 10.x. 11.0.0 is old enough (400d) to
    // breach the 60-day major threshold and drive worstLevel to
    // major_overdue; 12.0.0 (55d) is still within that threshold and should
    // become minCompliantVersion â€” it doesn't have to be the newest release
    // (13.5.5, 10d) to count as compliant.
    const pkg = createMockPackage('@acme-ui/classic', {
      version: '10.0.43',
    });
    mockFetch.mockResolvedValueOnce({
      name: '@acme-ui/classic',
      time: {
        '10.0.43': daysAgo(900),
        '11.0.0': daysAgo(400),
        '12.0.0': daysAgo(55),
        '13.5.5': daysAgo(10),
      },
      'dist-tags': { latest: '13.5.5' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('major');
    expect(first()?.target?.version).toBe('12.0.0');
    expect(first()?.target?.releasedDaysAgo).toBe(55);
  });

  it('falls back to latestVersion as minCompliantVersion, but still reports major_overdue, when every major-line candidate has already aged past the threshold (#26, #29)', async () => {
    const pkg = createMockPackage('react', { version: '17.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: {
        '17.0.0': daysAgo(900),
        '18.0.0': daysAgo(90), // the only candidate, and it's past the 60-day threshold
      },
      'dist-tags': { latest: '18.0.0' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    // 18.0.0 is the only thing that has ever existed to upgrade to, and it's
    // latest, so minCompliantVersion falls back to it as the closest
    // achievable display target â€” but the package is still genuinely overdue
    // on the major tier, so worstLevel must keep reflecting that (#29).
    expect(first()?.overdueTier).toBe('major');
    expect(first()?.target?.version).toBe('18.0.0');
    expect(first()?.target?.releasedDaysAgo).toBe(90);
  });

  it('prefers the oldest still-compliant major-line release over a newer compliant one', async () => {
    const pkg = createMockPackage('@acme-ui/pulse', { version: '0.15.1' });
    mockFetch.mockResolvedValueOnce({
      name: '@acme-ui/pulse',
      time: {
        '0.15.1': daysAgo(900),
        '1.0.0': daysAgo(400), // breaches the 60-day threshold, drives major_overdue
        '1.5.0': daysAgo(55), // compliant, oldest of the compliant set â€” should win
        '1.10.0': daysAgo(30), // compliant, but newer than 1.5.0
        '1.17.1': daysAgo(5), // latest, compliant, newest of all
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('major');
    expect(first()?.target?.version).toBe('1.5.0');
    expect(first()?.target?.releasedDaysAgo).toBe(55);
  });

  it('finds a compliant release for a minor-only bump (previously unhandled â€” no bug report, but same gap)', async () => {
    const pkg = createMockPackage('some-lib', { version: '2.1.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'some-lib',
      time: {
        '2.1.0': daysAgo(300),
        '2.2.0': daysAgo(50), // breaches the 45-day minor threshold, drives minor_overdue
        '2.3.0': daysAgo(40), // within the 45-day minor threshold â€” compliant
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('minor');
    expect(first()?.target?.version).toBe('2.3.0');
    expect(first()?.target?.releasedDaysAgo).toBe(40);
  });

  it('minCompliantVersion can come from whichever tier has the oldest compliant candidate, spanning tiers', async () => {
    // A minor candidate at 40d (within its 45-day threshold) and a major
    // candidate at 55d (within its 60-day threshold) are both compliant;
    // the major one is older overall (55 > 40) and should win, even though
    // it's a different tier from the minor candidate. 2.0.0 at 400d is
    // there only to breach the major threshold and give this scenario a
    // realistic worstLevel.
    const pkg = createMockPackage('mixed-tier-lib', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'mixed-tier-lib',
      time: {
        '1.0.0': daysAgo(900),
        '1.5.0': daysAgo(40), // minor, compliant
        '2.0.0': daysAgo(400), // major, breaches the threshold, drives major_overdue
        '2.1.0': daysAgo(55), // major, compliant, oldest compliant overall â€” should win
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('major');
    expect(first()?.target?.version).toBe('2.1.0');
    expect(first()?.target?.releasedDaysAgo).toBe(55);
  });

  it('respects thresholds.minor === false by never treating minor candidates as compliant', async () => {
    const pkg = createMockPackage('some-lib', { version: '2.1.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'some-lib',
      time: {
        '2.1.0': daysAgo(300),
        '2.3.0': daysAgo(40),
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      thresholds: { ...DEFAULT_THRESHOLDS, minor: false },
    });
    expect(first()?.target?.version).toBeUndefined();
  });
});

describe('enrichFromRegistry â€” minCompliantVersion falls back to latest (#26)', () => {
  it('falls back minCompliantVersion to latest for display but still reports major_overdue when a breached major tier exists (#29)', async () => {
    const pkg = createMockPackage('@acme-ui/stale-lib', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: '@acme-ui/stale-lib',
      time: {
        '1.0.0': daysAgo(900),
        '1.5.0': daysAgo(50), // minor, breaches the 45-day threshold
        '2.0.0': daysAgo(90), // major, breaches the 60-day threshold and is also latest
      },
      'dist-tags': { latest: '2.0.0' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('major');
    expect(first()?.target?.version).toBe('2.0.0');
    expect(first()?.target?.releasedDaysAgo).toBe(90);
    expect(first()?.pendingUpgrade).toBeUndefined();
  });

  it('falls back minCompliantVersion to latest but still reports minor_overdue when only a breached minor tier exists (#29)', async () => {
    const pkg = createMockPackage('some-lib', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'some-lib',
      time: {
        '1.0.0': daysAgo(900),
        '1.5.0': daysAgo(90), // minor, breaches the 45-day threshold, also latest â€” no in-window candidate
      },
      'dist-tags': { latest: '1.5.0' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('minor');
    expect(first()?.target?.version).toBe('1.5.0');
    expect(first()?.target?.releasedDaysAgo).toBe(90);
    expect(first()?.pendingUpgrade).toBeUndefined();
  });

  it('does not recommend an in-window candidate that would still be overdue once installed (#198)', async () => {
    // minor's only candidate (1.5.0) is within its own 45-day threshold, but
    // installing it leaves 2.0.0 sitting there as a 90-day-old major, past
    // the 60-day threshold. It does not clear the breach, so it is no target;
    // 2.0.0 does, even though it is past its own window (#228).
    const pkg = createMockPackage('mixed-stale-lib', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'mixed-stale-lib',
      time: {
        '1.0.0': daysAgo(900),
        '1.5.0': daysAgo(40), // minor, within the 45-day threshold
        '2.0.0': daysAgo(90), // major, breaches the 60-day threshold, also its own newest
      },
      'dist-tags': { latest: '2.0.0' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBe('major');
    expect(first()?.target?.version).toBe('2.0.0');
  });

  it('does not fall back when installed is already on latest â€” nothing newer exists, so it is already compliant', async () => {
    const pkg = createMockPackage('react', { version: '18.2.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: {
        '18.2.0': daysAgo(400),
      },
      'dist-tags': { latest: '18.2.0' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.overdueTier).toBeNull();
    expect(first()?.target?.version).toBeUndefined();
  });

  it('does not fall back onto a prerelease latest tag', async () => {
    const pkg = createMockPackage('some-lib', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'some-lib',
      time: {
        '1.0.0': daysAgo(900),
        '2.0.0-rc.0': daysAgo(90),
      },
      'dist-tags': { latest: '2.0.0-rc.0' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    expect(first()?.target?.version).toBeUndefined();
  });
});

describe('enrichFromRegistry â€” enforceOn severity scoping (#18)', () => {
  it('marks matched packages error and everything else warn when enforceOn is set', async () => {
    const packages = [
      createMockPackage('@my-org/internal-pkg', { version: '1.0.0' }),
      createMockPackage('react', { version: '17.0.0' }),
    ];
    mockFetch.mockResolvedValue({
      name: 'pkg',
      time: { '99.0.0': daysAgo(90) },
      versions: {},
    });
    const { violationFor } = await callEnrich(packages, {
      ...BASE_CONFIG,
      enforceOn: ['@my-org/*'],
    });
    expect(violationFor('@my-org/internal-pkg')?.severity).toBe('error');
    expect(violationFor('react')?.severity).toBe('warn');
  });

  // `enforceOn` is a plain glob list naming the mandatory packages, with no
  // special case for the empty one — it matches nothing, so it enforces
  // nothing. Everything is still fetched and reported, just advisory.
  it('enforces nothing when enforceOn is empty', async () => {
    const packages = [
      createMockPackage('@my-org/internal-pkg', { version: '1.0.0' }),
      createMockPackage('react', { version: '17.0.0' }),
    ];
    mockFetch.mockResolvedValue({
      name: 'pkg',
      time: { '99.0.0': daysAgo(90) },
      versions: {},
    });
    const { enriched, violationFor } = await callEnrich(packages, BASE_CONFIG);
    for (const pkg of enriched) {
      expect(violationFor(pkg.packageName)?.severity).toBe('warn');
    }
  });

  // '**' is the "everything" pattern, not '*' — a single star stops at the
  // '/' in a scoped name, so it would silently leave @my-org/* advisory.
  it("enforces everything under ['**'], including scoped names", async () => {
    const packages = [
      createMockPackage('@my-org/internal-pkg', { version: '1.0.0' }),
      createMockPackage('react', { version: '17.0.0' }),
    ];
    mockFetch.mockResolvedValue({
      name: 'pkg',
      time: { '99.0.0': daysAgo(90) },
      versions: {},
    });

    const { enriched, violationFor } = await callEnrich(packages, {
      ...BASE_CONFIG,
      enforceOn: ['**'],
    });

    for (const pkg of enriched) {
      expect(violationFor(pkg.packageName)?.severity).toBe('error');
    }
  });

  it("['*'] does not reach scoped packages", async () => {
    const packages = [
      createMockPackage('@my-org/internal-pkg', { version: '1.0.0' }),
      createMockPackage('react', { version: '17.0.0' }),
    ];
    mockFetch.mockResolvedValue({
      name: 'pkg',
      time: { '99.0.0': daysAgo(90) },
      versions: {},
    });

    const { violationFor } = await callEnrich(packages, {
      ...BASE_CONFIG,
      enforceOn: ['*'],
    });

    expect(violationFor('react')?.severity).toBe('error');
    expect(violationFor('@my-org/internal-pkg')?.severity).toBe('warn');
  });
});

describe('enrichFromRegistry â€” overdue basis uses oldest breach, not newest target (#24)', () => {
  it('measures the overdue gap from the oldest release in the tier while the named target stays the newest', async () => {
    // A real-world shape: the major line breached its 60-day threshold
    // ~1000 days ago, but the recommended upgrade target (latest) was only
    // published 14 days ago. upgradeLevel is (correctly) driven by the
    // oldest release; the overdue basis must match, even though the target
    // version itself is fresh.
    const pkg = createMockPackage('@acme-ui/feature-toggle-fe', {
      version: '2.1.5',
    });
    mockFetch.mockResolvedValueOnce({
      name: '@acme-ui/feature-toggle-fe',
      time: {
        '2.1.5': daysAgo(1330),
        '3.0.0': daysAgo(1000),
        '4.0.7': daysAgo(57),
        '4.0.16': daysAgo(14),
      },
      'dist-tags': { latest: '4.0.16' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    const entry = first()!;
    expect(entry.overdueTier).toBe('major');

    const upgrade = entry.breaches.find((u) => u.semverBump === 'major');
    // Unchanged #14 behavior: the target is still the newest stable release.
    expect(upgrade?.version).toBe('4.0.16');
    expect(upgrade?.newestReleasedDaysAgo).toBe(14);
    // #24 fix: the breach basis reflects the oldest release in the tier.
    expect(upgrade?.daysOverdue).toBe(940); // 1000 days old, 60-day threshold
  });

  it('computes the overdue gap independently per bump tier', async () => {
    const pkg = createMockPackage('mixed-lib', { version: '1.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'mixed-lib',
      time: {
        '1.0.0': daysAgo(900),
        // minor tier: oldest breaches at 50d (>45 threshold), newest target at 12d
        '1.5.0': daysAgo(50),
        '1.6.0': daysAgo(12),
        // major tier: oldest breaches at 400d (>60 threshold), newest target at 5d
        '2.0.0': daysAgo(400),
        '2.1.0': daysAgo(5),
      },
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    const entry = first()!;

    const minor = entry.breaches.find((u) => u.semverBump === 'minor');
    expect(minor?.newestReleasedDaysAgo).toBe(12);
    expect(minor?.daysOverdue).toBe(5); // 50 days old, 45-day threshold

    const major = entry.breaches.find((u) => u.semverBump === 'major');
    expect(major?.newestReleasedDaysAgo).toBe(5);
    expect(major?.daysOverdue).toBe(340); // 400 days old, 60-day threshold
  });
});

// `resolveReleaseAgeScope` (a global `scope` + `scopeExceptions` glob-flip)
// no longer exists — scope is now a plain field on whichever
// `rules['no-outdated-packages']` entry governs a package (`resolveReleaseAgeRule`,
// src/config/overrides.ts). Equivalent per-package scope-resolution
// coverage, including the old flip-by-pattern scenarios reframed as
// "a more specific rule entry sets its own scope", lives in
// tests/rules/release-age.test.ts.

describe('enrichFromRegistry â€” scope (#57)', () => {
  // Shared fixture: relative to '1.0.0', both '2.0.0' (400d old) and '3.0.0'
  // (200d old) are major bumps past the 60-day threshold â€” so '1.0.0' alone
  // is major_overdue. Relative to '3.0.0', there's nothing newer at all, so
  // it's fully compliant. Relative to '2.0.0', only '3.0.0' is newer (also a
  // major bump, 200d old) â€” also major_overdue, but less overdue than '1.0.0'.
  const MULTI_VERSION_TIME = {
    '1.0.0': daysAgo(900),
    '2.0.0': daysAgo(400),
    '3.0.0': daysAgo(200),
  };

  it('scope: root â€” a compliant root version does not fail even when a nested copy is overdue, but the nested breach is surfaced as advisory', async () => {
    const pkg = createMockPackage('multi-version-lib', {
      version: '3.0.0',
      allVersions: ['1.0.0', '3.0.0'],
      hasVersionConflict: true,
    });
    mockFetch.mockResolvedValueOnce({
      name: 'multi-version-lib',
      time: MULTI_VERSION_TIME,
      versions: {},
    });
    const { enriched, first } = await callEnrich([pkg], BASE_CONFIG);
    const entry = first()!;
    expect(entry.overdueTier).toBeNull();
    expect(enriched[0].releases?.resolved.map((c) => c.version)).toEqual([
      '3.0.0',
      '1.0.0',
    ]);
    expect(entry.advisoryBreaches).toEqual([
      { version: '1.0.0', tier: 'major' },
    ]);
  });

  // Regression test for a reported false-positive comply failure: a
  // consumer left `scope` unset (defaults to 'root'), but `comply` still
  // failed on a package that was never in their package.json â€” only
  // reachable transitively through another dependency, via pnpm's
  // lockfile. Root cause: the lockfile layer's "no true root version"
  // fallback (max resolved version, so `scan`/display still show
  // something) was being silently treated as an enforced root baseline
  // whenever the package matched `enforceOn` (#62).
  it('scope: root â€” a package that is not a direct dependency (rootVersion: null) is never mandatory, even when enforceOn matches it', async () => {
    const pkg = createMockPackage('@acme-ui/dio', {
      // The highest resolved copy found anywhere in the lockfile (what
      // `versions`/`pkg.version` falls back to for display) â€” but this
      // package was only ever pulled in transitively (e.g. via
      // @acme-ui/empire), never declared in the consumer's package.json.
      version: '1.0.0',
      rootVersion: null,
      allVersions: ['1.0.0'],
      hasVersionConflict: false,
    });
    mockFetch.mockResolvedValueOnce({
      name: '@acme-ui/dio',
      time: { '1.0.0': daysAgo(900), '2.0.0': daysAgo(400) },
      'dist-tags': { latest: '2.0.0' },
      versions: {},
    });
    const { violationFor, first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      enforceOn: ['@acme-ui/*'],
    });
    const entry = first()!;
    // Matched enforceOn, so severity is still 'error' â€” but that alone must
    // not make it mandatory; worstLevel is what compliance actually checks.
    expect(entry.overdueTier).toBeNull();
    expect(violationFor('@acme-ui/dio')).toBeUndefined();
    // Still visible, not silently dropped â€” just not blocking.
    expect(entry.advisoryBreaches).toEqual([
      { version: '1.0.0', tier: 'major' },
    ]);
  });

  // Same package/data as above, but this time it genuinely IS a root
  // dependency â€” confirms the fix is precise (only skips enforcement for
  // confirmed-transitive packages) rather than broadly disabling root-scope
  // enforcement for anything enforceOn matches.
  it('scope: root â€” the same overdue data IS mandatory when rootVersion confirms a real direct dependency', async () => {
    const pkg = createMockPackage('@acme-ui/dio', {
      version: '1.0.0',
      rootVersion: '1.0.0',
      allVersions: ['1.0.0'],
      hasVersionConflict: false,
    });
    mockFetch.mockResolvedValueOnce({
      name: '@acme-ui/dio',
      time: { '1.0.0': daysAgo(900), '2.0.0': daysAgo(400) },
      'dist-tags': { latest: '2.0.0' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      enforceOn: ['@acme-ui/*'],
    });
    const entry = first()!;
    expect(entry.overdueTier).toBe('major');
    expect(entry.advisoryBreaches).toEqual([]);
  });

  // Tree scope must not be neutered by this fix â€” `rootVersion` is only
  // consulted when scope resolves to 'root'; under 'tree' every resolved
  // copy is enforced regardless of whether it's a direct dependency.
  it('scope: tree â€” enforces a transitive-only package (rootVersion: null) exactly as it would a root one', async () => {
    const pkg = createMockPackage('@acme-ui/dio', {
      version: '1.0.0',
      rootVersion: null,
      allVersions: ['1.0.0'],
      hasVersionConflict: false,
    });
    mockFetch.mockResolvedValueOnce({
      name: '@acme-ui/dio',
      time: { '1.0.0': daysAgo(900), '2.0.0': daysAgo(400) },
      'dist-tags': { latest: '2.0.0' },
      versions: {},
    });
    const { first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      scope: 'tree',
      enforceOn: ['@acme-ui/*'],
    });
    const entry = first()!;
    expect(entry.overdueTier).toBe('major');
    expect(entry.advisoryBreaches).toEqual([]);
  });

  it('scope: root â€” an overdue root version fails as usual, and a compliant nested copy is not reported as advisory', async () => {
    const pkg = createMockPackage('multi-version-lib', {
      version: '1.0.0',
      allVersions: ['1.0.0', '3.0.0'],
      hasVersionConflict: true,
    });
    mockFetch.mockResolvedValueOnce({
      name: 'multi-version-lib',
      time: MULTI_VERSION_TIME,
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    const entry = first()!;
    expect(entry.overdueTier).toBe('major');
    expect(entry.advisoryBreaches).toEqual([]);
  });

  it('scope: tree â€” every resolved copy is enforced; the worst breach drives the verdict and nothing is advisory', async () => {
    const pkg = createMockPackage('multi-version-lib', {
      version: '3.0.0',
      allVersions: ['1.0.0', '2.0.0', '3.0.0'],
      hasVersionConflict: true,
    });
    mockFetch.mockResolvedValueOnce({
      name: 'multi-version-lib',
      time: MULTI_VERSION_TIME,
      versions: {},
    });
    const { first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      scope: 'tree',
    });
    const entry = first()!;
    // '1.0.0' is the most-overdue enforced copy (400d breach) â€” it becomes
    // the baseline/installedVersion, not the root '3.0.0' that was passed in.
    expect(entry.overdueTier).toBe('major');
    expect(entry.measuredVersion).toBe('1.0.0');
    expect(entry.advisoryBreaches).toEqual([]);
  });

  it('scope: tree â€” the baseline is reassigned mid-loop to a later candidate with a strictly worse level', async () => {
    // '3.0.0' (listed first) is fully compliant on its own (nothing newer);
    // '1.0.0' (listed second) is major_overdue relative to itself â€” the
    // baseline must be reassigned away from the first candidate once a
    // strictly worse one is found later in the array.
    const pkg = createMockPackage('multi-version-lib', {
      version: '3.0.0',
      allVersions: ['3.0.0', '1.0.0'],
      hasVersionConflict: true,
    });
    mockFetch.mockResolvedValueOnce({
      name: 'multi-version-lib',
      time: MULTI_VERSION_TIME,
      versions: {},
    });
    const { first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      scope: 'tree',
    });
    const entry = first()!;
    expect(entry.overdueTier).toBe('major');
    expect(entry.measuredVersion).toBe('1.0.0');
  });

  it('scope: tree â€” a same-rank later candidate with a larger breach age replaces the baseline (tie-break)', async () => {
    // '2.0.0' (listed first) and '1.0.0' (listed second) are both
    // major_overdue relative to themselves, but '1.0.0' has been in
    // violation longer (400d breach vs. 200d) â€” the tie-break must still
    // pick the more-overdue one even though it appears later in the array.
    const pkg = createMockPackage('multi-version-lib', {
      version: '2.0.0',
      allVersions: ['2.0.0', '1.0.0'],
      hasVersionConflict: true,
    });
    mockFetch.mockResolvedValueOnce({
      name: 'multi-version-lib',
      time: MULTI_VERSION_TIME,
      versions: {},
    });
    const { first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      scope: 'tree',
    });
    const entry = first()!;
    expect(entry.overdueTier).toBe('major');
    expect(entry.measuredVersion).toBe('1.0.0');
    expect(entry.breaches[0]?.daysOverdue).toBe(340); // 400d - 60d
  });

  it('scope: tree â€” a same-rank later candidate with a SMALLER breach age does not replace the baseline', async () => {
    // Inverse ordering of the tie-break test above: '1.0.0' (400d breach,
    // worse) listed first, '2.0.0' (200d breach) listed second â€” the
    // baseline must stay on '1.0.0' since the later candidate isn't worse.
    const pkg = createMockPackage('multi-version-lib', {
      version: '1.0.0',
      allVersions: ['1.0.0', '2.0.0'],
      hasVersionConflict: true,
    });
    mockFetch.mockResolvedValueOnce({
      name: 'multi-version-lib',
      time: MULTI_VERSION_TIME,
      versions: {},
    });
    const { first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      scope: 'tree',
    });
    const entry = first()!;
    expect(entry.measuredVersion).toBe('1.0.0');
    expect(entry.breaches[0]?.daysOverdue).toBe(340); // 400d - 60d
  });

  it('scope: root â€” a mandatory root breach alongside an independently-overdue nested copy reports both', async () => {
    // '1.0.0' as root is itself major_overdue (mandatory failure), AND
    // '2.0.0' is ALSO independently overdue relative to itself â€” both must
    // surface: the root breach drives worstLevel, the nested breach is
    // still reported as advisory even though the package already fails.
    const pkg = createMockPackage('multi-version-lib', {
      version: '1.0.0',
      allVersions: ['1.0.0', '2.0.0'],
      hasVersionConflict: true,
    });
    mockFetch.mockResolvedValueOnce({
      name: 'multi-version-lib',
      time: MULTI_VERSION_TIME,
      versions: {},
    });
    const { first } = await callEnrich([pkg], BASE_CONFIG);
    const entry = first()!;
    expect(entry.overdueTier).toBe('major');
    expect(entry.advisoryBreaches).toEqual([
      { version: '2.0.0', tier: 'major' },
    ]);
  });

  it('scope: tree â€” all-compliant copies produce a clean verdict with no advisory breaches', async () => {
    const pkg = createMockPackage('multi-version-lib', {
      version: '2.0.0',
      allVersions: ['1.0.0', '2.0.0'],
      hasVersionConflict: true,
    });
    mockFetch.mockResolvedValueOnce({
      name: 'multi-version-lib',
      // '2.0.0' is only 10d old â€” well within the 60-day major threshold,
      // so it's compliant both as its own baseline and as the only newer
      // candidate relative to '1.0.0'.
      time: { '1.0.0': daysAgo(500), '2.0.0': daysAgo(10) },
      versions: {},
    });
    const { first } = await callEnrich([pkg], {
      ...BASE_CONFIG,
      scope: 'tree',
    });
    const entry = first()!;
    expect(entry.overdueTier).toBeNull();
    expect(entry.advisoryBreaches).toEqual([]);
  });

  it('regression: a single-version package under the default root scope has one resolved copy and no advisory breaches', async () => {
    const pkg = createMockPackage('react', { version: '18.0.0' });
    mockFetch.mockResolvedValueOnce({
      name: 'react',
      time: { '18.0.0': daysAgo(100), '18.0.1': daysAgo(10) },
      versions: {},
    });
    const { enriched, first } = await callEnrich([pkg], BASE_CONFIG);
    const entry = first()!;
    expect(enriched[0].releases?.resolved).toHaveLength(1);
    expect(entry.advisoryBreaches).toEqual([]);
  });
});

describe('enrichFromRegistry — registry URL (#205)', () => {
  const pkg = () => createMockPackage('@acme/private', { version: '1.0.0' });

  beforeEach(() => {
    // The output-review harness sets this; a stray value from the shell
    // must not decide what these cases see.
    vi.stubEnv('HERMEX_FIXTURE_REGISTRY', undefined);
    vi.stubEnv('HERMEX_REGISTRY_AUTH_TOKEN', undefined);
    mockFetch.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('queries npmjs when registry.url is not set', async () => {
    await enrichFromRegistry([pkg()], { cacheDisabled: false });
    expect(mockFetch).toHaveBeenCalledWith(
      '@acme/private',
      'https://registry.npmjs.org',
      undefined,
      expect.anything(),
    );
  });

  it('queries the configured registry instead of npmjs', async () => {
    await enrichFromRegistry([pkg()], {
      url: 'https://artifactory.example/api/npm/npm',
      cacheDisabled: false,
    });
    expect(mockFetch).toHaveBeenCalledWith(
      '@acme/private',
      'https://artifactory.example/api/npm/npm',
      undefined,
      expect.anything(),
    );
  });

  it('lets the internal fixture registry override win over config', async () => {
    vi.stubEnv('HERMEX_FIXTURE_REGISTRY', 'http://127.0.0.1:4873');
    await enrichFromRegistry([pkg()], {
      url: 'https://artifactory.example/api/npm/npm',
      cacheDisabled: false,
    });
    expect(mockFetch).toHaveBeenCalledWith(
      '@acme/private',
      'http://127.0.0.1:4873',
      undefined,
      expect.anything(),
    );
  });
});
