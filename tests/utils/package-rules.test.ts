import { describe, expect, it } from 'vitest';
import {
  detectDeprecatedPackages,
  detectForbiddenPackages,
  detectRequiredPackages,
  detectRequiredUsage,
} from '../../src/utils/package-rules';
import { HermexConfigSchema } from '../../src/config/schema';
import type { HermexConfigInput } from '../../src/config/schema';
import { applyOverrides } from '../../src/config/overrides';
import {
  createMockInventoryEntry,
  createMockPackage,
} from '../helpers/mock-reports';

/**
 * Parse a partial config through the real schema, then resolve it exactly
 * like the real pipeline does — detectForbiddenPackages/detectRequiredPackages
 * only ever receive already-resolved rules (severity 'off' collapsed away),
 * same as every other consumer downstream of applyOverrides. None of these
 * tests configure `overrides`, so the repo path is never actually read.
 */
function createConfig(input: HermexConfigInput = {}) {
  return applyOverrides(HermexConfigSchema.parse(input), process.cwd());
}

/** Imported by scanned source, and declared — the common case. */
const used = (name: string) => createMockInventoryEntry(name);

/** Declared in package.json but never imported — build tooling, hooks, CLIs. */
const declaredOnly = (name: string) =>
  createMockInventoryEntry(name, { usageCount: 0, componentCount: 0 });

/** Installed only as someone else's dependency — this repo cannot remove it. */
const transitiveOnly = (name: string) =>
  createMockInventoryEntry(name, {
    declaredIn: [],
    rootVersion: null,
    usageCount: 0,
    componentCount: 0,
  });

describe('detectForbiddenPackages', () => {
  it('flags a package matching a forbid pattern with the rule severity and message', () => {
    const config = createConfig({
      rules: {
        'no-packages': [
          { severity: 'error', patterns: ['moment'], message: 'Use dayjs' },
        ],
      },
    });

    const violations = detectForbiddenPackages([used('moment')], config);

    expect(violations).toEqual([
      {
        ruleId: 'no-packages',
        severity: 'error',
        patterns: ['moment'],
        message: 'Use dayjs',
        packageName: 'moment',
      },
    ]);
  });

  it('matches a scoped package against a glob forbid pattern', () => {
    const config = createConfig({
      rules: {
        'no-packages': [{ severity: 'warn', patterns: ['@legacy/*'] }],
      },
    });

    const violations = detectForbiddenPackages(
      [used('@legacy/widget')],
      config,
    );

    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({ packageName: '@legacy/widget' });
  });

  // `patterns` carries the RULE's globs, never the matched name — same as
  // require-packages, and what lets one glob rule produce several violations
  // that a consumer can still trace back to the rule that fired them.
  it('carries the rule globs in patterns and the matched package in packageName', () => {
    const config = createConfig({
      rules: {
        'no-packages': [{ severity: 'error', patterns: ['@legacy/*'] }],
      },
    });

    const violations = detectForbiddenPackages(
      [used('@legacy/widget'), used('@legacy/table')],
      config,
    );

    expect(violations).toMatchObject([
      { patterns: ['@legacy/*'], packageName: '@legacy/widget' },
      { patterns: ['@legacy/*'], packageName: '@legacy/table' },
    ]);
  });

  it('uses the first matching rule when a package matches two forbid rules', () => {
    const config = createConfig({
      rules: {
        'no-packages': [
          { severity: 'error', patterns: ['moment'], message: 'first rule' },
          { severity: 'warn', patterns: ['mom*'], message: 'second rule' },
        ],
      },
    });

    const violations = detectForbiddenPackages([used('moment')], config);

    expect(violations).toHaveLength(1);
    expect(violations[0].message).toBe('first rule');
    expect(violations[0].severity).toBe('error');
  });

  it('returns an empty array when no config is provided', () => {
    expect(detectForbiddenPackages([used('moment')])).toEqual([]);
  });

  it('returns an empty array when there are no no-packages rules', () => {
    const config = createConfig();

    expect(detectForbiddenPackages([used('moment')], config)).toEqual([]);
  });

  it('a no-packages rule authored with severity "off" resolves away before it ever reaches detectForbiddenPackages', () => {
    const config = createConfig({
      rules: {
        'no-packages': [{ severity: 'off', patterns: ['moment'] }],
      },
    });

    expect(detectForbiddenPackages([used('moment')], config)).toEqual([]);
  });

  // #75: the usage axis is built from component imports, so build-only
  // tooling — run via npx, an npm script or a git hook — is declared but
  // never used, and used to slip past a rule naming it outright.
  it('flags a package declared in package.json but never imported', () => {
    const config = createConfig({
      rules: {
        'no-packages': [
          {
            severity: 'error',
            patterns: ['@acme/coverager'],
            message: 'Remove deprecated internal package',
          },
        ],
      },
    });

    const violations = detectForbiddenPackages(
      [declaredOnly('@acme/coverager')],
      config,
    );

    expect(violations).toEqual([
      {
        ruleId: 'no-packages',
        severity: 'error',
        patterns: ['@acme/coverager'],
        message: 'Remove deprecated internal package',
        packageName: '@acme/coverager',
      },
    ]);
  });

  it('flags a package that is imported without being declared (a phantom dependency)', () => {
    const config = createConfig({
      rules: {
        'no-packages': [{ severity: 'error', patterns: ['moment'] }],
      },
    });

    const violations = detectForbiddenPackages(
      [createMockInventoryEntry('moment', { declaredIn: [] })],
      config,
    );

    expect(violations).toHaveLength(1);
  });

  it('does not flag a purely transitive dependency, which the repo cannot remove', () => {
    const config = createConfig({
      rules: {
        'no-packages': [{ severity: 'error', patterns: ['moment'] }],
      },
    });

    const violations = detectForbiddenPackages(
      [transitiveOnly('moment')],
      config,
    );

    expect(violations).toEqual([]);
  });

  it('reports a package exactly once however many axes it is present on', () => {
    const config = createConfig({
      rules: {
        'no-packages': [{ severity: 'error', patterns: ['moment'] }],
      },
    });

    const violations = detectForbiddenPackages([used('moment')], config);

    expect(violations).toHaveLength(1);
  });

  it('does not flag a package excluded by packages.ignore', () => {
    const config = createConfig({
      packages: { ignore: ['@legacy/*'] },
      rules: {
        'no-packages': [{ severity: 'error', patterns: ['@legacy/*'] }],
      },
    });

    const violations = detectForbiddenPackages(
      [createMockInventoryEntry('@legacy/widget', { ignored: true })],
      config,
    );

    expect(violations).toEqual([]);
  });

  it('reports violations in inventory order, which is usage-ranked', () => {
    const config = createConfig({
      rules: {
        'no-packages': [{ severity: 'error', patterns: ['moment', 'jest'] }],
      },
    });

    const violations = detectForbiddenPackages(
      [used('moment'), declaredOnly('jest')],
      config,
    );

    expect(violations).toMatchObject([
      { packageName: 'moment' },
      { packageName: 'jest' },
    ]);
  });
});

describe('detectRequiredPackages', () => {
  it('is satisfied by an installed package that is never imported', () => {
    const config = createConfig({
      rules: {
        'require-packages': [{ severity: 'error', patterns: ['react'] }],
      },
    });

    const violations = detectRequiredPackages([declaredOnly('react')], config);

    expect(violations).toEqual([]);
  });

  it('is satisfied by an imported package that is absent from the lockfile', () => {
    const config = createConfig({
      rules: {
        'require-packages': [{ severity: 'error', patterns: ['react'] }],
      },
    });

    const violations = detectRequiredPackages(
      [
        createMockInventoryEntry('react', {
          version: null,
          rootVersion: null,
          allVersions: [],
        }),
      ],
      config,
    );

    expect(violations).toEqual([]);
  });

  // Unlike no-packages, "required" asks whether the package is available
  // to the code — a transitive copy counts, and `packages.ignore` (a
  // reporting filter, not an uninstall) must not make it look missing.
  it('is satisfied by a purely transitive dependency', () => {
    const config = createConfig({
      rules: {
        'require-packages': [{ severity: 'error', patterns: ['react'] }],
      },
    });

    const violations = detectRequiredPackages(
      [transitiveOnly('react')],
      config,
    );

    expect(violations).toEqual([]);
  });

  it('is satisfied by an installed package excluded from reporting by packages.ignore', () => {
    const config = createConfig({
      packages: { ignore: ['react'] },
      rules: {
        'require-packages': [{ severity: 'error', patterns: ['react'] }],
      },
    });

    const violations = detectRequiredPackages(
      [createMockInventoryEntry('react', { ignored: true })],
      config,
    );

    expect(violations).toEqual([]);
  });

  it('is not satisfied by a package that is declared but not installed', () => {
    const config = createConfig({
      rules: {
        'require-packages': [{ severity: 'error', patterns: ['react'] }],
      },
    });

    const violations = detectRequiredPackages(
      [
        createMockInventoryEntry('react', {
          version: null,
          rootVersion: null,
          allVersions: [],
          usageCount: 0,
          componentCount: 0,
        }),
      ],
      config,
    );

    expect(violations).toHaveLength(1);
  });

  it('yields a require-packages violation with the rule patterns when unsatisfied', () => {
    const config = createConfig({
      rules: {
        'require-packages': [
          { severity: 'error', patterns: ['react'], message: 'Need react' },
        ],
      },
    });

    const violations = detectRequiredPackages([], config);

    expect(violations).toEqual([
      {
        ruleId: 'require-packages',
        severity: 'error',
        patterns: ['react'],
        message: 'Need react',
      },
    ]);
  });

  it('returns an empty array when there are no require-packages rules', () => {
    const config = createConfig();

    expect(detectRequiredPackages([], config)).toEqual([]);
  });

  it('a require-packages rule authored with severity "off" resolves away before it ever reaches detectRequiredPackages, even unsatisfied', () => {
    const config = createConfig({
      rules: {
        'require-packages': [{ severity: 'off', patterns: ['react'] }],
      },
    });

    expect(detectRequiredPackages([], config)).toEqual([]);
  });
});

describe('detectRequiredUsage', () => {
  const usedTimes = (name: string, usageCount: number) =>
    createMockInventoryEntry(name, { usageCount });

  it('passes when usage reaches minUsage exactly', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          { severity: 'error', patterns: ['@acme/ds'], minUsage: 3 },
        ],
      },
    });

    expect(detectRequiredUsage([usedTimes('@acme/ds', 3)], config)).toEqual([]);
  });

  it('yields one violation carrying usage and minUsage when below the threshold', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          {
            severity: 'warn',
            patterns: ['@acme/ds'],
            minUsage: 3,
            message: 'Adopt the design system',
          },
        ],
      },
    });

    expect(detectRequiredUsage([usedTimes('@acme/ds', 2)], config)).toEqual([
      {
        ruleId: 'require-usage',
        severity: 'warn',
        patterns: ['@acme/ds'],
        message: 'Adopt the design system',
        usage: 2,
        minUsage: 3,
      },
    ]);
  });

  it('pools usage across every package matching the patterns into one violation', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          {
            severity: 'error',
            patterns: ['@acme/ds', '@acme/ds-*'],
            minUsage: 10,
          },
        ],
      },
    });
    const inventory = [
      usedTimes('@acme/ds', 2),
      usedTimes('@acme/ds-icons', 3),
      usedTimes('@other/ds', 50),
    ];

    const violations = detectRequiredUsage(inventory, config);

    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({ usage: 5, minUsage: 10 });
  });

  it('fails an installed but unused package', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          { severity: 'error', patterns: ['@acme/ds'], minUsage: 1 },
        ],
      },
    });

    expect(
      detectRequiredUsage([declaredOnly('@acme/ds')], config),
    ).toMatchObject([{ usage: 0 }]);
  });

  it('fails with usage 0 when no package matches', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          { severity: 'error', patterns: ['@acme/ds'], minUsage: 1 },
        ],
      },
    });

    expect(detectRequiredUsage([], config)).toMatchObject([{ usage: 0 }]);
  });

  it('passes a used package that is neither declared nor installed', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          { severity: 'error', patterns: ['@acme/ds'], minUsage: 1 },
        ],
      },
    });
    const phantom = createMockInventoryEntry('@acme/ds', {
      declaredIn: [],
      rootVersion: null,
      version: null,
      allVersions: [],
      usageCount: 4,
    });

    expect(detectRequiredUsage([phantom], config)).toEqual([]);
  });

  it('still counts a package matched by packages.ignore', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          { severity: 'error', patterns: ['@acme/ds'], minUsage: 1 },
        ],
      },
    });
    const ignored = createMockInventoryEntry('@acme/ds', {
      ignored: true,
      usageCount: 1,
    });

    expect(detectRequiredUsage([ignored], config)).toEqual([]);
  });

  it('evaluates each entry on its own', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          { severity: 'error', patterns: ['@acme/ds'], minUsage: 1 },
          { severity: 'warn', patterns: ['@acme/charts'], minUsage: 5 },
        ],
      },
    });
    const inventory = [usedTimes('@acme/ds', 1), usedTimes('@acme/charts', 4)];

    expect(detectRequiredUsage(inventory, config)).toMatchObject([
      { patterns: ['@acme/charts'], usage: 4, minUsage: 5 },
    ]);
  });

  it('a require-usage rule authored with severity "off" never runs', () => {
    const config = createConfig({
      rules: {
        'require-usage': [
          { severity: 'off', patterns: ['@acme/ds'], minUsage: 1 },
        ],
      },
    });

    expect(detectRequiredUsage([], config)).toEqual([]);
  });
});

describe('require-usage schema', () => {
  const parse = (minUsage: unknown) =>
    HermexConfigSchema.safeParse({
      rules: {
        'require-usage': { severity: 'error', patterns: ['x'], minUsage },
      },
    }).success;

  it('accepts a positive integer minUsage', () => {
    expect(parse(1)).toBe(true);
  });

  it.each([0, -1, 1.5, '3', undefined])('rejects minUsage %s', (value) => {
    expect(parse(value)).toBe(false);
  });

  it('rejects an unknown field', () => {
    expect(
      HermexConfigSchema.safeParse({
        rules: {
          'require-usage': {
            severity: 'error',
            patterns: ['x'],
            minUsage: 1,
            minFiles: 1,
          },
        },
      }).success,
    ).toBe(false);
  });
});

describe('detectDeprecatedPackages', () => {
  /** A package the registry reported as deprecated. */
  const deprecated = (name: string, notice = 'no longer maintained') =>
    createMockPackage(name, { deprecated: notice });

  it('reports a deprecated package at the info baseline with no rule authored', () => {
    // The baseline is what preserves the long-standing behavior that a
    // deprecated package is always visible once hermex has registry data for
    // it, without it ever affecting the verdict (#107).
    const config = createConfig({});

    expect(
      detectDeprecatedPackages(
        [deprecated('request', 'request has been deprecated')],
        config.rules['no-deprecated-packages'],
      ),
    ).toEqual([
      {
        ruleId: 'no-deprecated-packages',
        severity: 'info',
        patterns: ['**'],
        message: undefined,
        packageName: 'request',
        deprecated: 'request has been deprecated',
      },
    ]);
  });

  it('says nothing about a package the registry did not report as deprecated', () => {
    const config = createConfig({});

    expect(
      detectDeprecatedPackages(
        [createMockPackage('react')],
        config.rules['no-deprecated-packages'],
      ),
    ).toEqual([]);
  });

  it('takes severity and message from the entry that governs the package', () => {
    const config = createConfig({
      rules: {
        'no-deprecated-packages': [
          { severity: 'error', patterns: ['request'], message: 'use undici' },
        ],
      },
    });

    const violations = detectDeprecatedPackages(
      [deprecated('request')],
      config.rules['no-deprecated-packages'],
    );

    expect(violations[0]).toMatchObject({
      severity: 'error',
      message: 'use undici',
      patterns: ['request'],
    });
  });

  it('lets an off entry exempt a package, falling back to the baseline for others', () => {
    // The reason this rule resolves like release-age rather than like
    // no-packages: an 'off' entry has to survive resolution, or the package
    // falls through to the baseline and 'off' silently does nothing.
    const config = createConfig({
      rules: {
        'no-deprecated-packages': [{ severity: 'off', patterns: ['request'] }],
      },
    });

    const violations = detectDeprecatedPackages(
      [deprecated('request'), deprecated('left-pad')],
      config.rules['no-deprecated-packages'],
    );

    expect(violations).toMatchObject([{ packageName: 'left-pad' }]);
  });

  it('honors a glob pattern', () => {
    const config = createConfig({
      rules: {
        'no-deprecated-packages': [
          { severity: 'off', patterns: ['@legacy/*'] },
        ],
      },
    });

    const violations = detectDeprecatedPackages(
      [deprecated('@legacy/widget'), deprecated('moment')],
      config.rules['no-deprecated-packages'],
    );

    expect(violations).toMatchObject([{ packageName: 'moment' }]);
  });

  it('emits exactly one violation per package when several entries match', () => {
    // Last match wins — one entry governs a package, so a package can't be
    // simultaneously error under one entry and off under another.
    const config = createConfig({
      rules: {
        'no-deprecated-packages': [
          { severity: 'error', patterns: ['**'] },
          { severity: 'warn', patterns: ['req*'] },
        ],
      },
    });

    const violations = detectDeprecatedPackages(
      [deprecated('request')],
      config.rules['no-deprecated-packages'],
    );

    expect(violations).toHaveLength(1);
    expect(violations[0].severity).toBe('warn');
  });

  it('carries the publisher notice verbatim', () => {
    const config = createConfig({});

    const violations = detectDeprecatedPackages(
      [deprecated('moment', 'Moment.js is a legacy project')],
      config.rules['no-deprecated-packages'],
    );

    expect(violations[0]).toMatchObject({
      deprecated: 'Moment.js is a legacy project',
    });
  });
});
