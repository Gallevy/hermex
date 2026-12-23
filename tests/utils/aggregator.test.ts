import { describe, expect, it } from 'vitest';
import { parseCode } from '../../src/oxc-parser';
import { aggregateReports } from '../../src/utils/aggregator';
import { HermexConfigSchema } from '../../src/config/schema';
import type { HermexConfigInput } from '../../src/config/schema';
import { applyOverrides } from '../../src/config/overrides';
import type { JSXUsage } from '../../src/analyzer/types';
import { createMockReport } from '../helpers/mock-reports';

/**
 * Parse a partial config through the real schema, then resolve it exactly
 * like the real pipeline does before aggregateReports ever sees it — same
 * reasoning as tests/utils/package-rules.test.ts's createConfig. None of
 * these tests configure `overrides`, so the repo path is never read.
 */
function createConfig(input: HermexConfigInput = {}) {
  return applyOverrides(HermexConfigSchema.parse(input), process.cwd());
}

/** Create a minimal JSXUsage entry for a component. */
function jsxUsage(component: string): JSXUsage {
  return {
    component,
    offsets: [0],
    props: [],
    propsAnalysis: {
      namedProps: [],
      hasSpread: false,
      hasComplexProps: false,
      hasEventHandlers: false,
      propDetails: [],
    },
  };
}

/** Create a report with a single named import and a JSX usage of it. */
function reportWithNamedImport(name: string, source: string) {
  const report = createMockReport();
  report.summary.totalImports = 1;
  report.summary.totalUsagePatterns = 1;
  report.patterns.imports.named.push({ name, source });
  report.patterns.usage.jsx.push(jsxUsage(name));
  report.uses.push({ source, kind: 'render', component: name, offsets: [0] });
  return report;
}

/**
 * Create a report with an aliased named import (`import { X as Y }`) and a
 * JSX usage under the local alias, matching what the real parser records.
 */
function reportWithAliasedImport(
  imported: string,
  local: string,
  source: string,
) {
  const report = createMockReport();
  report.summary.totalImports = 1;
  report.summary.totalUsagePatterns = 1;
  report.patterns.imports.named.push({ name: imported, source });
  report.patterns.imports.aliased.push({ imported, local, source });
  report.patterns.usage.jsx.push(jsxUsage(local));
  report.uses.push({
    source,
    kind: 'render',
    component: imported,
    offsets: [0],
  });
  return report;
}

describe('aggregateReports — empty input', () => {
  it('returns zeroed counts for empty reports array', () => {
    const result = aggregateReports([]);
    expect(result.filesAnalyzed).toBe(0);
    expect(result.totalImports).toBe(0);
    expect(result.totalComponents).toBe(0);
    expect(result.totalUsagePatterns).toBe(0);
    expect(result.packageDistribution).toEqual([]);
    expect(result.patternCounts).toEqual([]);
    expect(result.versusResults).toEqual([]);
    expect(result.topComponents).toEqual([]);
  });
});

describe('aggregateReports — component counting', () => {
  it('counts JSX component usage across reports', () => {
    const report = reportWithNamedImport('Button', 'react');

    const result = aggregateReports([report], { react: '18.0.0' });

    expect(result.filesAnalyzed).toBe(1);
    expect(result.totalImports).toBe(1);
    expect(result.totalComponents).toBe(1);
    expect(result.topComponents).toHaveLength(1);
    expect(result.topComponents[0].name).toBe('Button');
    expect(result.topComponents[0].count).toBe(1);
    expect(result.topComponents[0].source).toBe('react');
  });

  it('aggregates the same component used across multiple reports', () => {
    const reportA = reportWithNamedImport('Button', 'react');
    const reportB = reportWithNamedImport('Button', 'react');

    const result = aggregateReports([reportA, reportB], { react: '18.0.0' });

    expect(result.filesAnalyzed).toBe(2);
    expect(result.totalComponents).toBe(1);
    expect(result.topComponents).toHaveLength(1);
    expect(result.topComponents[0].name).toBe('Button');
    expect(result.topComponents[0].count).toBe(2);
  });
});

describe('aggregateReports — component files', () => {
  it('tracks each distinct file where a component is used', () => {
    const reportA = reportWithNamedImport('Button', 'react');
    reportA.filePath = 'a.tsx';
    const reportB = reportWithNamedImport('Button', 'react');
    reportB.filePath = 'b.tsx';

    const result = aggregateReports([reportA, reportB], { react: '18.0.0' });

    expect(result.componentUsage.get('react::Button')?.files).toEqual(
      new Set(['a.tsx', 'b.tsx']),
    );
  });

  it('dedupes the same file when a component is used multiple times in it', () => {
    const report = reportWithNamedImport('Button', 'react');
    report.filePath = 'a.tsx';
    report.uses[0].offsets = [0, 20];

    const result = aggregateReports([report], { react: '18.0.0' });

    const button = result.componentUsage.get('react::Button');
    expect(button?.files).toEqual(new Set(['a.tsx']));
    expect(button?.count).toBe(2);
  });
});

// Regression tests: an aliased named import (`import { X as Y }`) must
// aggregate under the package's real export name, not the local JSX
// identifier — otherwise one export fragments into several "components".
describe('aggregateReports — aliased import canonicalization', () => {
  it('merges a plain import and an aliased import of the same export into one component', () => {
    const plain = reportWithNamedImport('Card', '@acme-ui/pulse');
    plain.filePath = 'a.tsx';
    const aliased = reportWithAliasedImport(
      'Card',
      'ArcCard',
      '@acme-ui/pulse',
    );
    aliased.filePath = 'b.tsx';

    const result = aggregateReports([plain, aliased], {
      '@acme-ui/pulse': '1.0.0',
    });

    expect(result.totalComponents).toBe(1);
    expect(result.topComponents).toHaveLength(1);
    expect(result.topComponents[0].name).toBe('Card');
    expect(result.topComponents[0].source).toBe('@acme-ui/pulse');
    expect(result.topComponents[0].count).toBe(2);
    expect(result.topComponents[0].files).toEqual(new Set(['a.tsx', 'b.tsx']));
  });

  it('merges two different aliases of the same export into one component', () => {
    const aliasA = reportWithAliasedImport('Card', 'ArcCard', '@acme-ui/pulse');
    aliasA.filePath = 'a.tsx';
    const aliasB = reportWithAliasedImport('Card', 'UiCard', '@acme-ui/pulse');
    aliasB.filePath = 'b.tsx';

    const result = aggregateReports([aliasA, aliasB], {
      '@acme-ui/pulse': '1.0.0',
    });

    expect(result.topComponents).toHaveLength(1);
    expect(result.topComponents[0].name).toBe('Card');
    expect(result.topComponents[0].count).toBe(2);
  });

  it('reflects the canonical name, not the alias, in package distribution', () => {
    const aliased = reportWithAliasedImport(
      'Card',
      'ArcCard',
      '@acme-ui/pulse',
    );

    const result = aggregateReports([aliased], { '@acme-ui/pulse': '1.0.0' });

    const dist = result.packageDistribution.find(
      (p) => p.packageName === '@acme-ui/pulse',
    );
    expect(dist?.componentCount).toBe(1);
    // The names themselves live only in topComponents now (#79).
    expect(result.topComponents.map((c) => c.name)).toEqual(['Card']);
  });
});

describe('aggregateReports — uses', () => {
  const VERSIONS = { lodash: '4.17.21', '@acme/ds': '1.0.0' };

  it('adds renders, calls and other uses up to usageCount', () => {
    const report = createMockReport({
      uses: [
        {
          source: '@acme/ds',
          kind: 'render',
          component: 'Card',
          offsets: [0, 1, 2],
        },
        { source: '@acme/ds/hooks', kind: 'call', offsets: [3, 4] },
        { source: '@acme/ds', kind: 'other', offsets: [0] },
      ],
    });

    const result = aggregateReports([report], VERSIONS);

    expect(result.packageDistribution[0]).toMatchObject({
      packageName: '@acme/ds',
      usageCount: 6,
      renderCount: 3,
      callCount: 2,
      otherCount: 1,
      componentCount: 1,
      percentage: 100,
    });
  });

  it('counts a package whose only trace is a use, such as require(), as imported', () => {
    const report = createMockReport({
      uses: [{ source: 'lodash', kind: 'other', offsets: [0] }],
    });

    const result = aggregateReports([report], VERSIONS);

    expect(result.packageDistribution[0]).toMatchObject({
      packageName: 'lodash',
      usageCount: 1,
      importingFileCount: 1,
    });
  });

  it('lists a component made in the file, such as `const Fancy = Button`, as unknown with its render count', () => {
    const report = parseCode(
      `import { Button } from '@acme/ds';
const Fancy = Button;
export const A = () => <><Fancy /><Fancy /><Button /></>;`,
      'a.tsx',
    );

    const result = aggregateReports([report], VERSIONS);

    expect(
      result.topComponents.map((c) => [c.name, c.source, c.count]),
    ).toEqual([
      ['Fancy', 'unknown', 2],
      ['Button', '@acme/ds', 1],
    ]);
  });

  it('merges a namespace member with the same component imported by name', () => {
    const reports = [
      parseCode(
        `import * as Ds from '@acme/ds';\nexport const A = () => <Ds.Card />;`,
        'a.tsx',
      ),
      parseCode(
        `import { Card } from '@acme/ds';\nexport const B = () => <Card />;`,
        'b.tsx',
      ),
    ];

    const result = aggregateReports(reports, VERSIONS);

    expect(result.topComponents).toHaveLength(1);
    expect(result.topComponents[0]).toMatchObject({
      name: 'Card',
      source: '@acme/ds',
      count: 2,
    });
  });
});

describe('aggregateReports — package distribution', () => {
  it('resolves component to its package', () => {
    const report = reportWithNamedImport('Button', 'react');

    const result = aggregateReports([report], { react: '18.0.0' });

    expect(result.packageDistribution).toHaveLength(1);
    const dist = result.packageDistribution[0];
    expect(dist.packageName).toBe('react');
    expect(dist.version).toBe('18.0.0');
    expect(dist.componentCount).toBe(1);
    expect(dist.usageCount).toBe(1);
    expect(dist.percentage).toBe(100);
  });

  it('resolves subpath imports to the base package', () => {
    const report = reportWithNamedImport('Dialog', '@scope/pkg/sub');

    const result = aggregateReports([report], { '@scope/pkg': '2.1.0' });

    expect(result.packageDistribution).toHaveLength(1);
    expect(result.packageDistribution[0].packageName).toBe('@scope/pkg');
    expect(result.packageDistribution[0].version).toBe('2.1.0');
  });

  it('excludes local and unknown sources from package distribution', () => {
    const localReport = reportWithNamedImport('Button', './components/Button');
    const unknownReport = reportWithNamedImport('Widget', 'unknown-lib');

    // 'unknown-lib' is not in the versions map, so it resolves to 'unknown';
    // './components/Button' resolves to 'local'. Both are skipped.
    const result = aggregateReports([localReport, unknownReport], {});

    expect(result.packageDistribution).toEqual([]);
    // Components are still counted even when their source is local/unknown
    expect(result.totalComponents).toBe(2);
  });

  it('surfaces a lockfile-only, side-effect-imported package matched by a release-age rule', () => {
    // No component ever imports '@acme-ui/pulse-styles' — it's a CSS
    // package pulled in only via `import '@acme-ui/pulse-styles/button.css'`,
    // which has no specifiers and never shows up in JSX/import usage.
    const report = reportWithNamedImport('Button', 'react');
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

    const result = aggregateReports(
      [report],
      { react: '18.0.0', '@acme-ui/pulse-styles': '3.4.0' },
      config,
    );

    const pulseStyles = result.packageDistribution.find(
      (p) => p.packageName === '@acme-ui/pulse-styles',
    );
    expect(pulseStyles).toBeDefined();
    expect(pulseStyles?.version).toBe('3.4.0');
    expect(pulseStyles?.usageCount).toBe(0);
    expect(pulseStyles?.componentCount).toBe(0);
  });
});

// The package rules that used to be asserted here now live in
// tests/rules/run.test.ts — aggregation builds the inventory, the rule layer
// judges it (#84). What remains is the aggregation fact underneath them.
describe('aggregateReports — declared-only packages', () => {
  it('gives a package that is only declared in package.json a packages[] row', () => {
    const report = reportWithNamedImport('Button', 'react');
    const config = createConfig({});

    const result = aggregateReports(
      [report],
      { react: '18.0.0', jest: '29.0.0' },
      config,
      {},
      {},
      { jest: ['devDependencies'] },
    );

    // Since #78 a declared-only package DOES get a packages[] row — the repo
    // depends on it, which is what that array now reports. It carries zero
    // usage, because nothing imports it as a component.
    const jest = result.packageDistribution.find(
      (pkg) => pkg.packageName === 'jest',
    );
    expect(jest).toMatchObject({
      packageName: 'jest',
      declaredIn: ['devDependencies'],
      usageCount: 0,
      componentCount: 0,
      percentage: 0,
    });
  });
});

describe('aggregateReports — pattern counts', () => {
  it('counts patterns from reports', () => {
    const report = createMockReport();
    report.patterns.imports.default.push({ name: 'React', source: 'react' });

    const result = aggregateReports([report]);

    const defaultImports = result.patternCounts.find(
      (p) => p.patternType === 'imports.default',
    );
    expect(defaultImports).toBeDefined();
    expect(defaultImports?.count).toBe(1);
    expect(defaultImports?.displayName).toBe('Default Imports');
  });

  it('aggregates pattern counts across reports and sorts by count', () => {
    const reportA = reportWithNamedImport('Button', 'react');
    const reportB = reportWithNamedImport('Input', 'react');
    reportB.patterns.imports.default.push({ name: 'React', source: 'react' });

    const result = aggregateReports([reportA, reportB], { react: '18.0.0' });

    const named = result.patternCounts.find(
      (p) => p.patternType === 'imports.named',
    );
    const jsx = result.patternCounts.find((p) => p.patternType === 'usage.jsx');
    const defaults = result.patternCounts.find(
      (p) => p.patternType === 'imports.default',
    );
    expect(named?.count).toBe(2);
    expect(jsx?.count).toBe(2);
    expect(defaults?.count).toBe(1);
    // Sorted descending by count
    const counts = result.patternCounts.map((p) => p.count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });
});

describe('aggregateReports — versus results', () => {
  it('calculates versus percentages across two competing packages', () => {
    const momentReport = reportWithNamedImport('Moment', 'moment');
    const dayjsReport = reportWithNamedImport('Dayjs', 'dayjs');
    const config = createConfig({
      versus: [{ name: 'Date libraries', packages: ['moment', 'dayjs'] }],
    });

    const result = aggregateReports(
      [momentReport, dayjsReport],
      { moment: '2.29.0', dayjs: '1.11.0' },
      config,
    );

    expect(result.versusResults).toHaveLength(1);
    const versus = result.versusResults[0];
    expect(versus.name).toBe('Date libraries');
    expect(versus.packages).toEqual(['moment', 'dayjs']);
    expect(versus.totalCount).toBe(2);
    expect(versus.entries).toHaveLength(2);

    const moment = versus.entries.find((e) => e.packageName === 'moment');
    const dayjs = versus.entries.find((e) => e.packageName === 'dayjs');
    expect(moment?.count).toBe(1);
    expect(moment?.percentage).toBe(50);
    expect(dayjs?.count).toBe(1);
    expect(dayjs?.percentage).toBe(50);
  });

  it('reports zero counts for versus packages that are never used', () => {
    const momentReport = reportWithNamedImport('Moment', 'moment');
    const config = createConfig({
      versus: [{ name: 'Date libraries', packages: ['moment', 'dayjs'] }],
    });

    const result = aggregateReports(
      [momentReport],
      { moment: '2.29.0' },
      config,
    );

    const versus = result.versusResults[0];
    expect(versus.totalCount).toBe(1);
    const dayjs = versus.entries.find((e) => e.packageName === 'dayjs');
    expect(dayjs?.count).toBe(0);
    expect(dayjs?.percentage).toBe(0);
  });
});
