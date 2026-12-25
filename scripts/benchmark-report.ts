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
   * False where a higher number isn't worse, for example more registry
   * lookups because more packages are checked.
   */
  lowerIsBetter: boolean;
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
      lowerIsBetter: true,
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
      lowerIsBetter: true,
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
      lowerIsBetter: true,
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
      lowerIsBetter: true,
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
      lowerIsBetter: true,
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
      note: 'Registry requests on a first run. More is not worse: it can mean that more packages are checked.',
      format: count,
      tolerance: 0,
      lowerIsBetter: false,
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
      note: 'Uncompressed. More is not worse: it can mean that more is reported.',
      format: bytes,
      tolerance: 0.02,
      lowerIsBetter: false,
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
      note: 'Text printed without --format json. More is not worse: it can mean that more is reported.',
      format: bytes,
      tolerance: 0.02,
      lowerIsBetter: false,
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

/** `changed` is a difference that isn't judged as better or worse. */
type Verdict = 'better' | 'worse' | 'same' | 'changed';

interface Change {
  from: number;
  to: number;
  verdict: Verdict;
  /** `−24%`, `+8%` or `same`. */
  text: string;
}

const isJudged = (section: Section, basis: Comparability): boolean =>
  section.lowerIsBetter && basis.rows && (basis.times || !section.isTime);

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

const share = (amount: number, values: Row['values']): string => {
  const max = Math.max(...values.map((v) => v?.amount ?? 0));
  return `${max === 0 ? 0 : ((amount / max) * 100).toFixed(1)}%`;
};

/**
 * The change in words, for the charts: `6.8× faster than`, `21% smaller than`.
 * `words` is what less and more are called, then the same for percentages where
 * that differs: 17% less time is not 17% faster.
 */
function inWords(change: Change, words: string[]): string {
  if (change.verdict === 'same') return 'about the same as';
  const down = change.to < change.from;
  const factor = down ? change.from / change.to : change.to / change.from;
  const [less, more, percentLess = less, percentMore = more] = words;
  return factor >= 2
    ? `${factor.toFixed(1)}× ${down ? less : more} than`
    : `${change.text.slice(1)} ${down ? percentLess : percentMore} than`;
}

/** What the page leads with: the scan time of the biggest repo, no config. */
function headlineRow(sections: Section[]): Row | undefined {
  return sections.find((s) => s.id === 'time')?.groups[0].rows.at(-1);
}

/** The measurements that lead the comparison, each as a pair of columns. */
function renderCharts(
  names: string[],
  sections: Section[],
  basis: Comparability,
): string {
  const scan = ['faster', 'slower', 'less time', 'more time'];
  const size = ['smaller', 'larger'];
  // A row is found by its position: the last one is the biggest repo.
  return [
    { id: 'time', group: 0, row: -1, title: 'Scan, no config', words: scan },
    {
      id: 'time',
      group: 1,
      row: -1,
      title: 'Scan with release age, first run',
      words: scan,
    },
    {
      id: 'time',
      group: 2,
      row: -1,
      title: 'Scan with release age, repeat run',
      words: scan,
    },
    {
      id: 'memory',
      group: 0,
      row: -1,
      title: 'Peak memory, no config',
      words: ['less memory', 'more memory'],
    },
    {
      id: 'install',
      group: 0,
      row: -1,
      title: 'Installed node_modules',
      words: size,
    },
    { id: 'install', group: 0, row: 0, title: 'Package download', words: size },
  ]
    .map(({ id, group, row: position, title, words }) => {
      const section = sections.find((s) => s.id === id);
      const row = section?.groups[group]?.rows.at(position);
      const change = section && row && compare(row, section, basis);
      if (!change) return '';
      const columns = [change.from, change.to]
        .map(
          (amount, i) =>
            `<div class="col"><b>${section.format(amount)}</b><i style="--share:${Number.parseFloat(share(amount, row.values))}"></i><span>${names[i]}</span></div>`,
        )
        .join('');
      return `<figure><figcaption>${title}</figcaption><div class="cols">${columns}</div><p class="${change.verdict}">${inWords(change, words)} ${names[0]}</p></figure>`;
    })
    .join('\n');
}

/** Counts, then the best and the worst change of each kind of measurement. */
function renderVerdict(sections: Section[], basis: Comparability): string {
  const judged = sections
    .filter((s) => isJudged(s, basis))
    .map((section) => ({
      section,
      changes: section.groups.flatMap((group) =>
        group.rows.flatMap((row) => {
          const change = compare(row, section, basis);
          const where = section.byRepo
            ? `${row.label} repo, ${group.title[0].toLowerCase()}${group.title.slice(1)}`
            : row.label;
          return change ? [{ ...change, where }] : [];
        }),
      ),
    }));
  if (judged.length === 0) return '';

  const all = judged.flatMap((j) => j.changes);
  const total = (verdict: Verdict) =>
    all.filter((c) => c.verdict === verdict).length;
  const size = (c: Change) => Math.abs(Math.log(c.to / c.from));
  const list = (verdict: 'better' | 'worse', title: string) => {
    const items = judged
      .flatMap(({ section, changes }) => {
        const top = changes
          .filter((c) => c.verdict === verdict)
          .sort((a, b) => size(b) - size(a))[0];
        return top
          ? [
              `<li><div><strong>${section.title}</strong> ${top.where}</div><div class="move">${section.format(top.from)} → ${section.format(top.to)}</div>${badge(top)}</li>`,
            ]
          : [];
      })
      .join('');
    return `<div><h3>${title}</h3>${items ? `<ul class="moves">${items}</ul>` : '<p>None.</p>'}</div>`;
  };

  return `<section>
<h2>Better and worse</h2>
<p>Counts every row below for ${basis.times ? 'time, startup, ' : ''}memory, install size and cache. ${basis.times ? 'Time and memory' : 'Memory'} count as the same within 10%, or when the runs of the two versions overlap. Sizes count as the same within 2%.</p>
<p class="tally"><span class="better"><b>${total('better')}</b> better</span><span class="same"><b>${total('same')}</b> same</span><span class="worse"><b>${total('worse')}</b> worse</span></p>
<div class="compare">
${list('better', 'Biggest improvement of each kind')}
${list('worse', 'Biggest regression of each kind')}
</div>
</section>`;
}

function renderCell(
  value: Value | undefined,
  scale: Row['values'],
  format: Section['format'],
  isLatest: boolean,
): string {
  const cls = isLatest ? ' class="latest"' : '';
  if (!value) return `<td${cls}>n/a</td>`;
  const title = value.detail ? ` title="${escapeHtml(value.detail)}"` : '';
  return `<td${cls}${title}>${format(value.amount)}<i style="width:${share(value.amount, scale)}"></i></td>`;
}

function renderTable(section: Section, head: string[], body: string): string {
  return `<section id="${section.id}">
<h2>${section.title}</h2>
<p>${section.note}</p>
<div class="scroll"><table>
<thead><tr><th scope="col"><span class="hidden">Measurement</span></th>${head.join('')}</tr></thead>
${body}
</table></div>
</section>`;
}

/** One row per measurement, the two versions next to each other. */
function renderPairTable(
  names: string[],
  section: Section,
  basis: Comparability,
): string {
  const body = section.groups
    .map((group) => {
      const rows = group.rows
        .map(
          (row) =>
            `<tr><th scope="row">${row.label}</th>${row.values
              .map((v, i) => renderCell(v, row.values, section.format, i === 1))
              .join(
                '',
              )}<td class="change">${badge(compare(row, section, basis))}</td></tr>`,
        )
        .join('\n');
      const title = section.byRepo
        ? `<tr class="group"><th colspan="4" scope="colgroup"><span>${group.title}</span></th></tr>\n`
        : '';
      return `<tbody>\n${title}${rows}\n</tbody>`;
    })
    .join('\n');
  return renderTable(
    section,
    [
      `<th scope="col">${names[0]}</th>`,
      `<th scope="col" class="latest">${names[1]}</th>`,
      '<th scope="col" class="change">Change</th>',
    ],
    body,
  );
}

/** One version: a row per scenario and a column per repo. */
function renderVersionTable(
  artifact: BenchmarkArtifact,
  section: Section,
): string {
  if (!section.byRepo) {
    const rows = section.groups[0].rows;
    const all = rows.map((r) => r.values[0]);
    return renderTable(
      section,
      ['<th scope="col">Measured</th>'],
      `<tbody>${rows.map((row) => `<tr><th scope="row">${row.label}</th>${renderCell(row.values[0], all, section.format, true)}</tr>`).join('\n')}</tbody>`,
    );
  }
  const columns = section.groups[0].rows.map((r) => r.label);
  const all = section.groups.flatMap((g) => g.rows.map((r) => r.values[0]));
  const body = section.groups
    .map(
      (group) =>
        `<tr><th scope="row" class="long">${group.title}</th>${columns
          .map((label) =>
            renderCell(
              group.rows.find((r) => r.label === label)?.values[0],
              all,
              section.format,
              true,
            ),
          )
          .join('')}</tr>`,
    )
    .join('\n');
  const files = (label: string) =>
    count(artifact.repos.find((r) => capitalize(r.id) === label)?.files ?? 0);
  return renderTable(
    section,
    columns.map(
      (label) =>
        `<th scope="col">${label}<small>${files(label)} files</small></th>`,
    ),
    `<tbody>${body}</tbody>`,
  );
}

const renderNav = (sections: Section[]): string =>
  `<nav aria-label="Measurements">${sections.map((s) => `<a href="#${s.id}">${s.title}</a>`).join('')}</nav>`;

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
  return `<footer>
<h2>How this was measured</h2>
<div class="scroll"><table class="facts">
<thead><tr><th scope="col"><span class="hidden">Fact</span></th>${artifacts.map((a) => `<th scope="col">${escapeHtml(a.install.label)}</th>`).join('')}</tr></thead>
<tbody>${facts.map(([label, pick]) => `<tr><th scope="row">${label}</th>${artifacts.map((a) => `<td>${escapeHtml(pick(a))}</td>`).join('')}</tr>`).join('\n')}</tbody>
</table></div>
<h3>Repos scanned</h3>
<ul>
${artifacts[0].repos.map((r) => `<li>${capitalize(r.id)}: <a href="${escapeHtml(r.url.replace(/\.git$/, ''))}/tree/${escapeHtml(r.sha)}">${escapeHtml(r.name)}</a>, ${count(r.files)} source files</li>`).join('\n')}
</ul>
</footer>`;
}

// ── Pages ────────────────────────────────────────────────────────────────────

/** The `<header>`, `<main>` and `<footer>` that show `to` against `from`. */
export function renderComparison(
  from: BenchmarkArtifact,
  to: BenchmarkArtifact,
): string {
  const basis = comparability(from, to);
  const sections = buildSections([from, to]);
  const names = [from, to].map((a) => escapeHtml(shortName(a)));
  const repo = biggestRepo(to);
  const row = headlineRow(sections);
  const time = row?.values.map((v) => v && seconds(v.amount));
  const headline =
    time?.[0] && time[1]
      ? `Scanning ${escapeHtml(repo.name)} took ${time[0]} in ${names[0]} and takes ${time[1]} in ${names[1]}`
      : `hermex ${names[0]} and ${names[1]}`;
  const local = to.install.label.includes('+')
    ? ` ${names[1]} is an unreleased commit on top of ${escapeHtml(to.install.version)}.`
    : '';

  return `<header>
<h1>${headline}</h1>
<p>hermex benchmark, ${names[0]} against ${names[1]}.${local}</p>
${renderNav(sections)}
</header>
<main>
${basis.reasons.map((reason) => `<p class="warning"><strong>Not measured under the same conditions.</strong> ${reason}</p>`).join('\n')}
<section>
<h2>At a glance</h2>
<p>Scans are of ${escapeHtml(repo.name)}, ${count(repo.files)} source files. Lower is better in every chart.</p>
<div class="charts">
${renderCharts(names, sections, basis)}
</div>
</section>
${renderVerdict(sections, basis)}
${sections.map((s) => renderPairTable(names, s, basis)).join('\n')}
</main>
${renderProvenance([from, to])}`;
}

/** The `<header>`, `<main>` and `<footer>` that show one artifact. */
export function renderVersion(artifact: BenchmarkArtifact): string {
  const sections = buildSections([artifact]);
  const name = escapeHtml(artifact.install.label);
  const repo = biggestRepo(artifact);
  const time = headlineRow(sections)?.values[0];
  const largest = artifact.install.topPackages;
  const scale = largest.map((p) => ({ amount: p.bytes }));
  return `<header>
<h1>hermex ${name}${time ? ` scans ${escapeHtml(repo.name)} in ${seconds(time.amount)}` : ''}</h1>
<p>Benchmark of one version, measured on ${artifact.date.slice(0, 10)}. <a href="../../index.html">Compare it with another version</a></p>
${renderNav(sections)}
</header>
<main>
${sections.map((s) => renderVersionTable(artifact, s)).join('\n')}
<section>
<h2>Largest installed packages</h2>
<p>${artifact.install.packageCount} packages in node_modules.</p>
<div class="scroll"><table>
<thead><tr><th scope="col">Package</th><th scope="col">Size</th></tr></thead>
<tbody>${largest.map((p) => `<tr><th scope="row" class="long">${escapeHtml(p.name)}</th>${renderCell({ amount: p.bytes }, scale, bytes, true)}</tr>`).join('\n')}</tbody>
</table></div>
</section>
</main>
${renderProvenance([artifact])}`;
}

export function renderPage(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@600&display=swap">
<style>${STYLE}</style>
</head>
<body>
${body}
</body>
</html>
`;
}

const STYLE = `
:root {
  color-scheme: light dark;
  --bg: light-dark(#ffffff, #0a0d18);
  --panel: light-dark(#eef2ff, #141a2e);
  --ink: light-dark(#0d1220, #eceffa);
  --muted: light-dark(#555d73, #a0a9c2);
  --rule: light-dark(#d5dbec, #2a3350);
  --strip: light-dark(#1240e0, #1a37a8);
  --latest: light-dark(#1240e0, #7396ff);
  --earlier: light-dark(#a9b2c9, #56617f);
  --better: light-dark(#006c2b, #5fd18a);
  --better-bg: light-dark(#dcf5e4, #12351f);
  --worse: light-dark(#b3201f, #ff938c);
  --worse-bg: light-dark(#fde5e3, #451b1a);
}
* { box-sizing: border-box; min-width: 0; }
html { scroll-padding-top: 16px; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.5 Inter, system-ui, sans-serif; }
h1, h2, h3, p, ul, figure { margin: 0; }
ul { padding: 0; list-style: none; }
h1, h2, h3, .col b, .tally b { font-family: 'Space Grotesk', Inter, system-ui, sans-serif; }
header, main, footer { padding-inline: max(16px, calc((100% - 1200px) / 2)); }
header { background: var(--strip); color: #fff; padding-block: 40px 36px; }
h1 { font-size: clamp(30px, 4.4vw, 50px); line-height: 1.08; font-weight: 600; max-width: 24ch; text-wrap: balance; overflow-wrap: break-word; }
header p { margin-top: 16px; }
nav { display: flex; gap: 4px 20px; flex-wrap: wrap; margin-top: 20px; }
nav a { color: #fff; padding-block: 6px; }
h2 { font-size: 28px; line-height: 1.15; font-weight: 600; }
main > section { padding-top: 56px; }
section > p { color: var(--muted); margin-top: 6px; max-width: 72ch; }
:focus-visible { outline: 3px solid currentColor; outline-offset: 2px; }

.charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 16px; margin-top: 24px; }
figure { background: var(--panel); padding: 20px; display: flex; flex-direction: column; }
figcaption { font-weight: 600; }
.cols { display: flex; gap: 12px; margin-block: 16px 14px; }
.col { flex: 1; text-align: center; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; }
.col b { font-size: 20px; font-weight: 600; white-space: nowrap; }
.col i { display: block; width: min(56px, 80%); height: max(2px, calc(var(--share) * 1.5px)); margin-top: 4px; border-radius: 4px 4px 0 0; background: var(--earlier); }
.col:last-child i { background: var(--latest); }
.col span { font-size: 13px; line-height: 1.3; padding-top: 6px; width: 100%; border-top: 1px solid var(--muted); white-space: nowrap; color: var(--muted); }
.col:last-child span { color: var(--ink); font-weight: 600; }
figure p { font-size: 15px; }
figure p.better { color: var(--better); }
figure p.worse { color: var(--worse); }
figure p.same, figure p.changed { color: var(--muted); }
.warning { margin-top: 32px; padding: 16px 20px; background: var(--worse-bg); }

.compare { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(440px, 100%), 1fr)); gap: 32px 48px; margin-top: 24px; }
h3 { font-size: 20px; font-weight: 600; }
.tally { display: flex; flex-wrap: wrap; gap: 4px 24px; margin-top: 8px; }
.tally b { font-size: 34px; line-height: 1.2; font-weight: 600; }
.tally .better { color: var(--better); }
.tally .worse { color: var(--worse); }
.tally .same { color: var(--muted); }
.moves li { display: grid; grid-template-columns: minmax(0, 1fr) auto 68px; gap: 12px; align-items: center; padding-block: 10px; border-bottom: 1px solid var(--rule); font-size: 15px; }
.moves strong { display: block; }
.moves .badge { justify-self: end; }
.move { white-space: nowrap; font-variant-numeric: tabular-nums; }

.scroll { overflow-x: auto; margin-top: 16px; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { text-align: left; padding: 9px 12px; border-bottom: 1px solid var(--rule); vertical-align: top; white-space: nowrap; }
thead th { border-bottom: 2px solid var(--ink); font-weight: 600; vertical-align: bottom; }
thead small { display: block; font-weight: 400; font-size: 13px; }
tbody th { font-weight: 500; }
th:first-child { width: 17%; min-width: 96px; position: sticky; left: 0; background: var(--bg); }
td { min-width: 112px; }
td i { display: block; height: 8px; min-width: 2px; margin-top: 5px; border-radius: 0 4px 4px 0; background: var(--earlier); }
td.latest { font-weight: 600; }
td.latest i { background: var(--latest); }
.latest { background: var(--panel); }
.change { text-align: right; width: 14%; min-width: 92px; }
th.long { white-space: normal; min-width: 150px; width: 34%; }
.facts td { white-space: normal; overflow-wrap: anywhere; font-weight: 400; }
.facts th, .facts td { background: none; }
header a { color: inherit; }
.picker { background: var(--ink); color: var(--bg); padding: 12px max(16px, calc((100% - 1200px) / 2)); display: flex; flex-wrap: wrap; gap: 8px 20px; align-items: center; }
.picker label { display: flex; gap: 8px; align-items: center; }
.picker select, .picker button { font: inherit; min-height: 44px; padding: 0 12px; border: 1px solid currentColor; border-radius: 4px; background: var(--bg); color: var(--ink); max-width: 100%; }
.versions { padding-block: 56px 64px; padding-inline: max(16px, calc((100% - 1200px) / 2)); }
.versions table { margin-top: 16px; }
.versions a { color: inherit; }
.versions td { font-weight: 400; }
tr.group th { position: static; white-space: normal; padding-top: 22px; color: var(--muted); font-weight: 500; font-size: 15px; }
tr.group span { position: sticky; left: 12px; }
.badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 14px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
.badge.better { color: var(--better); background: var(--better-bg); }
.badge.worse { color: var(--worse); background: var(--worse-bg); }
.badge.same, .badge.changed { color: var(--muted); font-weight: 500; }
.hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
footer { margin-top: 64px; padding-block: 32px 48px; background: var(--panel); }
footer h2 { font-size: 20px; }
footer h3 { font-size: 17px; margin-top: 28px; }
footer li, footer p { margin-top: 8px; }
footer a { color: inherit; }
@media (max-width: 600px) {
  .moves li { grid-template-columns: minmax(0, 1fr) auto; }
  .moves li > :first-child { grid-column: 1 / -1; }
  th, td { padding-inline: 6px; }
  th:first-child { min-width: 72px; }
  td, .change { min-width: 82px; }
}
`;
