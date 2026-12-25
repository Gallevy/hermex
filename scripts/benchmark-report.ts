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

/** What the page leads with: the scan time of the biggest repo, no config. */
function headlineRow(sections: Section[]): Row | undefined {
  return sections.find((s) => s.id === 'time')?.groups[0].rows.at(-1);
}

/** Counts, then the biggest regression of each kind of measurement. */
function renderSummary(
  names: string[],
  sections: Section[],
  basis: Comparability,
): string {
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
  const worst = judged
    .flatMap(({ section, changes }) => {
      const top = changes
        .filter((c) => c.verdict === 'worse')
        .sort((a, b) => b.to / b.from - a.to / a.from)[0];
      return top
        ? [
            `<li><div><b>${section.title}.</b> ${top.where}</div><span>${section.format(top.from)} → ${section.format(top.to)} ${badge(top)}</span></li>`,
          ]
        : [];
    })
    .join('');

  return `<p class="summary"><b>${names[1]} against ${names[0]}:</b> ${total('better')} measurements are better, ${total('same')} the same and ${total('worse')} worse.</p>
<p class="note">Counts ${basis.times ? 'time, startup, ' : ''}memory, install size and cache. ${basis.times ? 'Time and memory count' : 'Memory counts'} as the same within 10%, or when the runs of the two versions overlap. Sizes count as the same within 2%.</p>
${worst ? `<h3>Biggest regression of each kind</h3>\n<ol>${worst}</ol>` : ''}`;
}

function renderCell(
  value: Value | undefined,
  format: Section['format'],
): string {
  if (!value) return '<td>n/a</td>';
  const title = value.detail ? ` title="${escapeHtml(value.detail)}"` : '';
  return `<td${title}>${format(value.amount)}</td>`;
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
              .map((v) => renderCell(v, section.format))
              .join('')}<td>${badge(compare(row, section, basis))}</td></tr>`,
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
      `<th scope="col">${names[1]}</th>`,
      '<th scope="col">Change</th>',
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
    return renderTable(
      section,
      ['<th scope="col">Measured</th>'],
      `<tbody>${rows.map((row) => `<tr><th scope="row">${row.label}</th>${renderCell(row.values[0], section.format)}</tr>`).join('\n')}</tbody>`,
    );
  }
  const columns = section.groups[0].rows.map((r) => r.label);
  const body = section.groups
    .map(
      (group) =>
        `<tr><th scope="row">${group.title}</th>${columns
          .map((label) =>
            renderCell(
              group.rows.find((r) => r.label === label)?.values[0],
              section.format,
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
  const [before, after] = headlineRow(sections)?.values ?? [];
  const local = to.install.label.includes('+')
    ? ` ${names[1]} is an unreleased commit on top of ${escapeHtml(to.install.version)}.`
    : '';

  return `<header>
<h1>hermex ${names[0]} vs ${names[1]}</h1>
<p>${before && after ? `Scanning ${escapeHtml(repo.name)} (${count(repo.files)} source files) took ${seconds(before.amount)} in ${names[0]} and takes ${seconds(after.amount)} in ${names[1]}.` : ''}${local}</p>
${basis.reasons.map((reason) => `<p class="warning"><b>Not measured under the same conditions.</b> ${reason}</p>`).join('\n')}
${renderSummary(names, sections, basis)}
</header>
<main>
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
  return `<header>
<h1>hermex ${name} benchmark</h1>
<p>Measured on ${artifact.date.slice(0, 10)}.${time ? ` Scanning ${escapeHtml(repo.name)} (${count(repo.files)} source files) takes ${seconds(time.amount)}.` : ''} <a href="../../index.html">Compare it with another version</a></p>
</header>
<main>
${sections.map((s) => renderVersionTable(artifact, s)).join('\n')}
<section>
<h2>Largest installed packages</h2>
<p>${artifact.install.packageCount} packages in node_modules.</p>
<div class="scroll"><table>
<thead><tr><th scope="col">Package</th><th scope="col">Size</th></tr></thead>
<tbody>${largest.map((p) => `<tr><th scope="row">${escapeHtml(p.name)}</th>${renderCell({ amount: p.bytes }, bytes)}</tr>`).join('\n')}</tbody>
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
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700&display=swap">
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
  --mut: light-dark(#525c66, #a3adb8);
  --line: light-dark(#d5d9dd, #343c45);
  --y: #ffd84a;
  --add: light-dark(#d5f0dc, #17402a);
  --del: light-dark(#fbdcdc, #4d2226);
}
* { box-sizing: border-box; min-width: 0; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 Manrope, system-ui, sans-serif; }
header, section, footer { max-width: 960px; margin: auto; padding: 32px 16px; }
section, footer { border-top: 1px solid var(--line); }
h1 { font-size: clamp(28px, 4vw, 38px); line-height: 1.12; margin: 0 0 12px; overflow-wrap: anywhere; }
h2 { font-size: 22px; line-height: 1.25; margin: 0 0 8px; }
h3 { font-size: 15px; margin: 20px 0 8px; }
p { max-width: 70ch; margin: 0 0 14px; }
a { color: inherit; text-underline-offset: 3px; }
:focus-visible { outline: 3px solid var(--y); outline-offset: 2px; }
.summary, .warning { max-width: none; padding: 12px 16px; border-radius: 8px; }
.summary { background: var(--y); color: #101418; }
.warning { background: var(--del); }
.note, section > p { color: var(--mut); font-size: 14px; }
ol, ul { list-style: none; margin: 0; padding: 0; }
ol li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 20px; padding: 8px 0; border-top: 1px solid var(--line); }
.scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { text-align: right; padding: 6px 12px; border-bottom: 1px solid var(--line); white-space: nowrap; vertical-align: bottom; }
th:first-child { text-align: left; padding-left: 0; white-space: normal; }
tbody th { font-weight: 400; }
thead small { display: block; font-weight: 400; color: var(--mut); }
tr.group th { padding-top: 18px; font-weight: 700; }
.badge { display: inline-block; padding: 0 6px; border-radius: 4px; }
.badge.better { background: var(--add); }
.badge.worse { background: var(--del); }
.badge.same { color: var(--mut); }
.facts th, .facts td { text-align: left; white-space: normal; overflow-wrap: anywhere; vertical-align: top; }
.list th, .list td { text-align: left; }
.list th:first-child { white-space: nowrap; }
.list td:nth-child(3) { white-space: normal; min-width: 220px; }
.picker { max-width: 960px; margin: auto; padding: 16px 16px 0; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
.picker select, .picker button { font: inherit; min-height: 40px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--ink); max-width: 100%; }
.hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 600px) {
  table { font-size: 14px; }
  th, td { padding-inline: 6px; }
  .facts th:first-child { width: 30%; }
}
`;
