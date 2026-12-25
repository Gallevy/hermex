import { describe, expect, it } from 'vitest';
import {
  renderComparison,
  renderMarkdown,
  renderVersion,
  type BenchmarkArtifact,
} from '../../scripts/benchmark-report.ts';

function artifact(
  label: string,
  wallSeconds: number,
  jsonBytes: number,
  overrides: Partial<BenchmarkArtifact> = {},
): BenchmarkArtifact {
  return {
    date: '2026-12-25T10:00:00.000Z',
    node: 'v26.0.0',
    machine: {
      platform: 'linux-x64',
      cpuModel: 'CPU A',
      cpus: 4,
      memoryGb: 16,
    },
    generatorSha256: 'a'.repeat(64),
    install: {
      label,
      version: label.split('+')[0],
      major: 3,
      tarballBytes: 100_000,
      unpackedBytes: 400_000,
      nodeModulesBytes: 20_000_000,
      packageCount: 50,
      topPackages: [{ name: 'zod', bytes: 6_000_000 }],
      installSeconds: 1,
      startupMs: [200, 210, 220],
    },
    repos: [
      {
        id: 'large',
        name: 'acme/shop',
        url: 'https://github.com/acme/shop.git',
        sha: '0123456789abcdef',
        files: 9000,
      },
    ],
    results: [
      {
        repo: 'large',
        scenario: 'default',
        format: 'json',
        cache: 'none',
        samples: [
          { wallSeconds, peakRssMb: 500, exitCode: 0, stdoutBytes: jsonBytes },
        ],
        cacheBytes: 0,
        cacheFiles: 0,
        json: {
          prettyBytes: jsonBytes,
          minifiedBytes: jsonBytes,
          gzipBytes: jsonBytes,
          packages: 1,
          topLevelBytes: {},
        },
      },
    ],
    ...overrides,
  };
}

const old = artifact('2.11.1', 16, 100_000);

function section(html: string, id: string): string {
  const start = html.indexOf(`<details id="${id}">`);
  return html.slice(start, html.indexOf('</details>', start));
}

describe('comparing two benchmark artifacts', () => {
  it('puts the two versions side by side, one row per measurement', () => {
    expect(
      renderMarkdown(old, artifact('3.0.0-beta.3+abc1234', 2, 100_000)),
    ).toContain(
      [
        '| No config, no registry calls | 2.11.1 | 3.0.0-beta.3+abc1234 | Change |',
        '| --- | ---: | ---: | ---: |',
        '| Large | 16.0 s | 2.00 s | −88% |',
      ].join('\n'),
    );
  });

  it('marks a slower version as worse and noise as the same', () => {
    const slower = renderComparison(old, artifact('3.0.0', 32, 1));
    expect(section(slower, 'time')).toContain(
      '<span class="badge worse">+100%</span>',
    );
    const noise = renderComparison(old, artifact('3.0.0', 16.5, 1));
    expect(section(noise, 'time')).toContain(
      '<span class="badge same">same</span>',
    );
  });

  it('calls overlapping runs the same, however far apart the medians are', () => {
    const before = artifact('3.0.0-beta.3', 16, 1);
    const after = artifact('3.0.0', 16, 1);
    before.install.startupMs = [180, 185, 195];
    after.install.startupMs = [190, 215, 220];
    expect(section(renderComparison(before, after), 'startup')).toContain(
      '<span class="badge same">same</span>',
    );
  });

  it('colors a change in output size, but leaves it out of the summary', () => {
    const html = renderComparison(old, artifact('3.0.0', 16, 300_000));
    expect(section(html, 'json')).toContain(
      '<span class="badge worse">+200%</span>',
    );
    expect(section(html, 'json')).toContain('1 higher');
    expect(html).toMatch(/<p class="pick">.*<\/b> \d+ same\. /);
  });

  it('leads with an overview and keeps every section collapsed', () => {
    const html = renderComparison(old, artifact('3.0.0', 32, 1));
    const overview = html.slice(0, html.indexOf('<details'));
    expect(overview).toContain('Scan time, no config');
    expect(overview).toContain('Biggest regressions');
    expect(html).not.toMatch(/<details[^>]* open/);
  });

  it('says when a slower first run looked up more packages', () => {
    const firstRun = (label: string, wallSeconds: number, lookups: number) => {
      const a = artifact(label, 1, 1);
      const run = { ...a.results[0], scenario: 'release-age' as const };
      const samples = [{ ...run.samples[0], wallSeconds }];
      a.results.push(
        { ...run, cache: 'cold', samples },
        { ...run, cache: 'warm', cacheFiles: lookups },
      );
      return a;
    };
    expect(
      renderComparison(firstRun('2.11.1', 1, 7), firstRun('3.0.0', 2, 100)),
    ).toContain('first run, looks up 100 packages instead of 7');
  });

  it('does not judge times from different machines', () => {
    const html = renderComparison(
      old,
      artifact('3.0.0', 2, 1, {
        machine: { ...old.machine, cpuModel: 'CPU B' },
      }),
    );
    expect(html).toContain('measured on different machines');
    expect(section(html, 'time')).toContain(
      '<span class="badge changed">−88%</span>',
    );
  });

  it('judges nothing when the benchmark script changed', () => {
    const html = renderComparison(
      old,
      artifact('3.0.0', 2, 1, { generatorSha256: 'b'.repeat(64) }),
    );
    expect(html).toContain('The benchmark script changed');
    expect(html).not.toMatch(/class="badge (better|worse)"/);
  });
});

describe('the page of one version', () => {
  it('shows its numbers and where they came from', () => {
    const html = renderVersion(old);
    expect(html).toContain('16.0 s');
    expect(html).toContain('CPU A, 4 CPUs');
    expect(html).toContain(old.generatorSha256);
  });
});
