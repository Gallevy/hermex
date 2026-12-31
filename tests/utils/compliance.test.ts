import { describe, it, expect } from 'vitest';
import type { AggregatedReport } from '../../src/utils/aggregator';
import type { RuleViolation } from '../../src/rules/evaluator';
import {
  complianceExitCode,
  computeCompliance,
  countMandatoryViolations,
} from '../../src/utils/compliance';
import {
  createMockPackage,
  createMockReleases,
  createMockCopy,
  createMockRelease,
  createMockNoOutdatedPackagesViolation,
  FULL_COVERAGE,
  MOCK_ORIGIN,
} from '../helpers/mock-reports';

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

describe('computeCompliance', () => {
  it('is compliant when there are no violations of any kind', () => {
    const result = computeCompliance(makeAggregated());
    expect(result.compliant).toBe(true);
    expect(result.errorRuleViolations).toHaveLength(0);
  });

  it('is non-compliant when an error-severity rule violation is present', () => {
    const violation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.compliant).toBe(false);
    expect(result.errorRuleViolations).toEqual([violation]);
  });

  it('warn and info severity rule violations do not affect compliance', () => {
    const warnViolation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'warn',
      patterns: ['.editorconfig'],
    };
    const infoViolation: RuleViolation = {
      ruleId: 'no-files',
      severity: 'info',
      patterns: ['orbis.config.*'],
      matchedFile: 'orbis.config.ts',
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [warnViolation, infoViolation] }),
    );
    expect(result.compliant).toBe(true);
  });

  it('is non-compliant when an error-severity no-packages violation is present', () => {
    const violation: RuleViolation = {
      ruleId: 'no-packages',
      severity: 'error',
      patterns: ['moment'],
      message: 'Use date-fns',
      packageName: 'moment',
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.compliant).toBe(false);
    expect(result.errorRuleViolations).toEqual([violation]);
  });

  it('warn-severity no-packages violations do not affect compliance', () => {
    const violation: RuleViolation = {
      ruleId: 'no-packages',
      severity: 'warn',
      patterns: ['lodash'],
      packageName: 'lodash',
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.compliant).toBe(true);
  });

  // #77 regression guard: no-packages hits used to live in their own
  // bucket, which the verdict renderers added on top of the rule bucket.
  // Now that they're ordinary rule violations, that same sum counts each
  // one twice — `countMandatoryViolations` is what both renderers read.
  it('counts a no-packages hit and a rule violation as two mandatory violations, not four', () => {
    const forbidden: RuleViolation = {
      ruleId: 'no-packages',
      severity: 'error',
      patterns: ['moment'],
      packageName: 'moment',
    };
    const missingFile: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [forbidden, missingFile] }),
    );

    expect(result.compliant).toBe(false);
    expect(result.errorRuleViolations).toHaveLength(2);
    expect(countMandatoryViolations(result)).toBe(2);
  });

  // Severity, not `type`, decides the bucket — no-packages is sorted
  // exactly like every other rule at every severity, which is the whole
  // point of #77. The 'off' severity never reaches here (applyOverrides
  // resolves it away), so these three are the complete set.
  it.each([
    ['error', 'errorRuleViolations', 'non-compliant', false],
    ['warn', 'warningRuleViolations', 'warning', true],
  ] as const)(
    'sorts a %s-severity no-packages hit into %s like any other rule',
    (severity, bucket, status, compliant) => {
      const forbidden: RuleViolation = {
        ruleId: 'no-packages',
        severity,
        patterns: ['moment'],
        packageName: 'moment',
      };
      const sameSeverityFileRule: RuleViolation = {
        ruleId: 'require-files',
        severity,
        patterns: ['.nvmrc'],
      };
      const result = computeCompliance(
        makeAggregated({ ruleViolations: [forbidden, sameSeverityFileRule] }),
      );

      expect(result[bucket]).toEqual([forbidden, sameSeverityFileRule]);
      expect(result.status).toBe(status);
      expect(result.compliant).toBe(compliant);
    },
  );

  it('leaves an info-severity no-packages hit out of both buckets', () => {
    const forbidden: RuleViolation = {
      ruleId: 'no-packages',
      severity: 'info',
      patterns: ['moment'],
      packageName: 'moment',
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [forbidden] }),
    );

    expect(result.errorRuleViolations).toHaveLength(0);
    expect(result.warningRuleViolations).toHaveLength(0);
    expect(result.status).toBe('compliant');
  });

  // release-age violations are ordinary RuleViolations now (#93 superseded)
  // — no special bucket, no packageDistribution reads. computeCompliance
  // sorts them by severity exactly like every other rule.
  it('is non-compliant when an enforced package has a major_overdue breach', () => {
    const violation = createMockNoOutdatedPackagesViolation(
      '@my-org/internal',
      {
        overdueTier: 'major',
        severity: 'error',
      },
    );
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.compliant).toBe(false);
    expect(result.errorRuleViolations).toEqual([violation]);
  });

  it('a major_overdue on a warn-severity (not enforced) package does not affect compliance', () => {
    const violation = createMockNoOutdatedPackagesViolation('react', {
      overdueTier: 'major',
      severity: 'warn',
    });
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.compliant).toBe(true);
  });

  it('is non-compliant when an enforced package has a minor_overdue breach', () => {
    const violation = createMockNoOutdatedPackagesViolation(
      '@my-org/internal',
      {
        overdueTier: 'minor',
        severity: 'error',
      },
    );
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.compliant).toBe(false);
    expect(result.errorRuleViolations).toEqual([violation]);
  });

  it('a minor_overdue on a warn-severity (not enforced) package does not affect compliance', () => {
    const violation = createMockNoOutdatedPackagesViolation('react', {
      overdueTier: 'minor',
      severity: 'warn',
    });
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.compliant).toBe(true);
  });
});

describe('computeCompliance — status (#55)', () => {
  it("status is 'compliant' when there are no violations of any kind", () => {
    const result = computeCompliance(makeAggregated());
    expect(result.status).toBe('compliant');
    expect(result.compliant).toBe(true);
  });

  it("status is 'non-compliant' when an error-severity rule violation is present", () => {
    const violation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'error',
      patterns: ['.nvmrc'],
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.status).toBe('non-compliant');
    expect(result.compliant).toBe(false);
  });

  it("status is 'non-compliant' when an enforced package is overdue, regardless of any warn-severity rules present", () => {
    const releaseAgeViolation = createMockNoOutdatedPackagesViolation(
      '@my-org/internal',
      { overdueTier: 'major', severity: 'error' },
    );
    const warnRule: RuleViolation = {
      ruleId: 'require-files',
      severity: 'warn',
      patterns: ['.editorconfig'],
    };
    const result = computeCompliance(
      makeAggregated({
        ruleViolations: [releaseAgeViolation, warnRule],
      }),
    );
    // Error trumps warn — an error-level release-age breach is non-compliant,
    // never merely a warning, even with warn-severity rules also present.
    expect(result.status).toBe('non-compliant');
  });

  it("status is 'warning' when only a warn-severity rule violation is present", () => {
    const violation: RuleViolation = {
      ruleId: 'require-files',
      severity: 'warn',
      patterns: ['.editorconfig'],
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.status).toBe('warning');
    expect(result.compliant).toBe(true);
    expect(result.warningRuleViolations).toEqual([violation]);
  });

  it("status is 'warning' when only a warn-severity no-packages violation is present", () => {
    const violation: RuleViolation = {
      ruleId: 'no-packages',
      severity: 'warn',
      patterns: ['lodash'],
      packageName: 'lodash',
    };
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.status).toBe('warning');
    expect(result.compliant).toBe(true);
    expect(result.warningRuleViolations).toEqual([violation]);
  });

  it("status stays 'compliant' for a mixed shape: info signal + non-enforced overdues + pending-only, no warn/error rules", () => {
    // Reproduces a mix that was wrongly demoted to Warning by consumers: an
    // `info` no-files signal (Orbis), overdue react-* at severity 'warn'
    // (not enforced), and pending-only @acme-ui/* entries (worstLevel null).
    // None of these are warn-severity *rules*, so the
    // official status must remain 'compliant'.
    // A pending-only package (overdueTier: null — nothing has breached yet)
    // never becomes a `NoOutdatedPackagesViolation` at all (see
    // `assessOutdatedPackages`, src/rules/no-outdated-packages.ts) — `pendingUpgrade` is
    // pure Packages-table display data, so it can't appear in
    // `ruleViolations` no matter its severity. Only the info-severity
    // no-files signal is a real violation here, and info never demotes
    // `compliant` → `warning` on its own.
    const infoSignal: RuleViolation = {
      ruleId: 'no-files',
      severity: 'info',
      patterns: ['orbis.config.*'],
      matchedFile: 'orbis.config.ts',
    };
    // A package with a newer release that is still well inside its window:
    // coming due, nothing overdue, and so no violation at any severity.
    const pendingOnly = createMockPackage('@acme-ui/pulse', {
      releases: createMockReleases({
        resolved: [
          createMockCopy('1.0.0', [createMockRelease('2.0.0', 3, 'major')]),
        ],
      }),
    });

    const result = computeCompliance(
      makeAggregated({
        ruleViolations: [infoSignal],
        packageDistribution: [pendingOnly],
      }),
    );

    expect(result.status).toBe('compliant');
    expect(result.compliant).toBe(true);
    expect(result.warningRuleViolations).toHaveLength(0);
  });

  // Intentional behavior change from the pre-rule-ification design: a
  // warn-severity (not enforced) overdue package used to be invisible to
  // the warning bucket entirely — release-age had its own compliance path
  // that only ever looked at error severity. Now that release-age
  // violations are ordinary RuleViolations, a warn-severity breach behaves
  // exactly like a warn-severity `no-packages` hit: it demotes `compliant`
  // → `warning`, consistent with every other rule.
  it("status is 'warning' when a non-enforced (warn-severity) release-age breach is the only violation present", () => {
    const violation = createMockNoOutdatedPackagesViolation(
      'react-instantsearch',
      {
        overdueTier: 'major',
        severity: 'warn',
      },
    );
    const result = computeCompliance(
      makeAggregated({ ruleViolations: [violation] }),
    );
    expect(result.status).toBe('warning');
    expect(result.compliant).toBe(true);
    expect(result.warningRuleViolations).toEqual([violation]);
  });
});

describe('computeCompliance — what could not be read (#129)', () => {
  const MISSING_FILE: RuleViolation = {
    ruleId: 'require-files',
    severity: 'error',
    patterns: ['.nvmrc'],
  };

  it.each([
    [{ noFilesMatched: true }, 'No files matched `includes`'],
    [{ filesFailed: 1 }, '1 file could not be parsed'],
    [{ filesFailed: 2 }, '2 files could not be parsed'],
    [{ lockfileFailed: true }, 'The lockfile could not be parsed'],
    [
      { failedLookups: ['a', 'b', 'c'], enforcedLookupsFailed: 2 },
      '2 packages could not be checked against the registry',
    ],
  ])('%o is incomplete and exits 2', (gap, reason) => {
    const result = computeCompliance(
      makeAggregated({ coverage: { ...FULL_COVERAGE, ...gap } }),
    );
    expect(result.status).toBe('incomplete');
    expect(result.compliant).toBe(false);
    expect(result.unverified).toEqual([reason]);
    expect(complianceExitCode(result)).toBe(2);
  });

  it('a failed lookup no error entry governs does not change the verdict', () => {
    const result = computeCompliance(
      makeAggregated({
        coverage: { ...FULL_COVERAGE, failedLookups: ['a'] },
      }),
    );
    expect(result.status).toBe('compliant');
    expect(complianceExitCode(result)).toBe(0);
  });

  it('a found error outranks a gap, which stays listed', () => {
    const result = computeCompliance(
      makeAggregated({
        ruleViolations: [MISSING_FILE],
        coverage: { ...FULL_COVERAGE, filesFailed: 1 },
      }),
    );
    expect(result.status).toBe('non-compliant');
    expect(result.unverified).toHaveLength(1);
    expect(complianceExitCode(result)).toBe(1);
  });

  it('a gap outranks a warning', () => {
    const result = computeCompliance(
      makeAggregated({
        ruleViolations: [{ ...MISSING_FILE, severity: 'warn' }],
        coverage: { ...FULL_COVERAGE, filesFailed: 1 },
      }),
    );
    expect(result.status).toBe('incomplete');
  });
});
