import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import chalk from 'chalk';
import type { AggregatedReport } from '../../src/utils/aggregator';
import type { RuleViolation } from '../../src/rules/evaluator';
import { computeCompliance } from '../../src/utils/compliance';
import {
  writeSummaryFile,
  DEFAULT_SUMMARY_TITLE,
} from '../../src/utils/write-summary-file';
import type { SummaryFileOptions } from '../../src/utils/write-summary-file';
import {
  assessmentFor,
  describeMinimumTarget,
} from '../../src/utils/print-packages';
import type { ResolvedReleaseAgeRuleConfig } from '../../src/config/types';
import {
  createMockPackage,
  createMockReleases,
  createMockCopy,
  createMockRelease,
  createOverdueReleases,
  createMockNoOutdatedPackagesViolation,
  createMockDeprecatedViolation,
  FULL_COVERAGE,
  MOCK_ORIGIN,
} from '../helpers/mock-reports';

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

function makeAggregated(
  overrides: Partial<AggregatedReport> = {},
): AggregatedReport {
  return {
    origin: MOCK_ORIGIN,
    filesAnalyzed: 1,
    componentUsage: new Map(),
    topComponents: [],
    packageInventory: [],
    packageDistribution: [],
    versusResults: [],
    ruleViolations: [],
    pendingUpgrades: [],
    coverage: FULL_COVERAGE,
    ...overrides,
  };
}

describe('writeSummaryFile', () => {
  let tempDir: string;
  let summaryPath: string;
  const originalChalkLevel = chalk.level;

  beforeAll(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'hermex-summary-test-'));
    summaryPath = join(tempDir, 'summary.md');
  });

  afterAll(() => {
    rmSync(tempDir, { recursive: true, force: true });
    chalk.level = originalChalkLevel;
  });

  /**
   * The Packages section recomputes each row's target from facts plus the
   * governing entry, so the rule entries have to reach it (#189).
   */
  const OUTDATED_RULES: ResolvedReleaseAgeRuleConfig[] = [
    {
      severity: 'error',
      patterns: ['**'],
      thresholds: { patch: 30, minor: 45, major: 60 },
      scope: 'root',
      target: 'oldest',
    },
  ];

  function write(
    aggregated: AggregatedReport,
    options: Omit<SummaryFileOptions, 'rules'> = {},
  ): string {
    writeSummaryFile(summaryPath, aggregated, computeCompliance(aggregated), {
      ...options,
      rules: OUTDATED_RULES,
    });
    return readFileSync(summaryPath, 'utf8');
  }

  const MISSING_FILE: RuleViolation = {
    ruleId: 'require-files',
    severity: 'error',
    patterns: ['.nvmrc'],
  };

  describe('title', () => {
    it('defaults to DEFAULT_SUMMARY_TITLE when no title is passed', () => {
      const content = write(makeAggregated());
      expect(content).toContain(`# ${DEFAULT_SUMMARY_TITLE}`);
    });

    it('uses a custom title when one is passed', () => {
      const content = write(makeAggregated(), {
        title: 'Custom Compliance Report',
      });
      expect(content).toContain('# Custom Compliance Report');
      expect(content).not.toContain(DEFAULT_SUMMARY_TITLE);
    });

    it('omits the heading when title is false, and keeps the verdict', () => {
      const content = write(makeAggregated(), { title: false });
      expect(content).not.toMatch(/^# /m);
      expect(content).toBe('### 🟢 Compliant\n');
    });
  });

  describe('verdict', () => {
    // In a PR comment the exit code isn't visible, so pass/fail comes
    // before the detail it summarizes.
    it('comes right after the title, before the Rules section', () => {
      const content = write(makeAggregated({ ruleViolations: [MISSING_FILE] }));
      expect(content.indexOf('# ' + DEFAULT_SUMMARY_TITLE)).toBe(0);
      expect(content.indexOf('Not compliant')).toBeLessThan(
        content.indexOf('### Rules'),
      );
    });

    it('drops the Not compliant heading but keeps the count when verdict is false', () => {
      const content = write(
        makeAggregated({ ruleViolations: [MISSING_FILE] }),
        {
          verdict: false,
        },
      );
      expect(content).not.toContain('Not compliant');
      expect(content).toContain('1 mandatory violation found');
      expect(content).toContain('### Rules');
    });

    it('says it could not verify, and why, when part of the repo was unreadable (#129)', () => {
      const aggregated = makeAggregated({
        coverage: { ...FULL_COVERAGE, filesFailed: 1, lockfileFailed: true },
      });
      const content = write(aggregated);
      expect(content).toContain('### 🟡 Could not verify');
      expect(content).toContain('- The lockfile could not be parsed');
      expect(content).toContain('- 1 file could not be parsed');
      expect(content).not.toMatch(/compliant/);

      const bare = write(aggregated, { title: false, verdict: false });
      expect(bare).not.toContain('Could not verify');
      expect(bare).toContain('- 1 file could not be parsed');
    });

    it('lists what was unreadable under the count when not compliant', () => {
      const content = write(
        makeAggregated({
          ruleViolations: [MISSING_FILE],
          coverage: { ...FULL_COVERAGE, filesFailed: 1 },
        }),
      );
      expect(content).toContain(
        '1 mandatory violation found\n\n- 1 file could not be parsed',
      );
    });

    it('drops the Compliant heading when verdict is false', () => {
      const content = write(makeAggregated(), { verdict: false });
      expect(content).toBe(`# ${DEFAULT_SUMMARY_TITLE}\n`);
    });

    // The embedding case: the caller supplies its own heading and badge, so
    // a clean run has nothing left to say.
    it('writes an empty file on a clean run when both title and verdict are off', () => {
      const content = write(makeAggregated(), { title: false, verdict: false });
      expect(content).toBe('');
    });
  });

  it('writes a file with no ANSI escape sequences, even when chalk color is forced on', () => {
    chalk.level = 1;
    const violation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const content = write(makeAggregated({ ruleViolations: [violation] }));
    // oxlint-disable-next-line no-control-regex -- asserting the ANSI escape byte is absent
    expect(content).not.toMatch(/\x1b\[/);
  });

  describe('Rules section', () => {
    // Rules used to render as a "- icon type — description" bullet
    // list; it's now a markdown table matching the Packages section's shape.
    it('renders violations as a Rule/Description markdown table, not a bullet list', () => {
      const violation: RuleViolation = {
        ruleId: 'require-files',
        severity: 'error',
        patterns: ['.nvmrc'],
      };
      const content = write(makeAggregated({ ruleViolations: [violation] }));
      expect(content).toContain('| | Rule | Description |');
      expect(content).toContain('|---|---|---|');
      expect(content).toContain('| 🔴 | require-files | .nvmrc not found |');
      expect(content).not.toContain('- 🔴 require-files —');
    });

    it('excludes an info-severity rule violation from the lines and the error/warning count', () => {
      const errorViolation: RuleViolation = {
        ruleId: 'require-files',
        severity: 'error',
        patterns: ['.nvmrc'],
      };
      const infoViolation: RuleViolation = {
        ruleId: 'no-files',
        severity: 'info',
        patterns: ['.env'],
        matchedFile: '.env',
      };
      const content = write(
        makeAggregated({ ruleViolations: [errorViolation, infoViolation] }),
      );
      expect(content).toContain('require-files');
      expect(content).not.toContain('no-files');
      expect(content).toContain('1 error');
      expect(content).not.toContain('warning');
    });

    it('still shows error and warn severities', () => {
      const errorViolation: RuleViolation = {
        ruleId: 'require-files',
        severity: 'error',
        patterns: ['.nvmrc'],
      };
      const warnViolation: RuleViolation = {
        ruleId: 'require-files',
        severity: 'warn',
        patterns: ['.editorconfig'],
      };
      const content = write(
        makeAggregated({ ruleViolations: [errorViolation, warnViolation] }),
      );
      expect(content).toContain('1 error, 1 warning');
    });

    // An info-only violation doesn't count as "mandatory" here, so the
    // section has nothing left to show and is omitted entirely — matching
    // buildPackagesSection's behavior for a fully-compliant report.
    it('omits the Rules section entirely when only info-severity violations exist', () => {
      const infoViolation: RuleViolation = {
        ruleId: 'no-files',
        severity: 'info',
        patterns: ['.env'],
        matchedFile: '.env',
      };
      const content = write(
        makeAggregated({ ruleViolations: [infoViolation] }),
      );
      expect(content).not.toContain('### Rules');
      expect(content).not.toContain('no-files');
      expect(content).toContain('### 🟢 Compliant');
    });

    // The row wording is unchanged from when banned packages had their own
    // renderer here — buildRuleRows now produces it, so the two
    // duplicated loops could collapse into one (#77).
    it('still shows a banned package as a no-packages line', () => {
      const content = write(
        makeAggregated({
          ruleViolations: [
            forbidViolation('moment', 'error', 'Use date-fns or dayjs'),
          ],
        }),
      );
      expect(content).toContain(
        '| 🔴 | no-packages | moment is forbidden — Use date-fns or dayjs |',
      );
    });

    it('shows a banned package with no message and no trailing dash', () => {
      const content = write(
        makeAggregated({ ruleViolations: [forbidViolation('moment')] }),
      );
      expect(content).toContain('| 🔴 | no-packages | moment is forbidden |');
    });

    it('shows only a warning count when there are no errors', () => {
      const violation: RuleViolation = {
        ruleId: 'require-files',
        severity: 'warn',
        patterns: ['.editorconfig'],
      };
      const content = write(makeAggregated({ ruleViolations: [violation] }));
      expect(content).toContain('1 warning');
      expect(content).not.toContain('error');
    });

    it('pluralizes the error/warning counts when there is more than one of each', () => {
      const errors: RuleViolation[] = [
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
      const content = write(
        makeAggregated({
          ruleViolations: [
            ...errors,
            forbidViolation('moment', 'warn'),
            forbidViolation('left-pad', 'warn'),
          ],
        }),
      );
      expect(content).toContain('2 errors, 2 warnings');
    });

    it('omits the Rules section for an info-severity-only banned package violation', () => {
      const content = write(
        makeAggregated({
          ruleViolations: [
            forbidViolation('some-pkg', 'info', 'internal note'),
          ],
        }),
      );
      expect(content).not.toContain('### Rules');
      expect(content).not.toContain('some-pkg');
      expect(content).toContain('### 🟢 Compliant');
    });
  });

  describe('Packages section', () => {
    it('excludes a deprecated-only package (no breached tier)', () => {
      const deprecated = createMockPackage('left-pad', {
        deprecated: 'no longer maintained',
        releases: createMockReleases(),
      });
      const content = write(
        makeAggregated({ packageDistribution: [deprecated] }),
      );
      expect(content).not.toContain('### Packages');
      expect(content).not.toContain('left-pad');
    });

    it('excludes a not-enforced (severity: warn) overdue package', () => {
      const overdueWarn = createMockPackage('lodash', {
        releases: createOverdueReleases({
          target: '4.17.21',
          targetDaysAgo: 10,
          daysOverdue: 40,
          semverBump: 'minor',
        }),
      });
      const content = write(
        makeAggregated({ packageDistribution: [overdueWarn] }),
      );
      expect(content).not.toContain('### Packages');
      expect(content).not.toContain('lodash');
    });

    it('shows an enforced (severity: error) overdue package with the upgrade description', () => {
      const overdueError = createMockPackage('my-internal-pkg', {
        releases: createOverdueReleases({
          target: '4.2.0',
          targetDaysAgo: 10,
          daysOverdue: 40,
          semverBump: 'major',
        }),
      });
      const content = write(
        makeAggregated({
          packageDistribution: [overdueError],
          ruleViolations: [
            createMockNoOutdatedPackagesViolation('my-internal-pkg', {
              overdueTier: 'major',
              severity: 'error',
            }),
          ],
        }),
      );
      expect(content).toContain('### Packages');
      expect(content).toContain(
        '| | Package | Installed | Minimum target | Flags |',
      );
      expect(content).toContain(
        '| 🔴 | `my-internal-pkg` | 1.0.0 | 4.2.0 (major, 40 days overdue) |  |',
      );
    });

    it('shows a deprecated overdue package as a deprecated badge in Flags, not crammed into the target cell', () => {
      const both = createMockPackage('my-internal-pkg', {
        deprecated: 'no longer maintained',
        releases: createOverdueReleases({
          target: '4.2.0',
          targetDaysAgo: 10,
          daysOverdue: 40,
          semverBump: 'major',
        }),
      });
      const content = write(
        makeAggregated({
          packageDistribution: [both],
          ruleViolations: [
            createMockNoOutdatedPackagesViolation('my-internal-pkg', {
              overdueTier: 'major',
              severity: 'error',
            }),
            createMockDeprecatedViolation('my-internal-pkg'),
          ],
        }),
      );
      const line = content
        .split('\n')
        .find((l) => l.includes('my-internal-pkg'));
      expect(line).toBe(
        '| 🔴 | `my-internal-pkg` | 1.0.0 | 4.2.0 (major, 40 days overdue) | 🔵 deprecated |',
      );
    });

    it('leaves the target cell empty when a mandatory violation has no upgrade candidates', () => {
      // A violation exists but the facts carry nothing newer — a defensive
      // edge shape that exercises the empty-target guard on its own.
      const deprecatedOnlyBreach = createMockPackage('my-internal-pkg', {
        deprecated: 'no longer maintained',
        releases: createMockReleases(),
      });
      const content = write(
        makeAggregated({
          packageDistribution: [deprecatedOnlyBreach],
          ruleViolations: [
            createMockNoOutdatedPackagesViolation('my-internal-pkg', {
              overdueTier: 'major',
              severity: 'error',
            }),
            createMockDeprecatedViolation('my-internal-pkg'),
          ],
        }),
      );
      const line = content
        .split('\n')
        .find((l) => l.includes('my-internal-pkg'));
      expect(line).toBe(
        '| 🔴 | `my-internal-pkg` | 1.0.0 |  | 🔵 deprecated |',
      );
    });

    it('does not show a banned/restricted package (it is Rules-only, not duplicated here)', () => {
      const banned = createMockPackage('moment');
      const content = write(
        makeAggregated({
          packageDistribution: [banned],
          ruleViolations: [
            forbidViolation('moment', 'error', 'Use date-fns or dayjs'),
          ],
        }),
      );
      expect(content).not.toContain('### Packages');
      expect(content).toContain('| 🔴 | no-packages | moment is forbidden');
    });

    it('omits the Packages heading entirely when there are no mandatory release-age violations', () => {
      const healthy = createMockPackage('react');
      const content = write(makeAggregated({ packageDistribution: [healthy] }));
      expect(content).not.toContain('### Packages');
    });

    it('never uses the "(issues only)" qualifier in the header', () => {
      const overdueError = createMockPackage('my-internal-pkg', {
        releases: createOverdueReleases({
          target: '4.2.0',
          targetDaysAgo: 10,
          daysOverdue: 40,
          semverBump: 'major',
        }),
      });
      const content = write(
        makeAggregated({
          packageDistribution: [overdueError],
          ruleViolations: [
            createMockNoOutdatedPackagesViolation('my-internal-pkg', {
              overdueTier: 'major',
              severity: 'error',
            }),
          ],
        }),
      );
      expect(content).toContain('### Packages\n');
      expect(content).not.toContain('(issues only)');
    });

    // Regression test for #57 P3: the summary path used to call
    // describeUpgradeTarget(top) with no second argument, so it never saw
    // the cross-tier compliant target the human table (formatUpgradeCell)
    // already recommended — reporting "no compliant release available" even
    // when a genuinely compliant release plainly existed in a different tier.
    it('recommends the cross-tier compliant target, not "no compliant release available" (#57 regression)', () => {
      const pkg = createMockPackage('some-lib', {
        version: '0.3.30',
        releases: createMockReleases({
          resolved: [
            createMockCopy('0.3.30', [
              createMockRelease('0.5.7', 200, 'minor'),
              createMockRelease('1.0.0', 50, 'major'),
            ]),
          ],
        }),
      });
      const content = write(
        makeAggregated({
          packageDistribution: [pkg],
          ruleViolations: [
            createMockNoOutdatedPackagesViolation('some-lib', {
              overdueTier: 'minor',
              severity: 'error',
            }),
          ],
        }),
      );
      expect(content).toContain('1.0.0 (major, 155 days overdue)');
      expect(content).not.toContain('no compliant release available');
    });

    // Golden equivalence test: the human table (formatUpgradeCell) and the
    // summary file (buildPackagesSection) must derive the same recommended
    // upgrade description from the same facts — they diverged on
    // this once before (#57) because only one call site passed the
    // compliantTarget argument.
    it('renders the exact string describeMinimumTarget produces, not a re-derived one', () => {
      const releases = createOverdueReleases({
        target: '0.5.7',
        targetDaysAgo: 200,
        daysOverdue: 155,
        semverBump: 'minor',
      });
      const pkg = createMockPackage('some-lib', { releases });
      const content = write(
        makeAggregated({
          packageDistribution: [pkg],
          ruleViolations: [
            createMockNoOutdatedPackagesViolation('some-lib', {}),
          ],
        }),
      );

      // Both surfaces call this one function now, so "they recommend the
      // same version" is structural rather than two call sites kept in step
      // by hand (#57) — and there is no icon to strip off first, since the
      // summary renders severity in its own leading column.
      const target = describeMinimumTarget(assessmentFor(pkg, OUTDATED_RULES));
      expect(target).toBe('0.5.7 (minor, 155 days overdue)');
      expect(content).toContain(target);
    });

    // Notes (#57): a package that's compliant at the enforced scope but has
    // an overdue nested copy the scope doesn't enforce must still surface in
    // the summary — as a Notes line, using the exact same wording the human
    // table shows — not be silently omitted just because it never reaches
    // compliance.releaseAgeViolations, and not given its own violation-shaped
    // table row (it isn't one).
    // (#59) Notes (bundle-impact/advisory-breach context) are stdout-only —
    // a compliant-but-advisory package must not surface in the summary at
    // all, since it's not a mandatory violation and Notes never appear here.
    it('omits a compliant-but-advisory package entirely — no Packages section, no Notes', () => {
      const advisoryOnly = createMockPackage('multi-version-lib', {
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
      const content = write(
        makeAggregated({ packageDistribution: [advisoryOnly] }),
      );
      expect(content).not.toContain('### Packages');
      expect(content).not.toContain('Notes:');
      expect(content).not.toContain('multi-version-lib');
      expect(content).toContain('### 🟢 Compliant');
      expect(content).not.toContain('Not compliant');
    });

    // (#59) A package can be a MANDATORY failure (root itself is overdue)
    // while ALSO carrying an independently-overdue nested copy — the
    // mandatory row shows the Installed/Target facts only; the advisory
    // bundle-impact/nested-copy context is stdout-only and never appears
    // in the summary, even for a package that's already a violation here.
    it('shows only the Installed/Target row for a mandatory violation that also has an advisory breach — no Notes', () => {
      const both = createMockPackage('multi-version-lib', {
        hasVersionConflict: true,
        allVersions: ['1.0.0', '2.0.0'],
        releases: createOverdueReleases({
          copy: '1.0.0',
          target: '2.0.0',
          targetDaysAgo: 10,
          daysOverdue: 340,
          semverBump: 'major',
          advisory: ['2.0.0'],
        }),
      });
      const content = write(
        makeAggregated({
          packageDistribution: [both],
          ruleViolations: [
            createMockNoOutdatedPackagesViolation('multi-version-lib', {
              overdueTier: 'major',
              severity: 'error',
            }),
          ],
        }),
      );
      const tableLine = content.split('\n').find((l) => l.startsWith('| 🔴 |'));
      expect(tableLine).toBe(
        '| 🔴 | `multi-version-lib` | 1.0.0 | 2.0.0 (major, 340 days overdue) |  |',
      );
      expect(content).not.toContain('Notes:');
      expect(content).not.toContain('bundle impact');
      expect(content).not.toContain('nested copy');
      expect(content).toContain('Not compliant');
    });
  });

  it('omits Versus content, even when versusResults is populated', () => {
    const content = write(
      makeAggregated({
        versusResults: [
          {
            name: 'ui-kits',
            packages: ['react', 'vue'],
            entries: [
              {
                packageName: 'react',
                importingFileCount: 3,
                percentage: 100,
                usageCount: 4,
                renderCount: 4,
                callCount: 0,
                otherCount: 0,
                present: true,
              },
              {
                packageName: 'vue',
                importingFileCount: 0,
                percentage: 0,
                usageCount: 0,
                renderCount: 0,
                callCount: 0,
                otherCount: 0,
                present: true,
              },
            ],
            totalImportingFileCount: 3,
          },
        ],
      }),
    );
    expect(content).not.toContain('Versus');
    expect(content).not.toContain('ui-kits');
  });

  it('writes a Compliant verdict when there are no violations', () => {
    const content = write(makeAggregated());
    expect(content).toContain('Compliant');
    expect(content).not.toContain('Not compliant');
  });

  // A fully clean report shouldn't carry "Rules"/"Packages" boilerplate for
  // sections with nothing to say — just the title and the verdict.
  it('omits both the Rules and Packages sections entirely on a fully clean report', () => {
    const content = write(makeAggregated());
    expect(content).not.toContain('### Rules');
    expect(content).not.toContain('### Packages');
    expect(content).toBe(`# ${DEFAULT_SUMMARY_TITLE}\n\n### 🟢 Compliant\n`);
  });

  it('writes a Not compliant verdict with the mandatory violation count when violations exist', () => {
    const violation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const content = write(makeAggregated({ ruleViolations: [violation] }));
    expect(content).toContain('Not compliant');
    expect(content).toContain('1 mandatory violation found');
  });

  // #77 regression guard: the verdict used to add a separate banned-package
  // count to the rule count. Now that no-packages hits ARE rule
  // violations, that same sum would count each one twice.
  it('counts a forbidden package and a failing rule as two mandatory violations, not four', () => {
    const missingFile: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const content = write(
      makeAggregated({
        ruleViolations: [forbidViolation('moment'), missingFile],
      }),
    );
    expect(content).toContain('2 mandatory violations found');
  });
});
