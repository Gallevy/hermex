import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import type { AggregatedReport } from '../../src/utils/aggregator';
import type { RuleViolation } from '../../src/rules/evaluator';
import type { OutputConfig } from '../../src/config/types';
import { HermexConfigSchema } from '../../src/config/schema';
import { printSummary } from '../../src/utils/print-summary';
import { stripAnsi } from '../../src/utils/severity-format';
import {
  printPackages,
  describeUpgradeTarget,
  describeAdvisoryBreaches,
  describeBundleImpact,
  describePackageNotes,
  describeMinimumTarget,
  formatMinimumTargetCell,
  resolveInstalledVersion,
} from '../../src/utils/print-packages';
import { enrichFromRegistry } from '../../src/npm-registry/enricher';
import { printComponents } from '../../src/utils/print-components';
import { printPatterns } from '../../src/utils/print-patterns';
import { printDetails } from '../../src/utils/print-details';
import { printVersus } from '../../src/utils/print-versus';
import {
  printRules,
  buildRuleRows,
  formatRuleType,
} from '../../src/utils/print-rules';
import { printErrors } from '../../src/utils/print-errors';
import { printJson } from '../../src/utils/print-json';
import { printComplianceVerdict } from '../../src/utils/print-compliance';
import { computeCompliance } from '../../src/utils/compliance';
import {
  createMockPackage,
  createMockReleases,
  createMockCopy,
  createMockRelease,
  createOverdueReleases,
  createMockNoOutdatedPackagesViolation,
  createMockDeprecatedViolation,
} from '../helpers/mock-reports';

import type { ResolvedReleaseAgeRuleConfig } from '../../src/config/types';
import type { PackageReleases } from '../../src/npm-registry/types';
import { assessPackage } from '../../src/rules/no-outdated-packages';

/**
 * The table recomputes each row's recommendation from facts plus the entry
 * governing it, so the rule entries have to reach it (#189). A single
 * advisory catch-all is enough for the text; the icon comes from whatever
 * violations a case supplies.
 */
/** Facts plus this repo's thresholds, i.e. what the display now consumes. */
const assess = (releases?: PackageReleases) =>
  releases
    ? assessPackage(releases, {
        thresholds: { patch: 30, minor: 45, major: 60 },
        scope: 'root',
      })
    : undefined;

const OUTDATED_RULES: ResolvedReleaseAgeRuleConfig[] = [
  {
    severity: 'warn',
    patterns: ['**'],
    thresholds: { patch: 30, minor: 45, major: 60 },
    scope: 'root',
    target: 'oldest',
  },
];

// Drive the "user report" test end-to-end through the real enricher, so it
// uses the exact version strings from the report rather than a hand-built
// ReleaseAgeEntry that could drift from what the enricher actually produces.
vi.mock('../../src/npm-registry/cache', () => ({
  getPackageInfo: vi.fn(),
}));
import { getPackageInfo } from '../../src/npm-registry/cache';
const mockGetPackageInfo = getPackageInfo as ReturnType<typeof vi.fn>;

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
}

/** A no-packages hit, the shape `detectForbiddenPackages` emits (#77). */
function forbidViolation(
  packageName: string,
  severity: RuleViolation['severity'] = 'error',
  message?: string,
): RuleViolation {
  return {
    ruleId: 'no-packages',
    severity,
    patterns: [packageName],
    message,
    packageName,
  };
}

/**
 * Creates a minimal AggregatedReport with all required fields.
 * Override specific fields via the partial argument.
 */
function makeAggregated(
  overrides: Partial<AggregatedReport> = {},
): AggregatedReport {
  return {
    filesAnalyzed: 5,
    totalImports: 10,
    totalComponents: 3,
    totalUsagePatterns: 7,
    patternCounts: [
      { patternType: 'usage.jsx', displayName: 'JSX Usage', count: 5 },
    ],
    componentUsage: new Map(),
    topComponents: [],
    packageInventory: [],
    packageDistribution: [],
    versusResults: [],
    ruleViolations: [],
    ...overrides,
  };
}

/**
 * The `output` block a user gets with no config at all — read off the schema
 * rather than hand-written, so these tests can't drift from the real defaults.
 */
function makeOutput(overrides: Partial<OutputConfig> = {}): OutputConfig {
  return { ...HermexConfigSchema.parse({}).output, ...overrides };
}

let consoleSpy: MockInstance<typeof console.log>;

beforeEach(() => {
  consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  consoleSpy.mockRestore();
});

describe('printSummary', () => {
  it('prints without throwing on minimal data', () => {
    expect(() => printSummary(makeAggregated())).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('excludes unknown- and local-sourced components from the External Components count', () => {
    const aggregated = makeAggregated({
      topComponents: [
        { name: 'Button', source: 'react', count: 4, files: new Set() },
        { name: 'Local', source: 'local', count: 2, files: new Set() },
        { name: 'Mystery', source: 'unknown', count: 1, files: new Set() },
      ],
    });
    printSummary(aggregated);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((call) => call.join(' ')).join('\n'),
    );
    expect(output).toMatch(/External Components\s*│\s*1/);
  });
});

describe('printPackages', () => {
  // Nothing to report — prints nothing at all rather than a "Packages"
  // header plus "No packages found" boilerplate.
  it('prints nothing on an empty distribution in table mode', () => {
    expect(() => printPackages(makeAggregated(), 'table')).not.toThrow();
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('prints nothing on an empty distribution in chart mode', () => {
    expect(() => printPackages(makeAggregated(), 'chart')).not.toThrow();
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('prints table mode with a populated package entry', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('react', {
          componentCount: 2,
          usageCount: 8,
          percentage: 100,
        }),
      ],
    });
    expect(() =>
      printPackages(aggregated, 'table', OUTDATED_RULES),
    ).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('react');
  });

  it('drops the Components/Usage/Percentage columns from the table (they only made sense for a design-system-only listing)', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('react', {
          componentCount: 2,
          usageCount: 8,
          percentage: 100,
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('Package');
    expect(output).toContain('Version');
    expect(output).not.toContain('Components');
    expect(output).not.toContain('Usage');
    expect(output).not.toContain('Percentage');
  });

  it('prints no trailer at all when there are no release-age violations to tally', () => {
    // A bare package count said nothing about compliance and never lined up
    // with anything else on screen — the trailer is a severity tally now
    // (see below), and there's nothing to tally when release-age isn't
    // configured, or nothing it flagged is a violation.
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('react', { componentCount: 2, usageCount: 8 }),
        createMockPackage('vue', { componentCount: 1, usageCount: 1 }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).not.toContain('packages total');
    expect(output).not.toContain('unique components');
    expect(output).not.toContain('total usages');
  });

  // The Packages table's own "N errors, M warnings" tally, in the same
  // style as the Rules section's — computed only from release-age
  // violations, the one kind this table uniquely surfaces. Added together
  // with the Rules tally, this always equals the overall mandatory count.
  it('tallies release-age violations in the same style as the Rules section', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('moment', {
          releases: createMockReleases(),
        }),
        createMockPackage('react', {
          releases: createMockReleases(),
        }),
      ],
      ruleViolations: [
        createMockNoOutdatedPackagesViolation('moment', {
          overdueTier: 'major',
          severity: 'error',
        }),
        createMockNoOutdatedPackagesViolation('react', {
          overdueTier: 'minor',
          severity: 'warn',
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((call) => call.join(' ')).join('\n'),
    );
    expect(output).toContain('1 error, 1 warning');
    expect(output).not.toContain('packages total');
  });

  it('renders "days overdue" for a package past its release-age threshold', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('lodash', {
          releases: createOverdueReleases({
            target: '4.17.21',
            targetDaysAgo: 10,
            daysOverdue: 40,
            semverBump: 'major',
          }),
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('40 days overdue');
    expect(output).not.toContain('100d');
  });

  it('computes "days overdue" from the oldest breaching release, not the newest recommended target (#24)', () => {
    // The upgrade target (releasedDaysAgo) is a fresh 14-day-old release,
    // but the tier only breached its 60-day threshold because a 1000-day-old
    // release already exists in it — overdue must be based on that breach,
    // not on how new the recommended target happens to be.
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('@acme-ui/feature-toggle-fe', {
          releases: createOverdueReleases({
            target: '4.0.16',
            targetDaysAgo: 14,
            daysOverdue: 940,
            semverBump: 'major',
          }),
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('940 days overdue');
    expect(output).not.toContain('14 days overdue');
  });

  // This branch is only ever reached when a newer release DOES exist and
  // has not been taken — being on the newest release that exists breaches
  // nothing, so no row is produced at all. Naming the version and then
  // denying one was available contradicted both the cell beside it and
  // `minCompliantVersion`'s own rule that latest counts as compliant.
  it('still names a target and counts the days when no in-window candidate exists (#26)', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('react', {
          releases: createOverdueReleases({
            target: '18.0.0',
            targetDaysAgo: 90,
            daysOverdue: 30,
            semverBump: 'major',
          }),
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('18.0.0 (major, 30 days overdue)');
    expect(output).not.toContain('no compliant release available');
  });

  it('renders a due date for a package approaching its threshold', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('axios', {
          releases: createMockReleases({
            resolved: [
              createMockCopy('1.0.0', [
                createMockRelease('1.6.0', 33, 'minor'),
              ]),
            ],
          }),
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('1.6.0 (minor, due in 12 days)');
    // Not a verdict — nothing is overdue, so it keeps the all-clear icon
    // rather than borrowing a severity or going bare (#86).
    expect(output).toContain('🟢 1.6.0');
  });

  it('renders chart mode with a populated package entry', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('react', { usageCount: 8, percentage: 100 }),
      ],
    });
    printPackages(aggregated, 'chart', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('react');
    expect(output).toContain('100.0%');
  });

  it('shows "N/A" for a package with no version and no conflict', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('mystery-pkg', {
          version: null,
          hasVersionConflict: false,
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('N/A');
  });

  it('does nothing for an unrecognized mode value', () => {
    const aggregated = makeAggregated({
      packageDistribution: [createMockPackage('react')],
    });
    printPackages(aggregated, 'bogus' as unknown as 'table');
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('marks a package with multiple resolved versions as a version conflict', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('lodash', {
          hasVersionConflict: true,
          allVersions: ['3.10.1', '4.17.21'],
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('3.10.1, 4.17.21');
    expect(output).toContain('2 versions');
  });

  // (#57) When release age is enabled, the table splits into an unambiguous
  // "Installed" column (the single version the verdict was measured
  // against) and "Minimum target" column, with the bundle-impact/advisory-breach
  // context printed as a separate Notes line below the table — not crammed
  // into a cell where it's unclear which installed copy a claim refers to.
  it('shows Installed/Minimum target columns and a Notes line for a package with an advisory breach', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('multi-version-lib', {
          hasVersionConflict: true,
          allVersions: ['1.0.0', '3.0.0'],
          version: '3.0.0',
          releases: createMockReleases({
            resolved: [
              createMockCopy('3.0.0', []),
              createMockCopy(
                '1.0.0',
                [createMockRelease('99.0.0', 400, 'major')],
                false,
              ),
            ],
          }),
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('Installed');
    expect(output).toContain('Minimum target');
    // The table row shows only the single installed baseline, not the list.
    const tableLines = output.split('\n').filter((l) => l.includes('│'));
    expect(tableLines.some((l) => l.includes('3.0.0'))).toBe(true);
    // The full version list and the advisory note live in Notes, not the
    // row — icon leads the whole line (always info — Notes are stdout-only
    // advisory context, never a warning), real → arrow joins each fact.
    expect(output).toContain('Notes:');
    expect(output).toContain(
      '🔵 multi-version-lib → 2 versions installed (bundle impact): 1.0.0, 3.0.0 → 1 nested copy overdue, not enforced but recommended to resolve',
    );
  });
});

describe('the Flags column (#86)', () => {
  it('omits the column entirely when no package rule flagged anything', () => {
    // A plain scan of a repo with no package rules keeps its clean two-column
    // table rather than growing a column of blanks.
    const aggregated = makeAggregated({
      packageDistribution: [createMockPackage('react', { version: '18.3.1' })],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = consoleSpy.mock.calls.map((c) => c.join(' ')).join('\n');
    expect(output).not.toContain('Flags');
  });

  it('adds the column as soon as one row has a badge', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('react', { version: '18.3.1' }),
        createMockPackage('moment', { version: '2.29.4' }),
      ],
      ruleViolations: [forbidViolation('moment', 'error')],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((c) => c.join(' ')).join('\n'),
    );
    expect(output).toContain('Flags');
    expect(output).toContain('🔴 forbidden');
  });

  it('keeps the package name cell bare — no prefixes glued to the name', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('moment', {
          version: '2.29.4',
          deprecated: 'use dayjs',
        }),
      ],
      ruleViolations: [
        forbidViolation('moment', 'error'),
        createMockDeprecatedViolation('moment', { deprecated: 'use dayjs' }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((c) => c.join(' ')).join('\n'),
    );
    expect(output).not.toContain('[BANNED]');
    expect(output).not.toContain('[RESTRICTED]');
    expect(output).not.toContain('[DEPRECATED]');
    expect(output).toContain('🔴 forbidden 🔵 deprecated');
  });

  it('surfaces the publisher notice as a Notes line rather than in a cell', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('request', {
          version: '2.88.2',
          deprecated: 'request has been deprecated',
        }),
      ],
      ruleViolations: [
        createMockDeprecatedViolation('request', {
          deprecated: 'request has been deprecated',
        }),
      ],
    });
    printPackages(aggregated, 'table', OUTDATED_RULES);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((c) => c.join(' ')).join('\n'),
    );
    expect(output).toContain('Notes:');
    expect(output).toContain(
      '🔵 request → deprecated: request has been deprecated',
    );
  });
});

describe('printPackages chart — label alignment (#86)', () => {
  // The bug: maxLabelLength was measured from packageName.length while the
  // string actually padded was the ANSI-colored, badge-prefixed label, so any
  // flagged row pushed its bar out of the column.
  it('starts every bar in the same column even when a row is flagged', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('@design-system/foundation', {
          usageCount: 33,
          percentage: 91.7,
        }),
        createMockPackage('react', { usageCount: 3, percentage: 8.3 }),
      ],
      ruleViolations: [forbidViolation('@design-system/foundation', 'error')],
    });
    printPackages(aggregated, 'chart', OUTDATED_RULES);
    const lines = consoleSpy.mock.calls
      .map((c) => stripAnsi(c.join(' ')))
      .filter((l) => l.includes('█') || l.includes('░'));
    expect(lines).toHaveLength(2);
    const barStarts = lines.map((l) =>
      Math.min(
        ...['█', '░'].map((ch) => {
          const i = l.indexOf(ch);
          return i === -1 ? Number.POSITIVE_INFINITY : i;
        }),
      ),
    );
    expect(barStarts[0]).toBe(barStarts[1]);
  });

  it('trails the badges after the percentage instead of prefixing the label', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('moment', { usageCount: 5, percentage: 100 }),
      ],
      ruleViolations: [forbidViolation('moment', 'error')],
    });
    printPackages(aggregated, 'chart', OUTDATED_RULES);
    const line = consoleSpy.mock.calls
      .map((c) => stripAnsi(c.join(' ')))
      .find((l) => l.includes('█'));
    expect(line).toMatch(/^moment /);
    expect(line?.trimEnd()).toMatch(/🔴 forbidden$/);
  });

  it('adds nothing after the percentage when no rule flagged the package', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('react', { usageCount: 5, percentage: 100 }),
      ],
    });
    printPackages(aggregated, 'chart', OUTDATED_RULES);
    const line = consoleSpy.mock.calls
      .map((c) => stripAnsi(c.join(' ')))
      .find((l) => l.includes('█'));
    expect(line?.trimEnd()).toMatch(/\(5\)$/);
  });
});

describe('describeMinimumTarget', () => {
  it('returns an empty string when there is no release-age data', () => {
    expect(describeMinimumTarget(undefined)).toBe('');
  });

  it('returns an empty string when nothing is breached or pending', () => {
    expect(describeMinimumTarget(assess(createMockReleases()))).toBe('');
  });

  // The summary file renders its own severity in a leading column, so it
  // takes the text alone — sharing this function with the human table is
  // what keeps the two from recommending different versions (#57).
  //
  // There is no longer any way for severity to reach this at all: it takes
  // an assessment, which is threshold-derived but severity-free (#189).
  it('never carries an icon', () => {
    const text = describeMinimumTarget(
      assess(createOverdueReleases({ target: '2.0.0', daysOverdue: 40 })),
    );
    expect(text).toBe('2.0.0 (major, 40 days overdue)');
    expect(text).not.toMatch(/[🔴🟡🔵🟢]/u);
  });
});

describe('formatMinimumTargetCell', () => {
  /**
   * The cell reads its verdict by joining `violations`, never off the
   * package (#189) — so these pass the facts and the violations separately,
   * exactly as `printPackagesTable` does.
   */
  function cellFor(
    releases?: PackageReleases,
    severity?: 'error' | 'warn' | 'info',
  ): string {
    const pkg = createMockPackage('acme', { version: '1.0.0', releases });
    const violations = severity
      ? [createMockNoOutdatedPackagesViolation('acme', { severity })]
      : [];
    return formatMinimumTargetCell(pkg, violations, assess(releases));
  }

  const overdue = () =>
    createOverdueReleases({ target: '2.0.0', daysOverdue: 40 });

  // An em dash, not a blank and not 🟢: hermex has no opinion here, either
  // because the package has no installed version or because the registry
  // never answered. 🟢 is the opposite claim — it looked, nothing to do.
  it('returns an em dash when there is no release-age data at all', () => {
    expect(cellFor(undefined)).toBe('—');
  });

  it('returns a success icon when no tier is breached', () => {
    expect(cellFor(createMockReleases())).toBe('🟢');
  });

  // A pending upgrade is not a verdict — nothing is overdue and no rule has
  // anything to say yet. Carrying the info icon here made 🔵 mean two
  // unrelated things in one report (#86).
  it('renders a pending upgrade with the all-clear icon', () => {
    const cell = cellFor(
      createMockReleases({
        resolved: [
          createMockCopy('1.0.0', [createMockRelease('2.0.0', 48, 'major')]),
        ],
      }),
    );
    expect(cell).toBe('🟢 2.0.0 (major, due in 12 days)');
    expect(cell).not.toContain('🔵');
  });

  it('uses the warn icon (not error) for an overdue major at warn severity', () => {
    const cell = cellFor(overdue(), 'warn');
    expect(cell).toContain('🟡');
    expect(cell).not.toContain('🔴');
  });

  // The gray "[not enforced]" suffix is gone: 🟡 already says the package
  // does not fail comply, and every other surface lets the icon carry
  // severity on its own (#86).
  it('no longer appends a [not enforced] suffix at warn severity', () => {
    expect(cellFor(overdue(), 'warn')).not.toContain('not enforced');
  });

  // Severity, not which tier breached: an enforced package fails comply
  // whether the overdue tier is minor or major (#28).
  it('uses the error icon for an enforced overdue tier (#28)', () => {
    const cell = cellFor(
      createOverdueReleases({
        target: '1.1.0',
        daysOverdue: 5,
        semverBump: 'minor',
      }),
      'error',
    );
    expect(cell).toContain('🔴');
    expect(cell).not.toContain('🟡');
  });

  // Both of these used to render red, because the icon came from a
  // severity-is-warn-else-error ternary that swept info and off into the
  // error branch (#86).
  it('uses the info icon for a breach governed by an info-severity entry', () => {
    const cell = cellFor(overdue(), 'info');
    expect(cell).toContain('🔵');
    expect(cell).not.toContain('🔴');
  });

  // An 'off' entry emits no violation at all, so there is nothing to join —
  // which is precisely how the cell knows to claim no verdict. It still
  // renders the target it would have recommended.
  it('renders no icon at all for a breach governed by an off entry', () => {
    expect(cellFor(overdue())).toBe('2.0.0 (major, 40 days overdue)');
  });
});

describe('describeUpgradeTarget', () => {
  it('leads with the version, then the bump and how overdue it is', () => {
    const assessment = assess(
      createOverdueReleases({ target: '4.2.0', daysOverdue: 40 }),
    )!;
    expect(describeUpgradeTarget(assessment)).toBe(
      '4.2.0 (major, 40 days overdue)',
    );
  });

  // With no in-window candidate the breached tier's own newest release is
  // still the right thing to name — picking between the two is
  // `assessPackage`'s job, so this just renders whichever it chose (#26).
  it('names the breached tier newest when no in-window candidate exists (#26)', () => {
    const assessment = assess(
      createMockReleases({
        resolved: [
          createMockCopy('1.0.0', [
            createMockRelease('17.0.0', 400, 'major'),
            createMockRelease('18.0.0', 90, 'major'),
          ]),
        ],
      }),
    )!;
    expect(assessment.targetClearsBreach).toBe(false);
    expect(describeUpgradeTarget(assessment)).toBe(
      '18.0.0 (major, 340 days overdue)',
    );
  });

  it('renders nothing when the assessment has no target', () => {
    expect(describeUpgradeTarget(assess(createMockReleases())!)).toBe('');
  });
});

// `resolveCompliantTarget` is gone: choosing between the in-window release
// and the breached tier's newest happens once, inside `assessPackage`, and
// is asserted there (`targetClearsBreach` in
// tests/rules/no-outdated-packages.test.ts). The display no longer makes
// that choice, so it no longer needs a helper for it (#189).

describe('describeAdvisoryBreaches (#57)', () => {
  it('returns undefined when releaseAge is undefined', () => {
    expect(describeAdvisoryBreaches(undefined)).toBeUndefined();
  });

  it('returns undefined when advisoryBreaches is empty or missing', () => {
    expect(
      describeAdvisoryBreaches(assess(createMockReleases())),
    ).toBeUndefined();
    expect(
      describeAdvisoryBreaches(assess(createMockReleases())),
    ).toBeUndefined();
  });

  it('uses singular "copy" wording for exactly one advisory breach, with no icon of its own', () => {
    const text = describeAdvisoryBreaches(
      assess(
        createMockReleases({
          resolved: [
            createMockCopy('1.0.0', []),
            createMockCopy(
              '1.4.5',
              [createMockRelease('99.0.0', 400, 'major')],
              false,
            ),
          ],
        }),
      ),
    );
    // Bare fact text — the single leading icon for the whole Notes line is
    // decided once by describePackageNotes, not per-fact.
    expect(text).not.toContain('🟡');
    expect(text).toContain('1 nested copy overdue');
    expect(text).toContain('not enforced but recommended to resolve');
    // Versions aren't repeated here — describeBundleImpact already lists
    // every resolved copy right before this in describePackageNotes (#57).
    expect(text).not.toContain('1.4.5');
  });

  it('uses plural "copies" wording for multiple advisory breaches, without re-listing versions', () => {
    const text = describeAdvisoryBreaches(
      assess(
        createMockReleases({
          resolved: [
            createMockCopy('1.0.0', []),
            createMockCopy(
              '1.4.5',
              [createMockRelease('99.0.0', 400, 'major')],
              false,
            ),
            createMockCopy(
              '2.1.9',
              [createMockRelease('99.0.0', 400, 'major')],
              false,
            ),
          ],
        }),
      ),
    );
    expect(text).toContain('2 nested copies overdue');
    expect(text).not.toContain('1.4.5');
    expect(text).not.toContain('2.1.9');
  });
});

describe('resolveInstalledVersion (#57)', () => {
  it('uses the measured version from the assessment when the rule ran', () => {
    const pkg = createMockPackage('multi-version-lib', {
      version: '3.0.0',
      allVersions: ['3.0.0', '1.0.0'],
      releases: createMockReleases({
        resolved: [
          createMockCopy('3.0.0', [], false),
          createMockCopy(
            '1.0.0',
            [createMockRelease('99.0.0', 400, 'major')],
            false,
          ),
        ],
      }),
    });
    // Under tree scope the enforced baseline can be a nested copy, not the
    // root version — the cell must reflect THAT, not pkg.version.
    const assessment = assessPackage(pkg.releases!, {
      thresholds: { patch: 30, minor: 45, major: 60 },
      scope: 'tree',
    });
    expect(resolveInstalledVersion(pkg, assessment)).toBe('1.0.0');
  });

  it('falls back to pkg.version when release age did not run', () => {
    const pkg = createMockPackage('react', { version: '18.0.0' });
    expect(resolveInstalledVersion(pkg)).toBe('18.0.0');
  });

  it('falls back to "N/A" when neither is available', () => {
    const pkg = createMockPackage('react', { version: null });
    expect(resolveInstalledVersion(pkg)).toBe('N/A');
  });
});

describe('describeBundleImpact (#57)', () => {
  it('returns undefined when there is no version conflict', () => {
    const pkg = createMockPackage('react', { hasVersionConflict: false });
    expect(describeBundleImpact(pkg)).toBeUndefined();
  });

  it('lists every resolved version when there is a conflict', () => {
    const pkg = createMockPackage('lodash', {
      hasVersionConflict: true,
      allVersions: ['3.10.1', '4.17.21'],
    });
    const text = describeBundleImpact(pkg);
    expect(text).toContain('2 versions installed (bundle impact)');
    expect(text).toContain('3.10.1, 4.17.21');
  });
});

describe('describePackageNotes (#57)', () => {
  it('returns undefined when there is neither a conflict nor an advisory breach', () => {
    const pkg = createMockPackage('react');
    expect(describePackageNotes(pkg)).toBeUndefined();
  });

  it('combines bundle-impact and advisory-breach facts, always with an info icon, when both apply', () => {
    const pkg = createMockPackage('multi-version-lib', {
      hasVersionConflict: true,
      allVersions: ['1.0.0', '3.0.0'],
      releases: createMockReleases({
        resolved: [
          createMockCopy('1.0.0', []),
          createMockCopy(
            '1.0.0',
            [createMockRelease('99.0.0', 400, 'major')],
            false,
          ),
        ],
      }),
    });
    const note = describePackageNotes(pkg, [], assess(pkg.releases))!;
    // Notes are stdout-only advisory context (never shown in
    // --summary-file), so nothing here should read as a warning.
    expect(note.icon).toBe('🔵');
    expect(note.facts).toEqual([
      '2 versions installed (bundle impact): 1.0.0, 3.0.0',
      '1 nested copy overdue, not enforced but recommended to resolve',
    ]);
  });

  it('shows only the bundle-impact fact, with an info icon, when there is no advisory breach', () => {
    const pkg = createMockPackage('lodash', {
      hasVersionConflict: true,
      allVersions: ['3.10.1', '4.17.21'],
    });
    const note = describePackageNotes(pkg)!;
    expect(note.icon).toBe('🔵');
    expect(note.facts).toEqual([
      '2 versions installed (bundle impact): 3.10.1, 4.17.21',
    ]);
  });
});

describe('formatMinimumTargetCell — stale 0.x minor line beneath a compliant newer major (user report)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // installed 0.3.30; 0.5.7 is a stale minor (200d, past the 45d threshold) and
  // the ONLY breached tier; v1 (1.0.0) is a recent major (50d, well within the
  // 60d threshold) — a genuinely compliant upgrade target. The cell must
  // recommend 1.0.0, must NOT claim "no compliant release available", and must
  // render as a hard failure (🔴) because the package is enforced.
  it('recommends the compliant major (1.0.0) instead of reporting "no compliant release available"', async () => {
    const pkg = createMockPackage('some-lib', { version: '0.3.30' });
    mockGetPackageInfo.mockResolvedValueOnce({
      name: 'some-lib',
      time: {
        '0.3.30': daysAgo(900),
        '0.5.7': daysAgo(200),
        '1.0.0': daysAgo(50),
      },
      'dist-tags': { latest: '1.0.0' },
      versions: {},
    });

    // The enricher takes no policy now — the thresholds are applied by
    // `assess` below, on the facts it recorded (#189).
    const { enriched } = await enrichFromRegistry([pkg], {
      cacheDisabled: false,
    });

    // Enforced, so the cell must find an error-severity violation to
    // render red — the verdict is joined, never read off the entry (#189).
    const cell = formatMinimumTargetCell(
      enriched[0],
      [
        createMockNoOutdatedPackagesViolation(enriched[0].packageName, {
          severity: 'error',
        }),
      ],
      assess(enriched[0].releases),
    );

    // Correct target: the compliant major, not the stale minor.
    expect(cell).toContain('1.0.0');
    expect(cell).not.toContain('0.5.7');
    // The text is a lie today — a compliant release (1.0.0) plainly exists.
    expect(cell).not.toContain('no compliant release available');
    // Enforced minor_overdue fails comply, so the status must be red, not yellow.
    expect(cell).toContain('🔴');
    expect(cell).not.toContain('🟡');
  });
});

describe('printComponents', () => {
  it('prints table mode without throwing on empty components', () => {
    expect(() => printComponents(makeAggregated(), 'table')).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('prints chart mode without throwing on empty components', () => {
    expect(() => printComponents(makeAggregated(), 'chart')).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('table mode filters out unknown- and local-sourced components and lists the rest', () => {
    const aggregated = makeAggregated({
      topComponents: [
        { name: 'Button', source: 'react', count: 4, files: new Set() },
        { name: 'Local', source: 'local', count: 2, files: new Set() },
      ],
    });
    printComponents(aggregated, 'table');
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('Button');
    expect(output).not.toContain('Local');
  });

  it('chart mode filters out unknown- and local-sourced components and renders a bar chart for the rest', () => {
    const aggregated = makeAggregated({
      topComponents: [
        { name: 'Button', source: 'react', count: 4, files: new Set() },
        { name: 'Local', source: 'local', count: 2, files: new Set() },
      ],
    });
    printComponents(aggregated, 'chart');
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('Button');
    expect(output).not.toContain('Local');
  });

  it('does nothing for an unrecognized mode value', () => {
    printComponents(makeAggregated(), 'bogus' as unknown as 'table');
    expect(consoleSpy).not.toHaveBeenCalled();
  });
});

describe('printPatterns', () => {
  it('prints table mode without throwing', () => {
    expect(() => printPatterns(makeAggregated(), 'table')).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('prints chart mode without throwing', () => {
    expect(() => printPatterns(makeAggregated(), 'chart')).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('table mode prints "No patterns found" when every pattern count is zero', () => {
    const aggregated = makeAggregated({
      patternCounts: [
        { patternType: 'usage.jsx', displayName: 'JSX Usage', count: 0 },
      ],
    });
    printPatterns(aggregated, 'table');
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('No patterns found');
  });

  it('chart mode prints "No patterns found" when every pattern count is zero', () => {
    const aggregated = makeAggregated({
      patternCounts: [
        { patternType: 'usage.jsx', displayName: 'JSX Usage', count: 0 },
      ],
    });
    printPatterns(aggregated, 'chart');
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('No patterns found');
  });

  it('does nothing for an unrecognized mode value', () => {
    printPatterns(makeAggregated(), 'bogus' as unknown as 'table');
    expect(consoleSpy).not.toHaveBeenCalled();
  });
});

describe('printDetails', () => {
  it('prints without throwing on minimal data', () => {
    expect(() => printDetails(makeAggregated())).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('skips a pattern line when its count is zero', () => {
    const aggregated = makeAggregated({
      patternCounts: [
        { patternType: 'usage.jsx', displayName: 'JSX Usage', count: 0 },
      ],
    });
    printDetails(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).not.toContain('JSX Usage');
  });
});

describe('printRules', () => {
  // Rules used to render as a bullet list; it's now a table matching
  // the Packages table's shape — same "Rule | Description" columns, icon
  // leading the Description cell (mirroring the Target cell convention).
  it('renders violations as a Rule/Description table, not a bullet list', () => {
    const errorViolation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const aggregated = makeAggregated({
      ruleViolations: [
        errorViolation,
        forbidViolation('moment', 'warn', 'Use dayjs'),
      ],
    });
    printRules(aggregated);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((call) => call.join(' ')).join('\n'),
    );
    expect(output).toContain('Rule');
    expect(output).toContain('Description');
    expect(output).toMatch(/│\s*require-files\s*│\s*🔴 \.nvmrc not found\s*│/);
    expect(output).toMatch(
      /│\s*no-packages\s*│\s*🟡 moment is forbidden — Use dayjs\s*│/,
    );
    // No leftover bullet-list markers from the old rendering.
    expect(output).not.toMatch(/^\s*- 🔴/m);
  });

  // Nothing to report — prints nothing at all rather than a "Rules" header
  // plus an "All rule checks passed" line, indistinguishable from "no rules
  // were ever configured."
  it('prints nothing when there are no violations', () => {
    expect(() => printRules(makeAggregated())).not.toThrow();
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('prints violations when present', () => {
    const violation: RuleViolation = {
      ruleId: 'require-packages',
      severity: 'error',
      patterns: ['eslint'],
      message: 'eslint is required',
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    expect(() => printRules(aggregated)).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('eslint');
    expect(output).toContain('not installed');
  });

  it('prints a require-usage row with the pooled usage and the threshold', () => {
    const violation: RuleViolation = {
      ruleId: 'require-usage',
      severity: 'error',
      patterns: ['@acme/ds', '@acme/ds-*'],
      usage: 1,
      minUsage: 20,
    };
    printRules(makeAggregated({ ruleViolations: [violation] }));
    const output = stripAnsi(
      consoleSpy.mock.calls.map((call) => call.join(' ')).join('\n'),
    );
    expect(output).toContain('require-usage');
    expect(output).toContain(
      '@acme/ds, @acme/ds-* used 1 time, needs at least 20',
    );
  });

  it('info-severity violations do not affect errorCount/warnCount in the summary line', () => {
    const infoViolation: RuleViolation = {
      ruleId: 'no-files',
      severity: 'info',
      patterns: ['orbis.config.*'],
      message: 'Orbis detected',
      matchedFile: 'orbis.config.ts',
    };
    const aggregated = makeAggregated({ ruleViolations: [infoViolation] });
    expect(() => printRules(aggregated)).not.toThrow();
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).not.toContain('error');
    expect(output).not.toContain('warning');
  });

  it('renders info-severity violations with a distinct icon from warn/error', () => {
    const infoViolation: RuleViolation = {
      ruleId: 'no-files',
      severity: 'info',
      patterns: ['orbis.config.*'],
      matchedFile: 'orbis.config.ts',
    };
    const aggregated = makeAggregated({ ruleViolations: [infoViolation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('🔵');
    expect(output).not.toContain('🔴');
    expect(output).not.toContain('🟡');
  });

  // The table always shows every severity, including info — so the tally
  // below it must count every severity too, or the numbers stop matching
  // the rows (#88).
  it('includes an info count in the summary line so it matches the table rows shown', () => {
    const errorViolation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const infoViolation: RuleViolation = {
      ruleId: 'no-files',
      severity: 'info',
      patterns: ['orbis.config.*'],
      matchedFile: 'orbis.config.ts',
    };
    const aggregated = makeAggregated({
      ruleViolations: [
        errorViolation,
        forbidViolation('moment', 'warn', 'Use dayjs'),
        infoViolation,
      ],
    });
    printRules(aggregated);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((call) => call.join(' ')).join('\n'),
    );
    expect(output).toContain('1 error, 1 warning, 1 info');
  });

  it('renders require-package-fields/no-package-fields violations under the package-fields label', () => {
    const violation: RuleViolation = {
      ruleId: 'require-package-fields',
      severity: 'warn',
      patterns: ['license'],
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('package-fields');
    expect(output).not.toContain('pkg_fields');
  });

  it('truncates a no-files violation with many matched files instead of listing them all', () => {
    const files = [
      'cypress.config.js',
      'tsconfig.json',
      'webpack.config.js',
      'babel.config.js',
      'jest.config.js',
    ];
    const violations: RuleViolation[] = files.map((matchedFile) => ({
      ruleId: 'no-files',
      severity: 'error',
      patterns: ['*.config.js'],
      matchedFile,
    }));
    const aggregated = makeAggregated({ ruleViolations: violations });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain(
      'cypress.config.js, tsconfig.json and 3 other files',
    );
    expect(output).not.toContain('webpack.config.js');
  });

  it('renders a no-packages (banned/restricted) violation through the same line shape as other rules', () => {
    const aggregated = makeAggregated({
      ruleViolations: [forbidViolation('moment', 'warn', 'Use dayjs')],
    });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('no-packages');
    expect(output).toContain('moment is forbidden');
    expect(output).toContain('🟡');
  });

  // Deprecation renders an ordinary rules row, which is why the summary
  // file's Packages section deliberately doesn't repeat it (#107).
  it('renders a no-deprecated-packages violation with the publisher notice when the rule has no message', () => {
    const aggregated = makeAggregated({
      ruleViolations: [
        createMockDeprecatedViolation('request', {
          severity: 'error',
          deprecated: 'request has been deprecated',
        }),
      ],
    });
    printRules(aggregated);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((call) => call.join(' ')).join('\n'),
    );
    expect(output).toContain('no-deprecated-packages');
    expect(output).toContain(
      'request is deprecated — request has been deprecated',
    );
  });

  // Two gray em-dash clauses in a row read terribly, and between the policy
  // author's wording and npm's the author's should win.
  it("prefers the rule's own message over the publisher notice", () => {
    const aggregated = makeAggregated({
      ruleViolations: [
        createMockDeprecatedViolation('request', {
          severity: 'error',
          message: 'use undici',
          deprecated: 'request has been deprecated',
        }),
      ],
    });
    printRules(aggregated);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((call) => call.join(' ')).join('\n'),
    );
    expect(output).toContain('request is deprecated — use undici');
    expect(output).not.toContain('request has been deprecated');
  });

  it('gives every deprecated package its own row rather than folding them', () => {
    const aggregated = makeAggregated({
      ruleViolations: [
        createMockDeprecatedViolation('request'),
        createMockDeprecatedViolation('left-pad'),
      ],
    });
    printRules(aggregated);
    const output = stripAnsi(
      consoleSpy.mock.calls.map((call) => call.join(' ')).join('\n'),
    );
    expect(output).toContain('request is deprecated');
    expect(output).toContain('left-pad is deprecated');
  });

  // `packageName` is set by `detectForbiddenPackages`, but the rule's own
  // patterns are the fallback for a violation raised without one.
  it('falls back to the rule patterns when a no-packages violation has no packageName', () => {
    const violation: RuleViolation = {
      ruleId: 'no-packages',
      severity: 'error',
      patterns: ['@legacy/*'],
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('@legacy/* is forbidden');
  });

  it('renders a require-files violation as "not found"', () => {
    const violation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('.nvmrc not found');
  });

  it('renders a require-scripts violation with the script name and package.json context', () => {
    const violation: RuleViolation = {
      ruleId: 'require-scripts',
      severity: 'error',
      patterns: ['test'],
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('script test missing in package.json');
  });

  it('renders a require-package-fields violation with fieldPath/actualValue as a mismatch message', () => {
    const violation: RuleViolation = {
      ruleId: 'require-package-fields',
      severity: 'error',
      patterns: ['license'],
      fieldPath: 'license',
      actualValue: 'UNLICENSED',
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain(
      'field license is UNLICENSED, does not match required value',
    );
  });

  it('renders a no-package-fields violation using fieldPath when present', () => {
    const violation: RuleViolation = {
      ruleId: 'no-package-fields',
      severity: 'error',
      patterns: ['scripts.postinstall'],
      fieldPath: 'scripts.postinstall',
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('field scripts.postinstall is forbidden');
  });

  it('renders a no-package-fields violation falling back to patterns when fieldPath is absent', () => {
    const violation: RuleViolation = {
      ruleId: 'no-package-fields',
      severity: 'error',
      patterns: ['scripts.postinstall'],
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('field scripts.postinstall is forbidden');
  });

  it('renders a max-file-size violation with the ceiling and the worst offender', () => {
    const violations: RuleViolation[] = [
      { file: 'assets/hero.svg', sizeBytes: 412000 },
      { file: 'assets/logo.svg', sizeBytes: 262144 },
    ].map((oversizeFile) => ({
      ruleId: 'max-file-size',
      severity: 'error',
      patterns: ['**/*.svg'],
      maxSizeBytes: 204800,
      oversizeFile,
    }));
    const aggregated = makeAggregated({ ruleViolations: violations });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('max-file-size');
    expect(output).toContain('**/*.svg over 200 KB');
    // Basenames, like no-files.
    expect(output).toContain('hero.svg, logo.svg');
    expect(output).toContain('largest 402.3 KB');
  });

  it('names the single file inline when only one file is over', () => {
    const violation: RuleViolation = {
      ruleId: 'max-file-size',
      severity: 'warn',
      patterns: ['assets/**/*.svg'],
      maxSizeBytes: 1024,
      oversizeFile: { file: 'assets/logo.svg', sizeBytes: 1410 },
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join(String.fromCharCode(10));
    expect(output).toContain('assets/**/*.svg over 1 KB (logo.svg at 1.4 KB)');
  });

  it('truncates a long max-file-size file list', () => {
    const violations: RuleViolation[] = [
      { file: 'a.png', sizeBytes: 4096 },
      { file: 'b.png', sizeBytes: 2048 },
      { file: 'c.png', sizeBytes: 1536 },
    ].map((oversizeFile) => ({
      ruleId: 'max-file-size',
      severity: 'warn',
      patterns: ['**/*.png'],
      maxSizeBytes: 1024,
      oversizeFile,
    }));
    const aggregated = makeAggregated({ ruleViolations: violations });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('a.png, b.png and 1 other file');
  });

  it('renders an require-engine-version violation showing installedRange when present', () => {
    const violation: RuleViolation = {
      ruleId: 'require-engine-version',
      severity: 'error',
      patterns: [],
      installedRange: '>=14',
      requiredRange: '>=18',
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('engines.node is');
    expect(output).toContain('>=14');
    expect(output).toContain('required');
    expect(output).toContain('>=18');
  });

  it('renders an require-engine-version violation as "not specified" when installedRange is absent', () => {
    const violation: RuleViolation = {
      ruleId: 'require-engine-version',
      severity: 'error',
      patterns: [],
      requiredRange: '>=18',
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('engines.node not specified');
    expect(output).toContain('>=18');
  });

  it('renders a codeowners violation as "not found" when there are no matched files', () => {
    const violation: RuleViolation = {
      ruleId: 'require-codeowners',
      severity: 'error',
      patterns: ['CODEOWNERS'],
      reason: 'missing-file',
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('CODEOWNERS not found');
  });

  it('renders a codeowners violation listing unowned files when matched files are present', () => {
    const violations: RuleViolation[] = ['src/foo.ts', 'src/bar.ts'].map(
      (matchedFile) => ({
        ruleId: 'require-codeowners',
        severity: 'error',
        patterns: ['CODEOWNERS'],
        reason: 'unowned',
        matchedFile,
      }),
    );
    const aggregated = makeAggregated({ ruleViolations: violations });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('2 scanned file(s) have no owner');
  });

  it('pluralizes the error/warning summary counts when there is more than one of each', () => {
    const errorViolations: RuleViolation[] = [
      {
        ruleId: 'require-files',
        severity: 'error',
        patterns: ['a'],
      },
      {
        ruleId: 'require-files',
        severity: 'error',
        patterns: ['b'],
      },
    ];
    const aggregated = makeAggregated({
      ruleViolations: [
        ...errorViolations,
        forbidViolation('moment', 'warn'),
        forbidViolation('left-pad', 'warn'),
      ],
    });
    printRules(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('2 errors');
    expect(output).toContain('2 warnings');
  });
});

describe('buildRuleRows', () => {
  const describeOne = (violation: RuleViolation) =>
    buildRuleRows([violation])[0].description;

  it('falls back to a generic "not present" description for an unrecognized violation type', () => {
    // Defensive fallback for a violation type outside the known union —
    // e.g. a newer config schema evaluated against an older build.
    const violation = {
      ruleId: 'some-future-rule-type',
      severity: 'error',
      patterns: ['whatever'],
    } as unknown as RuleViolation;
    expect(describeOne(violation)).toBe('whatever not present');
  });

  describe('plugin violations', () => {
    // Plugin findings carry a ready-made `message` from the wrapped tool and
    // have no `patterns`, so they must be handled before anything reads it.
    const base = {
      ruleId: 'oxlint/no-debugger',
      severity: 'error',
      message: 'debugger statement',
      plugin: 'oxlint',
    } as const;

    it('renders the message alone when there is no location or files', () => {
      expect(describeOne({ ...base })).toBe('debugger statement');
    });

    it('appends file:line when a location is given', () => {
      const out = describeOne({
        ...base,
        location: { file: 'src/a.tsx', line: 12 },
      });
      expect(stripAnsi(out)).toBe('debugger statement (src/a.tsx:12)');
    });

    it('omits the line when the location has none', () => {
      const out = describeOne({
        ...base,
        location: { file: 'src/a.tsx' },
      });
      expect(stripAnsi(out)).toBe('debugger statement (src/a.tsx)');
    });

    it('falls back to the file list when there is no location', () => {
      const out = describeOne({
        ...base,
        files: ['src/a.tsx', 'src/b.tsx'],
      });
      expect(stripAnsi(out)).toContain('debugger statement (');
      expect(stripAnsi(out)).toContain('src/a.tsx');
    });

    it('renders the namespaced rule id as the rule column, unshortened', () => {
      // hermex passes the wrapped tool's identifiers through rather than
      // translating them (#102).
      expect(formatRuleType({ ...base })).toBe('oxlint/no-debugger');
    });
  });
});

describe('printComplianceVerdict', () => {
  it('uses the singular "violation" when exactly one mandatory violation is present', () => {
    const violation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const aggregated = makeAggregated({ ruleViolations: [violation] });
    const compliance = computeCompliance(aggregated);
    printComplianceVerdict(compliance);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('1 mandatory violation found');
    expect(output).not.toContain('violations found');
  });

  it('prints Compliant when there are no mandatory violations', () => {
    const compliance = computeCompliance(makeAggregated());
    expect(() => printComplianceVerdict(compliance)).not.toThrow();
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('Compliant');
    expect(output).not.toContain('Not compliant');
  });

  it('prints Not compliant with a count when mandatory violations are present, without repeating per-violation detail', () => {
    const errorViolation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const releaseAgeViolation = createMockNoOutdatedPackagesViolation(
      '@my-org/internal',
      { overdueTier: 'major', severity: 'error' },
    );
    const aggregated = makeAggregated({
      ruleViolations: [errorViolation, releaseAgeViolation],
    });
    const compliance = computeCompliance(aggregated);
    expect(compliance.compliant).toBe(false);
    printComplianceVerdict(compliance);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('Not compliant');
    expect(output).toContain('2 mandatory violations');
    // per-violation detail belongs to the Rules/Packages sections above
    // the verdict, not the verdict itself — see printPackages tests for the
    // "days overdue" phrasing this same data renders as there.
    expect(output).not.toContain('@my-org/internal');
    expect(output).not.toContain('release age');
  });

  // #77 regression guard: this count used to add a separate banned-package
  // bucket to the rule bucket. Now that no-packages hits ARE rule
  // violations, that same sum would count each one twice.
  it('counts a forbidden package and a failing rule as two mandatory violations, not four', () => {
    const missingFile: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const compliance = computeCompliance(
      makeAggregated({
        ruleViolations: [forbidViolation('moment'), missingFile],
      }),
    );
    printComplianceVerdict(compliance);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('2 mandatory violations found');
  });
});

describe('printVersus', () => {
  it('prints nothing when there are no versus results', () => {
    expect(() => printVersus(makeAggregated())).not.toThrow();
    expect(consoleSpy).not.toHaveBeenCalled();
  });

  it('prints a populated versus result', () => {
    const aggregated = makeAggregated({
      versusResults: [
        {
          name: 'ui-kits',
          packages: ['react', 'vue'],
          entries: [
            {
              packageName: 'react',
              count: 3,
              usageCount: 9,
              renderCount: 9,
              callCount: 0,
              otherCount: 0,
              percentage: 100,
              present: true,
            },
            {
              packageName: 'vue',
              count: 0,
              usageCount: 0,
              renderCount: 0,
              callCount: 0,
              otherCount: 0,
              percentage: 0,
              present: true,
            },
          ],
          totalCount: 3,
        },
      ],
    });
    expect(() => printVersus(aggregated)).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('ui-kits');
    expect(output).toContain('react');
  });

  it('does not print the components list — Versus is a package-vs-package comparison, not a component breakdown', () => {
    const aggregated = makeAggregated({
      versusResults: [
        {
          name: 'ui-kits',
          packages: ['react', 'vue'],
          entries: [
            {
              packageName: 'react',
              count: 3,
              usageCount: 9,
              renderCount: 9,
              callCount: 0,
              otherCount: 0,
              percentage: 100,
              present: true,
            },
            {
              packageName: 'vue',
              count: 0,
              usageCount: 0,
              renderCount: 0,
              callCount: 0,
              otherCount: 0,
              percentage: 0,
              present: true,
            },
          ],
          totalCount: 3,
        },
      ],
    });
    printVersus(aggregated);
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).not.toContain('Button');
    expect(output).not.toContain('Input');
  });

  it('counts each entry in files, singular at one — the unit is files that import the package, not renders (#174)', () => {
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'date-libraries',
            packages: ['moment', 'date-fns'],
            entries: [
              {
                packageName: 'moment',
                count: 3,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 75,
                present: true,
              },
              {
                packageName: 'date-fns',
                count: 1,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 25,
                present: true,
              },
            ],
            totalCount: 4,
          },
        ],
      }),
    );
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('(3 files)');
    expect(output).toContain('(1 file)');
    expect(output).not.toContain('usages');
  });

  // Renders are kept beside files, not replaced by them: files are how much
  // of the migration is done, renders are how much editing is left, and a
  // package used densely in a few files looks very different on the two.
  it('shows renders beside files for a package that renders, and omits them for one that does not', () => {
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'mixed',
            packages: ['@acme/ui', 'lodash'],
            entries: [
              {
                packageName: '@acme/ui',
                count: 8,
                usageCount: 33,
                renderCount: 33,
                callCount: 0,
                otherCount: 0,
                percentage: 80,
                present: true,
              },
              {
                packageName: 'lodash',
                count: 2,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 20,
                present: true,
              },
            ],
            totalCount: 10,
          },
        ],
      }),
    );
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('(8 files, 33 renders)');
    // Not '(2 files, 0 renders)' — a zero there reads as a finding rather
    // than as "this package renders nothing, so the axis does not apply".
    expect(output).toContain('(2 files)');
    expect(output).not.toContain('0 renders');
  });

  it('shows calls and other uses, each only when there are any', () => {
    const entry = { percentage: 50, present: true, count: 3, renderCount: 0 };
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'utilities',
            packages: ['lodash', 'es-toolkit'],
            entries: [
              {
                ...entry,
                packageName: 'lodash',
                usageCount: 4,
                callCount: 3,
                otherCount: 1,
              },
              {
                ...entry,
                packageName: 'es-toolkit',
                usageCount: 1,
                callCount: 1,
                otherCount: 0,
              },
            ],
            totalCount: 6,
          },
        ],
      }),
    );
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('(3 files, 3 calls, 1 other use)');
    expect(output).toContain('(3 files, 1 call)');
  });

  it('uses the singular for a lone file and a lone render', () => {
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'mixed',
            packages: ['@acme/ui'],
            entries: [
              {
                packageName: '@acme/ui',
                count: 1,
                usageCount: 1,
                renderCount: 1,
                callCount: 0,
                otherCount: 0,
                percentage: 100,
                present: true,
              },
            ],
            totalCount: 1,
          },
        ],
      }),
    );
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('(1 file, 1 render)');
  });

  it('says no imports were detected when the group is real dependencies nobody imports', () => {
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'ui-kits',
            packages: ['react', 'vue'],
            entries: [
              {
                packageName: 'react',
                count: 0,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 0,
                present: true,
              },
              {
                packageName: 'vue',
                count: 0,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 0,
                present: true,
              },
            ],
            totalCount: 0,
          },
        ],
      }),
    );
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain(
      'No imports detected for any package in this group',
    );
  });

  // The other half of #174: the lookup behind the count is an exact-name
  // match, so a misspelled, ignored or purely transitive package reads 0
  // exactly like a dependency nobody has imported yet. One sentence for both
  // is the "confident number that happens to be wrong" the issue is about.
  it('says the packages are not dependencies at all when none of them is in the distribution', () => {
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'ui-kits',
            packages: ['raect', 'voo'],
            entries: [
              {
                packageName: 'raect',
                count: 0,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 0,
                present: false,
              },
              {
                packageName: 'voo',
                count: 0,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 0,
                present: false,
              },
            ],
            totalCount: 0,
          },
        ],
      }),
    );
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('None of these packages was found in this repo');
  });

  // The footer above never fires here — the group total is non-zero — so the
  // absent package has to name itself on its own row or nothing does.
  it('marks an absent package on its own row when the other side of the group is a real dependency', () => {
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'date-libraries',
            packages: ['moment', 'dat-fns'],
            entries: [
              {
                packageName: 'moment',
                count: 4,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 100,
                present: true,
              },
              {
                packageName: 'dat-fns',
                count: 0,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 0,
                present: false,
              },
            ],
            totalCount: 4,
          },
        ],
      }),
    );
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('(not found in this repo)');
    expect(output).toContain('(4 files)');
    expect(output).not.toContain('None of these packages');
  });

  // #206: the side's total says how far the migration has got; the
  // breakdown says which of the old packages are holding it back.
  it('prints a row per package under a pooled side, and none under a plain one', () => {
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'Design system',
            packages: ['@acme/*', '@new/ds'],
            entries: [
              {
                packageName: '@acme/*',
                members: [
                  {
                    packageName: '@acme/ui',
                    count: 3,
                    usageCount: 7,
                    renderCount: 7,
                    callCount: 0,
                    otherCount: 0,
                  },
                  {
                    packageName: '@acme/core',
                    count: 1,
                    usageCount: 0,
                    renderCount: 0,
                    callCount: 0,
                    otherCount: 0,
                  },
                ],
                count: 3,
                usageCount: 7,
                renderCount: 7,
                callCount: 0,
                otherCount: 0,
                percentage: 75,
                present: true,
              },
              {
                packageName: '@new/ds',
                count: 1,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                percentage: 25,
                present: true,
              },
            ],
            totalCount: 4,
          },
        ],
      }),
    );
    const rows = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .filter((l) => l.includes('↳'));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain('@acme/ui');
    expect(rows[0]).toContain('(3 files, 7 renders)');
    expect(rows[1]).toContain('@acme/core');
    expect(rows[1]).toContain('(1 file)');
  });

  it('prints the header with a single space after the emoji, matching every other section header', () => {
    printVersus(
      makeAggregated({
        versusResults: [
          {
            name: 'ui-kits',
            packages: ['react'],
            entries: [
              {
                packageName: 'react',
                count: 1,
                usageCount: 2,
                renderCount: 2,
                callCount: 0,
                otherCount: 0,
                percentage: 100,
                present: true,
              },
            ],
            totalCount: 1,
          },
        ],
      }),
    );
    const output = consoleSpy.mock.calls
      .map((call) => call.join(' '))
      .join('\n');
    expect(output).toContain('⚖️ Versus');
    expect(output).not.toContain('⚖️  Versus');
  });
});

describe('printErrors', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes to stdout when isJson is false', () => {
    const stdoutSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    const stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    printErrors([{ file: 'a.tsx', message: 'boom' }], false);
    expect(stdoutSpy).toHaveBeenCalled();
    expect(stderrSpy).not.toHaveBeenCalled();
  });

  it('writes to stderr when isJson is true', () => {
    const stdoutSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    const stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    printErrors([{ file: 'a.tsx', message: 'boom' }], true);
    expect(stderrSpy).toHaveBeenCalled();
    expect(stdoutSpy).not.toHaveBeenCalled();
  });

  it('writes nothing when there are no errors', () => {
    const stdoutSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    const stderrSpy = vi
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    printErrors([], true);
    expect(stdoutSpy).not.toHaveBeenCalled();
    expect(stderrSpy).not.toHaveBeenCalled();
  });
});

describe('printJson', () => {
  let stdoutSpy: MockInstance<typeof process.stdout.write>;

  beforeEach(() => {
    stdoutSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
  });

  afterEach(() => {
    stdoutSpy.mockRestore();
  });

  it('writes parseable JSON with the expected top-level shape', () => {
    printJson(makeAggregated(), makeOutput());

    expect(stdoutSpy).toHaveBeenCalledTimes(1);
    const written = stdoutSpy.mock.calls[0][0] as string;
    const parsed = JSON.parse(written);

    expect(Object.keys(parsed)).toEqual([
      'version',
      'summary',
      'packages',
      'components',
      'versus',
      'ruleViolations',
      'compliance',
    ]);
    expect(parsed.summary.filesAnalyzed).toBe(5);
    expect(parsed.summary.totalImports).toBe(10);
    expect(parsed.summary.totalComponents).toBe(3);
    expect(parsed.summary.totalUsagePatterns).toBe(7);
  });

  // #80: these are aggregate counts — the same kind of number as
  // totalUsagePatterns beside them, just broken down by pattern type — so
  // they belong in summary rather than alongside the per-item datasets.
  it('nests pattern counts under summary rather than as a top-level field', () => {
    printJson(
      makeAggregated({
        patternCounts: [
          { patternType: 'usage.jsx', displayName: 'JSX Usage', count: 5 },
          {
            patternType: 'imports.named',
            displayName: 'Named Imports',
            count: 2,
          },
        ],
      }),
      makeOutput(),
    );

    const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
    expect(parsed).not.toHaveProperty('patterns');
    expect(parsed.summary.patternCounts).toEqual([
      { patternType: 'usage.jsx', displayName: 'JSX Usage', count: 5 },
      { patternType: 'imports.named', displayName: 'Named Imports', count: 2 },
    ]);
  });

  it('emits the official compliance verdict (status + counts) so consumers need not re-derive it (#55)', () => {
    printJson(makeAggregated(), makeOutput());

    const written = stdoutSpy.mock.calls[0][0] as string;
    const parsed = JSON.parse(written);

    expect(parsed.compliance).toEqual({
      status: 'compliant',
      compliant: true,
      counts: {
        errorRuleViolations: 0,
        warningRuleViolations: 0,
      },
    });
  });

  // #77: no-packages hits used to sit in a separate top-level field, so
  // a consumer iterating ruleViolations silently missed every one of them.
  it('emits a no-packages hit inside ruleViolations, carrying the matched package', () => {
    printJson(
      makeAggregated({
        ruleViolations: [forbidViolation('moment', 'error', 'Use dayjs')],
      }),
      makeOutput(),
    );

    const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
    expect(parsed.ruleViolations).toEqual([
      {
        ruleId: 'no-packages',
        severity: 'error',
        patterns: ['moment'],
        message: 'Use dayjs',
        packageName: 'moment',
      },
    ]);
    expect(parsed).not.toHaveProperty('bannedPackageViolations');
  });

  // errorRuleViolations absorbs what errorBannedPackageViolations used to
  // hold — one bucket, so a consumer counting error-severity rule hits sees
  // forbidden packages among them instead of missing them.
  it('counts a forbidden package alongside other rules in errorRuleViolations', () => {
    printJson(
      makeAggregated({
        ruleViolations: [
          forbidViolation('moment'),
          {
            ruleId: 'require-files',
            severity: 'error',
            patterns: ['.nvmrc'],
          },
        ],
      }),
      makeOutput(),
    );

    const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
    expect(parsed.compliance.counts.errorRuleViolations).toBe(2);
  });

  it("reports compliance status 'warning' for warn-severity rules but keeps compliant true (#55)", () => {
    const aggregated = makeAggregated({
      ruleViolations: [
        {
          ruleId: 'require-files',
          severity: 'warn',
          patterns: ['.editorconfig'],
        },
      ],
    });
    printJson(aggregated, makeOutput());

    const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
    expect(parsed.compliance.status).toBe('warning');
    expect(parsed.compliance.compliant).toBe(true);
    expect(parsed.compliance.counts.warningRuleViolations).toBe(1);
  });

  it("keeps compliance status 'compliant' for non-enforced overdue and pending-only packages (#55)", () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('react-router-dom', {
          releases: createMockReleases(),
        }),
        createMockPackage('@acme-ui/pulse', {
          releases: createMockReleases(),
        }),
      ],
    });
    printJson(aggregated, makeOutput());

    const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
    expect(parsed.compliance.status).toBe('compliant');
    expect(parsed.compliance.compliant).toBe(true);
  });

  it('exposes deprecation as a package-level fact, not under releases (#107)', () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('request', {
          deprecated: 'request has been deprecated',
          releases: createMockReleases(),
        }),
      ],
    });
    printJson(aggregated, makeOutput());

    const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
    expect(parsed.packages[0].deprecated).toBe('request has been deprecated');
    // Deprecation is an inventory fact of its own; the release timeline
    // never carried it and now structurally cannot (#107).
    expect(parsed.packages[0].releases.deprecated).toBeUndefined();
  });

  it("summarizes releases per tier, listing every release only under output.releases: 'full' (#216)", () => {
    const aggregated = makeAggregated({
      packageDistribution: [
        createMockPackage('acme', {
          releases: createMockReleases({
            resolved: [
              createMockCopy('1.0.0', [
                createMockRelease('1.1.0', 100, 'minor'),
                createMockRelease('2.0.0', 10, 'major'),
              ]),
            ],
          }),
        }),
      ],
    });

    printJson(aggregated, makeOutput());
    const summary = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
    expect(summary.packages[0].releases.resolved[0]).toEqual({
      version: '1.0.0',
      isRoot: true,
      tiers: {
        minor: {
          count: 1,
          oldest: { version: '1.1.0', releasedDaysAgo: 100 },
          newest: { version: '1.1.0', releasedDaysAgo: 100 },
        },
        major: {
          count: 1,
          oldest: { version: '2.0.0', releasedDaysAgo: 10 },
          newest: { version: '2.0.0', releasedDaysAgo: 10 },
        },
      },
    });

    printJson(aggregated, makeOutput({ releases: 'full' }));
    const full = JSON.parse(stdoutSpy.mock.calls[1][0] as string);
    expect(full.packages[0].releases.resolved[0].newer).toHaveLength(2);
  });

  it('passes an explicitly provided compliance result straight through (#55)', () => {
    const aggregated = makeAggregated();
    printJson(aggregated, makeOutput(), {
      compliant: false,
      status: 'non-compliant',
      errorRuleViolations: [
        {
          ruleId: 'require-files',
          severity: 'error',
          patterns: ['.nvmrc'],
        },
      ],
      warningRuleViolations: [],
    });

    const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
    expect(parsed.compliance.status).toBe('non-compliant');
    expect(parsed.compliance.compliant).toBe(false);
    expect(parsed.compliance.counts.errorRuleViolations).toBe(1);
  });

  it('serializes component file sets as arrays', () => {
    const aggregated = makeAggregated({
      topComponents: [
        {
          name: 'Button',
          source: 'react',
          count: 4,
          files: new Set(['a.tsx', 'b.tsx']),
        },
      ],
    });
    printJson(aggregated, makeOutput());

    const written = stdoutSpy.mock.calls[0][0] as string;
    const parsed = JSON.parse(written);
    expect(parsed.components).toHaveLength(1);
    expect(parsed.components[0].name).toBe('Button');
    expect(parsed.components[0].files).toEqual(['a.tsx', 'b.tsx']);
  });

  // #63/#91: output.* used to gate only the human printers, so a consumer
  // asking for a slim report still got the full payload and had to strip it
  // downstream. components[] and packages[] are the bulk of a stored scan.
  describe('output.* section toggles', () => {
    const trimmable = makeAggregated({
      topComponents: [
        { name: 'Button', source: 'antd', count: 4, files: new Set(['a.tsx']) },
      ],
      packageDistribution: [createMockPackage('antd')],
      versusResults: [
        {
          name: 'Migration',
          packages: ['antd', '@acme/arc'],
          entries: [],
          totalCount: 0,
        },
      ],
    });

    it('omits packages entirely when output.packages is false', () => {
      printJson(trimmable, makeOutput({ packages: false }));

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(parsed).not.toHaveProperty('packages');
      expect(parsed.components).toHaveLength(1);
    });

    it('omits components entirely when output.components is false', () => {
      printJson(trimmable, makeOutput({ components: false }));

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(parsed).not.toHaveProperty('components');
      expect(parsed.packages).toHaveLength(1);
    });

    it('omits versus entirely when output.versus is false', () => {
      printJson(trimmable, makeOutput({ versus: false }));

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(parsed).not.toHaveProperty('versus');
    });

    it('omits summary.patternCounts when output.patterns is false, keeping the counters', () => {
      printJson(trimmable, makeOutput({ patterns: false, details: false }));

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(parsed.summary).not.toHaveProperty('patternCounts');
      expect(parsed.summary.filesAnalyzed).toBe(5);
      expect(parsed.summary.totalUsagePatterns).toBe(7);
    });

    // printDetails renders the same patternCounts array as printPatterns (a
    // flat list rather than a table), so gating on output.patterns alone
    // would strip the field while the terminal still printed it under
    // Details — the JSON must never be lossier than the human output.
    it('keeps summary.patternCounts when patterns is off but details is on', () => {
      printJson(trimmable, makeOutput({ patterns: false, details: true }));

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(parsed.summary.patternCounts).toHaveLength(1);
    });

    it('keeps summary.patternCounts when details is off but patterns is on', () => {
      printJson(trimmable, makeOutput({ patterns: 'chart', details: false }));

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(parsed.summary.patternCounts).toHaveLength(1);
    });

    // A disabled section is absent, not `[]` — shrinking the payload is the
    // whole point, and an empty array still costs a key on every scan file.
    it('drops the keys rather than emitting empty arrays', () => {
      printJson(
        trimmable,
        makeOutput({
          packages: false,
          components: false,
          patterns: false,
          details: false,
          versus: false,
        }),
      );

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(Object.keys(parsed)).toEqual([
        'version',
        'summary',
        'ruleViolations',
        'compliance',
      ]);
    });

    // The verdict is what CI reads. `comply` prints rules in human mode
    // regardless of output.rules, so gating them here would make the JSON
    // lossier than the terminal output it mirrors.
    it('keeps ruleViolations and compliance even with every section switched off', () => {
      printJson(
        makeAggregated({
          ruleViolations: [forbidViolation('moment', 'error', 'Use dayjs')],
        }),
        makeOutput({
          summary: false,
          packages: false,
          components: false,
          patterns: false,
          versus: false,
          rules: false,
          details: false,
        }),
      );

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(parsed.ruleViolations).toHaveLength(1);
      expect(parsed.compliance.status).toBe('non-compliant');
      expect(parsed.compliance.counts.errorRuleViolations).toBe(1);
      expect(parsed.version).toBeTypeOf('string');
    });

    it('emits every dataset under the default config', () => {
      printJson(trimmable, makeOutput());

      const parsed = JSON.parse(stdoutSpy.mock.calls[0][0] as string);
      expect(Object.keys(parsed)).toEqual([
        'version',
        'summary',
        'packages',
        'components',
        'versus',
        'ruleViolations',
        'compliance',
      ]);
      expect(parsed.summary.patternCounts).toHaveLength(1);
    });
  });
});
