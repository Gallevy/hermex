#!/usr/bin/env node
/**
 * Benchmark: install published hermex versions (or this checkout) the way a
 * user would, run them over pinned real-world repos, and store install size,
 * wall time, peak memory, registry cache size and output size.
 *
 *   node scripts/benchmark.ts                                 this checkout
 *   node scripts/benchmark.ts --versions 2.11.1,beta,local
 *   node scripts/benchmark.ts --repos small,medium --runs 5
 *   node scripts/benchmark.ts --no-network                   skip registry scenarios
 *
 * Writes one artifact per version, `<out>/<label>/results.json` (`--out`
 * defaults to `.benchmark/versions`). scripts/benchmark-site.ts turns the
 * artifacts into pages, so a version is measured once and compared later.
 *
 * An artifact records the machine and the checksum of this file, because times
 * only compare between runs on the same machine, and rows only compare between
 * runs of the same script. Every edit here changes the checksum: keep
 * presentation in scripts/benchmark-report.ts.
 *
 * Installs and repo checkouts go to `--work` (default
 * `<tmpdir>/hermex-benchmark`) and are reused between runs. Network scenarios
 * hit registry.npmjs.org, so their times also vary with the network.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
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
import type {
  BenchmarkArtifact,
  CacheState,
  Install,
  Measurement,
  RepoId,
  Sample,
  ScenarioId,
} from './benchmark-report.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ── What gets measured ───────────────────────────────────────────────────────

interface BenchRepo {
  id: RepoId;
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

interface Scenario {
  id: ScenarioId;
  network: boolean;
  /** Config file body per major version; `null` runs with no config. */
  config: (major: number) => string | null;
}

const THRESHOLDS = '{ patch: 30, minor: 45, major: 60 }';

// The same policy spelled in each major's config syntax.
const SCENARIOS: Scenario[] = [
  {
    id: 'default',
    network: false,
    config: () => null,
  },
  {
    id: 'release-age',
    network: true,
    config: (major) =>
      major < 3
        ? `export default { releaseAge: { enabled: true, thresholds: ${THRESHOLDS} } };`
        : `export default { rules: { 'no-outdated-packages': [{ severity: 'warn', patterns: ['**'], thresholds: ${THRESHOLDS} }] } };`,
  },
  {
    id: 'release-age-all',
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
  // Outside the repo: the checked-out repos carry their own tests and configs,
  // which vitest, oxlint and oxfmt would otherwise pick up.
  const work = resolve(value('--work') ?? join(tmpdir(), 'hermex-benchmark'));
  return {
    versions: (value('--versions') ?? 'local').split(','),
    repos: REPOS.filter((r) => repoIds.includes(r.id)),
    runs: runs === undefined ? undefined : Number(runs),
    network: !argv.includes('--no-network'),
    out: resolve(value('--out') ?? join(repoRoot, '.benchmark', 'versions')),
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

// ── Install ──────────────────────────────────────────────────────────────────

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

/** An install on disk: what the artifact records, plus where to run it. */
type RunnableInstall = Install & { cli: string };

async function install(spec: string, work: string): Promise<RunnableInstall> {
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
    startupMs: startups,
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

/** Loaded with `--import` so the child reports its own peak RSS on exit. */
const RSS_PRELOAD = `
import { writeFileSync } from 'node:fs';
process.on('exit', () => {
  writeFileSync(process.env.HERMEX_BENCH_RSS, String(process.resourceUsage().maxRSS));
});
`;

function runOnce(
  inst: RunnableInstall,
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
  inst: RunnableInstall,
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
        `${Math.min(...samples.map((s) => s.wallSeconds)).toFixed(2)} s, ` +
        `${Math.max(...samples.map((s) => s.peakRssMb)).toFixed(0)} MB`,
    );
    out.push(m);
  }
  return out;
}

// ── Main ─────────────────────────────────────────────────────────────────────

/** Line endings are normalized, so a Windows checkout has the same checksum. */
function ownChecksum(): string {
  const source = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  return createHash('sha256')
    .update(source.replaceAll('\r\n', '\n'))
    .digest('hex');
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const generatorSha256 = ownChecksum();
  mkdirSync(opts.work, { recursive: true });
  const log = (line: string) => process.stderr.write(`${line}\n`);

  const repos = opts.repos.map((repo) => {
    log(`Checking out ${repo.name}@${repo.sha.slice(0, 7)}`);
    return { ...repo, ...checkout(repo, opts.work) };
  });

  for (const spec of opts.versions) {
    log(`Installing ${spec}`);
    const { cli, ...installed } = await install(spec, opts.work);

    const date = new Date().toISOString();
    const results: Measurement[] = [];
    for (const repo of repos) {
      for (const scenario of SCENARIOS) {
        if (scenario.network && !opts.network) continue;
        results.push(
          ...measure(
            { cli, ...installed },
            repo,
            repo.dir,
            scenario,
            opts,
            log,
          ),
        );
      }
    }

    const artifact: BenchmarkArtifact = {
      date,
      node: process.version,
      machine: {
        platform: `${process.platform}-${process.arch}`,
        cpuModel: cpus()[0].model.trim(),
        cpus: cpus().length,
        memoryGb: Math.round(totalmem() / 2 ** 30),
      },
      generatorSha256,
      install: installed,
      repos: repos.map(({ id, name, url, sha, files }) => ({
        id,
        name,
        url,
        sha,
        files,
      })),
      results,
    };
    const dir = join(opts.out, installed.label);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'results.json'),
      `${JSON.stringify(artifact, null, 2)}\n`,
    );
    log(`Wrote ${join(dir, 'results.json')}`);
  }
}

await main();
