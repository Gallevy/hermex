/**
 * Offline npm registry data for the release-age fixtures.
 *
 * Release ages are recorded as **days before "now"**, never as absolute
 * dates. A recorded date would make every flagged package drift: a version
 * published on a fixed date crosses its `thresholds` at some point
 * and the output silently changes, so a diff that was meant to show a code
 * change shows the calendar instead. Expressed relatively, the same
 * package is overdue by the same number of days forever.
 *
 * `registryDocuments` turns these into real registry documents (`time`,
 * `versions`, `dist-tags`). `scripts/output-review.ts` serves them over
 * localhost and the e2e tests answer `fetch` with them, so neither touches
 * the network.
 */

export interface FixtureRelease {
  /** Published this many days before the moment the fixture server starts. */
  daysAgo: number;
  /** Deprecation notice, as npm reports it on a specific version. */
  deprecated?: string;
}

export interface FixtureTimeline {
  /** The version `dist-tags.latest` points at. Must exist in `releases`. */
  latest: string;
  releases: Record<string, FixtureRelease>;
}

/**
 * Keyed by package name. Between them these entries cover every branch of
 * the release-age verdict, against the versions the fixture repos actually
 * have installed (see `fixtures/pnpm-lock.yaml`):
 *
 * - `moment` — overdue, with only an old release to move to. Every candidate, `latest` included,
 *   is past its threshold, so there is no in-window upgrade target and
 *   latest is the target (#26). Also carries a deprecation notice
 *   on the installed version.
 * - `react` — overdue with a real target. The tier is breached by an old
 *   major, but newer majors are still inside the window, so hermex has
 *   something concrete to recommend. The 19.0.x patches make that target
 *   non-trivial (#198): 19.0.1 is the oldest in-window release, but once
 *   installed 19.0.2 is a 40-day-old patch, past the 30-day patch
 *   threshold, so the target is 19.0.2. Under `target: 'latest-patch'` it
 *   is 19.0.3, the newest patch on that line — never 19.1.0.
 * - `react-dom` — not overdue yet. A fresh patch exists inside its
 *   threshold, which is the "coming due in N days" advisory, not a
 *   violation.
 * - `es-toolkit` — also coming due, but under the implicit `['**']`
 *   baseline rather than an authored entry: a second countdown with its own
 *   severity and threshold, so the JSON's `pendingUpgrades` shows both
 *   come from the governing entry (#232). Its age equals the baseline's
 *   45-day minor threshold, so it is due today: still pending, not overdue
 *   and not up to date (#324).
 * - `@hermex/legacy-widget` — overdue, and owned by `repos/version-conflict/`
 *   without ever being imported. Its only reason to exist is #171: a
 *   package with no measured usage is still a release-age target once
 *   `enforceOn` is set, so it must have a timeline or the case reports a
 *   registry miss instead of the advisory row it is there to show.
 */
export const RELEASE_TIMELINES: Record<string, FixtureTimeline> = {
  moment: {
    latest: '2.30.1',
    releases: {
      '2.29.4': {
        daysAgo: 1200,
        deprecated: 'Moment is in maintenance mode — prefer date-fns or dayjs',
      },
      '2.30.1': { daysAgo: 500 },
    },
  },
  react: {
    latest: '19.1.0',
    releases: {
      // Only reachable from `repos/version-conflict/`, where a nested copy
      // resolves this far back — the version whose enforcement `scope`
      // decides (#57).
      '17.0.2': { daysAgo: 1500 },
      '18.3.1': { daysAgo: 700 },
      '19.0.0': { daysAgo: 400 },
      '19.0.1': { daysAgo: 50 },
      '19.0.2': { daysAgo: 40 },
      '19.0.3': { daysAgo: 15 },
      '19.1.0': { daysAgo: 10 },
    },
  },
  'react-dom': {
    latest: '18.3.2',
    releases: {
      '18.3.1': { daysAgo: 700 },
      '18.3.2': { daysAgo: 10 },
    },
  },
  'es-toolkit': {
    latest: '1.40.0',
    releases: {
      '1.39.10': { daysAgo: 120 },
      '1.40.0': { daysAgo: 45 },
    },
  },
  // Only reachable from `repos/version-conflict/`, which declares it and
  // never imports it. Shaped like `react` — a breaching major plus a newer
  // one still inside its window — so the row reads as a normal advisory
  // recommendation rather than "no compliant release available" (#26).
  '@hermex/legacy-widget': {
    latest: '2.1.0',
    releases: {
      '1.0.0': { daysAgo: 900 },
      '2.0.0': { daysAgo: 300 },
      '2.1.0': { daysAgo: 20 },
    },
  },
  // Transitive only, under `@hermex/legacy-widget` in repos/version-conflict,
  // and overdue: an `error` entry fails on it under scope 'tree' and leaves
  // it out of the table under scope 'root', where it can't fail (#219).
  // Every newer release is past its window, and 1.2.0 would leave 2.0.0
  // overdue, so the only target that passes is 2.0.0 (#228).
  '@hermex/widget-runtime': {
    latest: '2.0.0',
    releases: {
      '1.0.0': { daysAgo: 800 },
      '1.2.0': { daysAgo: 200 },
      '2.0.0': { daysAgo: 90 },
    },
  },
};

/**
 * The timelines as npm registry documents, by package name. Every `daysAgo`
 * is counted back from `now`.
 */
export function registryDocuments(now = Date.now()): Record<string, unknown> {
  const isoDaysAgo = (days: number) =>
    new Date(now - days * 24 * 60 * 60 * 1000).toISOString();

  const documents: Record<string, unknown> = {};
  for (const [name, timeline] of Object.entries(RELEASE_TIMELINES)) {
    const time: Record<string, string> = {};
    const versions: Record<string, { deprecated?: string }> = {};
    let oldest = 0;
    for (const [version, release] of Object.entries(timeline.releases)) {
      time[version] = isoDaysAgo(release.daysAgo);
      versions[version] = release.deprecated
        ? { deprecated: release.deprecated }
        : {};
      oldest = Math.max(oldest, release.daysAgo);
    }
    time['created'] = isoDaysAgo(oldest);
    time['modified'] = isoDaysAgo(0);
    documents[name] = {
      name,
      time,
      versions,
      'dist-tags': { latest: timeline.latest },
    };
  }
  return documents;
}
