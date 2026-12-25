/**
 * Renders the artifacts that scripts/benchmark.ts writes, one per hermex
 * version. `renderVersion` shows a single artifact. `renderComparison` and
 * `renderMarkdown` take two and show the second against the first, so an older
 * version is measured once and compared from its stored artifact after that.
 *
 * scripts/benchmark-site.ts also inlines this file into the comparison page,
 * where it runs in the browser. Keep it free of runtime imports.
 */

// ── The artifact: versions/<label>/results.json ──────────────────────────────

export type RepoId = 'small' | 'medium' | 'large';
export type ScenarioId = 'default' | 'release-age' | 'release-age-all';
export type CacheState = 'none' | 'cold' | 'warm';

export interface Install {
  /** The version, plus `+<commit>` for the local checkout. */
  label: string;
  version: string;
  major: number;
  tarballBytes: number;
  unpackedBytes: number;
  nodeModulesBytes: number;
  packageCount: number;
  /** Top-level `node_modules` entries by size, largest first. */
  topPackages: Array<{ name: string; bytes: number }>;
  /** Kept in results.json only: too noisy to compare (network, pnpm's own caches). */
  installSeconds: number;
  /** One entry per `hermex --version` run. */
  startupMs: number[];
}

export interface Sample {
  wallSeconds: number;
  peakRssMb: number;
  exitCode: number;
  stdoutBytes: number;
}

export interface Measurement {
  repo: RepoId;
  scenario: ScenarioId;
  format: 'json' | 'human';
  cache: CacheState;
  samples: Sample[];
  cacheBytes: number;
  cacheFiles: number;
  /** JSON runs only. */
  json?: {
    prettyBytes: number;
    minifiedBytes: number;
    gzipBytes: number;
    packages: number;
    topLevelBytes: Record<string, number>;
  };
}

export interface Machine {
  platform: string;
  cpuModel: string;
  cpus: number;
  memoryGb: number;
}

export interface BenchmarkArtifact {
  /** ISO timestamp of the run. */
  date: string;
  node: string;
  machine: Machine;
  /**
   * SHA-256 of scripts/benchmark.ts, which holds everything that decides what
   * is measured and how: scenarios, configs, pinned repos and run counts.
   */
  generatorSha256: string;
  install: Install;
  repos: Array<{
    id: RepoId;
    name: string;
    url: string;
    sha: string;
    files: number;
  }>;
  results: Measurement[];
}

// ── Can two artifacts be compared? ───────────────────────────────────────────

export interface Comparability {
  /** Why the two artifacts were not produced under the same conditions. */
  reasons: string[];
  /** Same machine and Node version, so a time difference is hermex's own. */
  times: boolean;
  /** Same generator, so a row means the same thing in both artifacts. */
  rows: boolean;
}

export const describeMachine = (a: BenchmarkArtifact): string =>
  `${a.machine.cpuModel}, ${a.machine.cpus} CPUs, ${a.machine.memoryGb} GB RAM, ${a.machine.platform}, Node ${a.node}`;

export function comparability(
  from: BenchmarkArtifact,
  to: BenchmarkArtifact,
): Comparability {
  const times = describeMachine(from) === describeMachine(to);
  const rows = from.generatorSha256 === to.generatorSha256;
  return {
    times,
    rows,
    reasons: [
      ...(times
        ? []
        : [
            'The two versions were measured on different machines, so differences in time are not marked as better or worse.',
          ]),
      ...(rows
        ? []
        : [
            'The benchmark script changed between the two runs, so no difference is marked as better or worse. Measure both versions again to compare them.',
          ]),
    ],
  };
}

// ── Rows: one measurement, one value per version ─────────────────────────────

interface Value {
  amount: number;
  /** The runs behind a median or a maximum. */
  samples?: number[];
  /** Shown on hover. */
  detail?: string;
}

interface Row {
  label: string;
  /** One per artifact; `undefined` where it has no such measurement. */
  values: Array<Value | undefined>;
}

interface Group {
  title: string;
  rows: Row[];
}

interface Section {
  id: string;
  title: string;
  note: string;
  format: (amount: number) => string;
  /** Relative change that still counts as noise. */
  tolerance: number;
  /**
   * Whether the summary counts it. False where a higher number can be intended,
   * for example more registry lookups because more packages are checked.
   */
  inSummary: boolean;
  /** Depends on how fast the machine is. */
  isTime?: boolean;
  /** Rows are repos, rather than named measurements. */
  byRepo?: boolean;
  groups: Group[];
}

const count = (n: number): string => n.toLocaleString('en-US');
const seconds = (s: number): string =>
  s < 10 ? `${s.toFixed(2)} s` : `${s.toFixed(1)} s`;
const bytes = (b: number): string => {
  if (b < 1e6) return `${Math.round(b / 1e3)} KB`;
  return b < 1e8
    ? `${(b / 1e6).toFixed(1)} MB`
    : `${count(Math.round(b / 1e6))} MB`;
};
const milliseconds = (ms: number): string => `${Math.round(ms)} ms`;
const megabytes = (n: number): string => `${count(Math.round(n))} MB`;

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

function spread(xs: number[], format: (n: number) => string): string {
  return xs.length === 1
    ? '1 run'
    : `${xs.length} runs, ${format(Math.min(...xs))} to ${format(Math.max(...xs))}`;
}

const STEPS: Array<{
  scenario: ScenarioId;
  cache: CacheState;
  title: string;
}> = [
  { scenario: 'default', cache: 'none', title: 'No config, no registry calls' },
  {
    scenario: 'release-age',
    cache: 'cold',
    title: 'Release age, typical config, first run',
  },
  {
    scenario: 'release-age',
    cache: 'warm',
    title: 'Release age, typical config, repeat run',
  },
  {
    scenario: 'release-age-all',
    cache: 'cold',
    title: 'Release age, enforced on every package, first run',
  },
  {
    scenario: 'release-age-all',
    cache: 'warm',
    title: 'Release age, enforced on every package, repeat run',
  },
];

const capitalize = (s: string): string => s[0].toUpperCase() + s.slice(1);

function buildSections(artifacts: BenchmarkArtifact[]): Section[] {
  const repoIds = (['small', 'medium', 'large'] as const).filter((id) =>
    artifacts.some((a) => a.repos.some((r) => r.id === id)),
  );
  /** One group per step and one row per repo, without the steps not measured. */
  const groups = (
    steps: typeof STEPS,
    format: Measurement['format'],
    pick: (m: Measurement) => Value,
    title = (step: (typeof STEPS)[number]) => step.title,
  ): Group[] =>
    steps
      .map((step) => ({
        title: title(step),
        rows: repoIds
          .map((repo) => ({
            label: capitalize(repo),
            values: artifacts.map((artifact) => {
              const m = artifact.results.find(
                (r) =>
                  r.repo === repo &&
                  r.scenario === step.scenario &&
                  r.cache === step.cache &&
                  r.format === format,
              );
              return m && pick(m);
            }),
          }))
          .filter((row) => row.values.some((v) => v !== undefined)),
      }))
      .filter((group) => group.rows.length > 0);

  // Cache contents and output are the same on a first and a repeat run.
  const onePerScenario = STEPS.filter((s) => s.cache !== 'cold');
  const withRegistry = onePerScenario.filter((s) => s.cache === 'warm');
  const scenarioTitle = (step: (typeof STEPS)[number]) =>
    step.title.replace(', repeat run', '');

  const installRow = (label: string, pick: (i: Install) => number): Row => ({
    label,
    values: artifacts.map((a) => ({ amount: pick(a.install) })),
  });

  const sections: Section[] = [
    {
      id: 'time',
      title: 'Time',
      note: 'Median wall time of hermex scan with JSON output. First runs fetch from the npm registry, so they vary with the network and take longer when a version looks up more packages.',
      format: seconds,
      tolerance: 0.1,
      inSummary: true,
      byRepo: true,
      isTime: true,
      groups: groups(STEPS, 'json', (m) => {
        const wall = m.samples.map((s) => s.wallSeconds);
        return {
          amount: median(wall),
          samples: wall,
          detail: spread(wall, seconds),
        };
      }),
    },
    {
      id: 'memory',
      title: 'Peak memory',
      note: 'Highest resident memory of any run.',
      format: megabytes,
      tolerance: 0.1,
      inSummary: true,
      byRepo: true,
      groups: groups(STEPS, 'json', (m) => {
        const rss = m.samples.map((s) => s.peakRssMb);
        return {
          amount: Math.max(...rss),
          samples: rss,
          detail: spread(rss, megabytes),
        };
      }),
    },
    {
      id: 'install',
      title: 'Install size',
      note: 'What a user downloads and keeps on disk.',
      format: bytes,
      tolerance: 0.02,
      inSummary: true,
      groups: [
        {
          title: 'On disk',
          rows: [
            installRow('Tarball', (i) => i.tarballBytes),
            installRow('hermex unpacked', (i) => i.unpackedBytes),
            installRow('node_modules', (i) => i.nodeModulesBytes),
          ],
        },
      ],
    },
    {
      id: 'startup',
      title: 'Startup',
      note: 'Median time of hermex --version.',
      format: milliseconds,
      tolerance: 0.1,
      inSummary: true,
      isTime: true,
      groups: [
        {
          title: 'Before any work',
          rows: [
            {
              label: 'hermex --version',
              values: artifacts.map(({ install }) => ({
                amount: median(install.startupMs),
                samples: install.startupMs,
                detail: spread(install.startupMs, milliseconds),
              })),
            },
          ],
        },
      ],
    },
    {
      id: 'cache',
      title: 'Registry cache on disk',
      note: 'Size of ~/.hermex/cache after a run.',
      format: bytes,
      tolerance: 0.02,
      inSummary: true,
      byRepo: true,
      groups: groups(
        withRegistry,
        'json',
        (m) => ({ amount: m.cacheBytes }),
        scenarioTitle,
      ),
    },
    {
      id: 'lookups',
      title: 'Packages looked up',
      note: 'Registry requests on a first run. Not counted in the summary, because more lookups can mean that more packages are checked.',
      format: count,
      tolerance: 0,
      inSummary: false,
      byRepo: true,
      // One cache file per package fetched from the registry.
      groups: groups(
        withRegistry,
        'json',
        (m) => ({ amount: m.cacheFiles }),
        scenarioTitle,
      ),
    },
    {
      id: 'json',
      title: 'JSON output',
      note: 'Uncompressed. Not counted in the summary, because more output can mean that more is reported.',
      format: bytes,
      tolerance: 0.02,
      inSummary: false,
      byRepo: true,
      groups: groups(
        onePerScenario,
        'json',
        (m) => ({
          amount: m.json?.prettyBytes ?? 0,
          detail: `${bytes(m.json?.gzipBytes ?? 0)} gzipped`,
        }),
        scenarioTitle,
      ),
    },
    {
      id: 'console',
      title: 'Console output',
      note: 'Text printed without --format json. Not counted in the summary, because more output can mean that more is reported.',
      format: bytes,
      tolerance: 0.02,
      inSummary: false,
      byRepo: true,
      groups: groups(
        onePerScenario,
        'human',
        (m) => ({ amount: m.samples[0].stdoutBytes }),
        scenarioTitle,
      ),
    },
  ];
  return sections.filter((s) => s.groups.length > 0);
}

// ── The change from one version to another ────────────────────────────────────

/** Lower is better. `changed` is a difference between runs that don't compare. */
type Verdict = 'better' | 'worse' | 'same' | 'changed';

interface Change {
  from: number;
  to: number;
  verdict: Verdict;
  /** `−24%`, `+8%` or `same`. */
  text: string;
}

const isJudged = (section: Section, basis: Comparability): boolean =>
  basis.rows && (basis.times || !section.isTime);

/** Whether some run of one version was as fast, or as small, as one of the other. */
function overlaps(a: number[] = [], b: number[] = []): boolean {
  if (a.length === 0 || b.length === 0) return false;
  return Math.max(...a) >= Math.min(...b) && Math.max(...b) >= Math.min(...a);
}

function compare(
  row: Row,
  section: Section,
  basis: Comparability,
): Change | undefined {
  const [before, after] = row.values;
  const from = before?.amount;
  const to = after?.amount;
  if (from === undefined || to === undefined || from === 0) return undefined;
  const ratio = (to - from) / from;
  if (
    Math.abs(ratio) <= section.tolerance ||
    overlaps(before?.samples, after?.samples)
  )
    return { from, to, verdict: 'same', text: 'same' };
  const percent = Math.abs(ratio * 100);
  // 99.7% must not round up to 100%, which would read as nothing left.
  const digits = percent < 1 || (ratio < 0 && percent > 99) ? 1 : 0;
  const text = `${ratio < 0 ? '−' : '+'}${percent.toFixed(digits)}%`;
  if (!isJudged(section, basis)) return { from, to, verdict: 'changed', text };
  return { from, to, verdict: ratio < 0 ? 'better' : 'worse', text };
}

/** The local checkout is named by its commit, a published version by its number. */
const shortName = (a: BenchmarkArtifact): string =>
  a.install.label.split('+').at(-1) ?? a.install.label;

const biggestRepo = (a: BenchmarkArtifact) =>
  a.repos.reduce((x, y) => (y.files > x.files ? y : x));

// ── Markdown ─────────────────────────────────────────────────────────────────

function table(header: string[], rows: string[][]): string {
  return [
    `| ${header.join(' | ')} |`,
    `| ${header.map((_, i) => (i === 0 ? '---' : '---:')).join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');
}

export function renderMarkdown(
  from: BenchmarkArtifact,
  to: BenchmarkArtifact,
): string {
  const basis = comparability(from, to);
  const parts = [
    `# hermex benchmark: ${from.install.label} vs ${to.install.label}`,
    ...basis.reasons.map((reason) => `> ${reason}`),
  ];
  for (const section of buildSections([from, to])) {
    parts.push(`## ${section.title}`, section.note);
    for (const group of section.groups) {
      parts.push(
        table(
          [group.title, from.install.label, to.install.label, 'Change'],
          group.rows.map((row) => [
            row.label,
            ...row.values.map((v) => (v ? section.format(v.amount) : 'n/a')),
            compare(row, section, basis)?.text ?? 'n/a',
          ]),
        ),
      );
    }
  }
  parts.push(
    '## Runs',
    table(
      ['Version', 'Date', 'Machine', 'Benchmark script'],
      [from, to].map((a) => [
        a.install.label,
        a.date.slice(0, 10),
        describeMachine(a),
        a.generatorSha256.slice(0, 12),
      ]),
    ).replaceAll('---:', '---'),
  );
  return `${parts.join('\n\n')}\n`;
}

// ── HTML ─────────────────────────────────────────────────────────────────────

export const escapeHtml = (s: string): string =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const badge = (change: Change | undefined): string =>
  change
    ? `<span class="badge ${change.verdict}">${change.text}</span>`
    : '<span class="badge same">n/a</span>';

interface NamedRow {
  label: string;
  section: Section;
  row: Row;
}

/** The few numbers that lead the page: the biggest repo, then the install. */
function overviewRows(sections: Section[]): {
  scans: NamedRow[];
  install: NamedRow[];
} {
  // The last row of a group is the biggest repo.
  const pick = (id: string, group: number, at: number, label: string) => {
    const section = sections.find((s) => s.id === id);
    const row = section?.groups[group]?.rows.at(at);
    return section && row ? [{ label, section, row }] : [];
  };
  return {
    scans: [
      ...pick('time', 0, -1, 'Scan time, no config'),
      ...pick('time', 1, -1, 'Scan time, release age, first run'),
      ...pick('time', 2, -1, 'Scan time, release age, repeat run'),
      ...pick('memory', 0, -1, 'Peak memory, no config'),
      ...pick('console', 0, -1, 'Console output, no config'),
    ],
    install: [
      ...pick('install', 0, 0, 'Package download'),
      ...pick('install', 0, 2, 'Installed node_modules'),
    ],
  };
}

const allRows = (section: Section): NamedRow[] =>
  section.groups.flatMap((group) =>
    group.rows.map((row) => ({
      section,
      row,
      label: section.byRepo
        ? `${row.label} repo, ${group.title[0].toLowerCase()}${group.title.slice(1)}`
        : row.label,
    })),
  );

/**
 * `14 better, 1 worse`: the changes in some rows, without the zeros. Rows that
 * the summary leaves out are only `lower` or `higher`.
 */
function tally(rows: NamedRow[], basis: Comparability): string {
  const verdicts = rows.map((r) => compare(r.row, r.section, basis)?.verdict);
  const isCounted = rows.every((r) => r.section.inSummary);
  return (
    [
      ['better', isCounted ? 'better' : 'lower'],
      ['same', 'same'],
      ['worse', isCounted ? 'worse' : 'higher'],
      ['changed', 'not comparable'],
    ]
      .map(([verdict, words]) => ({
        words,
        total: verdicts.filter((v) => v === verdict).length,
      }))
      .filter(({ total }) => total > 0)
      .map(({ total, words }) => `${total} ${words}`)
      .join(', ') || 'n/a'
  );
}

/**
 * `, looks up 100 packages instead of 7`: a first run that checks more packages
 * does more work, so a regression there says so.
 */
function extraLookups(sections: Section[], { row }: NamedRow): string {
  const of = (id: string) => sections.find((s) => s.id === id);
  const group = [of('time'), of('memory')]
    .flatMap((s) => s?.groups ?? [])
    .find((g) => g.rows.includes(row));
  if (!group?.title.endsWith(', first run')) return '';
  const [before, after] =
    of('lookups')
      ?.groups.find((g) => group.title === `${g.title}, first run`)
      ?.rows.find((r) => r.label === row.label)?.values ?? [];
  return before && after && after.amount > before.amount
    ? `, looks up ${count(after.amount)} packages instead of ${count(before.amount)}`
    : '';
}

/** The biggest regression of each kind of measurement. */
function regressions(sections: Section[], basis: Comparability): NamedRow[] {
  return sections
    .filter((s) => s.inSummary)
    .flatMap((section) => {
      const [worst] = allRows(section)
        .flatMap((named) => {
          const change = compare(named.row, section, basis);
          return change?.verdict === 'worse'
            ? [{ named, factor: change.to / change.from }]
            : [];
        })
        .sort((a, b) => b.factor - a.factor);
      return worst
        ? [
            {
              ...worst.named,
              label: `${section.title}: ${worst.named.label[0].toLowerCase()}${worst.named.label.slice(1)}${extraLookups(sections, worst.named)}`,
            },
          ]
        : [];
    });
}

function renderCell(
  value: Value | undefined,
  format: Section['format'],
): string {
  if (!value) return '<td>n/a</td>';
  const title = value.detail ? ` title="${escapeHtml(value.detail)}"` : '';
  return `<td${title}>${format(value.amount)}</td>`;
}

function renderPane(head: string[], body: string, first = ''): string {
  return `<div class="pane" tabindex="0"><table>
<thead><tr><th scope="col">${first || '<span class="hidden">Measurement</span>'}</th>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
${body}
</table></div>`;
}

/** A line that opens to show its numbers. */
function renderDetails(
  id: string,
  title: string,
  aside: string,
  content: string,
): string {
  return `<details id="${id}"><summary><b>${title}</b><span>${aside}</span></summary>
${content}
</details>`;
}

/** One row per measurement, the two versions next to each other. */
function renderPairs(
  names: string[],
  groups: Array<{ title?: string; rows: NamedRow[] }>,
  basis: Comparability,
): string {
  const body = groups
    .filter((group) => group.rows.length > 0)
    .map((group) => {
      const rows = group.rows
        .map(
          ({ label, section, row }) =>
            `<tr><th scope="row">${label}</th>${row.values
              .map((v) => renderCell(v, section.format))
              .join('')}<td>${badge(compare(row, section, basis))}</td></tr>`,
        )
        .join('\n');
      const title = group.title
        ? `<tr class="group"><th colspan="4" scope="colgroup">${group.title}</th></tr>\n`
        : '';
      return `<tbody>\n${title}${rows}\n</tbody>`;
    })
    .join('\n');
  return renderPane([...names, 'Change'], body);
}

/** One version: a row per scenario and a column per repo. */
function renderVersionPane(section: Section): string {
  const rows = section.byRepo
    ? section.groups.map((g) => ({
        label: g.title,
        values: g.rows.map((r) => r.values[0]),
      }))
    : section.groups[0].rows;
  const head = section.byRepo
    ? section.groups[0].rows.map((r) => r.label)
    : ['Measured'];
  return renderPane(
    head,
    `<tbody>${rows.map((row) => `<tr><th scope="row">${row.label}</th>${row.values.map((v) => renderCell(v, section.format)).join('')}</tr>`).join('\n')}</tbody>`,
  );
}

/** Where each artifact came from, so a later reader can judge it. */
function renderProvenance(artifacts: BenchmarkArtifact[]): string {
  const facts: Array<[string, (a: BenchmarkArtifact) => string]> = [
    ['Measured on', (a) => `${a.date.slice(0, 16).replace('T', ' ')} UTC`],
    ['CPU', (a) => `${a.machine.cpuModel}, ${a.machine.cpus} CPUs`],
    ['Memory', (a) => `${a.machine.memoryGb} GB`],
    ['Platform', (a) => a.machine.platform],
    ['Node', (a) => a.node],
    ['Benchmark script SHA-256', (a) => a.generatorSha256],
  ];
  const content = `<div class="pane facts" tabindex="0"><table>
<thead><tr><th scope="col"><span class="hidden">Fact</span></th>${artifacts.map((a) => `<th scope="col">${escapeHtml(a.install.label)}</th>`).join('')}</tr></thead>
<tbody>${facts.map(([label, pick]) => `<tr><th scope="row">${label}</th>${artifacts.map((a) => `<td>${escapeHtml(pick(a))}</td>`).join('')}</tr>`).join('\n')}</tbody>
</table></div>
<ul>
${artifacts[0].repos.map((r) => `<li>${capitalize(r.id)} repo: <a href="${escapeHtml(r.url.replace(/\.git$/, ''))}/tree/${escapeHtml(r.sha)}">${escapeHtml(r.name)}</a>, ${count(r.files)} source files</li>`).join('\n')}
</ul>
<p>Time and memory count as the same within 10%, or when the runs of the two versions overlap. Sizes count as the same within 2%.</p>`;
  const checksums = new Set(
    artifacts.map((a) => a.generatorSha256.slice(0, 12)),
  );
  return renderDetails(
    'measured',
    'How this was measured',
    `Benchmark script ${[...checksums].map(escapeHtml).join(' and ')}`,
    content,
  );
}

// ── Pages ────────────────────────────────────────────────────────────────────

/** The header and sections that show `to` against `from`. */
export function renderComparison(
  from: BenchmarkArtifact,
  to: BenchmarkArtifact,
): string {
  const basis = comparability(from, to);
  const sections = buildSections([from, to]);
  const names = [from, to].map((a) => escapeHtml(shortName(a)));
  const repo = biggestRepo(to);
  const { scans, install } = overviewRows(sections);
  const [before, after] = scans[0]?.row.values ?? [];
  const local = to.install.label.includes('+')
    ? ` ${names[1]} is an unreleased commit on top of ${escapeHtml(to.install.version)}.`
    : '';
  const counted = sections.filter((s) => s.inSummary).flatMap(allRows);

  return `<header>
<h1>hermex ${names[0]} vs ${names[1]}</h1>
<p>${before && after ? `Scanning ${escapeHtml(repo.name)}, a repo with ${count(repo.files)} source files, took ${seconds(before.amount)} in ${names[0]} and takes ${seconds(after.amount)} in ${names[1]}.` : ''}${local}</p>
${basis.reasons.map((reason) => `<p class="warning"><b>Not measured under the same conditions.</b> ${reason}</p>`).join('\n')}
<p class="pick"><b>${names[1]} against ${names[0]}:</b> ${tally(counted, basis)}. <span>${counted.length} measurements</span></p>
</header>
<section>
<h2>Overview</h2>
${renderPairs(
  names,
  [
    { title: `Large repo (${escapeHtml(repo.name)})`, rows: scans },
    { title: 'Install', rows: install },
    { title: 'Biggest regressions', rows: regressions(sections, basis) },
  ],
  basis,
)}
</section>
<section>
<h2>All measurements</h2>
<p>Open a line to see its numbers for every repo and config.</p>
${sections
  .map((section) =>
    renderDetails(
      section.id,
      section.title,
      tally(allRows(section), basis),
      `<p>${section.note}</p>
${renderPairs(
  names,
  section.groups.map((group) => ({
    title: section.byRepo ? group.title : undefined,
    rows: group.rows.map((row) => ({ label: row.label, section, row })),
  })),
  basis,
)}`,
    ),
  )
  .join('\n')}
${renderProvenance([from, to])}
</section>`;
}

/** The header and sections that show one artifact. */
export function renderVersion(artifact: BenchmarkArtifact): string {
  const sections = buildSections([artifact]);
  const repo = biggestRepo(artifact);
  const { scans, install } = overviewRows(sections);
  const largest = artifact.install.topPackages;
  const packages = renderPane(
    ['Size'],
    `<tbody>${largest.map((p) => `<tr><th scope="row">${escapeHtml(p.name)}</th>${renderCell({ amount: p.bytes }, bytes)}</tr>`).join('\n')}</tbody>`,
    'Package',
  );
  return `<header>
<h1>hermex ${escapeHtml(artifact.install.label)}</h1>
<p>Benchmark of one version, measured on ${artifact.date.slice(0, 10)}. <a href="../../index.html">Compare it with another version</a></p>
</header>
<section>
<h2>Overview</h2>
<p>Scans are of ${escapeHtml(repo.name)}, a repo with ${count(repo.files)} source files.</p>
${renderPane(
  ['Measured'],
  `<tbody>${[...scans, ...install].map(({ label, section, row }) => `<tr><th scope="row">${label}</th>${renderCell(row.values[0], section.format)}</tr>`).join('\n')}</tbody>`,
)}
</section>
<section>
<h2>All measurements</h2>
<p>Open a line to see its numbers for every repo and config.</p>
${sections.map((section) => renderDetails(section.id, section.title, '', `<p>${section.note}</p>\n${renderVersionPane(section)}`)).join('\n')}
${renderDetails('packages', 'Largest installed packages', `${artifact.install.packageCount} packages`, packages)}
${renderProvenance([artifact])}
</section>`;
}

export function renderPage(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700&family=JetBrains+Mono&display=swap">
<style>${STYLE}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

/** The look of the decision pages: .claude/skills/decision-page/template.html. */
const STYLE = `
:root {
  color-scheme: light dark;
  --bg: light-dark(#fff, #101418);
  --ink: light-dark(#101418, #eceff2);
  --pane: light-dark(#f1f2f3, #1b2127);
  --mut: light-dark(#525c66, #a3adb8);
  --line: light-dark(#d5d9dd, #343c45);
  --y: #ffd84a;
  --add: light-dark(#d5f0dc, #17402a);
  --del: light-dark(#fbdcdc, #4d2226);
}
* { box-sizing: border-box; min-width: 0; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 Manrope, system-ui, sans-serif; }
header, section { max-width: 1040px; margin: auto; padding: clamp(28px, 4vw, 52px) max(4vw, 16px); }
section { border-top: 1px solid var(--line); }
h1 { font-size: clamp(32px, 5vw, 48px); line-height: 1.08; margin: 0 0 12px; overflow-wrap: anywhere; }
h2 { font-size: clamp(21px, 2.6vw, 28px); line-height: 1.25; margin: 0 0 10px; }
h3 { font-size: 15px; margin: 20px 0 8px; }
p { max-width: 70ch; margin: 0 0 14px; }
a { color: inherit; text-underline-offset: 3px; }
:focus-visible { outline: 3px solid var(--y); outline-offset: 2px; }
.pick, .warning { max-width: none; padding: 12px 16px; border-radius: 8px; }
.pick { background: var(--y); color: #101418; margin: 0; }
.pick span { white-space: nowrap; font-weight: 700; margin-left: 6px; }
.warning { background: var(--del); }
ul { list-style: none; margin: 14px 0; padding: 0; }
.pane { background: var(--pane); border-radius: 8px; padding: 10px 14px; overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font: 13px/1.55 'JetBrains Mono', ui-monospace, Consolas, monospace; }
th, td { text-align: right; padding: 3px 0 3px 20px; white-space: nowrap; vertical-align: top; }
th:first-child { text-align: left; padding-left: 0; white-space: normal; }
tbody th { font-weight: 400; }
tr.group th { padding-top: 16px; color: var(--mut); }
.badge { display: inline-block; padding: 0 6px; margin-right: -6px; }
.badge.better { background: var(--add); }
.badge.worse { background: var(--del); }
.badge.same { color: var(--mut); }
details { border-top: 1px solid var(--line); }
details:last-of-type { border-bottom: 1px solid var(--line); }
summary { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 20px; padding: 10px 0; cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary b::before { content: '+'; display: inline-block; width: 1.2em; font-weight: 400; color: var(--mut); }
details[open] > summary b::before { content: '−'; }
summary span, details > p { color: var(--mut); font-size: 14px; }
details[open] { padding-bottom: 20px; }
.facts th, .facts td { text-align: left; white-space: normal; overflow-wrap: anywhere; }
.facts th:first-child { width: 22%; }
.list th, .list td { text-align: left; }
.list th:first-child { white-space: nowrap; }
.list td:nth-child(3) { white-space: normal; min-width: 220px; }
.picker { max-width: 1040px; margin: auto; padding: 16px max(4vw, 16px) 0; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
.picker select, .picker button { font: inherit; min-height: 40px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--ink); max-width: 100%; }
.hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 600px) {
  .pane { padding-inline: 10px; }
  table { font-size: 12px; }
  th, td { padding-left: 10px; }
}
`;
