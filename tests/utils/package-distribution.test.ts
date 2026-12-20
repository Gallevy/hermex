import { describe, expect, it } from 'vitest';
import {
  calculatePackageDistribution,
  findComponentSource,
} from '../../src/utils/package-distribution';
import type { ComponentUsage } from '../../src/utils/package-distribution';
import { buildPackageInventory } from '../../src/utils/package-inventory';
import type { DeclaredPackages } from '../../src/utils/package-inventory';
import type {
  LockfileResolutionMap,
  MultiVersionMap,
} from '../../src/lock-parser';
import { HermexConfigSchema } from '../../src/config/schema';
import type { HermexConfigInput } from '../../src/config/schema';
import { applyOverrides } from '../../src/config/overrides';
import { createMockReport } from '../helpers/mock-reports';

/**
 * Parse a partial config through the real schema, then resolve it like the
 * pipeline does before the aggregator runs.
 */
function createConfig(input: HermexConfigInput = {}) {
  return applyOverrides(HermexConfigSchema.parse(input), process.cwd());
}

/**
 * Build the inventory then take the distribution view of it — the exact
 * path `aggregateReports` takes. Keeps these tests written in terms of the
 * raw inputs (usage + lockfile) while exercising the real two-step.
 */
function buildDistribution(
  componentUsage: Map<string, ComponentUsage>,
  versions: Record<string, string>,
  config?: ReturnType<typeof createConfig>,
  multiVersions: MultiVersionMap = {},
  resolutions: LockfileResolutionMap = {},
  declared: DeclaredPackages = {},
) {
  return calculatePackageDistribution(
    buildPackageInventory({
      versions,
      multiVersions,
      resolutions,
      declared,
      componentUsage,
      config,
    }),
    config,
  );
}

/** Build a ComponentUsage entry for calculatePackageDistribution's input map. */
function makeComponent(
  name: string,
  source: string,
  count = 1,
): ComponentUsage {
  return { name, source, count, files: new Set() };
}

describe('findComponentSource', () => {
  it('resolves a component from a named import to its package', () => {
    const report = createMockReport();
    report.patterns.imports.named.push({ name: 'Button', source: 'antd' });

    expect(findComponentSource('Button', report, new Set(['antd']))).toBe(
      'antd',
    );
  });

  it('resolves a component from a default import to its package', () => {
    const report = createMockReport();
    report.patterns.imports.default.push({ name: 'React', source: 'react' });

    expect(findComponentSource('React', report, new Set(['react']))).toBe(
      'react',
    );
  });

  it('resolves a component from an aliased import to its package', () => {
    const report = createMockReport();
    report.patterns.imports.aliased.push({
      imported: 'Button',
      local: 'AliasedButton',
      source: 'antd',
    });

    expect(
      findComponentSource('AliasedButton', report, new Set(['antd'])),
    ).toBe('antd');
  });

  it('resolves a relative-path import source to "local"', () => {
    const report = createMockReport();
    report.patterns.imports.named.push({
      name: 'Header',
      source: './Header',
    });

    expect(findComponentSource('Header', report, new Set())).toBe('local');
  });

  it('falls back to "unknown" for a component with no matching import', () => {
    const report = createMockReport();

    expect(findComponentSource('Ghost', report, new Set(['antd']))).toBe(
      'unknown',
    );
  });
});

/**
 * The resolution contract itself: every import specifier shape resolves to
 * the package that owns it, to `local`, or to `unknown` — nothing else.
 *
 * Worth pinning case by case because the resolver reads the package name off
 * the specifier (one segment, or two when scoped) rather than prefix-matching
 * the lockfile. The names below are chosen to break a naive prefix match:
 * `react`/`react-dom`, `lodash`/`lodash.merge` and `a`/`ab` all share a
 * leading substring, so a check without the segment boundary would mis-file
 * them.
 */
describe('findComponentSource specifier resolution', () => {
  const INSTALLED = new Set([
    'react',
    'react-dom',
    'antd',
    'lodash',
    'lodash.merge',
    'a',
    'ab',
    '@scope/pkg',
    '@scope/pkg-extra',
    '@mui/material',
  ]);

  /** Resolve an import specifier the way the aggregator does. */
  function resolve(source: string) {
    const report = createMockReport();
    report.patterns.imports.named.push({ name: 'Thing', source });
    return findComponentSource('Thing', report, INSTALLED);
  }

  it.each([
    // Bare specifiers.
    ['react', 'react'],
    ['react-dom', 'react-dom'],
    ['lodash.merge', 'lodash.merge'],
    // Subpath exports resolve to the owning package, at any depth.
    ['react/jsx-runtime', 'react'],
    ['react-dom/client', 'react-dom'],
    ['lodash/fp/merge', 'lodash'],
    ['antd/es/button/style/index.js', 'antd'],
    // Scoped packages: the name is two segments, the rest is a subpath.
    ['@scope/pkg', '@scope/pkg'],
    ['@scope/pkg/sub', '@scope/pkg'],
    ['@scope/pkg/sub/deep/thing', '@scope/pkg'],
    ['@scope/pkg-extra', '@scope/pkg-extra'],
    ['@mui/material/Button', '@mui/material'],
    // Segment boundaries are respected: a shared prefix is not a match.
    ['ab', 'ab'],
    ['a/b', 'a'],
    ['abc', 'unknown'],
    ['react-router-dom', 'unknown'],
    ['lodash-es', 'unknown'],
    // Installed scope, uninstalled package: owning one package in a scope
    // says nothing about the rest of it.
    ['@scope/other', 'unknown'],
    ['@scope/other/sub', 'unknown'],
    // Not installed at all.
    ['@mui/icons-material', 'unknown'],
    ['@nope/thing', 'unknown'],
    ['nope/deep/path', 'unknown'],
    // Malformed specifiers resolve to `unknown` rather than throwing.
    ['@scope', 'unknown'],
    ['@scope/', 'unknown'],
    ['', 'unknown'],
  ])('resolves %j to %j', (source, expected) => {
    expect(resolve(source)).toBe(expected);
  });

  it.each([['./Header'], ['../shared/Header'], ['./'], ['/abs/path/Header']])(
    'resolves the relative or absolute path %j to "local"',
    (source) => {
      expect(resolve(source)).toBe('local');
    },
  );

  it('keeps an installed package that is a path prefix of another distinct', () => {
    // `a` and `ab` are both installed; neither may absorb the other.
    expect(resolve('a')).toBe('a');
    expect(resolve('a/deep')).toBe('a');
    expect(resolve('ab/deep')).toBe('ab');
  });

  /**
   * Node builtins are not resolved today — neither the `node:` form nor the
   * bare legacy form — so they land in `unknown` alongside genuinely
   * unresolvable specifiers. Pinned here so the gap is visible rather than
   * implied, and so giving builtins a source of their own is a deliberate
   * change to this expectation rather than an accident.
   */
  it('does not yet distinguish node builtins from unresolvable specifiers', () => {
    expect(resolve('node:fs')).toBe('unknown');
    expect(resolve('node:path/posix')).toBe('unknown');
    expect(resolve('fs')).toBe('unknown');
    expect(resolve('fs/promises')).toBe('unknown');
  });

  /**
   * Parity with the longest-installed-prefix match this replaced: for every
   * specifier shape above, both answers agree. They can only diverge on an
   * `availablePackages` entry of three or more segments, which is not a valid
   * npm package name and so cannot come out of a lockfile.
   */
  it('agrees with a longest-installed-prefix match on every specifier', () => {
    const longestPrefixMatch = (source: string): string => {
      if (source.startsWith('.') || source.startsWith('/')) return 'local';
      const byLengthDesc = [...INSTALLED].sort((a, b) => b.length - a.length);
      for (const pkg of byLengthDesc) {
        if (source === pkg || source.startsWith(`${pkg}/`)) return pkg;
      }
      return 'unknown';
    };

    const specifiers = [
      'react',
      'react/jsx-runtime',
      'react-dom/client',
      'react-router-dom',
      'lodash',
      'lodash/fp/merge',
      'lodash.merge',
      'lodash-es',
      'a',
      'a/b',
      'ab',
      'ab/deep',
      'abc',
      'antd/es/button/style/index.js',
      '@scope/pkg',
      '@scope/pkg/sub/deep',
      '@scope/pkg-extra/a',
      '@scope/other',
      '@mui/material/Button',
      '@mui/icons-material',
      '@scope',
      '@scope/',
      '',
      './Header',
      '../shared/Header',
      '/abs/Header',
      'node:fs',
      'fs/promises',
    ];

    for (const source of specifiers) {
      expect([source, resolve(source)]).toEqual([
        source,
        longestPrefixMatch(source),
      ]);
    }
  });
});

describe('calculatePackageDistribution', () => {
  it('aggregates componentCount and usageCount for multiple components from the same package', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 3)],
      ['Modal', makeComponent('Modal', 'antd', 2)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {});

    expect(distribution).toHaveLength(1);
    expect(distribution[0].packageName).toBe('antd');
    expect(distribution[0].componentCount).toBe(2);
    expect(distribution[0].usageCount).toBe(5);
  });

  it('computes percentages that sum to ~100 across external packages', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 3)],
      ['DatePicker', makeComponent('DatePicker', 'moment', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {});

    const totalPercentage = distribution.reduce(
      (sum, pkg) => sum + pkg.percentage,
      0,
    );
    expect(totalPercentage).toBeCloseTo(100);
    const antd = distribution.find((p) => p.packageName === 'antd');
    const moment = distribution.find((p) => p.packageName === 'moment');
    expect(antd?.percentage).toBeCloseTo(75);
    expect(moment?.percentage).toBeCloseTo(25);
  });

  it('excludes components whose source resolved to "local" from the distribution', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Header', makeComponent('Header', 'local', 1)],
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {});

    expect(distribution).toHaveLength(1);
    expect(distribution[0].packageName).toBe('antd');
  });

  it('excludes components whose source resolved to "unknown" from the distribution', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Ghost', makeComponent('Ghost', 'unknown', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {});

    expect(distribution).toEqual([]);
  });

  it('assigns a version when the package is present in the versions map', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {
      antd: '5.0.0',
    });

    expect(distribution[0].version).toBe('5.0.0');
  });

  it('leaves version null when the package is absent from the versions map', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {});

    expect(distribution[0].version).toBeNull();
  });

  // (#62) rootVersion mirrors version's resolution logic (including the
  // scoped/non-scoped subpath fallback below), but is read from the
  // lockfile layer's `resolutions` — the true root/direct-dependency
  // version, distinct from `version`'s "root or highest-resolved-fallback"
  // value.
  it('assigns rootVersion when the package is present in resolutions', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);

    const distribution = buildDistribution(
      componentUsageMap,
      { antd: '5.0.0' },
      undefined,
      {},
      { antd: { rootVersion: '5.0.0', allVersions: ['5.0.0'] } },
    );

    expect(distribution[0].rootVersion).toBe('5.0.0');
  });

  it('leaves rootVersion null when the package is absent from resolutions', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {
      antd: '5.0.0',
    });

    expect(distribution[0].rootVersion).toBeNull();
  });

  it('leaves rootVersion null when resolutions confirms the package has no true root version', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);

    const distribution = buildDistribution(
      componentUsageMap,
      { antd: '5.0.0' }, // display fallback (highest resolved copy)
      undefined,
      {},
      { antd: { rootVersion: null, allVersions: ['5.0.0'] } },
    );

    expect(distribution[0].rootVersion).toBeNull();
  });

  it('resolves a scoped subpath import\'s rootVersion to the base package (e.g. "@scope/pkg/sub")', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Icon', makeComponent('Icon', '@my-org/ui/icons', 1)],
    ]);

    const distribution = buildDistribution(
      componentUsageMap,
      { '@my-org/ui': '2.0.0' },
      undefined,
      {},
      { '@my-org/ui': { rootVersion: '2.0.0', allVersions: ['2.0.0'] } },
    );

    expect(distribution[0].rootVersion).toBe('2.0.0');
  });

  it('resolves a non-scoped subpath import\'s rootVersion to the base package (e.g. "pkg/sub")', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['debounce', makeComponent('debounce', 'lodash/debounce', 1)],
    ]);

    const distribution = buildDistribution(
      componentUsageMap,
      { lodash: '4.17.21' },
      undefined,
      {},
      { lodash: { rootVersion: '4.17.21', allVersions: ['4.17.21'] } },
    );

    expect(distribution[0].rootVersion).toBe('4.17.21');
  });

  it('resolves a scoped subpath import (e.g. "@scope/pkg/sub") to the base package version', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Icon', makeComponent('Icon', '@my-org/ui/icons', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {
      '@my-org/ui': '2.0.0',
    });

    expect(distribution[0].version).toBe('2.0.0');
  });

  it('resolves a non-scoped subpath import (e.g. "pkg/sub") to the base package version', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['debounce', makeComponent('debounce', 'lodash/debounce', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {
      lodash: '4.17.21',
    });

    expect(distribution[0].version).toBe('4.17.21');
  });

  it('leaves version null for a scoped subpath import when the base package is also absent from the versions map', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Icon', makeComponent('Icon', '@my-org/ui/icons', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {});

    expect(distribution[0].version).toBeNull();
  });

  it('leaves version null for a non-scoped subpath import when the base package is also absent from the versions map', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['debounce', makeComponent('debounce', 'lodash/debounce', 1)],
    ]);

    const distribution = buildDistribution(componentUsageMap, {});

    expect(distribution[0].version).toBeNull();
  });

  it('flags hasVersionConflict and populates allVersions when multiVersions has 2+ entries for a package', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);

    const distribution = buildDistribution(
      componentUsageMap,
      { antd: '5.0.0' },
      undefined,
      { antd: ['4.24.0', '5.0.0'] },
    );

    expect(distribution[0].hasVersionConflict).toBe(true);
    expect(distribution[0].allVersions).toEqual(['4.24.0', '5.0.0']);
  });

  it('does not flag hasVersionConflict when multiVersions has a single entry for a package', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);

    const distribution = buildDistribution(
      componentUsageMap,
      { antd: '5.0.0' },
      undefined,
      { antd: ['5.0.0'] },
    );

    expect(distribution[0].hasVersionConflict).toBe(false);
    expect(distribution[0].allVersions).toEqual(['5.0.0']);
  });

  it('excludes a package matched by a configured ignore pattern', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 1)],
    ]);
    const config = createConfig({ packages: { ignore: ['antd'] } });

    const distribution = buildDistribution(componentUsageMap, {}, config);

    expect(distribution).toEqual([]);
  });
});

describe('calculatePackageDistribution — lockfile-only release-age rule matches', () => {
  // A transitive package can only fail comply under scope 'tree', so only
  // a governing error entry with that scope pulls it in (#219).
  it('leaves transitive packages out under scope root, even for an error catch-all', () => {
    const config = createConfig({
      rules: {
        'no-outdated-packages': [{ severity: 'error', patterns: ['**'] }],
      },
    });

    const distribution = buildDistribution(
      new Map(),
      { '@acme-ui/pulse-styles': '2.1.0', lodash: '4.17.21' },
      config,
    );

    expect(distribution).toEqual([]);
  });

  it('pulls in a transitive package only when its governing entry is error with scope tree', () => {
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          { severity: 'error', patterns: ['**'], scope: 'tree' },
          { severity: 'warn', patterns: ['lodash'], scope: 'tree' },
          { severity: 'error', patterns: ['left-pad'], scope: 'root' },
        ],
      },
    });

    const distribution = buildDistribution(
      new Map(),
      {
        '@acme-ui/pulse-styles': '2.1.0',
        lodash: '4.17.21',
        'left-pad': '1.3.0',
      },
      config,
    );

    expect(distribution.map((p) => p.packageName)).toEqual([
      '@acme-ui/pulse-styles',
    ]);
  });

  it('surfaces a lockfile package with zero usage when it matches an authored release-age rule', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          {
            severity: 'error',
            patterns: ['@acme-ui/pulse-styles'],
            scope: 'tree',
          },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/pulse-styles': '2.1.0' },
      config,
    );

    expect(distribution).toHaveLength(1);
    expect(distribution[0]).toMatchObject({
      packageName: '@acme-ui/pulse-styles',
      version: '2.1.0',
      componentCount: 0,
      usageCount: 0,
      percentage: 0,
    });
  });

  // A package declared in package.json but missing from the lockfile is
  // still something the repo depends on, so since #78 it gets a row — with
  // a null version, because there is nothing installed to report. It has no
  // resolved version to date-check either, so release-age enrichment skips
  // it regardless of enforceOn (asserted in the enricher's own tests).
  it('surfaces a declared-but-uninstalled package with a null version', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          { severity: 'error', patterns: ['eslint'], scope: 'tree' },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      {},
      config,
      {},
      {},
      { eslint: ['devDependencies'] },
    );

    expect(distribution).toHaveLength(1);
    expect(distribution[0]).toMatchObject({
      packageName: 'eslint',
      version: null,
      declaredIn: ['devDependencies'],
      usageCount: 0,
    });
  });

  it('does not surface lockfile-only packages when release-age is off (no rule entries)', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({ rules: { 'no-outdated-packages': [] } });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/pulse-styles': '2.1.0' },
      config,
    );

    expect(distribution).toEqual([]);
  });

  it('does not surface lockfile-only packages that no authored rule pattern names (avoids pulling in the whole lockfile)', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          { severity: 'error', patterns: ['unrelated-package'], scope: 'tree' },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/pulse-styles': '2.1.0', lodash: '4.17.21' },
      config,
    );

    expect(distribution).toEqual([]);
  });

  it('does not duplicate or reset an entry that already has real component usage', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', '@acme-ui/pulse-styles', 3)],
    ]);
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          {
            severity: 'error',
            patterns: ['@acme-ui/pulse-styles'],
            scope: 'tree',
          },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/pulse-styles': '2.1.0' },
      config,
    );

    expect(distribution).toHaveLength(1);
    expect(distribution[0].componentCount).toBe(1);
    expect(distribution[0].usageCount).toBe(3);
  });

  it('respects a configured ignore pattern for a lockfile-only release-age rule match', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({
      packages: { ignore: ['@acme-ui/pulse-styles'] },
      rules: {
        'no-outdated-packages': [
          {
            severity: 'error',
            patterns: ['@acme-ui/pulse-styles'],
            scope: 'tree',
          },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/pulse-styles': '2.1.0' },
      config,
    );

    expect(distribution).toEqual([]);
  });

  it('flags hasVersionConflict/allVersions for a lockfile-only release-age rule match', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          {
            severity: 'error',
            patterns: ['@acme-ui/pulse-styles'],
            scope: 'tree',
          },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/pulse-styles': '2.1.0' },
      config,
      { '@acme-ui/pulse-styles': ['2.0.0', '2.1.0'] },
    );

    expect(distribution[0].hasVersionConflict).toBe(true);
    expect(distribution[0].allVersions).toEqual(['2.0.0', '2.1.0']);
  });

  // The exact shape of a reported false-positive comply failure:
  // `@acme-ui/dio` is enforceOn-matched but only ever reachable
  // transitively (via `@acme-ui/empire`), never declared in the
  // consumer's package.json. `versions` still carries a display fallback
  // (the highest resolved copy, so `scan` has something to show), but
  // `rootVersion` must come through as `null` — that's the signal
  // `scope: 'root'` needs to correctly decline to enforce it.
  it('sets rootVersion to null for a lockfile-only release-age rule match with no true root resolution', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          { severity: 'error', patterns: ['@acme-ui/dio'], scope: 'tree' },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/dio': '1.0.0' }, // display fallback: highest resolved copy
      config,
      { '@acme-ui/dio': ['1.0.0'] },
      { '@acme-ui/dio': { rootVersion: null, allVersions: ['1.0.0'] } },
    );

    expect(distribution[0].version).toBe('1.0.0');
    expect(distribution[0].rootVersion).toBeNull();
  });

  it('sets rootVersion to the real root value for a lockfile-only release-age rule match that IS a direct dependency', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          { severity: 'error', patterns: ['@acme-ui/dio'], scope: 'tree' },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/dio': '1.0.0' },
      config,
      { '@acme-ui/dio': ['1.0.0'] },
      { '@acme-ui/dio': { rootVersion: '1.0.0', allVersions: ['1.0.0'] } },
    );

    expect(distribution[0].rootVersion).toBe('1.0.0');
  });

  it('only surfaces lockfile packages matching an authored release-age rule, leaving unmatched deps out', () => {
    const componentUsageMap = new Map<string, ComponentUsage>();
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          {
            severity: 'error',
            patterns: ['@acme-ui/pulse-styles'],
            scope: 'tree',
          },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/pulse-styles': '2.1.0', lodash: '4.17.21' },
      config,
    );

    expect(distribution).toHaveLength(1);
    expect(distribution[0].packageName).toBe('@acme-ui/pulse-styles');
  });

  it('does not affect percentage totals for packages with real usage', () => {
    const componentUsageMap = new Map<string, ComponentUsage>([
      ['Button', makeComponent('Button', 'antd', 3)],
      ['DatePicker', makeComponent('DatePicker', 'moment', 1)],
    ]);
    const config = createConfig({
      rules: {
        'no-outdated-packages': [
          {
            severity: 'error',
            patterns: ['@acme-ui/pulse-styles'],
            scope: 'tree',
          },
        ],
      },
    });

    const distribution = buildDistribution(
      componentUsageMap,
      { '@acme-ui/pulse-styles': '2.1.0' },
      config,
    );

    const antd = distribution.find((p) => p.packageName === 'antd');
    const moment = distribution.find((p) => p.packageName === 'moment');
    const pulseStyles = distribution.find(
      (p) => p.packageName === '@acme-ui/pulse-styles',
    );
    expect(antd?.percentage).toBeCloseTo(75);
    expect(moment?.percentage).toBeCloseTo(25);
    expect(pulseStyles?.percentage).toBe(0);
  });
});
