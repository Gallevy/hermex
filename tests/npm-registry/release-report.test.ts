import { describe, expect, it } from 'vitest';
import { toReleasesReport } from '../../src/npm-registry/release-report';
import { assessPackage } from '../../src/rules/no-outdated-packages';
import {
  createMockCopy,
  createMockRelease,
  createMockReleases,
} from '../helpers/mock-reports';

const releases = createMockReleases({
  resolved: [
    createMockCopy('1.0.0', [
      createMockRelease('2.0.0', 400, 'major'),
      createMockRelease('1.1.0', 300, 'minor'),
      createMockRelease('1.0.1', 200, 'patch'),
      createMockRelease('1.2.0', 100, 'minor'),
      createMockRelease('3.0.0', 5, 'major'),
      createMockRelease('3.0.1', 5, 'major'),
    ]),
    createMockCopy('0.9.0', [], false),
  ],
  latestVersion: '3.0.1',
  latestReleasedDaysAgo: 5,
});

describe('toReleasesReport (#216)', () => {
  it('summarizes each bump tier by count, oldest and newest', () => {
    const report = toReleasesReport(releases, 'summary');

    expect(report.resolved[0]).toEqual({
      version: '1.0.0',
      isRoot: true,
      tiers: {
        patch: {
          count: 1,
          oldest: { version: '1.0.1', releasedDaysAgo: 200 },
          newest: { version: '1.0.1', releasedDaysAgo: 200 },
        },
        minor: {
          count: 2,
          oldest: { version: '1.1.0', releasedDaysAgo: 300 },
          newest: { version: '1.2.0', releasedDaysAgo: 100 },
        },
        major: {
          count: 3,
          oldest: { version: '2.0.0', releasedDaysAgo: 400 },
          newest: { version: '3.0.1', releasedDaysAgo: 5 },
        },
      },
    });
    expect(report.latestVersion).toBe('3.0.1');
    expect(report.latestReleasedDaysAgo).toBe(5);
  });

  it('leaves out tiers with nothing newer, and keeps copies with none', () => {
    const report = toReleasesReport(releases, 'summary');
    expect(report.resolved[1]).toEqual({
      version: '0.9.0',
      isRoot: false,
      tiers: {},
    });
  });

  it("adds the full newer list only under 'full'", () => {
    expect(
      toReleasesReport(releases, 'summary').resolved[0],
    ).not.toHaveProperty('newer');
    expect(toReleasesReport(releases, 'full').resolved[0]?.newer).toEqual(
      releases.resolved[0]?.newer,
    );
  });

  // The summary has to stay enough for a consumer to re-apply thresholds:
  // a tier breaches when its oldest release is past the threshold, and the
  // version named is its newest.
  it('names the same breach as assessPackage from the summary alone', () => {
    const thresholds = { patch: 150, minor: 250, major: false as const };
    const assessment = assessPackage(releases, { thresholds, scope: 'root' });
    const { tiers } = toReleasesReport(releases, 'summary').resolved[0]!;

    const breached = (['patch', 'minor'] as const).filter(
      (bump) => tiers[bump]!.oldest.releasedDaysAgo > thresholds[bump],
    );
    expect(breached).toHaveLength(2);
    expect([...breached].sort()).toEqual(
      assessment.breaches.map((b) => b.semverBump).sort(),
    );
    expect(assessment.breaches.map((b) => b.version).sort()).toEqual(
      breached.map((bump) => tiers[bump]!.newest.version).sort(),
    );
  });
});
