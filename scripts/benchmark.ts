#!/usr/bin/env node
/**
 * Benchmark: install published hermex versions (or this checkout) the way a
 * user would, run them over pinned real-world repos, and write a report of
 * install size, wall time, peak memory, registry cache size and output size.
 *
 *   node scripts/benchmark.ts                                 2.11.1 vs this checkout
 *   node scripts/benchmark.ts --versions 2.11.1,3.0.0-beta.1,local
 *   node scripts/benchmark.ts --repos small,medium --runs 5
 *   node scripts/benchmark.ts --no-network                   skip registry scenarios
 *
 * Writes `results.json` and `report.md` to `--out` (default
 * `.benchmark/<timestamp>`); installs and repo checkouts go to `--work`
 * (default `<tmpdir>/hermex-benchmark`) and are reused between runs. Network scenarios hit registry.npmjs.org, so
 * their times vary between runs and machines; compare versions within one
 * report, not across reports.
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { gzipSync } from 'node:zlib';
import { cpus, tmpdir, totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ── What gets measured ───────────────────────────────────────────────────────

interface BenchRepo {
  id: 'small' | 'medium' | 'large';
  name: string;
  url: string;
  /** Pinned so two reports measure the same code. Bump deliberately. */
  sha: string;
  /** Runs per no-network scenario; the large repo is slow, so fewer. */
  runs: number;
  prepare?: (dir: string) => void;
}

/** hermex 2.x reads only the first YAML document of a pnpm 12 lockfile (#142). */
function stripPnpmBootDocument(dir: string): void {
  const file = join(dir, 'pnpm-lock.yaml');
  const text = readFileSync(file, 'utf8');
  const docs = text.split(/^---$/m).filter((d) => d.trim() !== '');
  if (docs.length > 1) writeFileSync(file, `---${docs.at(-1)}`);
}

const REPOS: BenchRepo[] = [
  {
    id: 'small',
    name: 'shadcn-ui/taxonomy',
    url: 'https://github.com/shadcn-ui/taxonomy.git',
    sha: '298a8857c7128a0d121e7f699dfd729f23b3966d',
    runs: 5,
  },
  {
    id: 'medium',
    name: 'excalidraw/excalidraw',
    url: 'https://github.com/excalidraw/excalidraw.git',
    sha: '9743fa54f920249a594305c9306e8204b6dbeaf7',
    runs: 5,
  },
  {
    id: 'large',
    name: 'supabase/supabase',
    url: 'https://github.com/supabase/supabase.git',
    sha: '0ceff90b31ed9aef92933a91308e8b682d2a36f9',
    runs: 3,
    prepare: stripPnpmBootDocument,
  },
];

type ScenarioId = 'default' | 'release-age' | 'release-age-all';

interface Scenario {
  id: ScenarioId;
  title: string;
  network: boolean;
  /** Config file body per major version; `null` runs with no config. */
  config: (major: number) => string | null;
}

const THRESHOLDS = '{ patch: 30, minor: 45, major: 60 }';

// The same policy spelled in each major's config syntax.
const SCENARIOS: Scenario[] = [
  {
    id: 'default',
    title: 'No config (no registry calls)',
    network: false,
    config: () => null,
  },
  {
    id: 'release-age',
    title: 'Release age, typical config',
    network: true,
    config: (major) =>
      major < 3
        ? `export default { releaseAge: { enabled: true, thresholds: ${THRESHOLDS} } };`
        : `export default { rules: { 'no-outdated-packages': [{ severity: 'warn', patterns: ['**'], thresholds: ${THRESHOLDS} }] } };`,
  },
  {
    id: 'release-age-all',
    title: "Release age, enforce everything (['**'] at error)",
    network: true,
    config: (major) =>
      major < 3
        ? `export default { releaseAge: { enabled: true, thresholds: ${THRESHOLDS}, enforceOn: ['**'] } };`
        : `export default { rules: { 'no-outdated-packages': [{ severity: 'error', patterns: ['**'], thresholds: ${THRESHOLDS} }] } };`,
  },
];

// ── CLI ──────────────────────────────────────────────────────────────────────

interface Options {
  versions: string[];
  repos: BenchRepo[];
  runs?: number;
  network: boolean;
  out: string;
  work: string;
}

function parseArgs(argv: string[]): Options {
  const value = (flag: string): string | undefined => {
    const i = argv.indexOf(flag);
    return i === -1 ? undefined : argv[i + 1];
  };
  const repoIds = (value('--repos') ?? 'small,medium,large').split(',');
  const unknown = repoIds.filter((id) => !REPOS.some((r) => r.id === id));
  if (unknown.length > 0)
    throw new Error(`Unknown --repos: ${unknown.join(', ')}`);
  const runs = value('--runs');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  // Outside the repo: the checked-out repos carry their own tests and configs,
  // which vitest, oxlint and oxfmt would otherwise pick up.
  const work = resolve(value('--work') ?? join(tmpdir(), 'hermex-benchmark'));
  return {
    versions: (value('--versions') ?? '2.11.1,local').split(','),
    repos: REPOS.filter((r) => repoIds.includes(r.id)),
    runs: runs === undefined ? undefined : Number(runs),
    network: !argv.includes('--no-network'),
    out: resolve(value('--out') ?? join(repoRoot, '.benchmark', stamp)),
    work,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function run(cmd: string, args: string[], cwd: string): string {
  const result = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 1 << 30,
  });
  if (result.status !== 0) {
    throw new Error(
      `${cmd} ${args.join(' ')} failed in ${cwd}:\n${result.stderr}`,
    );
  }
  return result.stdout;
}

/** Bytes on disk under `dir`, not following symlinks, plus the file count. */
function dirSize(dir: string): { bytes: number; files: number } {
  if (!existsSync(dir)) return { bytes: 0, files: 0 };
  let bytes = 0;
  let files = 0;
  for (const entry of readdirSync(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    bytes += statSync(join(entry.parentPath, entry.name)).size;
    files++;
  }
  return { bytes, files };
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

// ── Install ──────────────────────────────────────────────────────────────────

interface Install {
  label: string;
  version: string;
  major: number;
  cli: string;
  tarballBytes: number;
  unpackedBytes: number;
  nodeModulesBytes: number;
  packageCount: number;
  /** Top-level `node_modules` entries by size, largest first. */
  topPackages: Array<{ name: string; bytes: number }>;
  /** Kept in results.json only: too noisy to compare (network, pnpm's own caches). */
  installSeconds: number;
  startupMs: number;
}

function packLocal(dest: string): string {
  run('pnpm', ['run', 'build'], repoRoot);
  const out = run('pnpm', ['pack', '--pack-destination', dest], repoRoot);
  const tgz = out.trim().split('\n').at(-1);
  if (!tgz?.endsWith('.tgz'))
    throw new Error(`pnpm pack printed no tarball:\n${out}`);
  return tgz;
}

async function fetchTarball(version: string, dest: string): Promise<string> {
  const meta = await fetch(`https://registry.npmjs.org/hermex/${version}`);
  if (!meta.ok)
    throw new Error(`hermex@${version}: registry answered ${meta.status}`);
  const { dist } = (await meta.json()) as { dist: { tarball: string } };
  const res = await fetch(dist.tarball);
  if (!res.ok) throw new Error(`${dist.tarball}: ${res.status}`);
  const tgz = join(dest, `hermex-${version}.tgz`);
  writeFileSync(tgz, Buffer.from(await res.arrayBuffer()));
  return tgz;
}

async function install(spec: string, work: string): Promise<Install> {
  const dir = join(work, 'installs', spec);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const tgz = spec === 'local' ? packLocal(dir) : await fetchTarball(spec, dir);
  writeFileSync(
    join(dir, 'package.json'),
    '{ "name": "bench", "private": true }\n',
  );

  // Hoisted, so node_modules is real directories a user would download;
  // release age 0, so a version published today is not held back.
  const started = performance.now();
  run(
    'pnpm',
    [
      'add',
      tgz,
      '--config.node-linker=hoisted',
      '--config.minimum-release-age=0',
      // Private store and metadata cache, so every install is cold.
      '--store-dir',
      join(dir, '.store'),
      `--config.cache-dir=${join(dir, '.cache')}`,
      '--ignore-scripts',
    ],
    dir,
  );
  const installSeconds = (performance.now() - started) / 1000;

  const nm = join(dir, 'node_modules');
  const pkg = JSON.parse(
    readFileSync(join(nm, 'hermex', 'package.json'), 'utf8'),
  ) as {
    version: string;
  };
  const topPackages = readdirSync(nm)
    .filter((n) => !n.startsWith('.'))
    .flatMap((n) =>
      n.startsWith('@')
        ? readdirSync(join(nm, n)).map((s) => `${n}/${s}`)
        : [n],
    )
    .filter((n) => !lstatSync(join(nm, n)).isSymbolicLink())
    .map((name) => ({ name, bytes: dirSize(join(nm, name)).bytes }))
    .sort((a, b) => b.bytes - a.bytes);

  const cli = join(nm, 'hermex', 'dist', 'cli.mjs');
  const startups: number[] = [];
  for (let i = 0; i < 6; i++) {
    const t = performance.now();
    run(process.execPath, [cli, '--version'], dir);
    if (i > 0) startups.push(performance.now() - t);
  }

  return {
    label:
      spec === 'local'
        ? `${pkg.version}+${run('git', ['rev-parse', '--short', 'HEAD'], repoRoot).trim()}`
        : pkg.version,
    version: pkg.version,
    major: Number(pkg.version.split('.')[0]),
    cli,
    tarballBytes: statSync(tgz).size,
    unpackedBytes: dirSize(join(nm, 'hermex')).bytes,
    nodeModulesBytes: dirSize(nm).bytes,
    packageCount: topPackages.length,
    topPackages: topPackages.slice(0, 8),
    installSeconds,
    startupMs: median(startups),
  };
}

// ── Repos ────────────────────────────────────────────────────────────────────

function checkout(
  repo: BenchRepo,
  work: string,
): { dir: string; files: number } {
  const dir = join(work, 'repos', repo.id);
  if (!existsSync(join(dir, '.git'))) {
    mkdirSync(dir, { recursive: true });
    run('git', ['init', '-q'], dir);
    run('git', ['remote', 'add', 'origin', repo.url], dir);
  }
  run('git', ['fetch', '-q', '--depth', '1', 'origin', repo.sha], dir);
  run('git', ['checkout', '-q', '--force', repo.sha], dir);
  run('git', ['clean', '-qfdx'], dir);
  repo.prepare?.(dir);
  const files = run('git', ['ls-files', '*.ts', '*.tsx', '*.js', '*.jsx'], dir)
    .split('\n')
    .filter(Boolean).length;
  return { dir, files };
}

// ── Runs ─────────────────────────────────────────────────────────────────────

type CacheState = 'none' | 'cold' | 'warm';

interface Sample {
  wallSeconds: number;
  peakRssMb: number;
  exitCode: number;
  stdoutBytes: number;
}

interface Measurement {
  /** The install's label, unique per run. */
  version: string;
  repo: BenchRepo['id'];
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

/** Loaded with `--import` so the child reports its own peak RSS on exit. */
const RSS_PRELOAD = `
import { writeFileSync } from 'node:fs';
process.on('exit', () => {
  writeFileSync(process.env.HERMEX_BENCH_RSS, String(process.resourceUsage().maxRSS));
});
`;

function runOnce(
  inst: Install,
  cwd: string,
  args: string[],
  home: string,
  scratch: string,
): { sample: Sample; stdout: string } {
  const rssFile = join(scratch, 'rss.txt');
  rmSync(rssFile, { force: true });
  const started = performance.now();
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      `data:text/javascript,${encodeURIComponent(RSS_PRELOAD)}`,
      inst.cli,
      ...args,
    ],
    {
      cwd,
      encoding: 'utf8',
      maxBuffer: 1 << 30,
      // HOME and USERPROFILE isolate ~/.hermex/cache per version and scenario.
      env: {
        ...process.env,
        HOME: home,
        USERPROFILE: home,
        NO_COLOR: '1',
        HERMEX_BENCH_RSS: rssFile,
      },
    },
  );
  const wallSeconds = (performance.now() - started) / 1000;
  const rssKb = existsSync(rssFile) ? Number(readFileSync(rssFile, 'utf8')) : 0;
  if (result.status === null || result.status > 1) {
    throw new Error(
      `hermex ${inst.label} ${args.join(' ')} failed in ${cwd}:\n${result.stderr}`,
    );
  }
  return {
    sample: {
      wallSeconds,
      peakRssMb: rssKb / 1024,
      exitCode: result.status,
      stdoutBytes: Buffer.byteLength(result.stdout),
    },
    stdout: result.stdout,
  };
}

function describeJson(stdout: string): Measurement['json'] {
  const data = JSON.parse(stdout) as Record<string, unknown>;
  const minified = JSON.stringify(data);
  return {
    prettyBytes: Buffer.byteLength(stdout),
    minifiedBytes: Buffer.byteLength(minified),
    gzipBytes: gzipSync(stdout).length,
    packages: Array.isArray(data.packages) ? data.packages.length : 0,
    topLevelBytes: Object.fromEntries(
      Object.entries(data).map(([k, v]) => [
        k,
        Buffer.byteLength(JSON.stringify(v)),
      ]),
    ),
  };
}

function measure(
  inst: Install,
  repo: BenchRepo,
  repoDir: string,
  scenario: Scenario,
  opts: Options,
  log: (line: string) => void,
): Measurement[] {
  const slug = `${inst.label}-${repo.id}-${scenario.id}`;
  const scratch = join(opts.work, 'runs', slug);
  const home = join(scratch, 'home');
  mkdirSync(scratch, { recursive: true });

  const body = scenario.config(inst.major);
  const configArgs: string[] = [];
  if (body !== null) {
    const configFile = join(scratch, 'hermex.config.ts');
    writeFileSync(configFile, `${body}\n`);
    configArgs.push('--config', configFile);
  }

  const runs = opts.runs ?? repo.runs;
  const plan: Array<{
    format: 'json' | 'human';
    cache: CacheState;
    runs: number;
  }> = scenario.network
    ? [
        {
          format: 'json',
          cache: 'cold',
          runs: Math.max(1, Math.min(2, runs - 1)),
        },
        { format: 'json', cache: 'warm', runs: Math.max(1, Math.min(3, runs)) },
        { format: 'human', cache: 'warm', runs: 1 },
      ]
    : [
        { format: 'json', cache: 'none', runs },
        {
          format: 'human',
          cache: 'none',
          runs: Math.max(1, Math.ceil(runs / 2)),
        },
      ];

  const out: Measurement[] = [];
  for (const step of plan) {
    const samples: Sample[] = [];
    let stdout = '';
    for (let i = 0; i < step.runs; i++) {
      if (step.cache !== 'warm') rmSync(home, { recursive: true, force: true });
      mkdirSync(home, { recursive: true });
      const r = runOnce(
        inst,
        repoDir,
        ['scan', '--format', step.format, ...configArgs],
        home,
        scratch,
      );
      samples.push(r.sample);
      stdout = r.stdout;
    }
    const cache = dirSize(join(home, '.hermex'));
    const m: Measurement = {
      version: inst.label,
      repo: repo.id,
      scenario: scenario.id,
      format: step.format,
      cache: step.cache,
      samples,
      cacheBytes: cache.bytes,
      cacheFiles: cache.files,
      json: step.format === 'json' ? describeJson(stdout) : undefined,
    };
    log(
      `  ${inst.label} ${repo.id} ${scenario.id} ${step.format}/${step.cache}: ` +
        `${median(samples.map((s) => s.wallSeconds)).toFixed(2)} s, ` +
        `${Math.max(...samples.map((s) => s.peakRssMb)).toFixed(0)} MB`,
    );
    out.push(m);
  }
  return out;
}

// ── Report ───────────────────────────────────────────────────────────────────

const mb = (b: number): string => `${(b / 1e6).toFixed(1)} MB`;
const kb = (b: number): string =>
  `${Math.round(b / 1e3).toLocaleString('en-US')} KB`;
const secs = (s: number): string =>
  s < 10 ? `${s.toFixed(2)} s` : `${s.toFixed(1)} s`;

function table(header: string[], rows: string[][]): string {
  return [
    `| ${header.join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');
}

function renderReport(
  installs: Install[],
  repos: Array<BenchRepo & { files: number }>,
  results: Measurement[],
): string {
  const find = (
    v: string,
    repo: string,
    sc: ScenarioId,
    format: string,
    cache: CacheState,
  ) =>
    results.find(
      (m) =>
        m.version === v &&
        m.repo === repo &&
        m.scenario === sc &&
        m.format === format &&
        m.cache === cache,
    );
  const cell = (
    m: Measurement | undefined,
    pick: (m: Measurement) => string,
  ): string => (m ? pick(m) : '—');
  const wall = (m: Measurement) =>
    secs(median(m.samples.map((s) => s.wallSeconds)));
  const rss = (m: Measurement) =>
    `${Math.max(...m.samples.map((s) => s.peakRssMb)).toFixed(0)} MB`;
  const labels = installs.map((i) => i.label);

  const parts: string[] = [
    `# hermex benchmark: ${labels.join(' vs ')}`,
    '',
    `Node ${process.version}, ${process.platform}-${process.arch}, ${cpus().length} CPUs, ` +
      `${Math.round(totalmem() / 2 ** 30)} GB RAM. Medians; network runs hit registry.npmjs.org.`,
    '',
    '## Install',
    '',
    table(
      ['Metric', ...labels],
      [
        ['Tarball', ...installs.map((i) => kb(i.tarballBytes))],
        ['hermex unpacked', ...installs.map((i) => kb(i.unpackedBytes))],
        ['node_modules', ...installs.map((i) => mb(i.nodeModulesBytes))],
        ['Packages', ...installs.map((i) => String(i.packageCount))],
        [
          'Startup (--version)',
          ...installs.map((i) => `${Math.round(i.startupMs)} ms`),
        ],
      ],
    ),
    '',
    'Largest packages:',
    '',
    ...installs.map(
      (i) =>
        `- ${i.label}: ${i.topPackages
          .slice(0, 5)
          .map((p) => `${p.name} ${mb(p.bytes)}`)
          .join(', ')}`,
    ),
    '',
    '## Repos',
    '',
    table(
      ['Repo', 'Commit', 'Source files'],
      repos.map((r) => [
        `${r.id}: ${r.name}`,
        r.sha.slice(0, 7),
        r.files.toLocaleString('en-US'),
      ]),
    ),
  ];

  for (const sc of SCENARIOS) {
    const caches: CacheState[] = sc.network ? ['cold', 'warm'] : ['none'];
    const scRows = repos.flatMap((r) =>
      caches.map((c) => {
        const ms = installs.map((i) => find(i.label, r.id, sc.id, 'json', c));
        return [
          `${r.id}${c === 'none' ? '' : `, ${c}`}`,
          ...ms.map((m) => cell(m, wall)),
          ...ms.map((m) => cell(m, rss)),
          // One cache file per package fetched from the registry.
          ...(sc.network
            ? ms.map((m) => cell(m, (x) => String(x.cacheFiles)))
            : []),
          ...(sc.network
            ? ms.map((m) => cell(m, (x) => mb(x.cacheBytes)))
            : []),
        ];
      }),
    );
    if (scRows.every((row) => row.slice(1).every((c) => c === '—'))) continue;
    parts.push(
      '',
      `## ${sc.title}`,
      '',
      table(
        [
          'Repo',
          ...labels.map((l) => `Time ${l}`),
          ...labels.map((l) => `Memory ${l}`),
          ...(sc.network ? labels.map((l) => `Lookups ${l}`) : []),
          ...(sc.network ? labels.map((l) => `Cache ${l}`) : []),
        ],
        scRows,
      ),
    );
  }

  const sizeRows = repos.flatMap((r) =>
    SCENARIOS.map((sc) => {
      const cache: CacheState = sc.network ? 'warm' : 'none';
      const js = installs.map((i) => find(i.label, r.id, sc.id, 'json', cache));
      const hu = installs.map((i) =>
        find(i.label, r.id, sc.id, 'human', cache),
      );
      return [
        `${r.id}, ${sc.id}`,
        ...js.map((m) => cell(m, (x) => kb(x.json?.prettyBytes ?? 0))),
        ...js.map((m) => cell(m, (x) => kb(x.json?.gzipBytes ?? 0))),
        ...hu.map((m) => cell(m, (x) => kb(x.samples[0].stdoutBytes))),
      ];
    }),
  );
  parts.push(
    '',
    '## Output size',
    '',
    table(
      [
        'Repo, scenario',
        ...labels.map((l) => `JSON ${l}`),
        ...labels.map((l) => `JSON gzip ${l}`),
        ...labels.map((l) => `Console ${l}`),
      ],
      sizeRows.filter((row) => row.slice(1).some((c) => c !== '—')),
    ),
    '',
  );
  return parts.join('\n');
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  mkdirSync(opts.out, { recursive: true });
  mkdirSync(opts.work, { recursive: true });
  const log = (line: string) => process.stderr.write(`${line}\n`);

  log(`Installing ${opts.versions.join(', ')}`);
  const installs: Install[] = [];
  for (const v of opts.versions) installs.push(await install(v, opts.work));

  const repos = opts.repos.map((repo) => {
    log(`Checking out ${repo.name}@${repo.sha.slice(0, 7)}`);
    return { ...repo, ...checkout(repo, opts.work) };
  });

  const results: Measurement[] = [];
  for (const repo of repos) {
    for (const scenario of SCENARIOS) {
      if (scenario.network && !opts.network) continue;
      for (const inst of installs) {
        results.push(...measure(inst, repo, repo.dir, scenario, opts, log));
      }
    }
  }

  const stripped = repos.map(({ prepare: _prepare, dir: _dir, ...r }) => r);
  writeFileSync(
    join(opts.out, 'results.json'),
    `${JSON.stringify({ node: process.version, installs, repos: stripped, results }, null, 2)}\n`,
  );
  writeFileSync(
    join(opts.out, 'report.md'),
    renderReport(installs, repos, results),
  );
  log(`Wrote ${join(opts.out, 'report.md')}`);
}

await main();
