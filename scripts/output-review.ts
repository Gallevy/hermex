#!/usr/bin/env node
/**
 * Output review: run the real CLI over `fixtures/` twice — once from this
 * working tree, once from a reference build of the target branch over
 * *that* checkout's fixtures — and diff what the two actually printed.
 *
 * Each build is paired with the config it shipped with, which is what lets
 * a PR that adds a rule still have a baseline: the target branch's hermex
 * reads the target branch's config, a config it understands. See
 * `runCase`.
 *
 * Hermex's value is its output and its verdict, and unit tests do not look
 * at either. This runner does the loop a human was doing by hand — run the
 * command, read what came out, decide whether it is right — and turns the
 * "decide" half into a reviewable diff.
 *
 * Nothing is committed for this to work against: there is no baseline file
 * to remember to refresh, and nothing to hand-edit, because both sides of
 * every comparison are always freshly executed code (see `buildReference`).
 * A real diff is just informational here — `pnpm run test:output` reports
 * it but does not fail because of it, since a changed output isn't
 * necessarily a bug. Whether it's an *approved* change is a separate,
 * human question — see the `output-approval` job in
 * `.github/workflows/output-review.yaml`.
 *
 *   pnpm run test:output                    compare against origin/main
 *   pnpm run test:output -- --against beta  compare against another branch
 *   pnpm run test:output -- --filter comply
 *
 * The matrix lives in `fixtures/cases.ts`. Nothing here knows the case
 * list, the CI matrix or the PR comment rows — they all read that file.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mapPool } from '../src/utils/pool.ts';
import { usesSection, usesSummary } from './output-review-uses.ts';
import type { TracedUse, UsesReport } from './output-review-uses.ts';

// ── The contract fixtures/cases.ts is written against ────────────────────────

export interface FixtureCase {
  /** Artifact directory, job-summary anchor and PR-comment row key. */
  name: string;
  /** What a reviewer is being asked to confirm. Printed next to the output. */
  proves: string;
  /** Working directory to run in, relative to `fixtures/`. */
  cwd: string;
  /** CLI arguments. `{OUT}` is replaced with a scratch dir outside the repo. */
  args: string[];
  /**
   * Environment overrides on top of the pinned base environment. `null`
   * removes a variable — that is how the colour cases escape `NO_COLOR`.
   */
  env?: Record<string, string | null>;
  /**
   * Arguments of a run in `fixtures/` whose stdout is saved to
   * `{OUT}/scan.json` first, for a case that reads it with `--from`.
   */
  savedScan?: string[];
  /** Files the case writes into `{OUT}`, captured as artifacts. */
  writes?: string[];
  /** Serve `fixtures/registry/timelines.ts` instead of reaching the network. */
  registry?: boolean;
  /** Also keep the raw, un-stripped stdout, so escape sequences are diffed. */
  keepAnsi?: boolean;
  /**
   * Strings that must not appear in stdout. An absence a reviewer would
   * have to notice is an absence nobody notices — this states it, and the
   * `suppressed-sections-stay-absent` invariant enforces it.
   */
  absent?: string[];
  /** The exit code this case is asserting. A mismatch always fails the run. */
  expectExit: number;
  /**
   * Prose for the case dossier that nothing here can derive — what a
   * reviewer should look at first, why the expected output has the shape it
   * has, which issue the case is holding open. Everything else in
   * `fixtures/cases/<name>.md` is generated from the fields above.
   */
  notes?: string;
}

interface FixtureRelease {
  daysAgo: number;
  deprecated?: string;
}

interface FixtureTimeline {
  latest: string;
  releases: Record<string, FixtureRelease>;
}

/** One captured file: `stdout.txt`, `exit-code.txt`, `summary.md`, … */
type Artifacts = Record<string, string>;

/** Scrubbed but not ANSI-stripped — what the CLI really wrote. */
export interface RawCapture {
  stdout: string;
  stderr: string;
}

/** What one build did with one case. */
interface CaseRun {
  artifacts: Artifacts;
  status: number;
  raw: RawCapture;
  /** Undefined when the build wrote no list of the uses it counted. */
  uses?: TracedUse[];
}

export interface CaseResult {
  fixture: FixtureCase;
  artifacts: Artifacts;
  raw: RawCapture;
  /** Set when the process exit code did not match `expectExit`. */
  exitMismatch?: { expected: number; actual: number };
  /**
   * What the target branch's build did with this case. Kept so the report can
   * tell "the output changed" from "there was no baseline at all" — see
   * `hasNoBaseline`. Absent only in unit tests, which build results directly.
   */
  reference?: { status: number; raw: RawCapture; uses?: TracedUse[] };
  /** The code behind this run's counts. Absent when nothing was scanned. */
  uses?: TracedUse[];
  changed: string[];
  added: string[];
  removed: string[];
  /** Per-artifact changes, with the line numbers the PR comment links at. */
  fileDiffs: FileDiff[];
  /** The same thing rendered, for the job summary. */
  diff: string;
}

// ── Paths ────────────────────────────────────────────────────────────────────

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(ROOT, 'dist', 'cli.mjs');
const FIXTURES = join(ROOT, 'fixtures');
const REPORT_DIR = join(ROOT, '.output-review');
const REFERENCE_DIR = join(REPORT_DIR, 'reference');

// ── Determinism ──────────────────────────────────────────────────────────────

/**
 * The environment every case starts from. Inheriting the caller's
 * environment is what makes "works on my machine" baselines: colour depends
 * on whether a TTY is attached, the release-age cache depends on whatever a
 * previous run left in `~/.hermex`, and a stray `HERMEX_*` variable changes
 * the verdict. Pin all of it, and let a case opt out explicitly.
 */
let pinnedGit: Record<string, string> | undefined;

/**
 * Points git at an empty repo whose only commit always has the same hash.
 * `commit` in the JSON would otherwise change with every commit to this repo,
 * and disappear whenever the working tree has changes.
 */
function pinGit(): Record<string, string> {
  if (pinnedGit) return pinnedGit;

  const root = mkdtempSync(join(tmpdir(), 'hermex-output-git-'));
  process.on('exit', () => rmSync(root, { recursive: true, force: true }));
  const date = '2000-01-01T00:00:00Z';
  const identity = { name: 'fixture', email: 'fixture@example.com' };
  const env = { GIT_DIR: join(root, '.git'), GIT_WORK_TREE: root };
  for (const args of [
    ['init', '-q'],
    ['-c', 'commit.gpgsign=false', 'commit', '-qm', 'x', '--allow-empty'],
  ]) {
    const result = spawnSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      env: {
        ...process.env,
        ...env,
        GIT_AUTHOR_NAME: identity.name,
        GIT_AUTHOR_EMAIL: identity.email,
        GIT_AUTHOR_DATE: date,
        GIT_COMMITTER_NAME: identity.name,
        GIT_COMMITTER_EMAIL: identity.email,
        GIT_COMMITTER_DATE: date,
      },
    });
    if (result.status !== 0) {
      throw new Error(`Could not create the pinned git repo: ${result.stderr}`);
    }
  }
  pinnedGit = env;
  return env;
}

function baseEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    // HERMEX_* is dropped rather than overridden: the set is open-ended, so
    // listing the ones to unset would silently rot as new ones are added.
    if (value === undefined || key.startsWith('HERMEX_')) continue;
    env[key] = value;
  }
  return {
    ...env,
    ...pinGit(),
    NO_COLOR: '1',
    FORCE_COLOR: '0',
    CI: '1',
    // Most of a run is Node compiling the same modules again.
    NODE_COMPILE_CACHE: join(REPORT_DIR, 'compile-cache'),
    TERM: 'xterm-256color',
    COLUMNS: '100',
    HERMEX_REGISTRY_CACHE_DISABLED: '1',
    // The waits don't show in the output. `tests/npm-registry/retry.test.ts`
    // covers them.
    HERMEX_FIXTURE_SKIP_RETRY_WAITS: '1',
  };
}

// The escape-sequence pattern, kept as a source string so the global
// (replace) and non-global (test) forms cannot drift. .test() on a /g/
// regex is stateful, so the two genuinely have to be separate objects.
const ANSI_ESCAPE = '\\u001B\\[[0-9;]*m';
const ANSI_ESCAPE_PATTERN = new RegExp(ANSI_ESCAPE, 'g');
const ANSI_ESCAPE_TEST = new RegExp(ANSI_ESCAPE);

function hasAnsi(text: string): boolean {
  return ANSI_ESCAPE_TEST.test(text);
}

function stripAnsi(text: string): string {
  return text.replace(ANSI_ESCAPE_PATTERN, '');
}

/**
 * Removes everything that differs between two runs of identical code, so a
 * diff only ever shows a change in behaviour.
 *
 * Anything not pinned here has to be pinned somewhere else: the release-age
 * timeline is recorded in days-before-now rather than dates
 * (`fixtures/registry/timelines.ts`), and file discovery is sorted at the
 * source (`src/utils/file-utils.ts`) rather than sorted after the fact —
 * scrubbing glob order would hide a real ordering regression instead of
 * reporting it.
 */
export function scrub(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    // Absolute paths, in every spelling Node might print them: a POSIX
    // path, a Windows path, and a file:// URL.
    .split(ROOT)
    .join('<repo>')
    .split(ROOT.replace(/\\/g, '/'))
    .join('<repo>')
    .split(pathToFileURL(ROOT).href)
    .join('<repo>')
    // Path separators, so a baseline recorded on Windows matches one
    // recorded on the Linux runner. Nothing else in the output contains a
    // backslash — table borders are box-drawing characters and colour is
    // real escape bytes, not text.
    .replace(/\\/g, '/')
    // The reference worktree is named after the commit it was built from,
    // so a stack trace out of the reference CLI carries a SHA that changes
    // every time the target branch moves. Left alone it marks `stderr.txt`
    // as changed for a reason that is not a code change — the same class of
    // noise as the version below.
    .replace(/(<repo>\/\.output-review\/reference\/)[0-9a-f]{40}/g, '$1<sha>')
    // hermex's own version, which changes on every release and would
    // otherwise mark all 19 cases as changed. Package versions in the
    // tables and in `packages[]` are fixture data and stay untouched; the
    // JSON rule matches only the top-level key, at indent two.
    .replace(/hermex v\d+\.\d+\.\d+[^\s]*/g, 'hermex v<version>')
    .replace(/^ {2}"version": "[^"]*"/m, '  "version": "<version>"')
    // A Node warning would otherwise carry the process id.
    .replace(/\(node:\d+\)/g, '(node:<pid>)');
}

// ── Offline registry ─────────────────────────────────────────────────────────

/**
 * Serves `fixtures/registry/timelines.ts` as npm registry documents, with
 * every `daysAgo` resolved against a single "now" captured at startup.
 *
 * Release age is the one part of hermex that reaches the network, so
 * without this the flagged set would change with the calendar and with
 * network weather, and the diff would be noise.
 */
async function startRegistry(): Promise<{ url: string; close: () => void }> {
  const module = (await import(
    pathToFileURL(join(FIXTURES, 'registry', 'timelines.ts')).href
  )) as { RELEASE_TIMELINES: Record<string, FixtureTimeline> };

  const now = Date.now();
  const isoDaysAgo = (days: number) =>
    new Date(now - days * 24 * 60 * 60 * 1000).toISOString();

  const documents: Record<string, unknown> = {};
  for (const [name, timeline] of Object.entries(module.RELEASE_TIMELINES)) {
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

  const server: Server = createServer((request, response) => {
    const name = decodeURIComponent((request.url ?? '/').slice(1));
    const document = documents[name];
    if (!document) {
      response.writeHead(404, { 'content-type': 'application/json' });
      response.end('{}');
      return;
    }
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(document));
  });

  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('Fixture registry did not bind to a port');
  }

  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () => server.close(),
  };
}

// ── Running one case ─────────────────────────────────────────────────────────

/**
 * Runs the CLI and collects everything it emitted.
 *
 * Asynchronous on purpose: `spawnSync` blocks this process's event loop, so
 * the offline registry — an HTTP server living in this process — could
 * never answer the child, and every release-age lookup would silently come
 * back "registry unreachable".
 */
function spawnCapture(
  args: string[],
  options: { cwd: string; env: Record<string, string> },
): Promise<{ status: number; stdout: string; stderr: string }> {
  return new Promise((settle, fail) => {
    const child = spawn('node', args, {
      ...options,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => (stdout += chunk));
    child.stderr.on('data', (chunk: string) => (stderr += chunk));
    child.on('error', fail);
    child.on('close', (code) => settle({ status: code ?? -1, stdout, stderr }));
  });
}

/**
 * Runs one fixture with a specific CLI build, against a specific
 * `fixtures/` tree. Each side of a comparison runs in its own checkout:
 * this tree's CLI over this tree's fixtures, the reference build over the
 * reference checkout's fixtures.
 *
 * That pairing is the point. Running both builds over *this* tree's
 * fixtures isolates "what does the tool do differently with identical
 * input", which sounds tighter and is the wrong question: a config is
 * input too. `HermexConfigSchema` is `.strict()`, so a PR that adds a
 * rule gives the target branch's hermex a key it has never heard of, and
 * it rejects the whole config and prints nothing — the case that renders
 * that rule loses its baseline precisely when a reviewer most needs one
 * (#178, and see `hasNoBaseline`). Pairing each build with the config it
 * shipped with asks the question the review is actually for: what changes
 * about the output a user sees?
 *
 * The cost is that a fixture edit now shows up in the diff alongside a
 * renderer change. That is the honest reading — both are things this PR
 * changes about hermex's output — and the case page diffs the two configs
 * when they are not the same (see `configBlock`).
 */
async function runCase(
  fixture: FixtureCase,
  registryUrl: string | null,
  cliPath: string,
  fixturesRoot: string,
): Promise<CaseRun> {
  const scratch = mkdtempSync(join(tmpdir(), `hermex-output-${fixture.name}-`));
  try {
    const args = fixture.args.map((arg) => arg.replace('{OUT}', scratch));
    const env = baseEnv();
    if (registryUrl) env['HERMEX_FIXTURE_REGISTRY'] = registryUrl;
    const tracePath = join(scratch, 'usage-trace.json');
    env['HERMEX_FIXTURE_USAGE_TRACE'] = tracePath;
    for (const [key, value] of Object.entries(fixture.env ?? {})) {
      if (value === null) delete env[key];
      else env[key] = value;
    }

    if (fixture.savedScan) {
      const saved = await spawnCapture([cliPath, ...fixture.savedScan], {
        cwd: fixturesRoot,
        env,
      });
      writeFileSync(join(scratch, 'scan.json'), saved.stdout);
    }

    const result = await spawnCapture([cliPath, ...args], {
      cwd: join(fixturesRoot, fixture.cwd),
      env,
    });

    const status = result.status;
    const stdout = scrub(result.stdout.replaceAll(scratch, '$OUT'));
    const stderr = scrub(result.stderr.replaceAll(scratch, '$OUT'));
    const artifacts: Artifacts = { 'exit-code.txt': `${status}\n` };

    // JSON stdout is kept exactly as the CLI emitted it rather than
    // re-serialized: key order is part of the contract this is reviewing
    // (#80 moved `patterns` under `summary`), and re-serializing with
    // sorted keys would hide exactly that kind of change.
    const plain = stripAnsi(stdout);
    artifacts[isJson(plain) ? 'stdout.json' : 'stdout.txt'] = plain;
    artifacts['stderr.txt'] = stripAnsi(stderr);
    if (fixture.keepAnsi) artifacts['stdout.ansi.txt'] = stdout;

    for (const name of fixture.writes ?? []) {
      const written = join(scratch, name);
      artifacts[name] = existsSync(written)
        ? scrub(readFileSync(written, 'utf8'))
        : '<file was not written>\n';
    }

    const uses = existsSync(tracePath)
      ? (JSON.parse(readFileSync(tracePath, 'utf8')) as TracedUse[])
      : undefined;

    // The un-stripped text goes back alongside the artifacts, not into
    // them: the ANSI-purity invariant has to look at what the CLI actually
    // emitted, and by the time a baseline is written the escapes are gone.
    return { artifacts, status, raw: { stdout, stderr }, uses };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

function isJson(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false;
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

// ── The reference build ──────────────────────────────────────────────────────
//
// What a case's output is compared against — a second hermex, built from
// `--against` (the target branch, `main` by default) rather than this
// working tree. Replaces a committed baseline entirely: nothing here is
// ever read from or written to disk as "the expected output," so there is
// nothing for a PR to refresh, forget to refresh, or hand-edit. Both sides
// of every diff are always the real, current output of real, current code.

function run(command: string, args: string[], cwd: string): void {
  // One command string rather than an argv array, same reasoning as the
  // `pnpm run build` call below: with `shell: true` the array form is
  // concatenated unescaped, which Node deprecates, and `shell: true` is
  // what lets this resolve `pnpm`/`git` shims on Windows.
  const result = spawnSync(`${command} ${args.join(' ')}`, {
    cwd,
    encoding: 'utf8',
    shell: true,
  });
  if (result.status !== 0) {
    process.stderr.write(`${result.stdout ?? ''}${result.stderr ?? ''}`);
    throw new Error(`\`${command} ${args.join(' ')}\` failed in ${cwd}`);
  }
}

/**
 * Runs `fixture` against the reference build, in the reference checkout's
 * own `fixtures/`.
 *
 * A case whose fixture directory does not exist there is new in this branch
 * and has no baseline by definition — there is nothing on the target branch
 * to have run it. Reported as a reference that produced no output, which is
 * exactly what it is, so `hasNoBaseline` and the reporting built on it
 * handle this without a second concept.
 */
export async function runBaseline(
  fixture: FixtureCase,
  registryUrl: string | null,
  reference: Reference,
  referenceFixtures: string,
): Promise<CaseRun> {
  if (!existsSync(join(referenceFixtures, fixture.cwd))) {
    return {
      status: -1,
      raw: {
        stdout: '',
        stderr: `fixtures/${fixture.cwd} does not exist at ${reference.sha.slice(0, 7)} — this case is new in this branch.
`,
      },
      artifacts: {},
    };
  }
  return runCase(fixture, registryUrl, reference.cli, referenceFixtures);
}

/**
 * A ref to a commit SHA. Tries the already-fetched `origin/<ref>` first —
 * the common case, since CI checks out a branch — and falls back to
 * fetching it directly, which covers both a shallow CI checkout (the
 * default `actions/checkout` depth) that never fetched it and a local
 * clone whose remote-tracking branches are stale.
 */
function resolveRef(ref: string): string {
  // An exact commit already in this clone needs no remote at all, and both
  // CI jobs now name one: the warm job passes `github.sha`, the PR job passes
  // the `origin/<base>` tip it resolved to build the cache key from. Without
  // this the fetch below fires for a SHA that is already here.
  //
  // `^{commit}` is load-bearing, not decoration: `rev-parse --verify`
  // short-circuits full hex and succeeds for objects that are *not* present.
  // Peeling is what forces the object to actually exist.
  if (/^[0-9a-f]{40}$/i.test(ref)) {
    const local = spawnSync(
      'git',
      ['rev-parse', '--verify', `${ref}^{commit}`],
      { cwd: ROOT, encoding: 'utf8' },
    );
    if (local.status === 0) return local.stdout.trim();
  }

  // Deliberately not generalised to any ref: bare `main` resolves to the
  // *local* branch, which may lag origin, and silently changing what the
  // reference is is exactly what the `origin/<ref>`-first ordering prevents.
  const direct = spawnSync('git', ['rev-parse', `origin/${ref}`], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (direct.status === 0) return direct.stdout.trim();

  // `--depth=1` only when the clone is already shallow. Against a full clone
  // it writes `.git/shallow` and shallows it for the rest of the process,
  // which breaks anything downstream that wanted history — including the
  // `git worktree add` this exists to feed.
  const shallow =
    spawnSync('git', ['rev-parse', '--is-shallow-repository'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).stdout.trim() === 'true';
  const fetch = spawnSync(
    'git',
    shallow ? ['fetch', '--depth=1', 'origin', ref] : ['fetch', 'origin', ref],
    { cwd: ROOT, encoding: 'utf8' },
  );
  if (fetch.status !== 0) {
    throw new Error(
      `Could not resolve "${ref}" to a commit, and fetching it from origin failed:\n${fetch.stderr}`,
    );
  }
  const afterFetch = spawnSync('git', ['rev-parse', 'FETCH_HEAD'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (afterFetch.status !== 0) {
    throw new Error(`Fetched "${ref}" but could not resolve it afterward.`);
  }
  return afterFetch.stdout.trim();
}

/** Where the reference CLI came from, and whether it had to be built. */
export interface Reference {
  sha: string;
  cli: string;
  /**
   * The reference checkout itself. The baseline run reads its `fixtures/`,
   * not this branch's — see `runCase`.
   */
  root: string;
  /** False when this run paid for the worktree, the install and the build. */
  reused: boolean;
}

/**
 * Builds `ref` in an isolated git worktree and returns its `dist/cli.mjs`.
 * Cached by resolved commit SHA under `.output-review/reference/` — a
 * worktree, an install and a build are not cheap, and `--filter` runs
 * against the same `--against` commit far more often than that commit
 * changes. In CI that directory also arrives pre-seeded from the Actions
 * cache the push-side job warms (`output-review-reference.yaml`).
 */
function buildReference(ref: string): Reference {
  const sha = resolveRef(ref);
  const worktree = join(REFERENCE_DIR, sha);
  const cli = join(worktree, 'dist', 'cli.mjs');

  // Not `existsSync(cli)` alone, because this directory can now arrive from
  // a cache rather than from a build this machine performed. `dist/cli.mjs`
  // is not self-contained — tsdown externalises everything in
  // `dependencies`, so it resolves `commander`, `oxc-parser` and the rest at
  // runtime — and Node resolution walks *up* from the worktree, reaching
  // `<ROOT>/node_modules`: this branch's tree. A restore that lost
  // `node_modules` therefore does not fail. It runs the target branch's
  // source against this branch's dependencies and prints a plausible, wrong
  // baseline. One `--version` spawn rules that out; the cost of being wrong
  // here is every diff in the report.
  if (existsSync(cli) && existsSync(join(worktree, 'node_modules', '.pnpm'))) {
    const probe = spawnSync(process.execPath, [cli, '--version'], {
      cwd: worktree,
      encoding: 'utf8',
    });
    if (probe.status === 0) return { sha, cli, root: worktree, reused: true };
    process.stderr.write(
      `Reference build at ${sha} did not run; rebuilding it.\n`,
    );
  }

  rmSync(worktree, { recursive: true, force: true });
  mkdirSync(REFERENCE_DIR, { recursive: true });

  // A worktree whose directory was removed stays registered in
  // `.git/worktrees/`, and `add` then fails with "is a missing but already
  // registered worktree". Reachable whenever the `rmSync` above fires on a
  // half-built directory — which the probe makes more likely, not less.
  run('git', ['worktree', 'prune'], ROOT);

  // `--detach`: a branch name would collide if that same branch happens to
  // be checked out in the primary worktree already (running this on `main`
  // itself, for instance). A bare SHA has no such conflict.
  run('git', ['worktree', 'add', '--detach', worktree, sha], ROOT);

  run('pnpm', ['install', '--frozen-lockfile'], worktree);
  run('pnpm', ['run', 'build'], worktree);
  return { sha, cli, root: worktree, reused: false };
}

/**
 * What this run compared against, for the report to state.
 *
 * The report has never said which commit the baseline came from, which makes
 * two different things unreadable: whether a comparison is against the main
 * you think it is, and — since the PR job only ever *restores* the shared
 * cache and never writes one — whether the reference had to be rebuilt. A
 * miss is only ever slow, never wrong, but "slow for a reason nobody can
 * see" is how a warm job that quietly stopped working stays unnoticed.
 */
let REFERENCE: (Reference & { ref: string }) | null = null;

/**
 * Ambient for the same reason `blobBase`, `siteUrl` and `runUrl` are: it
 * describes the run, not any one case, and every report surface wants it.
 * Exported so tests can set it and clear it again.
 */
export function recordReference(
  record: (Reference & { ref: string }) | null,
): void {
  REFERENCE = record;
}

/** The provenance line every report surface carries, in Markdown. */
function referenceLine(): string[] {
  if (!REFERENCE) return [];
  const { sha, ref, reused } = REFERENCE;
  const provenance = reused
    ? 'reused from cache'
    : '**built from source**: no cache entry for this commit, so this run was slower. The comparison is unaffected';
  // The ref only earns a mention when it is not the SHA already shown. CI
  // passes the resolved commit, so naming it twice there is noise; a local
  // `--against beta` is where the name carries something the SHA does not.
  const named = sha.startsWith(ref) ? '' : ` (\`${ref}\`)`;
  return [`Reference: \`${sha.slice(0, 7)}\`${named} — ${provenance}.`, ''];
}

// ── Case dossiers ────────────────────────────────────────────────────────────
//
// One committed Markdown page per case, at `fixtures/cases/<name>.md`.
//
// This is the stable half of the review. A diff is per-run and lives in the
// report; a dossier answers "what is this case, what policy did it run
// under, what should it look like?" — which does not change between runs
// and therefore belongs in git, versioned next to the code, reviewable in
// the same PR that changes it.
//
// Generated rather than hand-written: twenty-six hand-maintained pages rot,
// and a rotted dossier is worse than none because it is believed. The only
// hand-written part is `notes` on the case itself, which travels with the
// definition it describes. Regenerated at the start of every run — cheap,
// pure string generation with no CLI execution involved — so there is
// nothing to remember to refresh and nothing that can drift stale;
// `no-orphaned-case-docs` only has to catch a page whose case disappeared.

const CASE_DOCS = join(FIXTURES, 'cases');

function caseDocPath(name: string): string {
  return join(CASE_DOCS, `${name}.md`);
}

/** A repo-relative path, respelled relative to `fixtures/cases/`. */
function fromCaseDoc(repoPath: string): string {
  if (repoPath === 'fixtures') return '..';
  if (repoPath.startsWith('fixtures/')) {
    return `../${repoPath.slice('fixtures/'.length)}`;
  }
  return `../../${repoPath}`;
}

export function caseDoc(fixture: FixtureCase): string {
  const sources = sourcesOf(fixture);
  const cwd = fixture.cwd === '.' ? 'fixtures/' : `fixtures/${fixture.cwd}`;
  const command = fixture.args
    .map((arg) => arg.replace('{OUT}', '$OUT'))
    .join(' ');

  const rows: [string, string][] = [
    ['Command', `\`hermex ${command}\``],
    ['Working directory', `\`${cwd}\``],
    ...(fixture.savedScan
      ? [
          [
            'Saved scan',
            `\`hermex ${fixture.savedScan.join(' ')} > $OUT/scan.json\`, run first in \`fixtures/\``,
          ] as [string, string],
        ]
      : []),
    [
      'Config',
      sources.config
        ? `[\`${sources.config}\`](${fromCaseDoc(sources.config)})`
        : '_none — no `hermex.config.ts` in the working directory, so this runs on schema defaults_',
    ],
    [
      'Fixture',
      `[\`${sources.fixture}\`](${fromCaseDoc(sources.fixture)})` +
        (sources.overview
          ? ` — [overview](${fromCaseDoc(sources.overview)})`
          : ''),
    ],
    ['Asserted exit code', `\`${fixture.expectExit}\``],
  ];

  if (fixture.env) {
    rows.push([
      'Environment',
      Object.entries(fixture.env)
        .map(([key, value]) =>
          value === null ? `\`${key}\` unset` : `\`${key}=${value}\``,
        )
        .join(', '),
    ]);
  }
  if (fixture.writes && fixture.writes.length > 0) {
    rows.push([
      'Writes',
      `${fixture.writes.map((name) => `\`${name}\``).join(', ')} into a scratch directory outside the repo`,
    ]);
  }
  if (fixture.registry) {
    rows.push([
      'Registry',
      `offline, served from [\`fixtures/registry/timelines.ts\`](${fromCaseDoc('fixtures/registry/timelines.ts')}) — never the network`,
    ]);
  }
  if (fixture.keepAnsi) {
    rows.push([
      'Colour',
      'captured raw, so escape sequences are part of the recorded output',
    ]);
  }

  const lines = [
    '<!-- Generated by `pnpm run test:output`, every run. Edit the case in',
    '     fixtures/cases.ts, not this file. -->',
    '',
    `# \`${fixture.name}\``,
    '',
    fixture.proves,
    '',
    '## What runs',
    '',
    '| | |',
    '| --- | --- |',
    ...rows.map(([label, value]) => `| **${label}** | ${value} |`),
    '',
  ];

  if (fixture.absent && fixture.absent.length > 0) {
    lines.push(
      '## Must not appear in stdout',
      '',
      // Stated rather than left to the reader: an absence nobody names is an
      // absence nobody notices in a forty-line baseline.
      ...fixture.absent.map((needle) => `- \`${needle}\``),
      '',
      `Enforced by the \`suppressed-sections-stay-absent\` invariant, not just by the baseline.`,
      '',
    );
  }

  if (fixture.notes) {
    lines.push('## What to look at', '', fixture.notes, '');
  }

  lines.push(
    '## Recorded output',
    '',
    "Nothing is committed for this case's output — every run compares this tree's real output against a fresh build of the target branch (`--against`, `main` by default). A change to hermex's output shows up as a diff in that run's output-review report, never as a file in this repo.",
    '',
    '## Run it locally',
    '',
    '```bash',
    `pnpm run test:output -- --filter ${fixture.name}`,
    '```',
    '',
    `Defined in [\`fixtures/cases.ts\`](${fromCaseDoc('fixtures/cases.ts')}).`,
    '',
  );
  return lines.join('\n');
}

function writeCaseDocs(cases: FixtureCase[]): void {
  mkdirSync(CASE_DOCS, { recursive: true });
  for (const fixture of cases) {
    writeFileSync(caseDocPath(fixture.name), caseDoc(fixture));
  }
}

// ── Diffing ──────────────────────────────────────────────────────────────────

/** Line-level LCS. Inputs here are hundreds of lines, so the table is cheap. */
export function diffLines(
  before: string[],
  after: string[],
): [string, string][] {
  const lengths: number[][] = Array.from({ length: before.length + 1 }, () =>
    Array.from({ length: after.length + 1 }, () => 0),
  );
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      lengths[i][j] =
        before[i] === after[j]
          ? lengths[i + 1][j + 1] + 1
          : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }

  const rows: [string, string][] = [];
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length) {
    if (before[i] === after[j]) {
      rows.push([' ', before[i]]);
      i++;
      j++;
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
      rows.push(['-', before[i++]]);
    } else {
      rows.push(['+', after[j++]]);
    }
  }
  while (i < before.length) rows.push(['-', before[i++]]);
  while (j < after.length) rows.push(['+', after[j++]]);
  return rows;
}

const CONTEXT = 3;

interface DiffRow {
  sign: string;
  text: string;
  /** 1-based line number on each side. 0 where the row does not exist there. */
  oldLine: number;
  newLine: number;
}

export interface Hunk {
  /** 1-based start line and length on each side, as a `@@` header states. */
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  rows: DiffRow[];
}

/** One artifact's change, in the structured form the report renders from. */
export interface FileDiff {
  file: string;
  hunks: Hunk[];
  additions: number;
  deletions: number;
}

/**
 * The change regions between two texts, each with `CONTEXT` lines around it.
 *
 * Structured rather than pre-rendered, because the line numbers are worth
 * more than the text: they are what lets a reader jump straight to the
 * changed lines instead of scanning the whole artifact for them.
 */
export function diffHunks(before: string, after: string): Hunk[] {
  const rows = diffLines(
    before === '' ? [] : before.split('\n'),
    after === '' ? [] : after.split('\n'),
  );

  let oldLine = 0;
  let newLine = 0;
  const numbered: DiffRow[] = rows.map(([sign, text]) => ({
    sign,
    text,
    oldLine: sign === '+' ? 0 : ++oldLine,
    newLine: sign === '-' ? 0 : ++newLine,
  }));

  const keep = new Set<number>();
  numbered.forEach((row, index) => {
    if (row.sign === ' ') return;
    for (let k = index - CONTEXT; k <= index + CONTEXT; k++) {
      if (k >= 0 && k < numbered.length) keep.add(k);
    }
  });

  const hunks: Hunk[] = [];
  let index = 0;
  while (index < numbered.length) {
    if (!keep.has(index)) {
      index++;
      continue;
    }
    const start = index;
    while (index < numbered.length && keep.has(index)) index++;
    const region = numbered.slice(start, index);

    hunks.push({
      oldCount: region.filter((row) => row.sign !== '+').length,
      newCount: region.filter((row) => row.sign !== '-').length,
      // A hunk with no lines on one side is an added or deleted file. The
      // convention there is a start of 0, not 1 — the position is "before
      // the first line", not "at it".
      oldStart: region.find((row) => row.sign !== '+')?.oldLine ?? 0,
      newStart: region.find((row) => row.sign !== '-')?.newLine ?? 0,
      rows: region,
    });
  }
  return hunks;
}

function fileDiffOf(file: string, before: string, after: string): FileDiff {
  const hunks = diffHunks(before, after);
  const rows = hunks.flatMap((hunk) => hunk.rows);
  return {
    file,
    hunks,
    additions: rows.filter((row) => row.sign === '+').length,
    deletions: rows.filter((row) => row.sign === '-').length,
  };
}

/**
 * A unified diff. Real hunk headers — `@@ -12,7 +12,9 @@` — rather than the
 * bare `@@` this used to emit. The numbers are what make an elision
 * readable: they say the hunk covers 7 lines from line 12 of the target
 * branch's output and 9 from line 12 of this tree's, so a reviewer can find
 * the changed line in the artifact instead of counting from the top. The
 * header lines are labelled `target/` and `current/` rather than the
 * conventional `a/` and `b/`, since which side is which is the first thing
 * anyone asks.
 */
export function unifiedDiff(
  file: string,
  before: string,
  after: string,
): string {
  return renderHunks(file, diffHunks(before, after));
}

function renderHunks(file: string, hunks: Hunk[]): string {
  // No changes at all means no hunks, and a header with nothing under it
  // reads as "something changed here" — which is exactly wrong.
  if (hunks.length === 0) return '';
  const lines = [`--- target/${file}`, `+++ current/${file}`];
  for (const hunk of hunks) {
    lines.push(
      `@@ -${hunk.oldStart},${hunk.oldCount} +${hunk.newStart},${hunk.newCount} @@`,
    );
    for (const row of hunk.rows) lines.push(`${row.sign}${row.text}`);
  }
  return lines.join('\n');
}

function compare(
  fixture: FixtureCase,
  artifacts: Artifacts,
  raw: RawCapture,
  baseline: Artifacts,
): CaseResult {
  const changed: string[] = [];
  const added: string[] = [];
  const removed: string[] = [];
  const fileDiffs: FileDiff[] = [];

  for (const [file, content] of Object.entries(artifacts)) {
    if (!(file in baseline)) {
      added.push(file);
      fileDiffs.push(fileDiffOf(file, '', content));
    } else if (baseline[file] !== content) {
      changed.push(file);
      fileDiffs.push(fileDiffOf(file, baseline[file], content));
    }
  }
  for (const file of Object.keys(baseline)) {
    if (!(file in artifacts)) {
      removed.push(file);
      fileDiffs.push(fileDiffOf(file, baseline[file], ''));
    }
  }

  return {
    fixture,
    artifacts,
    raw,
    changed,
    added,
    removed,
    fileDiffs,
    diff: fileDiffs
      .map((entry) => renderHunks(entry.file, entry.hunks))
      .join('\n\n'),
  };
}

/**
 * Output only. A case whose config changed but whose output did not is still
 * clean: this decides whether the PR needs `output:approved`, and there is no
 * output change to approve. The case page shows the config diff either way.
 */
function isClean(result: CaseResult): boolean {
  return (
    !result.exitMismatch &&
    result.changed.length === 0 &&
    result.added.length === 0 &&
    result.removed.length === 0
  );
}

/**
 * True when the target branch produced nothing to compare against, so the
 * diff below it has no left-hand side and every `+` line is the whole output
 * *appearing* rather than changing.
 *
 * The case this exists for: a PR adds a key to a fixture config, the config
 * schema is `.strict()`, and the reference CLI — built from a branch that has
 * never heard of that key — throws before printing anything. Reported as a
 * bare `+40 −22` it is indistinguishable from a real output change, which is
 * precisely the moment a reviewer is being asked for `output:approved`.
 *
 * Deliberately **not** `reference.status !== fixture.expectExit`: most
 * `comply` cases assert `expectExit: 1`, and an unhandled rejection exits 1
 * too, so the crash is invisible to that check. The asymmetry is the tell.
 *
 * The current-side half is what keeps a legitimately silent case from being
 * flagged when both sides agree about the silence. No case is silent today —
 * `createCommandContext` writes `hermex v<version>` and the spinner to
 * *stdout* for human format, so even `comply-exit-2` and `scan-no-files`
 * print something — and the case this fires on is upstream of that:
 * `loadConfig` runs in the commander action before any context exists. The
 * guard costs nothing and holds the day that stops being true.
 */
export function hasNoBaseline(result: CaseResult): boolean {
  const reference = result.reference;
  if (!reference) return false;
  return reference.raw.stdout.trim() === '' && result.raw.stdout.trim() !== '';
}

// ── Invariants ───────────────────────────────────────────────────────────────
//
// Claims about the *relationship between* cases, or about properties every
// case must hold, that a diff against the target branch cannot express.
//
// A diff records what changed; it cannot record what must never happen —
// three lock formats drifting apart in the same commit, or a scrubber gap
// that gets faithfully carried through unnoticed because both sides of the
// comparison share the same bug. These checks are reported separately in
// the job summary and the PR comment, and — unlike an output diff, which is
// only ever informational — a blocking one always fails the run.

interface Invariant {
  name: string;
  /** What it guarantees, printed with any breach. */
  guarantees: string;
  /**
   * `false` for a breach that is known, understood and tracked elsewhere —
   * it still gets reported, but does not fail the run. A permanently red
   * advisory job is one nobody reads.
   */
  blocking: boolean;
  check(context: InvariantContext): string[];
}

interface InvariantContext {
  results: CaseResult[];
  /** False under --filter, where whole-matrix claims cannot be judged. */
  full: boolean;
}

interface Breach {
  invariant: Invariant;
  detail: string;
}

const LOCKFILE_CASES = [
  'lockfile-npm',
  'lockfile-yarn',
  'lockfile-pnpm',
  'lockfile-pnpm-boot',
];

function payloadOf(result: CaseResult): string {
  return (
    result.artifacts['stdout.json'] ?? result.artifacts['stdout.txt'] ?? ''
  );
}

/** The payload without the repo's own name, which differs per lockfile fixture. */
function payloadWithoutPackageName(result: CaseResult): string {
  return payloadOf(result).replace(/^ {2}"packageName": .*\n/m, '');
}

function isJsonCase(result: CaseResult): boolean {
  return result.fixture.args.includes('json');
}

function isComplyCase(result: CaseResult): boolean {
  return result.fixture.args[0] === 'comply';
}

export const INVARIANTS: Invariant[] = [
  {
    name: 'counts-match-listed-uses',
    guarantees:
      "each package's usageCount equals the number of uses listed for it, so the list can be trusted to explain the count",
    blocking: true,
    check({ results }) {
      const breaches: string[] = [];
      for (const result of results.filter(isJsonCase)) {
        if (!result.uses || !isJson(payloadOf(result))) continue;
        const { packages = [] } = JSON.parse(payloadOf(result)) as {
          packages?: { packageName: string; usageCount: number }[];
        };
        for (const { packageName, usageCount } of packages) {
          const listed = result.uses.filter(
            (use) => use.package === packageName,
          ).length;
          if (listed !== usageCount) {
            breaches.push(
              `${result.fixture.name}: ${packageName} has usageCount ${usageCount}, but ${listed} uses are listed`,
            );
          }
        }
      }
      return breaches;
    },
  },
  {
    name: 'lockfile-parity',
    guarantees:
      'the same dependency tree parses to the same inventory whichever lock format records it',
    // Blocking. This was advisory while the npm adapter read hoisting
    // depth as "direct dependency" and the three arms genuinely disagreed;
    // that is fixed (see `declaredRootNames` in the npm adapter), so a
    // divergence now means a parser has regressed and there is nothing to
    // be gained by letting it merge.
    blocking: true,
    check({ results }) {
      const present = LOCKFILE_CASES.map((name) =>
        results.find((r) => r.fixture.name === name),
      ).filter((r): r is CaseResult => r !== undefined);
      if (present.length < 2) return [];

      const reference = present[0];
      return present
        .slice(1)
        .filter(
          (r) =>
            payloadWithoutPackageName(r) !==
            payloadWithoutPackageName(reference),
        )
        .map(
          (r) =>
            `${r.fixture.name} disagrees with ${reference.fixture.name} on the same tree`,
        );
    },
  },
  {
    name: 'ansi-purity',
    guarantees:
      'nothing but a deliberately coloured case emits escape sequences, so CI logs, summary files and PR comments stay readable',
    blocking: true,
    check({ results }) {
      const breaches: string[] = [];
      for (const result of results) {
        if (!result.fixture.keepAnsi) {
          if (hasAnsi(result.raw.stdout)) {
            breaches.push(`${result.fixture.name}: stdout carries colour`);
          }
          if (hasAnsi(result.raw.stderr)) {
            breaches.push(`${result.fixture.name}: stderr carries colour`);
          }
        }
        // A written file is never a terminal, whatever the colour settings
        // — --summary-file exists to be pasted somewhere that cannot
        // render escapes.
        for (const name of result.fixture.writes ?? []) {
          if (hasAnsi(result.artifacts[name] ?? '')) {
            breaches.push(`${result.fixture.name}: ${name} carries colour`);
          }
        }
      }
      return breaches;
    },
  },
  {
    name: 'exit-code-agrees-with-verdict',
    guarantees:
      'the exit code and the printed verdict never disagree, so a script and a human reading the same run reach the same conclusion',
    blocking: true,
    check({ results }) {
      const breaches: string[] = [];
      for (const result of results.filter(isComplyCase)) {
        const exit = Number(result.artifacts['exit-code.txt']?.trim());
        // Exit 2 means hermex couldn't tell, whether the run stopped early or
        // finished with gaps (#129), so it must not claim either answer.
        if (exit === 2) {
          if (
            /"compliant": true|Compliant|Not compliant/.test(payloadOf(result))
          ) {
            breaches.push(
              `${result.fixture.name}: exited 2 but printed a pass or fail verdict`,
            );
          }
          continue;
        }

        if (isJsonCase(result)) {
          const parsed = JSON.parse(payloadOf(result)) as {
            compliance?: { compliant?: boolean };
          };
          const compliant = parsed.compliance?.compliant;
          if (compliant !== (exit === 0)) {
            breaches.push(
              `${result.fixture.name}: compliance.compliant is ${String(compliant)} but the process exited ${exit}`,
            );
          }
          continue;
        }

        const text = payloadOf(result);
        const saysNotCompliant = text.includes('Not compliant');
        const saysCompliant = text.includes('Compliant') && !saysNotCompliant;
        if (exit === 0 && !saysCompliant) {
          breaches.push(
            `${result.fixture.name}: exited 0 without printing a compliant verdict`,
          );
        }
        if (exit === 1 && !saysNotCompliant) {
          breaches.push(
            `${result.fixture.name}: exited 1 without printing a non-compliant verdict`,
          );
        }
      }
      return breaches;
    },
  },
  {
    name: 'json-stdout-is-only-json',
    guarantees:
      '--format json puts nothing but the payload on stdout, so a consumer can pipe it straight into a parser (#55)',
    blocking: true,
    check({ results }) {
      return results
        .filter(isJsonCase)
        .filter((result) => !isJson(payloadOf(result)))
        .map(
          (result) =>
            `${result.fixture.name}: stdout is not parseable as a single JSON document — progress chrome belongs on stderr`,
        );
    },
  },
  {
    name: 'no-unscrubbed-volatiles',
    guarantees:
      'no case records an absolute path, a process id or a released version — any of which would make the next run differ for reasons that are not code changes',
    blocking: true,
    check({ results }) {
      // Each pattern requires a non-letter before the path so a URL scheme
      // does not read as a drive letter — `https://` ends in `s:/` and
      // matched the naive version of this check.
      const leaks: [RegExp, string][] = [
        [/(?:^|[^A-Za-z])[A-Za-z]:\//, 'an absolute Windows path'],
        [/(?:^|[^\w-])\/(?:home|Users)\//, 'an absolute POSIX path'],
        [/hermex v\d+\.\d+\.\d+/, "hermex's own version"],
        [/\(node:\d+\)/, 'a process id'],
      ];
      const breaches: string[] = [];
      for (const result of results) {
        for (const [file, content] of Object.entries(result.artifacts)) {
          for (const [pattern, what] of leaks) {
            if (pattern.test(content)) {
              breaches.push(
                `${result.fixture.name}/${file} contains ${what} the scrubber missed`,
              );
            }
          }
        }
      }
      return breaches;
    },
  },
  {
    name: 'suppressed-sections-stay-absent',
    guarantees:
      'a section switched off in config leaves no trace in the output at all (#63)',
    blocking: true,
    check({ results }) {
      const breaches: string[] = [];
      for (const result of results) {
        for (const needle of result.fixture.absent ?? []) {
          if (payloadOf(result).includes(needle)) {
            breaches.push(
              `${result.fixture.name}: "${needle}" is still present in stdout`,
            );
          }
        }
      }
      return breaches;
    },
  },
  {
    name: 'no-orphaned-case-docs',
    guarantees:
      'every dossier at fixtures/cases/<name>.md belongs to a live case, so a renamed or deleted case cannot leave a page nobody reads behind',
    blocking: true,
    check({ results, full }) {
      // A whole-matrix claim, so --filter cannot judge it.
      if (!full || !existsSync(CASE_DOCS)) return [];
      const live = new Set(results.map((r) => `${r.fixture.name}.md`));
      return readdirSync(CASE_DOCS)
        .filter((entry) => entry.endsWith('.md') && !live.has(entry))
        .map(
          (entry) => `fixtures/cases/${entry} has no case in fixtures/cases.ts`,
        );
    },
  },
];

function checkInvariants(results: CaseResult[], full: boolean): Breach[] {
  const breaches: Breach[] = [];
  for (const invariant of INVARIANTS) {
    for (const detail of invariant.check({ results, full })) {
      breaches.push({ invariant, detail });
    }
  }
  return breaches;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Which renderer will read this — they do not agree about callouts. */
type Audience = 'github' | 'jekyll';

/**
 * The broken-invariants block.
 *
 * `> [!WARNING]` is a github.com extension, not Markdown: GitHub renders it
 * as a red callout, and every other renderer prints the literal text. The
 * pages are built by Jekyll, so they get an HTML callout with inline styles
 * instead — inline rather than a stylesheet, because a stylesheet is the
 * thing the Markdown rewrite existed to delete.
 */
function renderBreaches(
  breaches: Breach[],
  audience: Audience = 'github',
): string[] {
  if (breaches.length === 0) return [];
  const grouped = INVARIANTS.map((invariant) => ({
    invariant,
    mine: breaches.filter((breach) => breach.invariant === invariant),
  })).filter((entry) => entry.mine.length > 0);

  if (audience === 'github') {
    const lines = ['> [!WARNING]', '> **Invariants**'];
    for (const { invariant, mine } of grouped) {
      lines.push(
        `> - \`${invariant.name}\`${invariant.blocking ? '' : ' _(advisory)_'} — ${invariant.guarantees}.`,
      );
      for (const breach of mine) lines.push(`>   - ${breach.detail}`);
    }
    return [...lines, ''];
  }

  const items = grouped.map(({ invariant, mine }) => {
    const details = mine
      .map((breach) => `<li>${escapeHtml(breach.detail)}</li>`)
      .join('');
    return (
      `<li><code>${escapeHtml(invariant.name)}</code>` +
      `${invariant.blocking ? '' : ' <em>(advisory)</em>'} — ` +
      `${escapeHtml(invariant.guarantees)}.<ul>${details}</ul></li>`
    );
  });
  return [
    // Styled by `.or-callout` in the site stylesheet, not inline: an inline
    // `style=` attribute hardcodes light-mode colours that no stylesheet
    // (and no dark-mode media query) can then override.
    '<div class="or-callout">',
    '<strong>⚠ Invariants broken</strong>',
    `<ul>${items.join('')}</ul>`,
    '</div>',
    '',
  ];
}

/**
 * The "these cases have no baseline" block.
 *
 * Deliberately not an entry in `INVARIANTS`, advisory or otherwise. An
 * invariant states something that must never happen, and its callout is red
 * because a breach means a defect; a reference build that could not run a
 * case is a recurring, expected consequence of adding a config key, and it
 * arrives on every PR that adds a rule. Parking it there would make the red
 * callout mean "sometimes a defect", which is the one thing it must not mean
 * — and `fixtures/README.md` says advisory is a holding position for a
 * breach being fixed, not a place to leave one.
 */
function renderNoBaseline(
  results: CaseResult[],
  audience: Audience = 'github',
): string[] {
  const affected = results.filter(hasNoBaseline);
  if (affected.length === 0) return [];

  const why =
    `The target branch could not run ${affected.length === 1 ? 'this case' : 'these cases'} — ` +
    'its build produced no output at all, so there is nothing to diff against ' +
    'and every added line below is the whole output appearing, not changing. ' +
    'Usually this means the branch adds a config key the target branch\u2019s ' +
    'schema rejects, in which case it resolves itself on merge. Each case page ' +
    'carries the reference build\u2019s stderr.';

  if (audience === 'github') {
    const lines = [
      '> [!NOTE]',
      `> **No baseline for ${affected.length} case(s)**`,
      `> ${why}`,
    ];
    for (const result of affected) {
      lines.push(
        `> - \`${result.fixture.name}\` — the reference exited ${result.reference?.status ?? '?'} without printing to stdout.`,
      );
    }
    return [...lines, ''];
  }

  const items = affected
    .map(
      (result) =>
        `<li><code>${escapeHtml(result.fixture.name)}</code> — the reference exited ` +
        `${result.reference?.status ?? '?'} without printing to stdout.</li>`,
    )
    .join('');
  return [
    '<div class="or-callout or-note">',
    `<strong>No baseline for ${affected.length} case(s)</strong>`,
    `<p>${escapeHtml(why)}</p>`,
    `<ul>${items}</ul>`,
    '</div>',
    '',
  ];
}

// ── Reporting ────────────────────────────────────────────────────────────────

/**
 * Plain text, no emphasis. Emphasis is added where it is rendered, because
 * `**bold**` inside a `<summary>` element is markdown inside HTML and does
 * not reliably render — the status would read literally, asterisks and all.
 */
function statusOf(result: CaseResult): string {
  // An exit-code mismatch outranks everything below it: it is the one thing
  // here that fails the run, and naming the missing baseline instead would
  // hide it.
  if (result.exitMismatch) {
    return `exit ${result.exitMismatch.actual}, expected ${result.exitMismatch.expected}`;
  }
  // Ahead of the artifact list, which would otherwise read `changed:
  // +stdout.json, -stdout.txt` and describe the crash as a renamed file.
  if (hasNoBaseline(result)) return 'no baseline';
  if (isClean(result)) return 'unchanged';
  const parts: string[] = [];
  if (result.changed.length > 0) parts.push(`${result.changed.join(', ')}`);
  if (result.added.length > 0) parts.push(`+${result.added.join(', +')}`);
  if (result.removed.length > 0) parts.push(`-${result.removed.join(', -')}`);
  return `changed: ${parts.join('; ')}`;
}

/**
 * The verdict alone — `changed`, not `changed: stdout.txt`.
 *
 * Which artifact moved is answered by the diff two inches below it, so
 * naming it in the headline is a detail competing with the thing it
 * describes.
 */
function shortStatus(result: CaseResult): string {
  if (result.exitMismatch) {
    return `exit ${result.exitMismatch.actual}, expected ${result.exitMismatch.expected}`;
  }
  if (hasNoBaseline(result)) return 'no baseline';
  return isClean(result) ? 'unchanged' : 'changed';
}

/** The same status, emphasized for a table cell that renders markdown. */
function emphasizedStatus(result: CaseResult): string {
  const status = statusOf(result);
  if (isClean(result)) return status;
  const [head, ...rest] = status.split(':');
  return rest.length > 0 ? `**${head}**:${rest.join(':')}` : `**${status}**`;
}

// ── Linking a case back to the files that produced it ────────────────────────
//
// A diff answers "what changed", never "changed from what, under which
// policy, and why is that the expected shape?". Those answers are in three
// files a reviewer would otherwise go hunting for, so every case carries
// links to them.

/** Repo-relative paths, POSIX-spelled, so they can be pasted into a URL. */
interface CaseSources {
  /** The config the run actually loaded, or `null` for schema defaults. */
  config: string | null;
  /** The directory the CLI ran in. */
  fixture: string;
  /** Its prose overview, when it has one. */
  overview: string | null;
}

function repoRelative(...parts: string[]): string {
  return join('fixtures', ...parts).replace(/\\/g, '/');
}

/** `root` is the checkout to look in: this tree, or the reference's. */
function sourcesOf(fixture: FixtureCase, root = ROOT): CaseSources {
  // Mirrors src/config/loader.ts exactly: an explicit --config, otherwise
  // `hermex.config.ts` in the cwd and nothing else — the loader does not
  // walk up, so the lock-file repos genuinely run on schema defaults and
  // saying "fixtures/hermex.config.ts" there would be a lie.
  const explicit = fixture.args.indexOf('--config');
  const config =
    explicit === -1
      ? existsSync(join(root, 'fixtures', fixture.cwd, 'hermex.config.ts'))
        ? repoRelative(fixture.cwd, 'hermex.config.ts')
        : null
      : repoRelative(fixture.cwd, fixture.args[explicit + 1]);

  const readme = repoRelative(fixture.cwd, 'README.md');
  return {
    config,
    fixture: repoRelative(fixture.cwd),
    overview: existsSync(join(root, readme)) ? readme : null,
  };
}

/**
 * `blob/<sha>` rather than `blob/<branch>`: the links have to keep pointing
 * at the tree that produced this diff even after the branch moves on.
 */
function blobBase(): string | null {
  const server = process.env['GITHUB_SERVER_URL'];
  const repository = process.env['GITHUB_REPOSITORY'];
  // On a pull_request event GITHUB_SHA is the merge commit, which is what
  // was actually run — so it is also what should be read.
  const sha = process.env['GITHUB_SHA'];
  if (!server || !repository || !sha) return null;
  return `${server}/${repository}/blob/${sha}`;
}

function runUrl(): string | null {
  const server = process.env['GITHUB_SERVER_URL'];
  const repository = process.env['GITHUB_REPOSITORY'];
  const run = process.env['GITHUB_RUN_ID'];
  if (!server || !repository || !run) return null;
  return `${server}/${repository}/actions/runs/${run}`;
}

/** A repo path as a link when running in CI, as plain code when run locally. */
function fileLink(path: string, base: string | null, label?: string): string {
  const text = label ?? `\`${path}\``;
  return base ? `[${text}](${base}/${path})` : text;
}

/**
 * The provenance block printed above every case's diff: the command, the
 * config it ran under, the fixture it ran against, and what the case is
 * asserting. Without it a diff is a wall of text with no stated intent, and
 * "is this change correct?" is unanswerable.
 */
function caseContext(result: CaseResult, base: string | null): string[] {
  const fixture = result.fixture;
  const sources = sourcesOf(fixture);
  const exit = result.artifacts['exit-code.txt']?.trim();

  // `{OUT}` is a per-case scratch directory outside the repo, so printing
  // the resolved path would be both meaningless and a scrubber leak.
  const command = fixture.args
    .map((arg) => arg.replace('{OUT}', '$OUT'))
    .join(' ');
  const cwd = fixture.cwd === '.' ? 'fixtures/' : `fixtures/${fixture.cwd}`;
  const verdict =
    exit === String(fixture.expectExit)
      ? `exit ${exit}, as asserted`
      : `**exit ${exit}, but the case asserts ${fixture.expectExit}**`;

  const lines = [
    `**Asserts** — ${fixture.proves}`,
    '',
    `**Ran** \`hermex ${command}\` in \`${cwd}\` → ${verdict}`,
    '',
    [
      `**Config** ${sources.config ? fileLink(sources.config, base) : '_none — the loader found no `hermex.config.ts` in the cwd, so this ran on schema defaults_'}`,
      `**Fixture** ${fileLink(sources.fixture, base)}${
        sources.overview
          ? ` (${fileLink(sources.overview, base, 'overview')})`
          : ''
      }`,
      `**Case** ${fileLink('fixtures/cases.ts', base, `\`${fixture.name}\``)} (${fileLink(`fixtures/cases/${fixture.name}.md`, base, 'dossier')})`,
    ].join(' · '),
    '',
  ];

  if (fixture.env) {
    const overrides = Object.entries(fixture.env).map(([key, value]) =>
      value === null ? `\`${key}\` unset` : `\`${key}=${value}\``,
    );
    lines.push(`**Environment** ${overrides.join(', ')}`, '');
  }
  if (fixture.savedScan) {
    lines.push(
      `**Before that** \`hermex ${fixture.savedScan.join(' ')}\` in \`fixtures/\`, saved to \`$OUT/scan.json\``,
      '',
    );
  }
  if (fixture.writes && fixture.writes.length > 0) {
    lines.push(
      `**Writes** ${fixture.writes.map((name) => `\`${name}\``).join(', ')} into \`$OUT\` — captured and diffed the same as stdout`,
      '',
    );
  }
  if (fixture.absent && fixture.absent.length > 0) {
    lines.push(
      `**Must not appear anywhere in stdout** ${fixture.absent.map((needle) => `\`${needle}\``).join(', ')}`,
      '',
    );
  }
  if (fixture.registry) {
    lines.push(
      '**Registry** offline, served from `fixtures/registry/timelines.ts` — no network',
      '',
    );
  }
  lines.push(
    `<sub>Reproduce locally: \`pnpm run test:output -- --filter ${fixture.name}\`</sub>`,
    '',
  );
  return lines;
}

/**
 * What `@@` means, stated once wherever a diff is shown. It is standard
 * unified-diff syntax, which is exactly why it goes unexplained everywhere
 * else — and why nobody who has not read `diff(1)` can use it.
 */
const DIFF_LEGEND =
  '<sub>Diffs are unified format: `-` is the target branch, `+` is this ' +
  'run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, ' +
  'and the hunk below covers 7 lines from line 12 of the target branch and 9 ' +
  'lines from line 12 of this run.</sub>';

function fence(file: string): string {
  if (file.endsWith('.json')) return 'json';
  if (file.endsWith('.md')) return 'markdown';
  return 'text';
}

/**
 * A job summary is capped at 1 MB, so long artifacts are trimmed for
 * reading rather than dropped. Diffs are never trimmed: they are the part
 * being reviewed.
 */
const MAX_SUMMARY_LINES = 400;

function forSummary(content: string): string {
  const lines = content.trimEnd().split('\n');
  if (lines.length <= MAX_SUMMARY_LINES) return lines.join('\n');
  return [
    ...lines.slice(0, MAX_SUMMARY_LINES),
    `… ${lines.length - MAX_SUMMARY_LINES} more line(s) — re-run locally for the full text.`,
  ].join('\n');
}

/**
 * The full matrix: every case, changed or not, with its output inline and
 * no download step.
 *
 * This is the "all cases" view. It lives here rather than in the PR comment
 * because 26 rows of `unchanged` is not a review, it is a wall — and a wall
 * is what people stop reading. The comment carries the cases that changed;
 * this carries everything, for the reviewer who wants to see what a case
 * actually emits rather than only how it moved.
 */
/**
 * ` · N with no baseline`, or nothing at all. A separate segment rather than
 * folded into the changed count, because they are not the same claim: a
 * changed case has two outputs that differ, a no-baseline case has one.
 * Folding them is how "26 of 26 changed" comes to mean "26 diffs with no
 * left-hand side".
 */
function noBaselineCount(results: CaseResult[]): string {
  const count = results.filter(hasNoBaseline).length;
  return count === 0 ? '' : ` · ${count} with no baseline`;
}

function buildJobSummary(results: CaseResult[], breaches: Breach[]): string {
  const base = blobBase();
  const differing = results.filter((result) => !isClean(result));
  const clean = results.filter(isClean);

  const lines: string[] = [
    '# Output Review',
    '',
    `${results.length} cases · ${differing.length} changed${noBaselineCount(results)} · ${breaches.length} invariant breach(es)`,
    '',
    ...referenceLine(),
  ];
  lines.push(...renderBreaches(breaches));
  lines.push(...renderNoBaseline(results));
  lines.push(buildTable(results), '', DIFF_LEGEND, '');

  if (differing.length > 0) {
    lines.push('## Changed', '');
    for (const result of differing) lines.push(...renderCase(result, base));
  }

  // Below the changed ones, and not wrapped in an enclosing `<details>`:
  // each case already collapses its own artifacts, and a `<details>` around
  // cases that each contain a `<details>` is nested HTML whose inner
  // markdown GitHub is not reliable about rendering. The headings stay
  // cheap; the bulk is already behind a toggle.
  if (clean.length > 0) {
    lines.push(
      `## Unchanged (${clean.length})`,
      '',
      'These match the target branch. They are here to be read, not reviewed.',
      '',
    );
    for (const result of clean) lines.push(...renderCase(result, base));
  }

  return lines.join('\n');
}

/**
 * One case in the job summary — the same Markdown the case page uses, so
 * there is one renderer to keep correct rather than two saying the same
 * things in different dialects.
 */
function renderCase(result: CaseResult, base: string | null): string[] {
  return [
    `### ${result.fixture.name}`,
    '',
    `_${statusOf(result)}_`,
    '',
    ...caseBody(result, base, usesForSummary(result, base)),
  ];
}

function buildTable(results: CaseResult[]): string {
  const lines = ['| Case | Status | Proves |', '| --- | --- | --- |'];
  for (const result of results) {
    lines.push(
      `| \`${result.fixture.name}\` | ${emphasizedStatus(result)} | ${result.fixture.proves} |`,
    );
  }
  return lines.join('\n');
}

/**
 * Total change across every artifact a case touched.
 *
 * `colored` emits `+N`/`−M` as HTML spans styled by `.or-add`/`.or-del` in
 * the site stylesheet — used on the site pages, where that stylesheet is
 * loaded. It stays off in the PR comment: GitHub strips `style`/`class`
 * attributes from comment bodies, so the spans would render as bare,
 * unstyled text there anyway.
 */
function caseTotals(result: CaseResult, colored = false): string {
  const additions = result.fileDiffs.reduce((sum, e) => sum + e.additions, 0);
  const deletions = result.fileDiffs.reduce((sum, e) => sum + e.deletions, 0);
  if (result.exitMismatch) {
    return `exit ${result.exitMismatch.actual}, expected ${result.exitMismatch.expected}`;
  }
  if (!colored) return `+${additions} −${deletions}`;
  return (
    `<span class="or-add">+${additions}</span> ` +
    `<span class="or-del">−${deletions}</span>`
  );
}

/**
 * Where one changed case is read, as exactly one link.
 *
 * A page per case when a site is published, the job summary otherwise. One
 * link and one destination per row is the whole design: the previous version
 * offered a file link plus a link per hunk, which on a real renderer change
 * was seven links in a row and no obvious place to start.
 */
function caseLink(name: string, site: string | null, summary: string | null) {
  if (site) return `[case →](${site}/${encodeURIComponent(name)}.html)`;
  if (summary) return `[case →](${summary})`;
  return `\`.output-review/site/${name}.html\``;
}

/**
 * The sticky PR comment: one row per changed case, one link each.
 *
 * Everything a reviewer needs *about* a case — what it asserts, its config,
 * its fixture, its full diff, its complete output — is on that case's own
 * page. The comment's job is triage: which cases moved, by how much, and is
 * that the set you expected? It carries no diffs, because an output change
 * is rarely one line in one case: a renderer tweak moves every row of
 * sixteen cases at once, which measured 60 KB against GitHub's
 * 65,536-character limit and was unreadable long before it was rejected.
 *
 * The one concession is a preview block when three or fewer cases changed,
 * which is the case where a reviewer can tell from a glance whether the
 * change is the intended one and never needs to click at all.
 */
export function buildComment(
  results: CaseResult[],
  breaches: Breach[],
): string {
  const site = siteUrl();
  const summary = runUrl();
  const differing = results.filter((result) => !isClean(result));

  const index = site
    ? `[all ${results.length} cases](${site}/index.html)`
    : summary
      ? `[all ${results.length} cases](${summary})`
      : `all ${results.length} cases in \`.output-review/\``;

  const lines = [
    '<!-- hermex-output-review -->',
    '### Output Review',
    '',
    `**${differing.length} of ${results.length} case(s) changed**${noBaselineCount(results)} · ${breaches.length} invariant breach(es) · ${index}`,
    '',
    ...referenceLine(),
    ...renderBreaches(breaches),
    ...renderNoBaseline(results),
  ];

  if (differing.length > 0) {
    lines.push('| Case | Change | |', '| --- | --- | --- |');
    for (const result of differing) {
      // `no baseline` in place of the totals, not beside them: `+40 −22` on
      // a case with nothing to compare against is not a smaller truth, it is
      // a different and wrong one.
      const change = hasNoBaseline(result)
        ? '**no baseline**'
        : caseTotals(result) +
          (configChange(result.fixture).kind === 'changed'
            ? ' · config changed'
            : '');
      lines.push(
        `| \`${result.fixture.name}\` | ${change} | ${caseLink(result.fixture.name, site, summary)} |`,
      );
    }
    lines.push('');
  }

  // This job is a required check, so the closing line has to say what it
  // takes to go green — a red run with no instructions is just an obstacle.
  // An output diff alone never fails it (see the module doc comment) — only
  // an invariant breach does, and no diff can fix one of those.
  if (breaches.length > 0) {
    lines.push(
      'An invariant above is broken. It describes what must never happen, so the check stays red until the behaviour changes — not something any output diff can fix.',
    );
  } else if (differing.length === 0) {
    lines.push('Output is unchanged. Nothing to review.');
  } else if (results.some(hasNoBaseline)) {
    lines.push(
      'Open a case to read its diff, its config and its full output. The cases marked `no baseline` cannot be diffed from here — read their output on its own merits, since they will compare normally once this merges. If this is the change you meant, apply the `output:approved` label — see CONTRIBUTING.md.',
    );
  } else {
    lines.push(
      'Open a case to read its diff, its config and its full output. If this is the change you meant, apply the `output:approved` label — see CONTRIBUTING.md.',
    );
  }
  return lines.join('\n');
}

// ── The per-case site ────────────────────────────────────────────────────────
//
// One Markdown page per case, plus an index, written to
// `.output-review/site/` and rendered by GitHub Pages' own Jekyll build.
//
// Markdown rather than hand-written HTML, and for one reason: it is the same
// language the job summary and the case dossiers are already written in, so
// all three come out of one renderer instead of a Markdown one and an HTML
// one saying the same things in two dialects. The styling problem goes away
// with it — a theme in `_config.yml` is the whole of it, and diff colouring
// comes free from the ```diff fence rather than from a stylesheet nobody
// wants to own.
//
// The cost is that Jekyll processes Liquid before Markdown, so a stray `{{`
// anywhere in captured CLI output would fail the build for every PR at once.
// Every page body is wrapped in `{% raw %}` for that reason. It is the one
// Jekyll sharp edge this design has to know about.

const RAW_OPEN = '{% raw %}';
const RAW_CLOSE = '{% endraw %}';

/**
 * Jekyll needs a theme to render anything but bare text, and pages need a
 * layout to pick it up. `jekyll-theme-primer` is GitHub's own — so a case
 * page looks like the rest of GitHub without a line of CSS here.
 */
export const SITE_CONFIG = [
  'theme: jekyll-theme-primer',
  'title: Hermex Output Review',
  'description: What the CLI actually printed, one page per case.',
  '',
].join('\n');

/**
 * The one stylesheet this site owns, layered on top of the theme via
 * Jekyll's documented `assets/css/style.scss` override point — the standard
 * way to touch a GitHub Pages theme without forking its layout.
 *
 * Primer's default layout renders the site title (the "hermex output
 * review" logo link back to the site root) as a bare `<h1>`, immediately
 * followed by each page's own `<h1>` — "Output Review", or a case name.
 * Both come out the same size, so the page's actual title reads as a
 * second, redundant copy of the one above it rather than the thing the
 * page is about. This demotes the logo link to a small caption so the
 * page's own heading is unambiguously the title.
 */
export const SITE_STYLE = [
  '---',
  '---',
  '@import "{{ site.theme }}";',
  '',
  '.markdown-body > h1:first-child {',
  '  font-size: 14px;',
  '  font-weight: 600;',
  '  color: #57606a;',
  '  text-transform: uppercase;',
  '  letter-spacing: 0.02em;',
  '  margin-bottom: 4px;',
  '}',
  '',
  '.markdown-body > h1:first-child a {',
  '  color: inherit;',
  '}',
  '',
  '/* Case names in the case tables are the short, structured column —',
  '   let them stay on one line and leave wrapping to the "Proves" prose. */',
  '.markdown-body table td:first-child,',
  '.markdown-body table th:first-child {',
  '  white-space: nowrap;',
  '}',
  '',
  '/* The +N/-M change badge next to a changed case, coloured the way a diff',
  '   is everywhere else: additions green, deletions red. */',
  '.or-add {',
  '  color: #1a7f37;',
  '  font-weight: 600;',
  '}',
  '',
  '.or-del {',
  '  color: #cf222e;',
  '  font-weight: 600;',
  '}',
  '',
  '/* A unified diff has three kinds of line, and only two of them are a',
  '   change: the `@@` hunk header and the `---`/`+++` file headers are',
  '   signposts. Left to Rouge they come out red and green like the removals',
  '   and additions around them, so blue — the third colour every diff viewer',
  '   uses for them — is what says they are structure rather than content. */',
  '.markdown-body .highlight .gu {',
  '  color: #0550ae;',
  '  background-color: transparent;',
  '  font-weight: 600;',
  '}',
  '',
  '/* Rouge tags the `---`/`+++` headers `.gd`/`.gi`, exactly as it tags a',
  '   removed and an added line, so position is the only thing left to tell',
  '   them apart: `renderHunks` always emits both, always first, so they are',
  '   the first two spans of the block and nothing else can be. */',
  '.markdown-body .highlight .gd:first-child,',
  '.markdown-body .highlight .gd:first-child + .gi {',
  '  color: #0550ae;',
  '  background-color: transparent;',
  '}',
  '',
  '/* The broken-invariants callout. A class rather than an inline style, so',
  '   it — and only it — needs overriding below for dark mode; nothing here',
  '   duplicates colours the theme already sets. */',
  '.or-callout {',
  '  border-left: 4px solid #cf222e;',
  '  background: #ffebe9;',
  '  color: #1f2328;',
  '  padding: 0.75rem 1rem;',
  '  border-radius: 0 6px 6px 0;',
  '  margin: 1rem 0;',
  '}',
  '',
  '/* A missing baseline is not a defect — it is the expected consequence of',
  '   adding a config key the target branch has never seen. Red would put it',
  '   in the same visual class as a broken invariant, which is exactly the',
  '   distinction the reader needs. */',
  '.or-callout.or-note {',
  '  border-left-color: #0969da;',
  '  background: #ddf4ff;',
  '}',
  '',
  '/* jekyll-theme-primer is a light-only theme with every colour hardcoded,',
  '   so a reader on a dark system gets a stark white page next to every',
  "   other tab. This mirrors GitHub's own dark palette rather than",
  '   introducing a new one, and only touches what the theme does not',
  '   already key off `prefers-color-scheme` (nothing — it keys off nothing). */',
  '@media (prefers-color-scheme: dark) {',
  '  body {',
  '    background-color: #0d1117;',
  '  }',
  '',
  '  .markdown-body {',
  '    color: #c9d1d9;',
  '  }',
  '',
  '  .markdown-body > h1:first-child {',
  '    color: #8b949e;',
  '  }',
  '',
  '  .markdown-body h1,',
  '  .markdown-body h2,',
  '  .markdown-body h3,',
  '  .markdown-body h4 {',
  '    color: #e6edf3;',
  '    border-bottom-color: #21262d;',
  '  }',
  '',
  '  .markdown-body a {',
  '    color: #58a6ff;',
  '  }',
  '',
  '  .markdown-body hr {',
  '    background-color: #21262d;',
  '  }',
  '',
  '  .markdown-body blockquote {',
  '    color: #8b949e;',
  '    border-left-color: #3b434b;',
  '  }',
  '',
  '  .markdown-body table th,',
  '  .markdown-body table td {',
  '    border-color: #30363d;',
  '  }',
  '',
  '  .markdown-body table tr {',
  '    background-color: #0d1117;',
  '    border-top-color: #21262d;',
  '  }',
  '',
  '  .markdown-body table tr:nth-child(2n) {',
  '    background-color: #161b22;',
  '  }',
  '',
  '  .markdown-body code,',
  '  .markdown-body pre,',
  '  .markdown-body .highlight {',
  '    background-color: #161b22;',
  '    color: #c9d1d9;',
  '  }',
  '',
  // Rouge wraps every fenced block as `.highlight > pre.highlight`, and
  // Primer styles the *inner* pre via `.markdown-body .highlight pre`
  // (specificity 0,2,1) — one tag more specific than `.markdown-body pre`
  // above (0,2,0 with the `.highlight` alternative dropped, since `pre` is
  // a descendant of `.highlight` here, not `.highlight` itself). That beats
  // our rule regardless of source order, so every code, diff and config
  // block — the entire comparison this site exists to show — kept Primer's
  // light background (#f6f8fa) under our light text, unreadable. Matching
  // Primer's own selector exactly ties the specificity, and ours wins the
  // tie by coming later.
  '  .markdown-body .highlight pre {',
  '    background-color: #161b22;',
  '    color: #c9d1d9;',
  '  }',
  '',
  '  .markdown-body pre {',
  '    border-color: #30363d;',
  '  }',
  '',
  '  .markdown-body details summary {',
  '    color: #c9d1d9;',
  '  }',
  '',
  '  /* The token classes Rouge tags the *contents* of a block with are',
  '     coloured by Primer for a light background only, and unlike the',
  '     background above nothing here inherits: a resolved config came out as',
  '     navy strings and near-black punctuation on #161b22 — the block that',
  '     answers "what policy produced this output" being the least readable',
  "     thing on the page. These mirror GitHub's dark syntax palette, for the",
  '     tokens the report can actually print: JSON in the config and artifact',
  '     blocks, Markdown in the summary artifacts. */',
  '  .markdown-body .highlight .p,',
  '  .markdown-body .highlight .pi,',
  '  .markdown-body .highlight .w {',
  '    color: #c9d1d9;',
  '  }',
  '',
  '  .markdown-body .highlight .na,',
  '  .markdown-body .highlight .nt {',
  '    color: #7ee787;',
  '  }',
  '',
  '  .markdown-body .highlight .dl,',
  '  .markdown-body .highlight .s,',
  '  .markdown-body .highlight .s1,',
  '  .markdown-body .highlight .s2,',
  '  .markdown-body .highlight .sb,',
  '  .markdown-body .highlight .sc,',
  '  .markdown-body .highlight .sd,',
  '  .markdown-body .highlight .se,',
  '  .markdown-body .highlight .sh,',
  '  .markdown-body .highlight .si,',
  '  .markdown-body .highlight .sr,',
  '  .markdown-body .highlight .ss,',
  '  .markdown-body .highlight .sx {',
  '    color: #a5d6ff;',
  '  }',
  '',
  '  .markdown-body .highlight .il,',
  '  .markdown-body .highlight .m,',
  '  .markdown-body .highlight .mb,',
  '  .markdown-body .highlight .mf,',
  '  .markdown-body .highlight .mh,',
  '  .markdown-body .highlight .mi,',
  '  .markdown-body .highlight .mo,',
  '  .markdown-body .highlight .nb,',
  '  .markdown-body .highlight .nc,',
  '  .markdown-body .highlight .nf,',
  '  .markdown-body .highlight .nl,',
  '  .markdown-body .highlight .nn,',
  '  .markdown-body .highlight .no,',
  '  .markdown-body .highlight .nv,',
  '  .markdown-body .highlight .nx {',
  '    color: #79c0ff;',
  '  }',
  '',
  '  .markdown-body .highlight .k,',
  '  .markdown-body .highlight .kc,',
  '  .markdown-body .highlight .kd,',
  '  .markdown-body .highlight .kn,',
  '  .markdown-body .highlight .kp,',
  '  .markdown-body .highlight .kr,',
  '  .markdown-body .highlight .kt,',
  '  .markdown-body .highlight .o,',
  '  .markdown-body .highlight .ow {',
  '    color: #ff7b72;',
  '  }',
  '',
  '  .markdown-body .highlight .c,',
  '  .markdown-body .highlight .c1,',
  '  .markdown-body .highlight .cd,',
  '  .markdown-body .highlight .cm,',
  '  .markdown-body .highlight .cs {',
  '    color: #8b949e;',
  '  }',
  '',
  '  .markdown-body .highlight .ge,',
  '  .markdown-body .highlight .gh,',
  '  .markdown-body .highlight .gs {',
  '    color: #e6edf3;',
  '  }',
  '',
  '  /* Primer paints `.err` dark red on pale pink. A lexer hiccup inside a',
  '     captured artifact is not a finding, and it should not look like one. */',
  '  .markdown-body .highlight .err {',
  '    color: #ffa198;',
  '    background-color: transparent;',
  '  }',
  '',
  "  /* Rouge's diff-fence colours (`.gd` deletion, `.gi` addition) are also",
  '     hardcoded light, so a ```diff block would otherwise be the one',
  '     unreadable corner of an otherwise-dark page. */',
  '  .markdown-body .gd {',
  '    background-color: rgba(248, 81, 73, 0.15);',
  '    color: #ffdcd7;',
  '  }',
  '',
  '  .markdown-body .gi {',
  '    background-color: rgba(63, 185, 80, 0.15);',
  '    color: #d2f6da;',
  '  }',
  '',
  '  .markdown-body .highlight .gu {',
  '    color: #58a6ff;',
  '  }',
  '',
  '  .markdown-body .highlight .gd:first-child,',
  '  .markdown-body .highlight .gd:first-child + .gi {',
  '    color: #58a6ff;',
  '    background-color: transparent;',
  '  }',
  '',
  '  .or-add {',
  '    color: #3fb950;',
  '  }',
  '',
  '  .or-del {',
  '    color: #f85149;',
  '  }',
  '',
  '  .or-callout {',
  '    background: rgba(248, 81, 73, 0.1);',
  '    color: #c9d1d9;',
  '  }',
  '',
  '  .or-callout.or-note {',
  '    background: rgba(56, 139, 253, 0.15);',
  '  }',
  '}',
  '',
].join('\n');

function frontMatter(title: string): string[] {
  // Quoted and escaped: a case name is safe, but `proves` text is not, and a
  // colon in an unquoted YAML scalar breaks the build.
  return [
    '---',
    'layout: default',
    `title: "${title.replace(/"/g, '\\"')}"`,
    '---',
    '',
  ];
}

/**
 * Effective config per file, filled by `resolveConfigs` before any rendering.
 * Keyed by absolute path, because both checkouts have a config at the same
 * repo-relative one.
 */
const RESOLVED_CONFIGS = new Map<string, string>();

/**
 * The registry a fixture config falls back to is `process.env`-dependent and
 * the offline one binds a random port, so neither is stable enough to print.
 * Importing under a fixed placeholder makes the rendered value deterministic
 * without pretending the config hard-codes a URL.
 */
const REGISTRY_PLACEHOLDER = '<fixture registry>';

/**
 * Imports every config a selected case loads and records it fully resolved.
 *
 * The point of printing a config at all is to answer "what policy produced
 * this output", and the fixture configs compose — nearly all of them spread
 * `fixtures/hermex.config.ts` and override a field or two. Printing the
 * source alone answers the question with `...base`, which is no answer;
 * printing nine literal copies of the same 67-line base instead would be
 * worse. Resolving it keeps the fixtures composed and the report readable.
 */
export async function resolveConfigs(
  fixtures: FixtureCase[],
  root = ROOT,
): Promise<void> {
  const previous = process.env['HERMEX_FIXTURE_REGISTRY'];
  process.env['HERMEX_FIXTURE_REGISTRY'] = REGISTRY_PLACEHOLDER;
  try {
    for (const fixture of fixtures) {
      const source = sourcesOf(fixture, root).config;
      if (!source) continue;
      const absolute = join(root, source);
      if (RESOLVED_CONFIGS.has(absolute) || !existsSync(absolute)) continue;
      try {
        const loaded = (await import(pathToFileURL(absolute).href)) as {
          default?: unknown;
        };
        RESOLVED_CONFIGS.set(
          absolute,
          JSON.stringify(loaded.default ?? null, null, 2),
        );
      } catch {
        // A config that cannot be imported is not worth failing the review
        // over — the page says it could not be read, and the CLI run itself
        // already reported whatever the loader made of it.
      }
    }
  } finally {
    if (previous === undefined) delete process.env['HERMEX_FIXTURE_REGISTRY'];
    else process.env['HERMEX_FIXTURE_REGISTRY'] = previous;
  }
}

/** The config one side of a case loaded. */
type LoadedConfig =
  | { kind: 'defaults' }
  | { kind: 'missing'; source: string }
  | { kind: 'unreadable'; source: string }
  | { kind: 'resolved'; source: string; json: string };

function loadedConfig(fixture: FixtureCase, root: string): LoadedConfig {
  const source = sourcesOf(fixture, root).config;
  if (!source) return { kind: 'defaults' };
  const absolute = join(root, source);
  if (!existsSync(absolute)) return { kind: 'missing', source };
  const json = RESOLVED_CONFIGS.get(absolute);
  return json === undefined
    ? { kind: 'unreadable', source }
    : { kind: 'resolved', source, json };
}

/**
 * How the target branch's config compares with this run's. Compared resolved,
 * so an edit to a comment or to formatting is not a change.
 */
type ConfigChange =
  | { kind: 'none' | 'new-case' | 'unknown' }
  | {
      kind: 'changed';
      target: Exclude<LoadedConfig, { kind: 'unreadable' }>;
      diff: string;
    };

function configChange(fixture: FixtureCase): ConfigChange {
  if (!REFERENCE) return { kind: 'none' };
  // The same check `runBaseline` makes: with no fixture directory there, the
  // whole case is new and there is no config to compare with.
  if (!existsSync(join(REFERENCE.root, 'fixtures', fixture.cwd))) {
    return { kind: 'new-case' };
  }
  const target = loadedConfig(fixture, REFERENCE.root);
  const current = loadedConfig(fixture, ROOT);
  if (target.kind === 'resolved' && current.kind === 'resolved') {
    if (target.json === current.json) return { kind: 'none' };
    const diff = unifiedDiff('config.json', target.json, current.json);
    return { kind: 'changed', target, diff };
  }
  if (target.kind === 'unreadable' || current.kind === 'unreadable') {
    return { kind: 'unknown' };
  }
  // At most one side has a config, so there is nothing to diff line by line.
  return target.kind === current.kind
    ? { kind: 'none' }
    : { kind: 'changed', target, diff: '' };
}

/** What the page says when the target side has no config to diff against. */
function targetConfigNote(
  target: Exclude<LoadedConfig, { kind: 'unreadable' }>,
): string[] {
  switch (target.kind) {
    case 'defaults':
      return [
        '**Config changed.** On the target branch this case loads no config and runs on schema defaults.',
        '',
      ];
    case 'missing':
      return [
        `**Config changed.** \`${target.source}\` does not exist on the target branch.`,
        '',
      ];
    case 'resolved':
      return [
        `**Config changed.** On the target branch this case loads \`${target.source}\`:`,
        '',
        '```json',
        target.json,
        '```',
        '',
      ];
  }
}

/**
 * The config a case actually loaded, inlined so the policy is on the page,
 * and a diff of it when the target branch's differs.
 */
function configBlock(fixture: FixtureCase, base: string | null): string[] {
  const change = configChange(fixture);
  const lines = ['## Config', ''];
  if (change.kind === 'new-case') {
    lines.push(
      '_This case is new in this branch, so there is no target config to compare with._',
      '',
    );
  } else if (change.kind === 'unknown') {
    lines.push(
      "_One side's config could not be read, so the two can't be compared._",
      '',
    );
  } else if (change.kind === 'changed' && !change.diff) {
    lines.push(...targetConfigNote(change.target));
  }

  const current = loadedConfig(fixture, ROOT);
  if (current.kind === 'defaults') {
    lines.push(
      'None. `src/config/loader.ts` looks for `hermex.config.ts` in the working directory and does not walk up, so this case runs on the built-in schema defaults.',
      '',
    );
    return lines;
  }

  // Inlined rather than only linked. "What policy produced this output?"
  // is the question a diff cannot answer, and a reviewer who has to open
  // another tab to answer it mostly does not answer it.
  //
  // Fully resolved, not as authored: the fixture configs compose, so the
  // source of most of them is a spread plus an override and answers the
  // question with `...base`.
  lines.push(
    `${fileLink(current.source, base)} — resolved, as the loader sees it`,
    '',
  );
  if (current.kind !== 'resolved') {
    lines.push('_Not resolvable at report time._', '');
    return lines;
  }
  const inlined = ['```json', current.json, '```', ''];
  if (change.kind === 'changed' && change.diff) {
    lines.push(
      '**Config changed** from the target branch:',
      '',
      '```diff',
      change.diff,
      '```',
      '',
      '<details markdown="1"><summary>Full config</summary>',
      '',
      ...inlined,
      '</details>',
      '',
    );
    return lines;
  }
  lines.push(...inlined);
  return lines;
}

function usesReport(
  result: CaseResult,
  base: string | null,
): UsesReport | null {
  if (!result.uses) return null;
  const repo = repoRelative(result.fixture.cwd);
  const targetBase =
    base && REFERENCE ? base.replace(/[^/]+$/, REFERENCE.sha) : null;
  return {
    before: result.reference?.uses,
    after: result.uses,
    beforeBase: targetBase && `${targetBase}/${repo}`,
    afterBase: base && `${base}/${repo}`,
  };
}

function usesForPage(result: CaseResult, base: string | null): string[] {
  const report = usesReport(result, base);
  return report ? usesSection(report) : [];
}

/**
 * Counts only: many cases scan the same repo, and repeating its list in each
 * would pass the 1 MB a job summary can hold.
 */
function usesForSummary(result: CaseResult, base: string | null): string[] {
  const report = usesReport(result, base);
  const changed = report ? usesSummary(report) : [];
  if (changed.length === 0) return [];
  const page = caseLink(result.fixture.name, siteUrl(), null);
  return ['## Counted uses', '', ...changed, '', `Each use: ${page}`, ''];
}

/** Everything about one case, in the Markdown both the site and summary use. */
function caseBody(
  result: CaseResult,
  base: string | null,
  uses: string[],
): string[] {
  const lines = [...caseContext(result, base)];
  lines.push(...configBlock(result.fixture, base));

  // Before the diff, not after it: by the time a reader reaches the diff
  // they have already started reading it as a comparison.
  if (hasNoBaseline(result) && result.reference) {
    lines.push(
      '## No baseline',
      '',
      `The target branch's build ran this case and printed nothing to stdout (it exited ${result.reference.status}). There is no baseline, so the diff below has no left-hand side: every added line is the whole output appearing, not changing, and the removed lines are the reference's own error output going away.`,
      '',
      "This is what a config key the target branch's schema does not recognise looks like, and it resolves itself the moment this merges. What it is not is an output change anyone can read from the diff.",
      '',
      "The reference build's stderr:",
      '',
      '```text',
      // Stripped here rather than at capture: `raw` is what the ANSI-purity
      // invariant has to see un-stripped, and `comply`'s failure path is a
      // red `spinner.fail`, so this would otherwise put escape bytes into
      // the job summary and onto gh-pages.
      forSummary(stripAnsi(result.reference.raw.stderr).trimEnd() || '(empty)'),
      '```',
      '',
    );
  }

  if (result.diff) {
    lines.push(
      '## Diff against the target branch',
      '',
      DIFF_LEGEND,
      '',
      '```diff',
      result.diff,
      '```',
      '',
    );
  }

  lines.push(...uses);

  lines.push('## Full output', '');
  for (const [file, content] of Object.entries(result.artifacts)) {
    if (file === 'exit-code.txt') continue;
    // `markdown="1"` is what makes the fenced block inside actually render.
    // kramdown — which is what GitHub Pages runs — treats the contents of a
    // block-level HTML element as literal HTML unless told otherwise, so
    // without it every artifact came out as one run-on line of backticks.
    // GitHub's own renderer processes the inner Markdown regardless and
    // drops the attribute, so the same string works in the job summary.
    lines.push(
      `<details markdown="1"><summary><code>${file}</code></summary>`,
      '',
      '```' + fence(file),
      forSummary(content),
      '```',
      '',
      '</details>',
      '',
    );
  }
  return lines;
}

function statusTable(results: CaseResult[]): string[] {
  const rows = results.map((result) => {
    const name = `[\`${result.fixture.name}\`](./${encodeURIComponent(result.fixture.name)}.html)`;
    // No totals on a no-baseline row: `shortStatus` already says `no
    // baseline`, and appending `+40 −22` to it states the count of a
    // comparison that did not happen.
    const status = isClean(result)
      ? shortStatus(result)
      : hasNoBaseline(result)
        ? `**${shortStatus(result)}**`
        : `**${shortStatus(result)}** ${caseTotals(result, true)}`;
    return `| ${name} | ${status} | ${result.fixture.proves} |`;
  });
  return ['| Case | Status | Proves |', '| --- | --- | --- |', ...rows, ''];
}

/** Every page of the site, keyed by filename. */
export function buildSite(
  results: CaseResult[],
  breaches: Breach[],
  base: string | null = blobBase(),
): Map<string, string> {
  const pages = new Map<string, string>();
  const differing = results.filter((result) => !isClean(result));
  const clean = results.filter(isClean);

  const index = [
    ...frontMatter('Output Review'),
    RAW_OPEN,
    '# Output Review',
    '',
    `${results.length} cases · ${differing.length} changed${noBaselineCount(results)} · ${breaches.length} invariant breach(es)`,
    '',
    ...referenceLine(),
    ...renderBreaches(breaches, 'jekyll'),
    ...renderNoBaseline(results, 'jekyll'),
    ...(differing.length > 0
      ? ['## Changed', '', ...statusTable(differing)]
      : ['Every case matches the target branch.', '']),
    // The cases the "Changed" table does not already list, rather than all
    // of them: a case in both tables reads as two entries to review, and the
    // duplicate is the copy with nothing to say about it.
    ...(clean.length > 0
      ? [`## Unchanged (${clean.length})`, '', ...statusTable(clean)]
      : []),
    RAW_CLOSE,
  ];
  pages.set('index.md', index.join('\n'));

  for (const result of results) {
    const body = [
      ...frontMatter(`${result.fixture.name} — Output Review`),
      RAW_OPEN,
      '[← all cases](./index.html)',
      '',
      `# \`${result.fixture.name}\``,
      '',
      `_${shortStatus(result)}_`,
      '',
      ...caseBody(result, base, usesForPage(result, base)),
      RAW_CLOSE,
    ];
    pages.set(`${result.fixture.name}.md`, body.join('\n'));
  }

  return pages;
}

/**
 * The published base URL for this run's site, when there is one.
 *
 * Set by the workflow from a repository variable, so hosting is opt-in and
 * reversible: with it, the comment links a page per case; without it, the
 * comment links the job summary and nothing breaks.
 */
function siteUrl(): string | null {
  const base = process.env['OUTPUT_REVIEW_SITE_URL'];
  return base ? base.replace(/\/+$/, '') : null;
}

// ── Entry point ──────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const filterIndex = argv.indexOf('--filter');
  const filter = filterIndex === -1 ? null : argv[filterIndex + 1];
  const againstIndex = argv.indexOf('--against');
  const against =
    againstIndex === -1
      ? (process.env['GITHUB_BASE_REF'] ?? 'main')
      : argv[againstIndex + 1];

  // `--against` is load-bearing now that a CI cache key names the same
  // commit, and a workflow expression that evaluates to empty would
  // otherwise arrive here as `undefined` and resolve `origin/undefined`.
  if (against === undefined || against === '') {
    throw new Error('--against needs a ref or a commit SHA.');
  }

  // Warming the shared reference cache, for the push-side job in
  // `.github/workflows/output-review-reference.yaml`. Nothing below this is
  // needed to produce `.output-review/reference/<sha>`, and building this
  // tree's CLI only to throw it away would double the job for nothing.
  if (argv.includes('--reference-only')) {
    const reference = buildReference(against);
    const expected = process.env['GITHUB_SHA'];
    // Without this the cache would be keyed on a commit nothing built, and
    // the symptom would be a reference entry that is silently never there:
    // a slow rebuild on every PR, with no failure to trace it back to.
    if (expected !== undefined && expected !== reference.sha) {
      throw new Error(
        `--reference-only resolved "${against}" to ${reference.sha}, but this run is ${expected}. The cache would be keyed on a commit nothing built.`,
      );
    }
    process.stdout.write(
      `${reference.reused ? 'reused' : 'built'} reference ${reference.sha}\n${reference.cli}\n`,
    );
    return;
  }

  if (!argv.includes('--no-build')) {
    // One command string rather than an argv array: with `shell: true` the
    // array form is concatenated unescaped, which Node deprecates.
    const build = spawnSync('pnpm run build', {
      cwd: ROOT,
      encoding: 'utf8',
      shell: true,
    });
    if (build.status !== 0) {
      process.stderr.write(`${build.stdout ?? ''}${build.stderr ?? ''}`);
      throw new Error('Build failed — cannot review the output of a stale CLI');
    }
  }

  const module = (await import(
    pathToFileURL(join(FIXTURES, 'cases.ts')).href
  )) as { cases: FixtureCase[] };
  const selected = module.cases.filter(
    (fixture) => !filter || fixture.name.includes(filter),
  );
  if (selected.length === 0) {
    throw new Error(`No cases matched --filter ${String(filter)}`);
  }

  // Regenerated on every run, not gated behind a flag: this is pure string
  // generation from `fixtures/cases.ts`, no CLI execution involved, so
  // there is no cost to always leaving the tree in a state
  // `no-orphaned-case-docs` already agrees with.
  writeCaseDocs(module.cases);

  const reference = buildReference(against);
  recordReference({ ...reference, ref: against });

  // Before any rendering: every report surface prints a config block, and
  // diffs it against the reference's.
  await resolveConfigs(selected);
  await resolveConfigs(selected, reference.root);

  // An annotation as well as the report line: the report is read by whoever
  // opens the PR comment, and this is read by whoever is looking at a job
  // that took four minutes longer than it should have. Since #178 the PR
  // side only ever restores the shared cache, so a miss here means the
  // push-side warm job has not finished, failed, or never ran.
  if (!reference.reused && process.env['GITHUB_ACTIONS']) {
    process.stdout.write(
      `::warning::No cached reference build for ${reference.sha}; built it from source. ` +
        'Check that the "Output review reference" workflow ran for that commit.\n',
    );
  }

  const referenceFixtures = join(reference.root, 'fixtures');

  const registry = selected.some((fixture) => fixture.registry)
    ? await startRegistry()
    : null;

  // Vitest's default: every core but one.
  const workers = Math.max(availableParallelism() - 1, 1);
  const results = await mapPool(selected, workers, async (fixture) => {
    const registryUrl = fixture.registry && registry ? registry.url : null;
    const current = await runCase(fixture, registryUrl, CLI, FIXTURES);
    const baseline = await runBaseline(
      fixture,
      registryUrl,
      reference,
      referenceFixtures,
    );

    const result = compare(
      fixture,
      current.artifacts,
      current.raw,
      baseline.artifacts,
    );
    // Kept rather than discarded with the rest of the reference run: its
    // artifacts alone cannot say whether it ran at all, and a reference
    // that printed nothing renders as an ordinary diff unless something
    // notices. See `hasNoBaseline`.
    result.reference = {
      status: baseline.status,
      raw: baseline.raw,
      uses: baseline.uses,
    };
    result.uses = current.uses;
    if (current.status !== fixture.expectExit) {
      result.exitMismatch = {
        expected: fixture.expectExit,
        actual: current.status,
      };
    }
    process.stdout.write(
      `${isClean(result) ? '  ok  ' : ' diff '}  ${fixture.name}\n`,
    );
    return result;
  }).finally(() => registry?.close());

  const breaches = checkInvariants(results, filter === null);
  mkdirSync(REPORT_DIR, { recursive: true });
  writeFileSync(
    join(REPORT_DIR, 'comment.md'),
    buildComment(results, breaches),
  );
  writeFileSync(
    join(REPORT_DIR, 'summary.md'),
    buildJobSummary(results, breaches),
  );

  // Always written, even when nothing will publish them: the site is also
  // how the report is read locally, and generating it unconditionally means
  // a hosting change never needs a code change.
  const site = join(REPORT_DIR, 'site');
  rmSync(site, { recursive: true, force: true });
  mkdirSync(site, { recursive: true });
  for (const [name, markdown] of buildSite(results, breaches)) {
    writeFileSync(join(site, name), markdown);
  }
  // Beside the site rather than inside it: Jekyll only reads `_config.yml`
  // from the root of what it builds, which is the branch root, not this
  // PR's directory. The publish step copies it there.
  writeFileSync(join(REPORT_DIR, 'jekyll-config.yml'), SITE_CONFIG);
  // Same reasoning as jekyll-config.yml: Jekyll only reads
  // `assets/css/style.scss` from the root of what it builds, so this rides
  // alongside the config for the publish step to place at the branch root.
  writeFileSync(join(REPORT_DIR, 'jekyll-style.scss'), SITE_STYLE);

  const stepSummary = process.env['GITHUB_STEP_SUMMARY'];
  if (stepSummary) {
    writeFileSync(stepSummary, buildJobSummary(results, breaches), {
      flag: 'a',
    });
  }

  // An exit-code mismatch always fails: the manifest states what the case
  // is asserting, so a changed exit code has to be a conscious edit to
  // fixtures/cases.ts, where a reviewer will see it — unlike stdout, it was
  // never derived from a comparison, so there's nothing to approve it into.
  const mismatched = results.filter((r) => r.exitMismatch);
  for (const result of mismatched) {
    process.stderr.write(
      `\n${result.fixture.name}: expected exit ${result.exitMismatch?.expected}, got ${result.exitMismatch?.actual}. Update expectExit in fixtures/cases.ts if this is intended.\n`,
    );
  }
  for (const { invariant, detail } of breaches) {
    process.stderr.write(
      `\n${invariant.blocking ? 'invariant' : 'advisory '} ${invariant.name}: ${detail}\n  guarantees ${invariant.guarantees}\n`,
    );
  }

  const differing = results.filter((r) => !isClean(r));
  // Read by the output-approval job in output-review.yaml to
  // decide whether the output:approved label gate applies — cheaper than
  // re-running the whole matrix a second time just to ask that question.
  writeFileSync(
    join(REPORT_DIR, 'changed'),
    differing.length > 0 ? 'true' : 'false',
  );
  if (differing.length > 0) {
    process.stdout.write(
      `\n${differing.length} of ${results.length} case(s) differ from ${against}. Read .output-review/summary.md for the diff — this is informational, not a failure, unless it needs the output:approved label to merge.\n`,
    );
  } else {
    process.stdout.write(`\nAll ${results.length} case(s) match ${against}.\n`);
  }

  // An output diff never fails this on its own — see the module doc
  // comment. Only a genuine defect does: an exit-code mismatch, or a
  // blocking invariant.
  const failed =
    mismatched.length > 0 ||
    breaches.some(({ invariant }) => invariant.blocking);
  process.exitCode = failed ? 1 : 0;
}

// Guarded so the pure helpers above (scrub, diffLines, unifiedDiff) can be
// imported and unit tested without running the whole matrix.
const invokedDirectly =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  main().catch((error: unknown) => {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  });
}
