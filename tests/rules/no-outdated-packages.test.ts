import { describe, expect, it } from 'vitest';
import {
  assessOutdatedPackages,
  assessPackage,
  evaluateOutdatedPackages,
  registryConnection,
} from '../../src/rules/no-outdated-packages';
import type { ResolvedReleaseAgeRuleConfig } from '../../src/config/types';
import type { PackageReleases, SemverBump } from '../../src/npm-registry/types';
import {
  createMockCopy,
  createMockPackage,
  createMockRelease,
  createMockReleases,
} from '../helpers/mock-reports';

const THRESHOLDS = { patch: 30, minor: 45, major: 60 };
const ROOT = { thresholds: THRESHOLDS, scope: 'root' as const };
const TREE = { thresholds: THRESHOLDS, scope: 'tree' as const };

function rule(
  severity: ResolvedReleaseAgeRuleConfig['severity'],
  patterns: string[] = ['**'],
  scope: 'root' | 'tree' = 'root',
): ResolvedReleaseAgeRuleConfig {
  return {
    severity,
    patterns,
    thresholds: THRESHOLDS,
    scope,
    target: 'oldest',
  };
}

/** One root copy at 1.0.0 with a single newer release. */
function withNewer(
  version: string,
  daysAgo: number,
  bump: SemverBump = 'major',
): PackageReleases {
  return createMockReleases({
    resolved: [
      createMockCopy('1.0.0', [createMockRelease(version, daysAgo, bump)]),
    ],
  });
}

describe('registryConnection', () => {
  it('passes through the connection fields', () => {
    expect(
      registryConnection({
        url: 'https://npm.example',
        authToken: 'tok',
        cacheTtlMs: 1000,
        cacheDisabled: true,
        concurrency: 16,
      }),
    ).toEqual({
      url: 'https://npm.example',
      authToken: 'tok',
      cacheTtlMs: 1000,
      cacheDisabled: true,
      concurrency: 16,
    });
  });

  it('leaves the optional fields undefined when the block omits them', () => {
    expect(registryConnection({ cacheDisabled: false })).toEqual({
      authToken: undefined,
      cacheTtlMs: undefined,
      cacheDisabled: false,
    });
  });
});

describe('assessPackage — tiers', () => {
  it('reports nothing overdue when every newer release is inside its window', () => {
    const assessment = assessPackage(withNewer('2.0.0', 10), ROOT);
    expect(assessment.overdueTier).toBeNull();
    expect(assessment.daysOverdue).toBe(0);
  });

  it('reports the major tier overdue past its threshold', () => {
    const assessment = assessPackage(withNewer('2.0.0', 100), ROOT);
    expect(assessment.overdueTier).toBe('major');
    expect(assessment.daysOverdue).toBe(40);
  });

  // `OverdueTier` has no 'patch' member: the tier names how far the upgrade
  // moves you, and patch and minor are the same answer to "is this breaking".
  it('reports a breached patch tier as minor', () => {
    const assessment = assessPackage(withNewer('1.0.1', 100, 'patch'), ROOT);
    expect(assessment.overdueTier).toBe('minor');
    expect(assessment.daysOverdue).toBe(70);
  });

  it('lets a major tier outrank a breached minor one', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [
          createMockRelease('1.1.0', 100, 'minor'),
          createMockRelease('2.0.0', 200, 'major'),
        ]),
      ],
    });
    expect(assessPackage(releases, ROOT).overdueTier).toBe('major');
  });

  // A tier's breach is measured from its OLDEST waiting release, while the
  // version named is its newest — how long it has gone unclaimed, not how
  // old the thing you would adopt is (#24).
  it('measures days overdue from the oldest release in the tier', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [
          createMockRelease('2.0.0', 400, 'major'),
          createMockRelease('2.5.0', 5, 'major'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    expect(assessment.daysOverdue).toBe(340);
    expect(assessment.target?.version).toBe('2.5.0');
  });
});

describe('assessPackage — target', () => {
  // The oldest still-in-window release: the most battle-tested thing you
  // could adopt and still be compliant (#21).
  it('recommends the oldest release still inside its window', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [
          createMockRelease('2.0.0', 400, 'major'),
          createMockRelease('2.4.0', 50, 'major'),
          createMockRelease('2.5.0', 5, 'major'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    expect(assessment.target).toMatchObject({
      version: '2.4.0',
      semverBump: 'major',
    });
  });

  // Being on the newest release is always compliant (#26), so a release past
  // its own window is still a target that clears the breach (#228).
  it('recommends a release past its window when it is the only way to comply', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [
          createMockRelease('2.0.0', 400, 'major'),
          createMockRelease('2.5.0', 100, 'major'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    expect(assessment.target).toMatchObject({
      version: '2.5.0',
      semverBump: 'major',
    });
  });

  // The overdue minor would leave 2.0.0 overdue, so installing it would
  // still fail the next run.
  it('skips an overdue tier whose newest release would not clear the breach (#228)', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [
          createMockRelease('1.5.0', 200, 'minor'),
          createMockRelease('2.0.0', 90, 'major'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    expect(assessment.target).toMatchObject({
      version: '2.0.0',
      semverBump: 'major',
    });
  });

  it('never recommends a tier whose threshold is off (#228)', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [
          createMockRelease('2.0.0', 300, 'major'),
          createMockRelease('1.5.0', 200, 'minor'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, {
      thresholds: { ...THRESHOLDS, major: false },
      scope: 'root',
    });
    expect(assessment.target).toMatchObject({ version: '1.5.0' });
  });

  // The compliant target may live in a tier that never breached at all.
  it('crosses tiers to find a compliant target (#57)', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('0.3.30', [
          createMockRelease('0.5.7', 200, 'minor'),
          createMockRelease('1.0.0', 50, 'major'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    expect(assessment.target).toMatchObject({
      version: '1.0.0',
      semverBump: 'major',
    });
  });

  // In window relative to the installed 1.0.0 is not enough: once 2.4.0 is
  // installed, 2.4.1 is a 40-day patch and 2.5.0 a 48-day minor, both past
  // their thresholds. 2.5.0 is the oldest target that passes the next run.
  it('skips an in-window target that would breach once installed (#198)', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [
          createMockRelease('2.0.0', 400, 'major'),
          createMockRelease('2.4.0', 50, 'major'),
          createMockRelease('2.5.0', 48, 'major'),
          createMockRelease('2.4.1', 40, 'major'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    expect(assessment.target).toMatchObject({ version: '2.5.0' });
  });

  // The same check inside one minor line: with a patch threshold, an old
  // patch is itself overdue against the later patches in its line.
  it('skips an old patch that later patches in its line already outdate (#198)', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('4.3.7', [
          createMockRelease('4.4.0', 67, 'minor'),
          createMockRelease('4.4.2', 44, 'minor'),
          createMockRelease('4.4.3', 35, 'minor'),
          createMockRelease('4.4.4', 10, 'minor'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    // 4.4.2 would face a 35-day 4.4.3 (patch: 30); 4.4.3 faces only 10 days.
    expect(assessment.target).toMatchObject({ version: '4.4.3' });
  });

  // 2.4.0 is in its window, but installing it leaves 3.0.0 overdue.
  it('goes past the window when no in-window target would clear the breach (#228)', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [
          createMockRelease('2.0.0', 400, 'major'),
          createMockRelease('2.4.0', 50, 'major'),
          createMockRelease('3.0.0', 100, 'major'),
        ]),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    expect(assessment.target).toMatchObject({ version: '3.0.0' });
  });

  describe("target: 'latest-patch' (#198)", () => {
    // The issue's example: oldest-compliant lands on 4.4.2 while 4.4.12 sits
    // on the same line with ten more patches of fixes.
    const lineWithPatches = () =>
      createMockReleases({
        resolved: [
          createMockCopy('4.3.7', [
            createMockRelease('4.4.0', 67, 'minor'),
            createMockRelease('4.4.1', 61, 'minor'),
            createMockRelease('4.4.2', 57, 'minor'),
            createMockRelease('4.4.3', 40, 'minor'),
            createMockRelease('4.4.12', 0, 'minor'),
          ]),
        ],
      });
    const thresholds = { patch: false as const, minor: 60, major: 60 };

    it('defaults to the oldest compliant release', () => {
      const assessment = assessPackage(lineWithPatches(), {
        thresholds,
        scope: 'root',
      });
      expect(assessment.target).toMatchObject({ version: '4.4.2' });
    });

    it('takes the newest patch on the oldest compliant line', () => {
      const assessment = assessPackage(lineWithPatches(), {
        thresholds,
        scope: 'root',
        target: 'latest-patch',
      });
      expect(assessment.target).toMatchObject({
        version: '4.4.12',
        semverBump: 'minor',
        releasedDaysAgo: 0,
      });
    });

    // A newer minor line exists but is not needed to comply: the strategy
    // stays on the conservative line instead of jumping to it.
    it('never moves to a newer line than oldest would', () => {
      const releases = createMockReleases({
        resolved: [
          createMockCopy('4.3.7', [
            createMockRelease('4.4.0', 67, 'minor'),
            createMockRelease('4.4.2', 40, 'minor'),
            createMockRelease('4.4.5', 20, 'minor'),
            createMockRelease('4.5.0', 10, 'minor'),
          ]),
        ],
      });
      const assessment = assessPackage(releases, {
        ...ROOT,
        target: 'latest-patch',
      });
      expect(assessment.target).toMatchObject({ version: '4.4.5' });
    });

    it('applies to a target past its window too (#228)', () => {
      const releases = createMockReleases({
        resolved: [
          createMockCopy('1.0.0', [
            createMockRelease('1.5.0', 200, 'minor'),
            createMockRelease('2.0.0', 90, 'major'),
            createMockRelease('2.0.3', 80, 'major'),
          ]),
        ],
      });
      const policy = { thresholds, scope: 'root' as const };
      expect(assessPackage(releases, policy).target).toMatchObject({
        version: '2.0.0',
      });
      expect(
        assessPackage(releases, { ...policy, target: 'latest-patch' }).target,
      ).toMatchObject({ version: '2.0.3' });
    });
  });

  it('surfaces a coming-due upgrade only while nothing has breached', () => {
    const pending = assessPackage(withNewer('1.0.1', 20, 'patch'), ROOT);
    expect(pending.overdueTier).toBeNull();
    expect(pending.pendingUpgrade).toMatchObject({
      version: '1.0.1',
      daysRemaining: 10,
    });

    const breached = assessPackage(withNewer('2.0.0', 100), ROOT);
    expect(breached.pendingUpgrade).toBeUndefined();
  });
});

// Scope is applied here and nowhere upstream: the facts list every copy
// neutrally, so the same payload serves both settings (#57, #189).
describe('assessPackage — scope', () => {
  const rootCompliantNestedOverdue = createMockReleases({
    resolved: [
      createMockCopy('2.0.0', [createMockRelease('2.1.0', 5, 'minor')], true),
      createMockCopy(
        '1.0.0',
        [createMockRelease('2.0.0', 400, 'major')],
        false,
      ),
    ],
  });

  it('root: judges only the root copy, and files the nested breach as advisory', () => {
    const assessment = assessPackage(rootCompliantNestedOverdue, ROOT);
    expect(assessment.measuredVersion).toBe('2.0.0');
    expect(assessment.overdueTier).toBeNull();
    expect(assessment.advisoryBreaches).toEqual([
      { version: '1.0.0', tier: 'major' },
    ]);
  });

  it('tree: judges every copy, so the nested breach governs and nothing is advisory', () => {
    const assessment = assessPackage(rootCompliantNestedOverdue, TREE);
    expect(assessment.measuredVersion).toBe('1.0.0');
    expect(assessment.overdueTier).toBe('major');
    expect(assessment.advisoryBreaches).toEqual([]);
  });

  // The identical facts produce both answers above — which is the property
  // that lets `packages[]` stay policy-free.
  it('reads the same facts for both scopes', () => {
    expect(assessPackage(rootCompliantNestedOverdue, ROOT)).not.toEqual(
      assessPackage(rootCompliantNestedOverdue, TREE),
    );
  });

  // `scope: 'root'` on a package that is not a direct dependency has no
  // enforced baseline at all — it can never be mandatory (#62).
  it('root: a transitive-only package is never overdue, only advisory', () => {
    const releases = createMockReleases({
      resolved: [
        createMockCopy('1.0.0', [createMockRelease('2.0.0', 400)], false),
      ],
    });
    const assessment = assessPackage(releases, ROOT);
    expect(assessment.overdueTier).toBeNull();
    expect(assessment.advisoryBreaches).toEqual([
      { version: '1.0.0', tier: 'major' },
    ]);
  });
});

describe('evaluateOutdatedPackages', () => {
  const overdue = () =>
    createMockPackage('acme', {
      version: '1.0.0',
      releases: withNewer('2.0.0', 100),
    });

  it('emits nothing when the rule is not configured for the repo', () => {
    expect(evaluateOutdatedPackages([overdue()], [])).toEqual([]);
  });

  it('emits nothing for a package the registry never answered for', () => {
    const pkg = createMockPackage('acme', { version: '1.0.0' });
    expect(evaluateOutdatedPackages([pkg], [rule('error')])).toEqual([]);
  });

  it('emits nothing for a package with no breached tier', () => {
    const pkg = createMockPackage('acme', {
      version: '1.0.0',
      releases: withNewer('2.0.0', 10),
    });
    expect(evaluateOutdatedPackages([pkg], [rule('error')])).toEqual([]);
  });

  it('carries the verdict, measured version, days overdue and scope', () => {
    const violations = evaluateOutdatedPackages(
      [overdue()],
      [rule('error', ['**'], 'tree')],
    );

    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({
      ruleId: 'no-outdated-packages',
      severity: 'error',
      packageName: 'acme',
      measuredVersion: '1.0.0',
      overdueTier: 'major',
      daysOverdue: 40,
      scope: 'tree',
    });
  });

  // The JSON no longer lists every release (#216), so the violation carries
  // the recommendation a reader acts on.
  it('carries an upgrade target that clears the breach, inside its window or past it', () => {
    const inside = createMockPackage('acme', {
      version: '1.0.0',
      releases: createMockReleases({
        resolved: [
          createMockCopy('1.0.0', [
            createMockRelease('1.1.0', 100, 'minor'),
            createMockRelease('1.2.0', 10, 'minor'),
          ]),
        ],
      }),
    });
    const [insideViolation] = evaluateOutdatedPackages(
      [inside],
      [rule('error')],
    );
    expect(insideViolation).toMatchObject({
      target: { version: '1.2.0', semverBump: 'minor', releasedDaysAgo: 10 },
    });

    const [pastViolation] = evaluateOutdatedPackages(
      [overdue()],
      [rule('error')],
    );
    expect(pastViolation).toMatchObject({
      target: { version: '2.0.0', semverBump: 'major', releasedDaysAgo: 100 },
    });
  });

  // Severity comes from the governing entry, never from the facts. An 'off'
  // entry still leaves full release facts on the package for the table.
  it('stays silent for an off-severity entry while the facts survive', () => {
    const pkg = overdue();
    expect(evaluateOutdatedPackages([pkg], [rule('off')])).toEqual([]);
    expect(pkg.releases?.resolved[0].newer).toHaveLength(1);
  });

  it.each(['error', 'warn', 'info'] as const)(
    'passes through %s severity from the governing entry',
    (severity) => {
      const violations = evaluateOutdatedPackages(
        [overdue()],
        [rule(severity)],
      );
      expect(violations[0].severity).toBe(severity);
    },
  );

  // Last match wins, the same ordering `resolveReleaseAgeRule` applies
  // everywhere else — a later entry governs the packages it names.
  it('lets a later entry govern a package the baseline also matches', () => {
    const packages = [
      createMockPackage('@acme/ui', {
        version: '1.0.0',
        releases: withNewer('2.0.0', 100),
      }),
      createMockPackage('lodash', {
        version: '1.0.0',
        releases: withNewer('2.0.0', 100),
      }),
    ];
    const violations = evaluateOutdatedPackages(packages, [
      rule('warn', ['**']),
      rule('error', ['@acme/*']),
    ]);

    const byName = (name: string) =>
      violations.find((v) => 'packageName' in v && v.packageName === name);
    expect(byName('@acme/ui')?.severity).toBe('error');
    expect(byName('lodash')?.severity).toBe('warn');
  });
});

describe('assessOutdatedPackages — pending upgrades (#232)', () => {
  const comingDue = (name: string, daysAgo: number) =>
    createMockPackage(name, {
      version: '1.0.0',
      releases: withNewer('1.1.0', daysAgo, 'minor'),
    });

  it('lists a package coming due with the countdown the table prints', () => {
    const { violations, pendingUpgrades } = assessOutdatedPackages(
      [comingDue('acme', 40)],
      [rule('error')],
    );
    expect(violations).toEqual([]);
    expect(pendingUpgrades).toEqual([
      {
        packageName: 'acme',
        severity: 'error',
        measuredVersion: '1.0.0',
        version: '1.1.0',
        semverBump: 'minor',
        thresholdDays: 45,
        daysRemaining: 5,
      },
    ]);
  });

  // The use case from #232: one package, two entries, two countdowns. The
  // facts alone can't tell them apart.
  it('takes the threshold and severity from the governing entry', () => {
    const looser: ResolvedReleaseAgeRuleConfig = {
      ...rule('warn', ['@acme/*']),
      thresholds: { patch: false, minor: 60, major: 60 },
    };
    const [entry] = assessOutdatedPackages(
      [comingDue('@acme/ui', 40)],
      [rule('error'), looser],
    ).pendingUpgrades;
    expect(entry).toMatchObject({
      severity: 'warn',
      thresholdDays: 60,
      daysRemaining: 20,
    });
  });

  it('leaves out overdue packages, which are violations instead', () => {
    const overdue = createMockPackage('acme', {
      version: '1.0.0',
      releases: withNewer('2.0.0', 100),
    });
    const result = assessOutdatedPackages([overdue], [rule('error')]);
    expect(result.violations).toHaveLength(1);
    expect(result.pendingUpgrades).toEqual([]);
  });

  it('leaves out off entries and an unconfigured rule', () => {
    const pkg = comingDue('acme', 40);
    expect(
      assessOutdatedPackages([pkg], [rule('off')]).pendingUpgrades,
    ).toEqual([]);
    expect(assessOutdatedPackages([pkg], []).pendingUpgrades).toEqual([]);
  });

  it('sorts soonest first, then by name', () => {
    const names = assessOutdatedPackages(
      [comingDue('zod', 40), comingDue('b', 10), comingDue('a', 10)],
      [rule('warn')],
    ).pendingUpgrades.map((p) => p.packageName);
    expect(names).toEqual(['zod', 'a', 'b']);
  });
});
