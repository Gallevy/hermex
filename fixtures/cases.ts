import type { FixtureCase } from '../scripts/output-review.ts';

/**
 * The output-review matrix: every case `pnpm run test:output` runs, diffs
 * against a fresh build of the target branch, and lists in the PR comment.
 *
 * Adding a case is one entry here plus (usually) one config in
 * `./configs/`. Nothing else knows the list — the runner, the CI matrix and
 * the comment all read it from this file.
 *
 * `cwd` is relative to `fixtures/`. `{OUT}` in an argument is replaced with
 * a per-case scratch directory outside the repo, so a case that writes a
 * file never leaves one behind. `proves` is what a reviewer is being asked
 * to confirm — it is printed next to the output, so write it for someone
 * who did not read this file.
 */
export const cases: FixtureCase[] = [
  // ── scan, human ──────────────────────────────────────────────────────────
  {
    name: 'scan-human-default',
    proves:
      'Baseline human output: the sections a repo gets with no output config of its own. Includes both Versus groups — a component pair and a function-only one — which is where #174 is visible: the function-only group reports a real split off files-that-import, where it used to read 0 vs 0 off JSX renders, and the package named by no lockfile entry says so instead of reporting a confident 0%.',
    cwd: '.',
    args: ['scan'],
    expectExit: 0,
  },
  {
    name: 'scan-human-all-sections',
    proves:
      'Every human section switched on explicitly and rendered at once.',
    cwd: '.',
    args: ['scan', '--config', 'configs/all-sections.config.ts'],
    expectExit: 0,
  },
  {
    name: 'scan-human-charts',
    proves:
      'The bar-chart renderer: bar scaling and label alignment for packages and components.',
    cwd: '.',
    args: ['scan', '--config', 'configs/charts.config.ts'],
    expectExit: 0,
  },
  {
    name: 'scan-human-minimal',
    proves:
      'Section toggles actually suppress output — every section off except the summary (#63).',
    cwd: '.',
    args: ['scan', '--config', 'configs/minimal.config.ts'],
    // Named rather than left to the reader: "the packages table is gone" is
    // the kind of absence a human skims straight past in a 40-line baseline.
    absent: ['📦 Packages', '⚛️ Components', '🔍 Rules', '⚖️ Versus'],
    expectExit: 0,
  },

  // ── scan, json ───────────────────────────────────────────────────────────
  {
    name: 'scan-json',
    proves:
      'The full JSON contract: every owned package in packages[], de-duplicated components (#78, #79), and the compliance block (#55). Also the imported axis (#174): packages[].importingFileCount beside usageCount — and usageCount split into renderCount, callCount and otherCount (#193): lodash and es-toolkit have calls and no renders — and versus[].entries[].importingFileCount matching it, with present:false marking a configured package the repo does not have.',
    cwd: '.',
    args: ['scan', '--format', 'json'],
    expectExit: 0,
  },
  {
    name: 'scan-json-toggles',
    proves:
      'What output.* toggles do to --format json: today, nothing (#91). The payload below is emitted with every section switched off, yet still carries packages, components, versus and ruleViolations in full. Pair it with scan-human-minimal to see the two formats diverge; when #91 lands, this baseline shrinking is the proof.',
    cwd: '.',
    args: ['scan', '--format', 'json', '--config', 'configs/minimal.config.ts'],
    expectExit: 0,
  },

  // ── comply ───────────────────────────────────────────────────────────────
  {
    name: 'comply-human-pass',
    proves:
      'A repo that satisfies every rule: the clean verdict wording and exit 0.',
    cwd: 'repos/compliant',
    args: ['comply'],
    expectExit: 0,
  },
  {
    name: 'comply-human-fail',
    proves:
      'The rules table on a failing repo: row ordering, severity badges, the error/warning tally, and exit 1.',
    cwd: '.',
    args: ['comply'],
    expectExit: 1,
  },
  {
    name: 'comply-human-warn-only',
    proves:
      'Warn and info findings are reported but do not fail the build — verdict wording plus exit 0.',
    cwd: '.',
    args: ['comply', '--config', 'configs/warn-only.config.ts'],
    expectExit: 0,
  },
  {
    name: 'comply-json',
    proves: 'The compliance block as machine-readable output on a failing repo.',
    cwd: '.',
    args: ['comply', '--format', 'json'],
    expectExit: 1,
  },
  {
    name: 'comply-summary-file',
    proves:
      'The markdown a consumer pastes into a PR comment or job summary — ANSI-free, title, then the verdict first (the exit code is invisible in a comment), then rules + flagged packages.',
    cwd: '.',
    args: ['comply', '--summary-file', '{OUT}/summary.md'],
    writes: ['summary.md'],
    expectExit: 1,
  },
  {
    name: 'comply-release-age',
    proves:
      'The flagged-packages table, against a recorded registry: an overdue package with no in-window target (#26), one with a real target, and one merely coming due. The react target is 19.0.2, not 19.0.1: 19.0.1 is the oldest in-window release, but once installed 19.0.2 would already be a 40-day-old patch past the 30-day threshold, so recommending it would fail the next run (#198). `rules[\'no-outdated-packages\']` names two of them at severity error, so the same three packages split across both severity tiers via the implicit `[\'**\']` baseline for everything else — pair it with comply-release-age-unscoped, where the identical repo is checked with nothing enforced.',
    cwd: '.',
    args: ['comply', '--config', 'configs/release-age.config.ts'],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'comply-release-age-latest-patch',
    proves:
      "`target: 'latest-patch'` (#198) on one entry: the same run as comply-release-age, but react's Minimum target is 19.0.3, the newest patch on the line the default would pick (19.0.2), and not the newer 19.1.0 minor. Every other row must match comply-release-age exactly, because the option changes which compliant release is named and never the verdict.",
    cwd: '.',
    args: ['comply', '--config', 'configs/release-age-latest-patch.config.ts'],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'scan-deprecated-packages',
    proves:
      "`scan` with a registry-backed rule that is NOT `no-outdated-packages` — the one combination no case covered, and the cell a real bug lived in. `scan` gates the Packages table on `output.packages` rather than on any rule, so it is the only path where registry facts reach the renderer without `no-outdated-packages` being configured. The table must therefore show the plain `Version` column and the `deprecated` badge, never the Installed/Minimum target pair, which belongs to a rule this config does not enable. Every other `scan` case runs a config with no registry rules at all, and every registry case runs `comply`, whose own gate hides this path entirely.",
    cwd: '.',
    args: ['scan', '--config', 'configs/deprecated-packages.config.ts'],
    registry: true,
    expectExit: 0,
  },
  {
    name: 'comply-from-saved-scan',
    proves:
      '`--from` gives the verdict of comply-release-age from a saved scan, in a folder with no repo in it: the same tables, counts and exit code, with one line naming the scan in place of the lockfile and file lines (#325).',
    cwd: 'configs',
    savedScan: [
      'scan',
      '--format',
      'json',
      '--config',
      'configs/release-age.config.ts',
    ],
    args: [
      'comply',
      '--from',
      '{OUT}/scan.json',
      '--config',
      'release-age.config.ts',
    ],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'comply-release-age-json',
    proves:
      "The machine-readable shape of hermex's most consequential rule, against the same recorded registry as comply-release-age — which until #189 no case pinned at all, since the only JSON case that reached this rule (comply-all-rule-types-json) covers a single package on a single path. Here the whole surface is visible at once: `packages[].releases` as policy-free facts (every resolved copy, what was published after each summarized per bump tier since #216, `latest`) and `ruleViolations[]` as the verdict (`overdueTier`, `daysOverdue`, `measuredVersion`, `target`, `scope`). Between them these packages cover an overdue package with no in-window target (#26), one with a real cross-tier target (#57), two merely coming due — listed in `pendingUpgrades[]` with the same countdown the Packages table prints, react-dom under its authored `error` entry and es-toolkit under the implicit `warn` baseline, each with its own threshold (#232) — one at an 'off' entry that carries full facts and no violation, and a version conflict whose nested copy is overdue but out of scope. The split is the thing to read: identical `releases` would be produced under any thresholds, and every threshold-derived answer sits on the violation or the pending upgrade instead. `summary.registryPackagesNotFound` counts the installed packages this registry has no entry for (#276).",
    cwd: '.',
    args: [
      'comply',
      '--format',
      'json',
      '--config',
      'configs/release-age.config.ts',
    ],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'comply-release-age-unscoped',
    proves:
      'An authored catch-all at severity `warn` (no package-specific `error` entry) enforces nothing, rather than enforcing everything: every installed package is still fetched and reported, every release-age row is advisory, and the exit code comes from rule violations alone. Includes moment — declared, installed, never imported — which release age never even looked up before #171. The only case covering the nothing-enforced path, which is the one path where #171 can move a verdict.',
    cwd: '.',
    args: ['comply', '--config', 'configs/release-age-unscoped.config.ts'],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'comply-deprecated-packages',
    proves:
      'Deprecation detection with release-age switched off entirely — the #107 case. Before, deprecation was a by-product of release-age enrichment, so this configuration found nothing at all and this run would have been silently compliant on that axis. Now the registry is consulted for deprecation alone: a no-deprecated-packages row appears in the Rules table carrying npm own notice, and at severity error it fails comply on its own. The only case where the registry is reached without release-age, which is exactly the path that did not exist before.',
    cwd: '.',
    args: ['comply', '--config', 'configs/deprecated-packages.config.ts'],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'comply-all-rule-types',
    proves:
      'Every one of the twelve rule types in one run, at three severities — the only case that renders max-file-size, require-engine-version, codeowners, both package-field shapes, release-age and no-deprecated-packages together. release-age itself never gets a Rules-table row (its display is the Packages table) — that split is what this case pins, along with the only multi-badge Status cell in the fixtures (moment is both forbidden and deprecated).',
    cwd: 'repos/all-rule-types',
    args: ['comply'],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'comply-all-rule-types-json',
    proves:
      'The machine-readable shape of every rule type: fieldPath and actualValue on package-field hits, maxSizeBytes/oversizeFile on max-file-size, installedRange/requiredRange on require-engine-version, matchedFile on codeowners, packageName/worstLevel/scope on release-age. Also where the #95 fix is visible — the two codeowners entries now differ by `reason` (\'unowned\' vs \'wrong-owner\'), not just matchedFile.',
    cwd: 'repos/all-rule-types',
    args: ['comply', '--format', 'json'],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'comply-summary-title',
    proves:
      '--summary-title replaces the default heading, so a consumer embedding the markdown can name it after the policy rather than the tool.',
    cwd: '.',
    args: [
      'comply',
      '--summary-file',
      '{OUT}/summary.md',
      '--summary-title',
      'Design System Compliance',
    ],
    writes: ['summary.md'],
    expectExit: 1,
  },
  {
    name: 'comply-summary-embedded',
    proves:
      '--no-summary-title and --no-summary-verdict, for a consumer that wraps the markdown in its own heading and pass/fail badge (#197): no heading, no Compliant / Not compliant line, but the violation count stays so the file still says how much failed.',
    cwd: '.',
    args: [
      'comply',
      '--summary-file',
      '{OUT}/summary.md',
      '--no-summary-title',
      '--no-summary-verdict',
    ],
    writes: ['summary.md'],
    expectExit: 1,
  },
  {
    name: 'comply-exit-2',
    proves:
      'Nothing matched `includes`, in a repo that breaks no rule: "Could not verify" and exit 2, never "Compliant" (#272).',
    cwd: 'repos/compliant',
    args: ['comply', '--config', '../../configs/no-files.config.ts'],
    expectExit: 2,
  },
  {
    name: 'scan-no-files',
    proves:
      '`scan` with nothing matched by `includes` says so, then still reports the packages and the rules that need no source file, and exits 0 (#272).',
    cwd: '.',
    args: ['scan', '--config', 'configs/no-files.config.ts'],
    expectExit: 0,
  },
  {
    name: 'comply-no-files-json',
    proves:
      'Nothing matched `includes`, in a repo that breaks its rules: the JSON is complete, with `filesAnalyzed: 0`, and the violations that need no source file still exit 1 (#272).',
    cwd: '.',
    args: [
      'comply',
      '--format',
      'json',
      '--config',
      'configs/no-files.config.ts',
    ],
    expectExit: 1,
  },

  // ── could not verify ─────────────────────────────────────────────────────
  {
    name: 'comply-could-not-verify',
    proves:
      'A file that does not parse and a registry that is down end as "Could not verify", exit 2, never as "Compliant" (#129). The repo really does break both rules; hermex cannot see it, and the summary file says so too.',
    cwd: 'repos/unreadable',
    args: ['comply', '--summary-file', '{OUT}/summary.md'],
    // Port 9 (discard) is closed, so every lookup is refused at once.
    env: { HERMEX_FIXTURE_REGISTRY: 'http://127.0.0.1:9' },
    writes: ['summary.md'],
    expectExit: 2,
  },
  {
    name: 'comply-could-not-verify-json',
    proves:
      'The same run as JSON: `failedRegistryLookups` names the package the registry gave no answer for, so a script can tell "not checked" from "fixed" (#330).',
    cwd: 'repos/unreadable',
    args: ['comply', '--format', 'json'],
    env: { HERMEX_FIXTURE_REGISTRY: 'http://127.0.0.1:9' },
    expectExit: 2,
  },
  {
    name: 'comply-corrupt-lockfile-json',
    proves:
      'A lockfile that does not parse is not a repo with no packages: `status` is `incomplete`, `compliant` is false, and `summary.lockfileFailed` says why (#129).',
    cwd: 'repos/corrupt-lockfile',
    args: ['comply', '--format', 'json'],
    expectExit: 2,
  },

  // ── release-age scope ────────────────────────────────────────────────────
  // The same repo — react 18.3.1 at the root, react 17.0.2 nested under
  // @hermex/legacy-widget — under both scopes. The diff between these two baselines
  // is exactly what `scope` on a `no-outdated-packages` entry does (#57).
  {
    name: 'release-age-root-scope',
    proves:
      'scope: root enforces only the direct copy, and still surfaces the overdue nested copy as an advisory breach rather than hiding it. The `error` entry also names @hermex/widget-runtime, which is purely transitive: under root it cannot fail, so it is neither looked up nor listed (#219).',
    cwd: 'repos/version-conflict',
    args: ['comply'],
    registry: true,
    expectExit: 1,
  },
  {
    name: 'release-age-tree-scope',
    proves:
      'scope: tree enforces every resolved copy, so the nested version becomes the mandatory failure and the reported installed version follows it. The purely transitive @hermex/widget-runtime is pulled in and fails too (#219).',
    cwd: 'repos/version-conflict',
    args: ['comply', '--config', 'tree.config.ts'],
    registry: true,
    expectExit: 1,
  },

  {
    name: 'comply-workspaces',
    proves:
      'A dependency declared only by a workspace package is direct: the default scope: root fails on the worse of the two react versions, and no-packages catches a moment that nothing imports. The linked @hermex/ui is listed but not looked up (#271).',
    cwd: 'repos/workspaces',
    args: ['comply'],
    registry: true,
    expectExit: 1,
  },

  {
    name: 'comply-overrides',
    proves:
      'Repo-scoped overrides re-scope severities: one rule downgraded to warn, one switched off and gone from the table.',
    cwd: '.',
    args: ['comply', '--config', 'configs/overrides.config.ts'],
    expectExit: 1,
  },

  // ── lock-file parity ─────────────────────────────────────────────────────
  // Same manifest, same source, same resolved tree in three lock formats,
  // plus pnpm 12's two-document spelling of the pnpm one. All four stdout
  // payloads must be identical to each other; the runner checks that on top
  // of the per-case baselines.
  {
    name: 'lockfile-npm',
    proves: 'package-lock.json produces the same inventory as its siblings.',
    cwd: 'repos/lockfile-npm',
    args: ['scan', '--format', 'json'],
    expectExit: 0,
  },
  {
    name: 'lockfile-yarn',
    proves: 'yarn.lock produces the same inventory as its siblings.',
    cwd: 'repos/lockfile-yarn',
    args: ['scan', '--format', 'json'],
    expectExit: 0,
  },
  {
    name: 'lockfile-pnpm',
    proves: 'pnpm-lock.yaml produces the same inventory as its siblings.',
    cwd: 'repos/lockfile-pnpm',
    args: ['scan', '--format', 'json'],
    expectExit: 0,
  },
  {
    name: 'lockfile-pnpm-boot',
    proves:
      "pnpm 12's two-document pnpm-lock.yaml (a boot document for pnpm itself, then the project lockfile) produces the same inventory as its siblings, with pnpm's own binaries left out (#142).",
    cwd: 'repos/lockfile-pnpm-boot',
    args: ['scan', '--format', 'json'],
    expectExit: 0,
  },

  // ── versus ───────────────────────────────────────────────────────────────
  {
    name: 'versus-pooled',
    proves:
      'A versus side can pool a family of packages (#206): the old @acme family as an array and as a glob reads the same 2 files — legacy-page imports two @acme packages and counts once — with one row per matched package under the bar (their counts overlap, so they add up to more than the side); a negation drops @acme/icons from the third group. The fourth group is the third with named sides (#274): same numbers, labelled Old UI and New UI.',
    cwd: 'repos/versus-pooled',
    args: ['scan'],
    expectExit: 0,
  },
  {
    name: 'versus-pooled-json',
    proves:
      'The JSON for pooled and named versus sides: members[] on each pooled side, and name on the two named ones (#274). packageName stays the joined patterns whether or not a side has a name.',
    cwd: 'repos/versus-pooled',
    args: ['scan', '--format', 'json'],
    expectExit: 0,
  },

  // ── plugins ──────────────────────────────────────────────────────────────
  {
    name: 'comply-plugins',
    proves:
      "Plugin findings are first-class (#102, #166): the linter plugin's error sorts to the top of the Rules table, above hermex's own warning, and fails the run. The second plugin prints the findings it was given, and that list must be in the same order as the table: errors, then warnings, then info.",
    cwd: 'repos/compliant',
    args: ['comply', '--config', '../../configs/plugins.config.ts'],
    expectExit: 1,
  },

  // ── error and colour paths ───────────────────────────────────────────────
  {
    name: 'parse-errors',
    proves:
      'The parse-error report, scoped to a repo of nothing but an unparseable file so the block is not buried (#13).',
    cwd: '.',
    args: ['scan', '--config', 'configs/parse-errors.config.ts'],
    expectExit: 0,
  },
  {
    name: 'comply-color',
    proves:
      'The coloured path a developer actually sees in a terminal. Captured raw, so escape sequences are part of the diff.',
    cwd: '.',
    args: ['comply'],
    env: { NO_COLOR: null, FORCE_COLOR: '3' },
    keepAnsi: true,
    expectExit: 1,
  },
  {
    name: 'comply-no-color-flag',
    proves:
      '--no-color wins over FORCE_COLOR, so the CI-facing output carries no escape sequences even on a colour-capable runner.',
    cwd: '.',
    args: ['comply', '--no-color'],
    env: { NO_COLOR: null, FORCE_COLOR: '3' },
    keepAnsi: true,
    expectExit: 1,
  },
];
