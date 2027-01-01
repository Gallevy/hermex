# hermex

## 3.0.0-beta.6

### Minor Changes

- [#333](https://github.com/Gallevy/hermex/pull/333) [`9282c3f`](https://github.com/Gallevy/hermex/commit/9282c3f6ad8d7a9417bd208ddc582ecf7494c58f) Thanks [@Gallevy](https://github.com/Gallevy)! - The registry cache also works when a registry token is set, with `registry.authToken` or `HERMEX_REGISTRY_AUTH_TOKEN`. Before, every run with a token downloaded everything again. Entries are kept apart by registry and token, only your user can read the ones fetched with a token, and the token is never written to disk. Set `registry.cacheDisabled: true` to store nothing.

- [#335](https://github.com/Gallevy/hermex/pull/335) [`fdc7ffd`](https://github.com/Gallevy/hermex/commit/fdc7ffd9890deccce3611b09d6d896912facd72d) Thanks [@Gallevy](https://github.com/Gallevy)! - The JSON output has a new top-level `failedRegistryLookups`: the names of the packages whose registry lookup failed, which `summary.registryLookupsFailed` only counts. A script that compares two reports can now tell a package that was fixed from one that wasn't checked ([#330](https://github.com/Gallevy/hermex/issues/330)).

### Patch Changes

- [#341](https://github.com/Gallevy/hermex/pull/341) [`6427a7e`](https://github.com/Gallevy/hermex/commit/6427a7e452bb9c0b32d84cbda64f588b3dc5f06f) Thanks [@Gallevy](https://github.com/Gallevy)! - Read pnpm lockfile keys with `@pnpm/deps.path` 1101.0.11 in place of `@pnpm/dependency-path` 1001.1.10, pnpm's older package for the same job. Output doesn't change.

- [#332](https://github.com/Gallevy/hermex/pull/332) [`e93f8bf`](https://github.com/Gallevy/hermex/commit/e93f8bf65dc2148022b9d7fd334441dd2deb5e95) Thanks [@Gallevy](https://github.com/Gallevy)! - A registry lookup that times out, or fails with a network error, `429` or `5xx`, is now tried up to two more times, after 1 and 3 seconds. Before, one failed request dropped the package from that run's results, so an overdue package could disappear from one report and be back in the next ([#330](https://github.com/Gallevy/hermex/issues/330)). `registryLookupsFailed` counts only the lookups that fail every time. When the whole registry is down, hermex stops retrying early.

- [#339](https://github.com/Gallevy/hermex/pull/339) [`23e042d`](https://github.com/Gallevy/hermex/commit/23e042d2a7031a430af4173e3524a878143d6576) Thanks [@Gallevy](https://github.com/Gallevy)! - `scan` prints the Rules section first, then Packages and Versus, the same order `comply` uses. Only the order changes.

- [#340](https://github.com/Gallevy/hermex/pull/340) [`63f4ba3`](https://github.com/Gallevy/hermex/commit/63f4ba30d3514c45bd7610c9fe317c13b31943df) Thanks [@Gallevy](https://github.com/Gallevy)! - Upgrade `glob` to 15.0.20, `oxc-parser` to 0.165.1 and `js-yaml` to 5.6.2. The `glob` upgrade clears four security advisories in `glob` and its dependencies. The new parser rejects parameter decorators on TypeScript overload signatures, so a file with such code can now be reported as a parse error.

## 3.0.0-beta.5

### Minor Changes

- [#329](https://github.com/Gallevy/hermex/pull/329) [`2b9d580`](https://github.com/Gallevy/hermex/commit/2b9d580dd9682fc595a42b4dbef7b655f404f854) Thanks [@Gallevy](https://github.com/Gallevy)! - `scan` and `comply` can read a saved report instead of the repo: `hermex comply --from scan.json` ([#325](https://github.com/Gallevy/hermex/issues/325)). `no-outdated-packages` and `no-deprecated-packages` are checked against the registry again and everything else is kept, so an unchanged commit can be checked every day without cloning it. Save the report with `hermex scan --format json`. A report made with another config or another version of hermex is refused.

- [#328](https://github.com/Gallevy/hermex/pull/328) [`d18e791`](https://github.com/Gallevy/hermex/commit/d18e791599c831f1bb94b87e9bbe1c914d401a08) Thanks [@Gallevy](https://github.com/Gallevy)! - The JSON report says which repo, commit and config it describes ([#325](https://github.com/Gallevy/hermex/issues/325)): `packageName` (the `name` in `package.json`), `commit` (absent when there are uncommitted changes) and `configHash`. An entry in `packages[]` also has `directVersions` when workspace packages depend on different versions of it.

### Patch Changes

- [#326](https://github.com/Gallevy/hermex/pull/326) [`f1647a2`](https://github.com/Gallevy/hermex/commit/f1647a2579572b5e5b42fd4283446b702cac31d3) Thanks [@Gallevy](https://github.com/Gallevy)! - `no-outdated-packages` no longer reports nothing on the exact day an upgrade is due ([#324](https://github.com/Gallevy/hermex/issues/324)). The Packages table says "due today" and the JSON lists it in `pendingUpgrades[]` with `daysRemaining: 0`. `comply` still passes on that day, and the upgrade is overdue from the day after.

## 3.0.0-beta.4

### Patch Changes

- [#304](https://github.com/Gallevy/hermex/pull/304) [`ebcdc23`](https://github.com/Gallevy/hermex/commit/ebcdc232ff732e592118d11325fc840a0fba1728) Thanks [@Gallevy](https://github.com/Gallevy)! - The terminal tables no longer draw a line between rows, so more rows fit on a screen and the output is much shorter: `hermex scan` on a repo with 1,323 components prints 170 KB instead of 614 KB. The rows and columns are the same. JSON output and `--summary-file` don't change.

- [#297](https://github.com/Gallevy/hermex/pull/297) [`c7b516b`](https://github.com/Gallevy/hermex/commit/c7b516bd0cc56d375f24224f77380cbd27718107) Thanks [@Gallevy](https://github.com/Gallevy)! - The npm package no longer ships `cli.mjs.map`, which was more than half of it. Node only reads source maps when started with `--enable-source-maps`, so no normal run used the file.

- [#298](https://github.com/Gallevy/hermex/pull/298) [`4e672c3`](https://github.com/Gallevy/hermex/commit/4e672c32cc3681f1981b84a0181c36a4cb513d26) Thanks [@Gallevy](https://github.com/Gallevy)! - Runs with `no-outdated-packages` and a warm registry cache are about 12% faster on a 100-package repo: each published version is now parsed once instead of up to four times.

- [#296](https://github.com/Gallevy/hermex/pull/296) [`5bdcffa`](https://github.com/Gallevy/hermex/commit/5bdcffa6c461d246f101d65c22787175c28df99a) Thanks [@Gallevy](https://github.com/Gallevy)! - Registry lookups that aren't cached are faster and use less memory: hermex now reads only the fields it needs out of each package document instead of parsing all of it, README and manifests included. A first run over a 100-package repo goes from 3.1 s to 2.5 s, and its peak memory from about 610 MB to about 460 MB.

- [#300](https://github.com/Gallevy/hermex/pull/300) [`7e2546b`](https://github.com/Gallevy/hermex/commit/7e2546b60f864bc769c3e649857796f1459f22a7) Thanks [@Gallevy](https://github.com/Gallevy)! - When a cached registry entry is older than `registry.cacheTtlMs` (1 hour by default), hermex now asks the registry whether the package changed instead of downloading it again. On a repo with 100 lookups where nothing changed, such a run goes from 2.7 s to 0.95 s, and its peak memory from about 500 MB to 175 MB.

- [#323](https://github.com/Gallevy/hermex/pull/323) [`753eebc`](https://github.com/Gallevy/hermex/commit/753eebc63f9b420055a78c0f0171929993e2df2e) Thanks [@Gallevy](https://github.com/Gallevy)! - Upgrade `oxc-parser` to 0.164.0 and `glob` to 15.0.10. The new parser rejects more invalid TypeScript, such as a trailing comma in a type argument list, so a file with such code can now be reported as a parse error.

- [#301](https://github.com/Gallevy/hermex/pull/301) [`49ffc2f`](https://github.com/Gallevy/hermex/commit/49ffc2f2409d52d9b2ea961154f9db83873add26) Thanks [@Gallevy](https://github.com/Gallevy)! - Analysis walks each file with oxc's own generated visitor instead of a hand-written one. That walk takes about a quarter less time on a 9,000-file repo, and the output is identical.

## 3.0.0-beta.3

### Major Changes

- [#261](https://github.com/Gallevy/hermex/pull/261) [`773288d`](https://github.com/Gallevy/hermex/commit/773288d5419645a11f83f1726b06bdb9ffa6e9fc) Thanks [@Gallevy](https://github.com/Gallevy)! - `comply` no longer passes when it couldn't read part of the repo ([#129](https://github.com/Gallevy/hermex/issues/129)). A run that finds no mandatory violation now ends as "Could not verify" and exits `2` instead of `0` when:
  
  - a file matched by `includes` doesn't parse. Fix it, or add it to `excludes`.
  - the lockfile doesn't parse.
  - a registry lookup fails for a package governed by an `error` entry of `no-outdated-packages` or `no-deprecated-packages`. A package the registry doesn't have (`404`) doesn't count.
  
  A run that does find a mandatory violation still exits `1`.
  
  In the JSON, `compliance.status` can now be `incomplete`, with `compliant: false`. `summary` gains `filesFailed`, `lockfileFailed` and `registryLookupsFailed`.
  
  Yarn 2+ lockfiles were never parsed, so `comply` now exits `2` on those repos when it finds no mandatory violation. The lockfile line no longer lists `v2+` as supported.

- [#250](https://github.com/Gallevy/hermex/pull/250) [`c575a7c`](https://github.com/Gallevy/hermex/commit/c575a7c1c59920999ac496fdca716ef662828fbd) Thanks [@Gallevy](https://github.com/Gallevy)! - `usageCount` counts every use of a package, not only JSX ([#193](https://github.com/Gallevy/hermex/issues/193)).
  
  A use is any place an imported name appears in the code. `usageCount` is now the sum of three new fields, on `packages[]` and on `versus[].entries[]` and their `members[]`:
  
  - `renderCount`: `<Button />` and `<Ds.Button />`.
  - `callCount`: `get()`, `useQuery()`, `new Client()`, tagged templates and decorators.
  - `otherCount`: everything else, such as `extends Base`, `styled(Button)`, `Enum.Red`, `import('pkg')` or `require('pkg')`.
  
  Unused imports, types and side-effect imports count 0.
  
  What changes in existing output:
  
  - `usageCount` and `percentage` change, and packages used only as functions no longer read 0.
  - `<Ds.Button />` from a namespace import is reported as `Button` from its package, not as `Ds.Button` from `unknown`. `<Menu.Item />` and JSX in class methods are counted too.
  - A package that is called but neither declared nor a direct dependency now has a `packages[]` row, so `no-packages` can flag it.
  - Versus prints calls and other uses beside renders: `(3 files, 3 calls, 1 other use)`.

- [#287](https://github.com/Gallevy/hermex/pull/287) [`85769e9`](https://github.com/Gallevy/hermex/commit/85769e93781e5f46b728d04f72f59a17c201b42d) Thanks [@Gallevy](https://github.com/Gallevy)! - `count` in the JSON is replaced by names that say what is counted ([#236](https://github.com/Gallevy/hermex/issues/236)). Plugins see the same names.
  
  - `components[].count` is now `renderCount`.
  - `versus[].entries[].count` is now `importingFileCount`, and `versus[].totalCount` is now `totalImportingFileCount`. In 2.x they counted component usage, so a script that reads them needs to choose: `importingFileCount` for files, or `usageCount` for uses.

- [#269](https://github.com/Gallevy/hermex/pull/269) [`ace401b`](https://github.com/Gallevy/hermex/commit/ace401bd8ee1ff7d8f38fd8083c262f1255f2675) Thanks [@Gallevy](https://github.com/Gallevy)! - The `releaseAge` config block is now `registry`, and `releaseAge.registry` is now `registry.url` ([#236](https://github.com/Gallevy/hermex/issues/236)). The block only holds connection settings, and `no-deprecated-packages` uses them too. `authToken`, `cacheTtlMs` and `cacheDisabled` keep their names. A config that still has `releaseAge` is rejected as an unrecognized key.
  
  ```ts
  // 2.x
  releaseAge: { registry: 'https://npm.example.com', authToken: process.env.NPM_TOKEN }
  
  // 3.x
  registry: { url: 'https://npm.example.com', authToken: process.env.NPM_TOKEN }
  ```
  
  The exported `ReleaseAgeConfig` type is now `RegistryConfig`.

- [#253](https://github.com/Gallevy/hermex/pull/253) [`904043c`](https://github.com/Gallevy/hermex/commit/904043c83b1e9a329fa24eed0652613f16e42a77) Thanks [@Gallevy](https://github.com/Gallevy)! - The "Code Patterns" and "Details" sections are gone, with the numbers behind them. They counted code styles across the whole repo without saying which package they belong to; `usageCount` and its split answer that per package.
  
  Removed:
  
  - `summary.patternCounts` and `summary.totalUsagePatterns` from `--format json`, and from the `HermexScanResult` type.
  - The `PatternCount` type export.
  - The `output.patterns` and `output.details` settings. A config that still sets them keeps working for now: they are ignored with a warning. In a TypeScript config they are a type error, so delete them.

- [#266](https://github.com/Gallevy/hermex/pull/266) [`a78d440`](https://github.com/Gallevy/hermex/commit/a78d440900a1ba82d4bc864aab40cca04e78c6f1) Thanks [@Gallevy](https://github.com/Gallevy)! - The JSON `summary` shows the same numbers as the terminal Summary ([#236](https://github.com/Gallevy/hermex/issues/236)).
  
  - Added `packages`, `externalComponents` and `totalUsages`.
  - Removed `totalImports`, which has no replacement.
  - Removed `totalComponents`. Use `externalComponents`, which leaves out components that hermex couldn't trace to a package. For the old number, count the entries in `components`.

### Minor Changes

- [#240](https://github.com/Gallevy/hermex/pull/240) [`78a295a`](https://github.com/Gallevy/hermex/commit/78a295adae19254c83bd0aadb248c40a6d428968) Thanks [@Gallevy](https://github.com/Gallevy)! - `usageCount` counts every render of a component, as documented, instead of once per component per file ([#234](https://github.com/Gallevy/hermex/issues/234)).
  
  Three `<Button />` in one file now count as 3, not 1. `usageCount`, `components[].renderCount` and versus `renderCount` go up, and `percentage` shifts to match.

- [#279](https://github.com/Gallevy/hermex/pull/279) [`d9d9159`](https://github.com/Gallevy/hermex/commit/d9d9159687a4b7bd2cb8e314ff7ce12336657657) Thanks [@Gallevy](https://github.com/Gallevy)! - `scan` and `comply` now print their report when no files match `includes` ([#272](https://github.com/Gallevy/hermex/issues/272)). Before, they stopped early and `--format json` printed nothing.
  
  `comply` still checks the rules that don't need source files, such as `no-packages`. It exits `1` if one of them finds a mandatory violation, and otherwise ends as "Could not verify" and exits `2`. `scan` still exits `0`.

- [#283](https://github.com/Gallevy/hermex/pull/283) [`ace39eb`](https://github.com/Gallevy/hermex/commit/ace39ebde76076474b39e1e4479f493a2d8b30a7) Thanks [@Gallevy](https://github.com/Gallevy)! - The JSON output has a new top-level `pendingUpgrades[]`: the "due in N days" countdown the Packages table already prints, for packages that aren't overdue yet ([#232](https://github.com/Gallevy/hermex/issues/232)).
  
  Each entry has `packageName`, `severity`, `measuredVersion`, `version`, `semverBump`, `thresholdDays` and `daysRemaining`, taken from the `no-outdated-packages` entry that governs the package, overrides included. Scripts no longer need to load the config to know which threshold applies. `packages[]` doesn't change, and pending upgrades never count toward `compliance`.

- [#282](https://github.com/Gallevy/hermex/pull/282) [`5261d76`](https://github.com/Gallevy/hermex/commit/5261d76ba0cefcf8a8bc8cc0593e5e3ccad8992c) Thanks [@Gallevy](https://github.com/Gallevy)! - The JSON `summary` gains `registryPackagesNotFound`: how many packages the registry answered `404` for ([#276](https://github.com/Gallevy/hermex/issues/276)). npm also answers `404` for a private package when the token is missing or wrong, so a higher number than expected means `no-outdated-packages` and `no-deprecated-packages` checked less than you think. It doesn't change the `comply` verdict.

- [#281](https://github.com/Gallevy/hermex/pull/281) [`2852675`](https://github.com/Gallevy/hermex/commit/2852675b623ef947a8c8ff841ce8e069a45ff934) Thanks [@Gallevy](https://github.com/Gallevy)! - A `versus` side can have a name ([#274](https://github.com/Gallevy/hermex/issues/274)). Write it as `{ name: 'New UI', packages: ['@acme/new-ui', '@acme/new-ui-*'] }`, next to the string and array forms, which work as before. The terminal shows the name instead of the joined patterns, and the JSON adds it as `versus[].entries[].name`, so adding a package to the side no longer changes the label you look it up by. `packageName` stays the same.

- [#280](https://github.com/Gallevy/hermex/pull/280) [`3919c0a`](https://github.com/Gallevy/hermex/commit/3919c0aa7583b62f3fe06efb0245a67b9a9913bf) Thanks [@Gallevy](https://github.com/Gallevy)! - In a pnpm, npm or Yarn v1 workspace, a dependency declared by any workspace package now counts as a direct dependency ([#271](https://github.com/Gallevy/hermex/issues/271)). Before, only the root `package.json` was read, so `comply` passed on an outdated package that `apps/web` declared. Repos with workspaces that pass today can start failing.
  
  - `no-outdated-packages` under the default `scope: 'root'` checks these packages. When workspaces use different versions, each one is checked and the worst is reported.
  - `no-packages` catches a forbidden package that a workspace declares but never imports.
  - `declaredIn` in the JSON includes the workspaces' `package.json` files, and `rootVersion` falls back to the highest version a workspace declares.
  - In a pnpm repo, `optionalDependencies` at the root count as direct too.
  - npm workspace folders such as `apps/web` are no longer listed as packages, and packages linked from the repo itself are no longer looked up in the registry.

### Patch Changes

- [#268](https://github.com/Gallevy/hermex/pull/268) [`9bbaf1e`](https://github.com/Gallevy/hermex/commit/9bbaf1e6555a521e8ab45d64b4739070db3437fd) Thanks [@Gallevy](https://github.com/Gallevy)! - `.mts` and `.cts` files are parsed as TypeScript. Adding them to `includes` used to parse them as JavaScript, so any type annotation was reported as a parse error.
  
  The default `includes` doesn't change, so these files are still only analyzed when your config asks for them.

- [#267](https://github.com/Gallevy/hermex/pull/267) [`aa1fd30`](https://github.com/Gallevy/hermex/commit/aa1fd30d19788c903fa3ed84ccdbb26fd400187d) Thanks [@Gallevy](https://github.com/Gallevy)! - The Rules table and the `--summary-file` report print the full rule id for package-field rules. Both `require-package-fields` and `no-package-fields` used to show under one shared label, so a row didn't say which rule failed. The JSON output doesn't change.

- [#258](https://github.com/Gallevy/hermex/pull/258) [`1fc15ed`](https://github.com/Gallevy/hermex/commit/1fc15edcea40b475b095974ce0268f0420d87b5e) Thanks [@Gallevy](https://github.com/Gallevy)! - `no-outdated-packages` always recommends a version that makes the package compliant ([#228](https://github.com/Gallevy/hermex/issues/228)). When every newer release was past its threshold, the Minimum target could name one that would still fail the next `comply` run.
  
  With `1.0.0` installed, a 200-day-old `1.5.0` and a 90-day-old `2.0.0`, the target is now `2.0.0` instead of `1.5.0`. Targets that already cleared the breach don't change, and `target: 'latest-patch'` now applies here too.

## 3.0.0-beta.2

### Major Changes

- [#227](https://github.com/Gallevy/hermex/pull/227) [`d68e06f`](https://github.com/Gallevy/hermex/commit/d68e06ffe3ea1215ca073fa5dc72d7a9552b84a2) Thanks [@Gallevy](https://github.com/Gallevy)! - hermex now parses with [oxc-parser](https://oxc.rs/) only, and `@swc/core` and `@swc/types` are no longer dependencies. A linux-x64 install drops from about 33 MB to about 23 MB, below 2.11's ([#218](https://github.com/Gallevy/hermex/issues/218)).
  
  Scans are also faster. Normalizing oxc's AST walked every call argument, array element and object property twice, so its cost doubled at each nesting level; each subtree is now walked once, and oxc hands the AST over by raw transfer instead of JSON where the platform supports it. On supabase (9,264 files), `hermex scan` takes 7.8 s, against 9.8 s with swc and 31 s with `parser: 'oxc-experimental'` in 3.0.0-beta.1. The report is byte-for-byte the same as swc's.
  
  The `parser` config option is deprecated. Every value is ignored with a warning, and a later release will reject the key, so remove it from `hermex.config.ts`. `ParserName` is no longer exported.
  
  A file that fails to parse now reports oxc's error, with a code frame that names the line and column (`[src/Broken.tsx:1:25]`), instead of swc's.

- [#212](https://github.com/Gallevy/hermex/pull/212) [`e0c26bd`](https://github.com/Gallevy/hermex/commit/e0c26bda60f4cb2bc1cb59d2afb48945f93aaeec) Thanks [@Gallevy](https://github.com/Gallevy)! - `--summary-file` can now be embedded under your own heading and pass/fail badge ([#197](https://github.com/Gallevy/hermex/issues/197)). `--no-summary-title` omits the `# Hermex Compliance Report` heading, and `--no-summary-verdict` omits the `🟢 Compliant` / `🔴 Not compliant` heading while keeping the `N mandatory violations found` count. With both, a compliant run writes an empty file.
  
  Breaking: the verdict now comes right after the title, before the Rules and Packages tables, since a reader of a PR comment can't see the exit code. An empty `--summary-title ""` is now rejected instead of writing a bare `# ` heading.

### Minor Changes

- [#226](https://github.com/Gallevy/hermex/pull/226) [`0854e46`](https://github.com/Gallevy/hermex/commit/0854e4622681ac23db13a9f30d00ecfff9467a30) Thanks [@Gallevy](https://github.com/Gallevy)! - An `error` entry in `no-outdated-packages` no longer pulls purely transitive packages into `packages[]` under `scope: 'root'`, the default. Those packages can't fail `comply` under that scope, so they only cost a registry lookup each, and `patterns: ['**']` at `error` looked up the whole lockfile: 906 packages instead of 100 on shadcn-ui/taxonomy, for the same verdict. Under `scope: 'tree'`, where a transitive copy can fail, they are still pulled in. Which entry counts is the one that governs the package (last match wins), so a later `warn` or `'off'` entry now also keeps a transitive package out ([#219](https://github.com/Gallevy/hermex/issues/219)).

- [#224](https://github.com/Gallevy/hermex/pull/224) [`05e3de4`](https://github.com/Gallevy/hermex/commit/05e3de4987ac3b4a4f62150e9cec5bed68cec99d) Thanks [@Gallevy](https://github.com/Gallevy)! - Slim `packages[].releases` in the JSON report, which made release-age output 5x to 12x larger than 2.x ([#216](https://github.com/Gallevy/hermex/issues/216)). Each resolved copy now carries `tiers`: for `patch`, `minor` and `major`, the `count` of newer releases and the `oldest` and `newest` (`version`, `releasedDaysAgo`). That is enough to re-apply any thresholds.
  
  **Removed by default:** `packages[].releases.resolved[].newer[]`. Set `output.releases: 'full'` to get it back, alongside `tiers`.
  
  **Added:** `no-outdated-packages` violations carry `target` (the version to upgrade to, per the entry's `target` strategy) and `targetClearsBreach`, so the recommendation no longer has to be derived from the full release list.

- [#207](https://github.com/Gallevy/hermex/pull/207) [`fec7b87`](https://github.com/Gallevy/hermex/commit/fec7b87f18c87280cea2e9d85aed20afe7f8c3f0) Thanks [@Gallevy](https://github.com/Gallevy)! - `versus` sides can pool several packages ([#206](https://github.com/Gallevy/hermex/issues/206)). Each item of a group's `packages` is one side: an exact name, a micromatch glob (`'@acme/*'`), or an array of names/globs pooled together (`[['@acme/ui', '@acme/core'], '@new/ds']`, negations allowed). A pooled side counts the distinct files importing any of its packages, so a file importing two of them counts once, and shows a per-package breakdown under its bar; in JSON that breakdown is `versus[].entries[].members[]` (`packageName`, `count`, `renderCount`). Sides that are one exact name are unchanged, in both formats.

### Patch Changes

- [#229](https://github.com/Gallevy/hermex/pull/229) [`617fc6e`](https://github.com/Gallevy/hermex/commit/617fc6e456b3963b58c5da767173cd4b3ecd4c46) Thanks [@Gallevy](https://github.com/Gallevy)! - Scans are about 2.8x faster and use a third less memory. The analyzers now read oxc's AST directly, instead of reading a copy of it converted to swc's node shape first. On supabase (9,264 files), `hermex scan` goes from 6.5 s to 2.3 s and peak memory from 836 MB to 547 MB, with byte-identical output ([#220](https://github.com/Gallevy/hermex/issues/220)).

- [#208](https://github.com/Gallevy/hermex/pull/208) [`3a91eb4`](https://github.com/Gallevy/hermex/commit/3a91eb499661e257163760ba504823efb3d5ff39) Thanks [@Gallevy](https://github.com/Gallevy)! - `releaseAge.registry` is back: point registry lookups at an npm-compatible mirror (Artifactory, Verdaccio, Nexus, an internal proxy) instead of `registry.npmjs.org`. v3 beta had dropped the field, so v2 configs that set it failed validation, and scans behind a private proxy queried npmjs and silently skipped every private package. The config is TypeScript, so `registry: process.env.NPM_CONFIG_REGISTRY` keeps the npm convention without hermex reading that variable implicitly ([#205](https://github.com/Gallevy/hermex/issues/205)).

- [#211](https://github.com/Gallevy/hermex/pull/211) [`77217d5`](https://github.com/Gallevy/hermex/commit/77217d5682c5b9cf4d5d9364da10f73fd755e9ca) Thanks [@Gallevy](https://github.com/Gallevy)! - The registry disk cache now keeps a separate folder for each registry URL, not each host, so two registries on the same host (for example two Artifactory repos) no longer overwrite each other's cached entries and refetch every package on every run. Folder names are the host plus a short hash of the URL, so they stay short and valid on every OS. Existing cache entries are fetched again once after upgrading ([#210](https://github.com/Gallevy/hermex/issues/210)).

- [#221](https://github.com/Gallevy/hermex/pull/221) [`7149e30`](https://github.com/Gallevy/hermex/commit/7149e30022c75a74c24fed184288b42e0ba5ebb0) Thanks [@Gallevy](https://github.com/Gallevy)! - The registry disk cache (`~/.hermex/cache/npm`) now keeps only the fields hermex reads from each package document (release times, dist-tags and deprecation notices) instead of the whole document with its README. A 900-package scan's cache shrinks from about 600 MB to about 13 MB, and warm runs parse far less JSON. Existing cache entries are fetched again once after upgrading ([#215](https://github.com/Gallevy/hermex/issues/215)).

- [#222](https://github.com/Gallevy/hermex/pull/222) [`9a51eda`](https://github.com/Gallevy/hermex/commit/9a51eda64602d7a653d4f5ecefb5050f7bb2db6c) Thanks [@Gallevy](https://github.com/Gallevy)! - Registry lookups for `no-outdated-packages` and `no-deprecated-packages` now run as a pool of 16 requests in flight instead of fixed batches of 8 that each waited for their slowest request. Cold runs on 900 to 1,100 package repos are about 40% faster. Set `releaseAge.concurrency` to lower it for a registry that rate-limits ([#217](https://github.com/Gallevy/hermex/issues/217)).

- [#225](https://github.com/Gallevy/hermex/pull/225) [`fac026a`](https://github.com/Gallevy/hermex/commit/fac026aed362048f7ee5d658064075a386dad314) Thanks [@Gallevy](https://github.com/Gallevy)! - Upgrade notes for release-age from 2.x, and a fix to the `['**']` advice in the 3.0.0-beta.0 notes ([#219](https://github.com/Gallevy/hermex/issues/219)).
  
  **The config moved.** The `releaseAge` policy keys became entries under `rules['no-outdated-packages']` ([#183](https://github.com/Gallevy/hermex/issues/183)), and the strict config schema rejects the old keys. Only connection settings (`registry`, `authToken`, `cacheTtlMs`, `cacheDisabled`, `concurrency`) stay under `releaseAge`.
  
  | 2.x `releaseAge` | 3.x |
  | --- | --- |
  | `enabled: true` | any `no-outdated-packages` entry turns the rule on |
  | `thresholds`, `scope` | the same fields on each entry |
  | `scopeExceptions: ['x']` | another entry for `x` with the opposite `scope`, listed later (last match wins) |
  | `enforceOn: ['@my-org/*']` | `{ severity: 'error', patterns: ['@my-org/*'] }` |
  | `enforceOn: []` (everything mandatory) | see below |
  
  Every package that no entry matches gets an implicit `warn` entry with the default thresholds, so it is checked and shown but can't fail `comply`.
  
  **Replacing an empty `enforceOn`.** The 3.0.0-beta.0 notes said to write `releaseAge: { enforceOn: ['**'] }`, a key that no longer exists. The 3.x form is:
  
  ```ts
  rules: {
    'no-outdated-packages': [{ severity: 'error', patterns: ['**'] }],
  },
  ```
  
  Under the default `scope: 'root'` this looks up the packages the repo owns and nothing more. With `scope: 'tree'` it also pulls in every transitive package in the lockfile and looks each one up, which on shadcn-ui/taxonomy is 906 lookups instead of 100. If only some packages need to block, name those and let the implicit `warn` entry cover the rest.
  
  **What release-age costs now.** 2.x looked up only packages rendered as JSX components. 3.x looks up every package the repo owns ([#171](https://github.com/Gallevy/hermex/issues/171)), so turning the rule on makes more registry requests. Measured on shadcn-ui/taxonomy (127 files, 100 owned packages), `scan --format json`:
  
  | | Cold cache | Warm cache | JSON |
  | --- | --- | --- | --- |
  | 2.11.1, `releaseAge` on | 1.3 s, 410 MB | 0.6 s, 290 MB | 75 KB |
  | 3.x, any entry under `scope: 'root'` | 3.0 s, 700 MB | 0.5 s, 175 MB | 182 KB |
  | 3.x, `['**']` at `error` with `scope: 'tree'` | 6.8 s, 720 MB | 0.9 s, 220 MB | 975 KB |
  | 3.x, no registry rule | 0.4 s, 135 MB | | 69 KB |
  
  These include this release's registry fixes: a trimmed disk cache ([#215](https://github.com/Gallevy/hermex/issues/215)), lookups 16 at a time with `releaseAge.concurrency` to tune it ([#217](https://github.com/Gallevy/hermex/issues/217)), and per-tier summaries in place of `packages[].releases.resolved[].newer[]` ([#216](https://github.com/Gallevy/hermex/issues/216)). With neither `no-outdated-packages` nor `no-deprecated-packages` configured, hermex makes no network requests and is as fast as 2.x or faster.

- [#213](https://github.com/Gallevy/hermex/pull/213) [`aaae87c`](https://github.com/Gallevy/hermex/commit/aaae87c318fa664dcce56ed087d178ec5eef37e7) Thanks [@Gallevy](https://github.com/Gallevy)! - Upgrade `glob` to 15.0.9 and `js-yaml` to 5.6.1.

## 3.0.0-beta.1

### Patch Changes

- [#202](https://github.com/Gallevy/hermex/pull/202) [`55b6bb3`](https://github.com/Gallevy/hermex/commit/55b6bb368aa033de3857b979b7e39961505ec5e5) Thanks [@Gallevy](https://github.com/Gallevy)! - pnpm 12 lockfiles with `packageManager` pinned now parse. pnpm 12 writes those as two YAML documents (a boot document that locks pnpm itself, then the project lockfile), and hermex read them with a single-document parser, so it warned `Could not parse pnpm-lock.yaml` and reported no resolved versions for the whole project. hermex now reads the project lockfile, which pnpm always writes last, and ignores the boot document, so pnpm's own binaries never show up as dependencies ([#142](https://github.com/Gallevy/hermex/issues/142)).

- [#204](https://github.com/Gallevy/hermex/pull/204) [`1ca2562`](https://github.com/Gallevy/hermex/commit/1ca25623bd10f530451a532132840b9b02dc1223) Thanks [@Gallevy](https://github.com/Gallevy)! - Upgrade dependencies to their latest versions, including `glob` 15 and `ora` 10. `no-files` and `max-file-size` violations are now listed in sorted path order. They followed glob's directory-walk order, which differs between filesystems and glob versions, so the same repo could list them in a different order on another machine.

## 3.0.0-beta.0

### Major Changes

- [#173](https://github.com/Gallevy/hermex/pull/173) [`2837621`](https://github.com/Gallevy/hermex/commit/2837621fa7bd234effcd83048ac2795fc188e32a) Thanks [@Gallevy](https://github.com/Gallevy)! - Release-age enforcement is now a plain glob list of the packages that are mandatory, with no special case for the empty one, and release-age enrichment covers every installed package the repo owns rather than only the ones it renders as JSX components.
  
  **Reporting.** Enrichment previously required `usageCount > 0` or an `enforceOn` match. `usageCount` counts JSX component rendering, which has nothing to do with whether an installed version is stale, so every dependency consumed as functions or hooks was silently exempt from the check: it appeared in `packages[]` with a version and a blank Target cell, beside component-shaped siblings carrying full advisory rows ([#171](https://github.com/Gallevy/hermex/issues/171)). Every installed package now gets a Target. The cost is one registry request per installed dependency rather than per rendered one.
  
  **Enforcement.** Which packages are mandatory is decided by `rules['no-outdated-packages']` entries ([#183](https://github.com/Gallevy/hermex/pull/183)). The `releaseAge.enforceOn` key described in an earlier version of this note does not exist in any 3.x release, and the strict config schema rejects it. Every package no entry matches is checked under an implicit `warn` entry, so it is reported but can't fail `comply`.
  
  **Breaking — repos that leave `enforceOn` empty.** In 2.x an empty `enforceOn` made every checked package mandatory. 3.x enforces nothing until an `error` entry names something, so `comply` stops failing on overdue dependencies: a silent loosening, so check this before upgrading. Name the packages that must block:
  
  ```ts
  rules: {
    'no-outdated-packages': [{ severity: 'error', patterns: ['next', 'react', '@my-org/*'] }],
  }
  ```
  
  To make every package you own mandatory, as the 2.x default did, use `patterns: ['**']` ([#219](https://github.com/Gallevy/hermex/issues/219)). Use `['**']`, not `['*']`: these are micromatch globs and a single `*` stops at the `/` in a scoped name.
  
  `isReleaseAgeTarget` is removed from the public API; the target set is now every entry in `packages[]` with a non-null `version`.

- [#187](https://github.com/Gallevy/hermex/pull/187) [`ec7ba75`](https://github.com/Gallevy/hermex/commit/ec7ba757b125ae2f48f2b28f10c7cf2bbb37930a) Thanks [@Gallevy](https://github.com/Gallevy)! - Packages table: a status-badge hook, and deprecation as its own rule
  
  Closes [#86](https://github.com/Gallevy/hermex/issues/86) and [#107](https://github.com/Gallevy/hermex/issues/107).
  
  **A `Flags` column on the packages table.** A badge exists if and only if a package rule produced a
  violation for that row, and its icon is that violation's severity. `no-packages` and the new
  `no-deprecated-packages` contribute today; a future package rule plugs into the same declaration table
  (`src/utils/package-status.ts`) and gets a badge with no change to any renderer.
  
  **`no-deprecated-packages`, a new rule.** Deprecation used to be detected only as a by-product of
  release-age enrichment, so turning release-age off silently turned deprecation detection off with it.
  It is now an inventory fact recorded by the registry pass plus a rule that judges it — resolved
  last-match-wins against an implicit `['**']` baseline at severity `info`, the way release-age is. So a
  deprecated package stays visible with no configuration, an `error` entry makes it fail `comply`, and an
  `'off'` entry genuinely exempts it. Both registry-backed rules share one request per installed package,
  and a repo that configures neither still makes no network calls.
  
  Breaking changes:
  
  - `--format json`: `packages[].releaseAge.deprecated` moved to `packages[].deprecated`, and `deprecated`
    was removed from `release-age` entries in `ruleViolations[]`. Deprecation is now reported as its own
    `ruleId: "no-deprecated-packages"` entry, which also means a repo with `release-age` configured gains
    `info`-severity violations it did not have before (they do not affect `compliance.status` or the exit
    code).
  - The packages table's `Target` column is now `Minimum target`, in both the human table and
    `--summary-file`, whose header row changed accordingly. The cell leads with the version and moves
    the bump tier into the parenthetical beside the timing: `major 4.2.0 (40 days overdue)` becomes
    `4.2.0 (major, 40 days overdue)`. A pending upgrade reads `3.24.0 (minor, due in 12 days)` rather
    than `minor 3.24.0 (12 days remaining)`, and a row with nothing to check at all renders `—`
    rather than blank, so it can be told apart from 🟢 ("checked, nothing to do").
  - The `[BANNED]` / `[RESTRICTED]` / `[DEPRECATED]` prefixes on package names are gone, replaced by
    lowercase `forbidden` / `deprecated` badges in a new Flags column. `[RESTRICTED]`
    named a config concept that never existed — both badges came from one `no-packages` rule — and it
    collapsed `warn` and `info` into a single word.
  - The gray `[not enforced]` suffix is gone; the severity icon carries that on its own.
  
  Fixes, visible in the same output:
  
  - A release-age breach governed by an `info`-severity entry rendered red, and so did one governed by an
    `'off'` entry that produced no violation at all. They now render blue and unadorned respectively.
  - 🔵 meant two unrelated things at once — "an info-severity violation exists" and "an upgrade is coming
    due". A pending upgrade now carries the all-clear 🟢 instead, since nothing about it is a verdict.
  - `release-age` named a version and then said none was available: `minor 2.30.1 (no compliant release
    available)`. That branch is only reachable when a newer release exists and simply has not been taken
    — being on the newest release that exists breaches nothing, so no row is produced — and it
    contradicted `minCompliantVersion`'s own rule that being on latest counts as compliant. It now reads
    `2.30.1 (minor, 455 days overdue)`. The arithmetic is unchanged; only the wording was wrong ([#26](https://github.com/Gallevy/hermex/issues/26)).
  - Chart mode measured its label padding from the bare package name while padding a badge-prefixed,
    ANSI-colored string, so any flagged row pushed its bar out of column. Badges now trail the bar.

- [#126](https://github.com/Gallevy/hermex/pull/126) [`d5f456d`](https://github.com/Gallevy/hermex/commit/d5f456da15d81f2981646f572f35c2b9456390ed) Thanks [@Gallevy](https://github.com/Gallevy)! - Renamed every rule id to kebab-case and standardized the require-x/no-x naming convention (`detect_files` → `no-files`, `require_files` → `require-files`, `require_packages` → `require-packages`, `forbid_packages` → `no-packages`, `require_scripts` → `require-scripts`, `require_package_fields` → `require-package-fields`, `forbid_package_fields` → `no-package-fields`, `engine_version` → `require-engine-version`, `codeowners` → `require-codeowners`).
  
  Config authors must update `hermex.config.ts` to use the new rule keys under `rules` and `overrides[].rules`. The JSON output's `ruleViolations` entries carry a `ruleId` field instead of `type`, using the new ids.

- [#191](https://github.com/Gallevy/hermex/pull/191) [`044719c`](https://github.com/Gallevy/hermex/commit/044719cfa4b744a7682d6953e50f9fe241b0caf6) Thanks [@Gallevy](https://github.com/Gallevy)! - refactor(no-outdated-packages)!: make `packages[]` policy-free
  
  `no-outdated-packages` was the only rule whose verdict was computed in the
  registry layer and stored on the display object. Every other rule goes
  facts → rule → violations → display; this one had the enricher stamp
  `severity`, `scope` and `worstLevel` onto `PackageDistribution.releaseAge`,
  and the Packages table read the verdict straight back off the package
  instead of joining to violations the way the Flags column already does.
  
  The practical consequence was that `packages[]` was a function of your
  config: two repos with identical lockfiles but different thresholds got
  different payloads, and the whole block vanished or changed shape depending
  on which rules were switched on.
  
  **`packages[].releaseAge` → `packages[].releases`, facts only.**
  
  ```jsonc
  "releases": {
    "resolved": [
      {
        "version": "18.3.1",
        "isRoot": true,
        "newer": [
          { "version": "19.0.0", "releasedDaysAgo": 400, "semverBump": "major" },
          { "version": "19.1.0", "releasedDaysAgo": 10, "semverBump": "major", "isLatest": true }
        ]
      },
      { "version": "17.0.2", "isRoot": false, "newer": [ … ] }
    ],
    "latestVersion": "19.1.0",
    "latestReleasedDaysAgo": 10
  }
  ```
  
  Every resolved copy is listed, root and nested alike, with no judgment about
  which ones count — that is the `scope` decision and it belongs to the rule.
  This object is byte-identical whatever your thresholds, severity or scope
  say, because none of them are inputs to producing it.
  
  **The verdict moved to the violation**, which is the only place policy is
  applied:
  
  ```jsonc
  {
    "ruleId": "no-outdated-packages",
    "severity": "error",
    "packageName": "moment",
    "measuredVersion": "2.29.4",
    "overdueTier": "minor",
    "daysOverdue": 946,
    "scope": "root"
  }
  ```
  
  **Field-level changes:**
  
  - `worstLevel` → `overdueTier` (`'minor' | 'major'`), on the violation
  - `installedVersion` → `measuredVersion` — the old name read as "the version
    you installed" while under `scope: 'tree'` it meant the worst offending
    nested copy
  - `breachReleasedDaysAgo` + `thresholdDays` → `daysOverdue`, the one number
    the two were only ever subtracted to produce
  - `AvailableUpgrade.level` deleted — it was a total function of `semverBump`
  - `minCompliantVersion` + `…ReleasedDaysAgo` + `…InWindow` + `…Bump` gone.
    The old shape let `minCompliantVersion` hold a version that was *not*
    compliant, rescued only by `minCompliantInWindow: false` beside it. The
    recommendation is now computed on demand and never stored.
  - `advisoryBreaches` and `evaluatedVersions` gone from the payload; both are
    derived from `releases.resolved` plus the governing entry.
  
  **`enrichFromRegistry` takes no policy at all** — no thresholds, no scope, no
  severity. `assessPackage` (`src/rules/no-outdated-packages.ts`) is the single
  place policy is applied, and both consumers call it: the rule to emit
  violations, and the Packages table to render rows no violation covers (an
  `'off'` entry still shows a recommendation).
  
  **Display**: package rules declare their columns through a registry
  (`src/utils/package-columns.ts`), the counterpart to the badge registry in
  `package-flags.ts`. `printPackagesTable` no longer special-cases this rule by
  name.
  
  Rendered output is unchanged.

- [#190](https://github.com/Gallevy/hermex/pull/190) [`fda8b4b`](https://github.com/Gallevy/hermex/commit/fda8b4b745bd8b94a7ce6848db801c8ab6583c04) Thanks [@Gallevy](https://github.com/Gallevy)! - feat(rules)!: rename `release-age` to `no-outdated-packages`
  
  Every other rule id names a policy — `no-files`, `require-files`,
  `max-file-size`, `no-packages`, `require-engine-version`. `release-age` was
  the only one naming the thing being measured instead, and it collided with
  established ecosystem vocabulary in the worst possible direction:
  `minimumReleaseAge` (Renovate, pnpm) and npm's `--before` all mean *don't
  install anything younger than N days*. This rule is the inverse — don't stay
  behind an upgrade that has already aged past your threshold — so the old name
  inverted the polarity for anyone arriving from those tools.
  
  **Migration.** Rename the key; nothing else changes.
  
  ```diff
   rules: {
  -  'release-age': [{ severity: 'error', patterns: ['@my-org/*'] }],
  +  'no-outdated-packages': [{ severity: 'error', patterns: ['@my-org/*'] }],
   }
  ```
  
  `rules['release-age']` still works and behaves identically, in both the base
  `rules` block and inside `overrides[].rules`. It prints a deprecation warning
  on config load (stderr, so `--format json` on stdout stays clean). Authoring
  both spellings is an error rather than a silent precedence rule — the two
  would resolve to one governing entry per package, and quietly picking a
  winner would hide a policy decision you never made.
  
  **`--json` consumers:** violations from this rule now carry
  `ruleId: 'no-outdated-packages'` instead of `ruleId: 'release-age'`.

- [#150](https://github.com/Gallevy/hermex/pull/150) [`d9b7ce6`](https://github.com/Gallevy/hermex/commit/d9b7ce607f17d5cf4de6a675afca22bfb9f5600b) Thanks [@Gallevy](https://github.com/Gallevy)! - Removed the unused `packages.internal` config option and its `[int]` marker in package output.
  
  Config authors using `packages.internal` in `hermex.config.ts` must remove it — the key is no longer part of the schema. The `internal` field is also gone from the `PackageDistribution` and `PackageInventoryEntry` exported types.

- [#155](https://github.com/Gallevy/hermex/pull/155) [`d86818a`](https://github.com/Gallevy/hermex/commit/d86818aa84dbe8c45cadb7181ab75453e047379a) Thanks [@Gallevy](https://github.com/Gallevy)! - `hermex.config.ts` is now validated strictly: a config file with no default export throws instead of silently loading as an all-defaults config, and any config object (root or nested — `rules`, `overrides[].rules`, `output`, `releaseAge`, etc.) carrying an unrecognized key throws instead of silently dropping it.
  
  Both were previously silent failures: a misspelled rule key parsed cleanly and enforced nothing, and a config file that forgot `export default` did the same. Both now fail loudly at load time, naming the offending key or the missing export.
  
  Config authors should check `hermex.config.ts` (and any files referenced by `overrides[].rules`) for stray or misspelled keys before upgrading — anything not in the documented schema will now throw.

### Minor Changes

- [#168](https://github.com/Gallevy/hermex/pull/168) [`dd78b06`](https://github.com/Gallevy/hermex/commit/dd78b0600bccbcf0b1344519f4bb91e52e401c0d) Thanks [@Gallevy](https://github.com/Gallevy)! - Add the plugin API: run another tool as part of a hermex run and fold its findings into one verdict. A plugin is a plain object with a canonical name and a hooks envelope; the single hook, onRunComplete, runs after the inventory and hermex's own rules and before rendering, and contributes namespaced violations through ctx.violations.add. Granularity and severity belong to the plugin, which configures itself, so hermex.config.ts never becomes a second place to configure the wrapped tool. A plugin that throws aborts the run with exit 2 rather than degrading silently. Includes an oxlint recipe in docs/plugins.md.

- [#201](https://github.com/Gallevy/hermex/pull/201) [`4ea32e8`](https://github.com/Gallevy/hermex/commit/4ea32e8e4714a459226b292c8fb6216feee5aa55) Thanks [@Gallevy](https://github.com/Gallevy)! - `no-outdated-packages` entries accept `target: 'oldest' | 'latest-patch'` (default `'oldest'`, today's behavior). `'latest-patch'` keeps the same conservative `major.minor` line the Minimum target would pick, but names its newest patch instead of its oldest compliant one, so the recommendation carries every bug fix already published on that line ([#198](https://github.com/Gallevy/hermex/issues/198)).

- [#157](https://github.com/Gallevy/hermex/pull/157) [`70fe046`](https://github.com/Gallevy/hermex/commit/70fe046fd733ae64964bd9ba3482384a6b929e79) Thanks [@Gallevy](https://github.com/Gallevy)! - Fix `summary.patternCounts` so it partitions cleanly against the totals it should explain: renamed `imports.aliased` to `imports.named.aliased` (still counted alongside `imports.named`, not subtracted from it — `totalUsagePatterns` counts aliased imports separately too) and added a `usage.props` bucket so props analysis is no longer missing from the pattern breakdown. `imports.aliased` consumers must switch to `imports.named.aliased`.

- [#176](https://github.com/Gallevy/hermex/pull/176) [`ff4f120`](https://github.com/Gallevy/hermex/commit/ff4f120c8987635886ff49b36d325be915065cf0) Thanks [@Gallevy](https://github.com/Gallevy)! - New `parser` config option selects the AST front-end. It defaults to `'swc'` — unchanged behaviour for every existing config — and adds an opt-in `'oxc-experimental'` that parses with [oxc-parser](https://oxc.rs/) instead of `@swc/core`.
  
  Only the parse step is swapped. oxc's ESTree AST is normalized into the node vocabulary the analyzers already read, so the same visitor, the same pattern analyzers and the same report generator run under either front-end — there is no second copy of the analysis to keep in sync. `tests/oxc-parser/parity.test.ts` asserts the two produce identical `UsageReport`s over every source file in `fixtures/` plus ~70 per-analyzer snippets, and the e2e suite diffs a full `scan --format json` run between them. `tests/oxc-parser/analysis.test.ts` asserts the oxc path positively, so parity cannot pass by both front-ends finding nothing.
  
  Measured on the fixture corpus (41 files, 200 rounds, ms/pass): the parser plus its native binding drops from ~27 MB installed to ~3 MB, about 9x smaller. That is the reason to reach for it today.
  
  Scans are currently *slower* end to end — 14.0 → 18.3 ms/pass — and the breakdown says why. oxc's parse is genuinely faster (11.7 → 7.7 ms, ~1.5x), but normalizing its AST into the analyzers' node shape costs 7.0 ms, more than that saves, and the analysis walk is a further 1.3 ms slower because the normalized tree carries more fields than SWC's native one (63.3k vs 51.9k) for `visitChildren` to iterate. Both costs come from normalization being an eager deep copy; removing it means teaching the analyzers to read oxc's AST directly. The option is experimental and opt-in for exactly that reason, and a run using it prints a notice naming the parser.
  
  The normalization is deliberately faithful to SWC rather than to ESTree, including where SWC sees less: a class method's body is not analyzed under `swc` (SWC stores the function in an untyped `function` field that the visitor skips), and `oxc-experimental` reproduces that instead of quietly analyzing more than the default parser does. Widening it is a change to the analysis, and belongs in its own change.

- [#184](https://github.com/Gallevy/hermex/pull/184) [`fe5ac5b`](https://github.com/Gallevy/hermex/commit/fe5ac5bd434042295890c65220cbb5c8c61e8a4f) Thanks [@Gallevy](https://github.com/Gallevy)! - Score `versus` on files that import a package, not on JSX renders.
  
  `versus` is sold as migration tracking, but it scored each package with `usageCount` — which measures JSX component rendering. Every migration people actually track this way is function-only (`moment` → `date-fns`, `lodash` → `es-toolkit`, `redux` → `zustand`), and on that axis both sides read 0, so a migration 80% finished rendered identically to one never started and the section fell through to "No usage detected for any package in this group". Component-library pairs worked, which is exactly what the fixtures covered.
  
  Each entry's `count` — the number the percentages are computed from — is now how many scanned files import the package. Files rather than bound symbols, so consolidating `import { format, parse, addDays }` down to one helper does not read as migration progress, and one unit for every group, so the two sides of a comparison are always commensurable: a group with a component library on one side and a hook library on the other would otherwise be measured one way on the left and another on the right.
  
  The render count is not lost. It rides along as `renderCount` and prints beside the file count — `(8 files, 33 renders)` — because the two answer different questions: files are how much of a migration is done, renders are how much editing is left. A package that renders nothing shows files alone, rather than a `0 renders` that would read as a finding.
  
  The same count is on every `packages[]` row as `importingFileCount`, beside `usageCount`. The two are independent axes and both are kept: the first is imports, the second is JSX renders, and for a package used only as a function the second is always 0. Nothing that existed changed meaning.
  
  A `versus` group can also name a package the repo does not have — misspelled, under `packages.ignore`, or never installed. That now reports `not found in this repo` (`present: false` in JSON) instead of a confident 0%, because "nobody has migrated yet" and "hermex cannot see this package" call for opposite reactions from a reader.
  
  This is not the full imported axis of [#163](https://github.com/Gallevy/hermex/issues/163) — no per-file import sites, no `tsconfig` path resolution, no record of unresolved specifiers — and it deliberately leaves `usageCount` alone rather than reinterpreting it, so that design stays open.
  
  Closes [#174](https://github.com/Gallevy/hermex/issues/174).

- [#170](https://github.com/Gallevy/hermex/pull/170) [`75b3033`](https://github.com/Gallevy/hermex/commit/75b3033a5aec513aa5af4b2255d00cb997c06ece) Thanks [@Gallevy](https://github.com/Gallevy)! - Added a `max-file-size` rule: give it glob `patterns` and a `maxSize`, and any matching file over that ceiling is reported. `maxSize` accepts a plain byte count (`204800`) or a size with a unit (`'200kb'`, `'1.5mb'`, `'500b'`) — units are binary, so 1 KB is 1024 B, and `kib`/`mib`/`gib` are accepted spellings of the same values. A file sitting exactly on the ceiling passes.
  
  ```ts
  rules: {
    'max-file-size': [
      { severity: 'error', patterns: ['**/*.svg'], maxSize: '200kb' },
    ],
  }
  ```
  
  Each rule produces one violation listing every file over its ceiling, so one pattern is one row in the rules table however many assets it catches. Under `--format json` the violation carries `maxSizeBytes` and an `oversizeFiles` array of `{ file, sizeBytes }`, largest first. The rule participates in `overrides` on the same terms as every other pattern-keyed rule — identity is the pattern list, and severity `'off'` cancels it.

### Patch Changes

- [#182](https://github.com/Gallevy/hermex/pull/182) [`78a9e27`](https://github.com/Gallevy/hermex/commit/78a9e27e862cddce19e8570cde7d1c5a58dcd157) Thanks [@Gallevy](https://github.com/Gallevy)! - Resolve a component's package from its import specifier in constant time.
  
  `findComponentSource` runs once per JSX element, and each call re-sorted the
  entire lockfile package list and prefix-matched down it — O(P log P + P) work
  per element, against a P that spans the whole lockfile. An npm package name is
  exactly one path segment, or two when scoped, so the name is now read straight
  off the specifier and looked up in a `Set` instead: one hash probe, no
  allocation, no scan.
  
  Resolution is unchanged for every specifier a lockfile can produce — bare,
  subpath, scoped, relative, absolute and unresolvable all resolve as before.

- [#185](https://github.com/Gallevy/hermex/pull/185) [`400d653`](https://github.com/Gallevy/hermex/commit/400d653176e2990456488c91aa43a5540930484b) Thanks [@Gallevy](https://github.com/Gallevy)! - Update dependencies to their latest versions: @swc/core 1.16.2, js-yaml 5.4.1, oxc-parser 0.149.0, and zod 4.6.2 at runtime, plus the dev toolchain (vitest and @vitest/coverage-v8 5.0.0, oxlint 1.82.0, oxfmt 0.67.0, tsdown 0.23.0, @changesets/cli 3.0.2, @changesets/changelog-github 1.0.1, @types/node 26.5.1).

- [#154](https://github.com/Gallevy/hermex/pull/154) [`3b8ff8e`](https://github.com/Gallevy/hermex/commit/3b8ff8ecafd2ae3e9b480a878cde6b515867ea19) Thanks [@Gallevy](https://github.com/Gallevy)! - `allVersions` in lockfile resolution output is now sorted by semver instead of lexicographically, so a package resolved at `1.9.0` and `1.10.0` reports `["1.9.0", "1.10.0"]` instead of `["1.10.0", "1.9.0"]`. Non-semver version strings (git URLs, `file:` links, workspace protocol) are collated last, in stable lexicographic order.

- [#180](https://github.com/Gallevy/hermex/pull/180) [`17ede5f`](https://github.com/Gallevy/hermex/commit/17ede5f36de864cfca9d078bce432b6a96eb2113) Thanks [@Gallevy](https://github.com/Gallevy)! - Output review now runs each hermex build against the fixtures from its own checkout, rather than running both builds over the working tree's fixtures. Pairing every build with the config it shipped with is what gives a rule-adding PR a baseline at all: the target branch's hermex reads the target branch's config, instead of meeting a key its `.strict()` schema rejects and printing nothing. `no baseline` now means only that a case is new in the branch. Repo tooling only — no change to hermex itself.

- [#199](https://github.com/Gallevy/hermex/pull/199) [`018c723`](https://github.com/Gallevy/hermex/commit/018c723bed8404397319043c0883918dcc5cfd7f) Thanks [@Gallevy](https://github.com/Gallevy)! - `no-outdated-packages` no longer recommends a Minimum target that would itself be overdue once installed. The target was only checked for being inside its window relative to the installed version, so moving `1.0.0` to an in-window `2.4.0` could leave a 48-day-old `2.5.0` (now a minor bump) past the minor threshold, failing the next `comply` run while the table claimed the breach was cleared. Each candidate is now re-assessed as if installed, and the oldest one that actually passes is recommended ([#198](https://github.com/Gallevy/hermex/issues/198)).

- [#146](https://github.com/Gallevy/hermex/pull/146) [`293e14e`](https://github.com/Gallevy/hermex/commit/293e14e64aad58c7177eb1fe75d6f171834abd20) Thanks [@Gallevy](https://github.com/Gallevy)! - Sort ruleViolations by severity (error, then warn, then info) across every surface — the rules table, --summary-file, and --format json — so a failing row is never buried among passing ones

- [#134](https://github.com/Gallevy/hermex/pull/134) [`48e7711`](https://github.com/Gallevy/hermex/commit/48e77114a17ba4144435bfaaa2bfd615e7f33cdc) Thanks [@Gallevy](https://github.com/Gallevy)! - `--format json` now honours the `output.*` section toggles instead of always dumping the full report ([#63](https://github.com/Gallevy/hermex/issues/63), [#91](https://github.com/Gallevy/hermex/issues/91)). `output.packages: false` omits `packages`, `output.components: false` omits `components`, and `output.versus: false` omits `versus` — the keys are dropped entirely rather than emitted empty, so disabling a section actually shrinks the file (`components[]` and `packages[]` are the bulk of a stored scan). `summary.patternCounts` drops when `output.patterns` and `output.details` are both false, since both of those human sections render that same array.
  
  `version`, the `summary` counters, `ruleViolations` and `compliance` are never gated: they are the machine-readable verdict, and `comply` prints rules in human mode regardless of `output.rules`, so honouring it here would make the JSON lossier than the terminal output it mirrors. `output.summary` has no clean JSON counterpart — the human Summary table shows derived metrics that share only `filesAnalyzed` with the serialized counters.
  
  Default output is unchanged — every section is enabled by default, so this only takes effect for a config that explicitly opts a section out. `packages`, `components`, `versus` and `summary.patternCounts` on the exported `HermexScanResult` type become optional, matching the fields a config can now remove.

<!--
Everything below this line was generated by semantic-release from conventional
commit subjects. Entries above it are authored as changesets — see
CONTRIBUTING.md for how to add one.
-->

## [2.11.1](https://github.com/Gallevy/hermex/compare/v2.11.0...v2.11.1) (2026-08-13)


### Bug Fixes

* correct npm root resolution and sort scan output; add the output review ([#90](https://github.com/Gallevy/hermex/issues/90)) ([#94](https://github.com/Gallevy/hermex/issues/94)) ([497104a](https://github.com/Gallevy/hermex/commit/497104a5fc705698846b1e6038c119e6c1fb9722))

# [2.11.0](https://github.com/Gallevy/hermex/compare/v2.10.0...v2.11.0) (2026-08-13)


### Features

* move patterns[] under summary as summary.patternCounts ([#80](https://github.com/Gallevy/hermex/issues/80)) ([#89](https://github.com/Gallevy/hermex/issues/89)) ([efe1c07](https://github.com/Gallevy/hermex/commit/efe1c076dd8063df1e2c9b22f164a93145557306))

# [2.10.0](https://github.com/Gallevy/hermex/compare/v2.9.0...v2.10.0) (2026-08-13)


### Features

* report every owned package in packages[] and de-duplicate components ([#78](https://github.com/Gallevy/hermex/issues/78), [#79](https://github.com/Gallevy/hermex/issues/79)) ([#85](https://github.com/Gallevy/hermex/issues/85)) ([30e93e7](https://github.com/Gallevy/hermex/commit/30e93e7ee6e202bb795e9a5b98171749e1a8373a))

# [2.9.0](https://github.com/Gallevy/hermex/compare/v2.8.1...v2.9.0) (2026-08-12)


### Features

* report forbid_packages hits in ruleViolations ([#77](https://github.com/Gallevy/hermex/issues/77)) ([#82](https://github.com/Gallevy/hermex/issues/82)) ([5de4e3a](https://github.com/Gallevy/hermex/commit/5de4e3a95b52efd9633fb89590b0c687963966bf))

## [2.8.1](https://github.com/Gallevy/hermex/compare/v2.8.0...v2.8.1) (2026-08-12)


### Bug Fixes

* unify package inventory so every rule sees the same package list ([#75](https://github.com/Gallevy/hermex/issues/75)) ([#76](https://github.com/Gallevy/hermex/issues/76)) ([1f40ccb](https://github.com/Gallevy/hermex/commit/1f40ccbd4c5fe8fec4ab9b9e2d09b6808f043ec1))

# [2.8.0](https://github.com/Gallevy/hermex/compare/v2.7.0...v2.8.0) (2026-08-09)


### Features

* support severity 'off' and downgrades in overrides (ESLint-like) ([#74](https://github.com/Gallevy/hermex/issues/74)) ([60e7953](https://github.com/Gallevy/hermex/commit/60e7953e086c0f035396e8c9cbd90ecc43b6a0f7))

# [2.7.0](https://github.com/Gallevy/hermex/compare/v2.6.8...v2.7.0) (2026-08-09)


### Features

* repo-scoped rule overrides ([#73](https://github.com/Gallevy/hermex/issues/73)) ([d4c64c0](https://github.com/Gallevy/hermex/commit/d4c64c075136ac173e1efc6e9c986cad85a1eefc))

## [2.6.8](https://github.com/Gallevy/hermex/compare/v2.6.7...v2.6.8) (2026-08-05)


### Bug Fixes

* canonicalize aliased named imports to their export name ([#70](https://github.com/Gallevy/hermex/issues/70)) ([244dbc0](https://github.com/Gallevy/hermex/commit/244dbc077316a22756172c4d021ebd5bc847915e))

## [2.6.7](https://github.com/Gallevy/hermex/compare/v2.6.6...v2.6.7) (2026-08-05)


### Bug Fixes

* component usage aggregation is first-writer-wins by name, mis-attributing shared names ([#68](https://github.com/Gallevy/hermex/issues/68)) ([13c4afb](https://github.com/Gallevy/hermex/commit/13c4afb065d0a3c18b75f9d9b523cb33e679dd1d))

## [2.6.6](https://github.com/Gallevy/hermex/compare/v2.6.5...v2.6.6) (2026-08-05)


### Bug Fixes

* JSX in attribute values is never visited ([#64](https://github.com/Gallevy/hermex/issues/64)) ([#65](https://github.com/Gallevy/hermex/issues/65)) ([0b12235](https://github.com/Gallevy/hermex/commit/0b122359661bcbb50ab212ba9a78ecb95c3a410a))

## [2.6.5](https://github.com/Gallevy/hermex/compare/v2.6.4...v2.6.5) (2026-07-29)


### Bug Fixes

* scope: root no longer enforces transitive-only packages matched by enforceOn ([#62](https://github.com/Gallevy/hermex/issues/62)) ([d4fd458](https://github.com/Gallevy/hermex/commit/d4fd4583339db0610a0d217bfc04c26b17148d02))

## [2.6.4](https://github.com/Gallevy/hermex/compare/v2.6.3...v2.6.4) (2026-07-29)


### Bug Fixes

* suppress empty Rules/Packages sections instead of printing boilerplate ([#61](https://github.com/Gallevy/hermex/issues/61)) ([e370f23](https://github.com/Gallevy/hermex/commit/e370f23cd6ec0130d4c5c6befab5db6a3c705e6c))

## [2.6.3](https://github.com/Gallevy/hermex/compare/v2.6.2...v2.6.3) (2026-07-29)


### Bug Fixes

* keep package Notes stdout-only, always info severity ([#60](https://github.com/Gallevy/hermex/issues/60)) ([d17f7b1](https://github.com/Gallevy/hermex/commit/d17f7b12c6dbe413da4d48e3cdda31233d271f84))

## [2.6.2](https://github.com/Gallevy/hermex/compare/v2.6.1...v2.6.2) (2026-07-28)


### Bug Fixes

* notes-line icon/arrow formatting, render Rules as a table ([#59](https://github.com/Gallevy/hermex/issues/59)) ([72cdf7a](https://github.com/Gallevy/hermex/commit/72cdf7a065319c5068418ee7772b0e8c9d87fe81))

## [2.6.1](https://github.com/Gallevy/hermex/compare/v2.6.0...v2.6.1) (2026-07-28)


### Bug Fixes

* releaseAge root vs tree scope, yarn first-wins, table/summary drift ([#58](https://github.com/Gallevy/hermex/issues/58)) ([274c451](https://github.com/Gallevy/hermex/commit/274c4510de0f03e6541ca093f91b25ffebb3f7fd))

# [2.6.0](https://github.com/Gallevy/hermex/compare/v2.5.2...v2.6.0) (2026-07-26)


### Features

* expose official compliance status in scan/comply JSON ([#55](https://github.com/Gallevy/hermex/issues/55)) ([#56](https://github.com/Gallevy/hermex/issues/56)) ([883fc23](https://github.com/Gallevy/hermex/commit/883fc23f6d0a114e8959b9e829040d14ff8515a2))

## [2.5.2](https://github.com/Gallevy/hermex/compare/v2.5.1...v2.5.2) (2026-07-25)


### Bug Fixes

* recommend a compliant cross-tier release in the upgrades cell ([#54](https://github.com/Gallevy/hermex/issues/54)) ([201e114](https://github.com/Gallevy/hermex/commit/201e11488ef3b198cdd181eb10d3db9ad7024277))

## [2.5.1](https://github.com/Gallevy/hermex/compare/v2.5.0...v2.5.1) (2026-07-24)


### Performance Improvements

* precompile CODEOWNERS matchers in findOwningEntry (plan 038, rebuilt after conflict) ([#49](https://github.com/Gallevy/hermex/issues/49)) ([6a82a86](https://github.com/Gallevy/hermex/commit/6a82a863d5fbccd4e46d64b727087366a7f86e03))

# [2.5.0](https://github.com/Gallevy/hermex/compare/v2.4.2...v2.5.0) (2026-07-24)


### Features

* add requiredOwners option to the codeowners rule (plan 039) ([#48](https://github.com/Gallevy/hermex/issues/48)) ([6a8b398](https://github.com/Gallevy/hermex/commit/6a8b398c7ffeedea75697d94e8ea175ed16fcf31))

## [2.4.2](https://github.com/Gallevy/hermex/compare/v2.4.1...v2.4.2) (2026-07-24)


### Bug Fixes

* patch brace-expansion DoS (CVE-2026-13149) — no override needed, and dropped the picomatch override too ([#41](https://github.com/Gallevy/hermex/issues/41)) ([9bcf67e](https://github.com/Gallevy/hermex/commit/9bcf67e6cb25c69fe695dfd05244125543614753))

## [2.4.1](https://github.com/Gallevy/hermex/compare/v2.4.0...v2.4.1) (2026-07-24)


### Bug Fixes

* relax engines.node so consumers aren't forced onto Node 26 ([#39](https://github.com/Gallevy/hermex/issues/39)) ([09f46ac](https://github.com/Gallevy/hermex/commit/09f46acccafaac12b61391c95c9bc76c3fb48431))

# [2.4.0](https://github.com/Gallevy/hermex/compare/v2.3.0...v2.4.0) (2026-07-24)


### Features

* emit a title in comply --summary-file output ([#38](https://github.com/Gallevy/hermex/issues/38)) ([6fffb22](https://github.com/Gallevy/hermex/commit/6fffb22dcf69bf626f2e61943883146ce53ab8d9))

# [2.3.0](https://github.com/Gallevy/hermex/compare/v2.2.0...v2.3.0) (2026-07-24)


### Features

* render comply summary Packages section as a markdown table ([#37](https://github.com/Gallevy/hermex/issues/37)) ([b8429a7](https://github.com/Gallevy/hermex/commit/b8429a7f81feab112b7bd5bd9ea67293a27de03a))

# [2.2.0](https://github.com/Gallevy/hermex/compare/v2.1.0...v2.2.0) (2026-07-22)


### Bug Fixes

* bump upload-artifact/download-artifact to their current major versions ([5ba5e7c](https://github.com/Gallevy/hermex/commit/5ba5e7c5d48954afb071ed54679d706ad34f7b08))
* handle the coverage job's bootstrap PR gracefully ([c0c7266](https://github.com/Gallevy/hermex/commit/c0c72660c4a9a20912ab8f02f77af10154057ccf))


### Features

* report test coverage on pull requests, compared to main ([a88a5ff](https://github.com/Gallevy/hermex/commit/a88a5fff5d069e71ff2d6810039805f1f2edc57f))

# [2.1.0](https://github.com/Gallevy/hermex/compare/v2.0.3...v2.1.0) (2026-07-22)


### Bug Fixes

* clean up comply/scan progress and section formatting ([ab817e6](https://github.com/Gallevy/hermex/commit/ab817e6214e6174f0215249ed564dec291a16794))
* don't show a success glyph next to a deprecated-only package in the summary ([6677b78](https://github.com/Gallevy/hermex/commit/6677b78abed214862377c1a95d47361b34d49303))
* tighten --summary-file to error/warn severity, drop Rules/Packages duplication ([d8a1988](https://github.com/Gallevy/hermex/commit/d8a198804220f6f4bb33337b10819b2f24ed820a))


### Features

* add --summary-file for CI job summaries and PR comments ([#31](https://github.com/Gallevy/hermex/issues/31)) ([fde247c](https://github.com/Gallevy/hermex/commit/fde247cba0eff41eea6babc815a974bdaf54d114))

## [2.0.3](https://github.com/Gallevy/hermex/compare/v2.0.2...v2.0.3) (2026-07-22)


### Bug Fixes

* comply gate on minor/patch release-age breaches and preserve worstLevel on latest-fallback ([#28](https://github.com/Gallevy/hermex/issues/28), [#29](https://github.com/Gallevy/hermex/issues/29)) ([59770cc](https://github.com/Gallevy/hermex/commit/59770cc80554fd3b3053e536d5c13fa0481e4c4d))

## [2.0.2](https://github.com/Gallevy/hermex/compare/v2.0.1...v2.0.2) (2026-07-22)


### Bug Fixes

* fall back minCompliantVersion to latest when no in-window upgrade exists ([#26](https://github.com/Gallevy/hermex/issues/26)) ([ea4c217](https://github.com/Gallevy/hermex/commit/ea4c217213f049cf10f1b1b02e9f58aed145ec44))
* surface lockfile-only enforceOn deps in packageDistribution ([#27](https://github.com/Gallevy/hermex/issues/27)) ([a042651](https://github.com/Gallevy/hermex/commit/a042651dd437699814365fed3fb85d5f0475c09d))
* treat minCompliantVersion-via-latest-fallback as fully compliant, not mandatory ([21c8c72](https://github.com/Gallevy/hermex/commit/21c8c723a3add8555d91a2e815e26f04e00357ad))

## [2.0.1](https://github.com/Gallevy/hermex/compare/v2.0.0...v2.0.1) (2026-07-22)


### Bug Fixes

* compute overdue days from the release that breached the threshold, not the upgrade target ([#24](https://github.com/Gallevy/hermex/issues/24)) ([91929b8](https://github.com/Gallevy/hermex/commit/91929b873e76c14d32c853489b8dee71a5065058)), closes [#14](https://github.com/Gallevy/hermex/issues/14)
* parse pnpm peer-suffixed dependency versions with @pnpm/dependency-path ([#25](https://github.com/Gallevy/hermex/issues/25)) ([6e8c904](https://github.com/Gallevy/hermex/commit/6e8c90495ea704e95b30afa9ab2161d6d915fb0d))

# [2.0.0](https://github.com/Gallevy/hermex/compare/v1.2.0...v2.0.0) (2026-07-21)


* feat(comply)!: add comply command and fix releaseAge/rules reporting ([6d7a232](https://github.com/Gallevy/hermex/commit/6d7a2323387569d4249db17ab324223b516a5fbb)), closes [#14](https://github.com/Gallevy/hermex/issues/14) [#18](https://github.com/Gallevy/hermex/issues/18) [#17](https://github.com/Gallevy/hermex/issues/17)


### Bug Fixes

* address all PR review comments ([3e26706](https://github.com/Gallevy/hermex/commit/3e26706993856ac23df4dfae9eebf8614b5b1743))
* address remaining PR review comments ([4cd7a99](https://github.com/Gallevy/hermex/commit/4cd7a991650a035ebf04d894c368d6b7fc4103c9))
* compute minCompliantVersion for every semver bump tier ([#21](https://github.com/Gallevy/hermex/issues/21)) ([7fbbeaa](https://github.com/Gallevy/hermex/commit/7fbbeaa01940e1cbe53c266f9c5f1999800caea7))
* derive SWC parse options from file extension ([daadd80](https://github.com/Gallevy/hermex/commit/daadd8063d59a84496e578615b5f3cacddbd2a67))
* exclude prerelease versions from releaseAge minCompliantVersion/upgrades ([518962b](https://github.com/Gallevy/hermex/commit/518962b102eb53373db3e8a4abdda04ccc5ffc50)), closes [#20](https://github.com/Gallevy/hermex/issues/20)
* JSX in .js files, absolute paths in output, stale --version ([2cbb495](https://github.com/Gallevy/hermex/commit/2cbb49522f88cdb7b63e58abdb3f1a02c138909a))
* move @semantic-release/github to devDependencies, remove unused @types/tmp ([7daa927](https://github.com/Gallevy/hermex/commit/7daa9273abfbf70798865e142653604feb7cb328))
* populate hasVersionConflict/allVersions for yarn and pnpm lockfiles ([19a4695](https://github.com/Gallevy/hermex/commit/19a4695dd3a0520a5383f2dd8ef2015acd97dacd)), closes [#15](https://github.com/Gallevy/hermex/issues/15)
* remove hardcoded DEFAULT_EXCLUDES from evaluator, require caller to pass config.excludes ([7714584](https://github.com/Gallevy/hermex/commit/7714584f6adc2361ef21301b41c49c07ad311d08))
* route parse-error diagnostics to stderr under output.format json ([#23](https://github.com/Gallevy/hermex/issues/23)) ([19f988d](https://github.com/Gallevy/hermex/commit/19f988dd008e5d3e3df7e99e632426dcca9e4ff8))
* skip .d.ts/.d.mts/.d.cts files instead of parsing them ([#22](https://github.com/Gallevy/hermex/issues/22)) ([ab68b88](https://github.com/Gallevy/hermex/commit/ab68b886779c3257feeba35884a4e51f02db99a4))
* unwrap SWC argument/element expression wrappers in pattern analyzers ([d3e2656](https://github.com/Gallevy/hermex/commit/d3e265665a1fcce6e327b9178f156e4340484398))
* wire ignoreErrors from config into parseFile, remove noisy console.error ([7f13499](https://github.com/Gallevy/hermex/commit/7f134995a60f56049bfac294f8ddc5d797c43eae))


### Features

* --config flag, output.format json, fix js-yaml default import, replace defineConfig with import type pattern ([36699c4](https://github.com/Gallevy/hermex/commit/36699c40ee09081afc24925a9c31c87407385a35))
* add defineConfig export documented in examples but never implemented ([#19](https://github.com/Gallevy/hermex/issues/19)) ([1e5d110](https://github.com/Gallevy/hermex/commit/1e5d1108403d251891d0e2c202f1dc8d110f9064))
* additional compliance rule types ([56e2eba](https://github.com/Gallevy/hermex/commit/56e2eba61a20d83ce011f6d412776401a81ba524))
* compliance rules + banned packages ([61cc277](https://github.com/Gallevy/hermex/commit/61cc2773e6f11f0a8047759563de8991b0461dd8))
* config file system + internal package marking ([0569d7f](https://github.com/Gallevy/hermex/commit/0569d7fc0f46e0713eac4378d3321dd18cd78052))
* improve human-readable output — CLI format flag, color safety, severity icons ([7828e05](https://github.com/Gallevy/hermex/commit/7828e051a6deaa4747c1845ed79d0ef46a954946))
* multiple version detection in lockfile ([ea07de5](https://github.com/Gallevy/hermex/commit/ea07de5d15910d6fa6340ac6bcd667ed7e55d5e2))
* populate ComponentUsage.files with the files using each component ([5c6c333](https://github.com/Gallevy/hermex/commit/5c6c333860f1b6a6b21ff54c365cec75b5ea6c4c))
* release age + deprecated package detection ([ed7c3b5](https://github.com/Gallevy/hermex/commit/ed7c3b53e5e8941d0f7cc5b6d09b2e30587dda9b))
* **releaseAge:** cache npm registry responses ([05d6dd2](https://github.com/Gallevy/hermex/commit/05d6dd2b29a5dcfa29378033f7e8e2d26bc28e22))
* **rules:** codeowners coverage rule — unowned scanned files fail comply ([d605ed9](https://github.com/Gallevy/hermex/commit/d605ed9c228027ff9c073afd0d09e0ad7f8b1e70))
* **rules:** forbid_package_fields, dot-path fields, and value assertions ([7a35675](https://github.com/Gallevy/hermex/commit/7a356752b1d553fec57c4e7355759dc9c3d9bd7a))
* ship library entry point with typed config and scan result ([d5296f2](https://github.com/Gallevy/hermex/commit/d5296f23f51316cb5ac3a164207f2ee1014102b9))
* support HERMEX_REGISTRY_AUTH_TOKEN environment variable ([f8cb0c0](https://github.com/Gallevy/hermex/commit/f8cb0c06a0705be3431237623149f8024171562a))
* upgrade to TypeScript 7 RC + replace tsup with esbuild ([dea350f](https://github.com/Gallevy/hermex/commit/dea350f95bad4bcb5f675ab25a45132e07ac29e7))
* versus package comparison + split tracking ([03a1b61](https://github.com/Gallevy/hermex/commit/03a1b613226a3a1a0174aa9cf956371cba2d955a))


### Reverts

* restore CHANGELOG.md to pre-merge state ([2eedcec](https://github.com/Gallevy/hermex/commit/2eedcec04025d0a993bca2783f969f3675cd8ff2))


### BREAKING CHANGES

* forbid_files and allow_files rule types have been
removed. Use detect_files (with severity: 'warn'/'error') in place of
forbid_files, and require_files in place of allow_files.

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>

# [2.0.0-beta.10](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.9...v2.0.0-beta.10) (2026-07-21)


### Features

* improve human-readable output — CLI format flag, color safety, severity icons ([7828e05](https://github.com/Gallevy/hermex/commit/7828e051a6deaa4747c1845ed79d0ef46a954946))

# [2.0.0-beta.9](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.8...v2.0.0-beta.9) (2026-07-11)


### Features

* add defineConfig export documented in examples but never implemented ([#19](https://github.com/Gallevy/hermex/issues/19)) ([1e5d110](https://github.com/Gallevy/hermex/commit/1e5d1108403d251891d0e2c202f1dc8d110f9064))

# [2.0.0-beta.8](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.7...v2.0.0-beta.8) (2026-07-10)


### Bug Fixes

* compute minCompliantVersion for every semver bump tier ([#21](https://github.com/Gallevy/hermex/issues/21)) ([7fbbeaa](https://github.com/Gallevy/hermex/commit/7fbbeaa01940e1cbe53c266f9c5f1999800caea7))
* route parse-error diagnostics to stderr under output.format json ([#23](https://github.com/Gallevy/hermex/issues/23)) ([19f988d](https://github.com/Gallevy/hermex/commit/19f988dd008e5d3e3df7e99e632426dcca9e4ff8))
* skip .d.ts/.d.mts/.d.cts files instead of parsing them ([#22](https://github.com/Gallevy/hermex/issues/22)) ([ab68b88](https://github.com/Gallevy/hermex/commit/ab68b886779c3257feeba35884a4e51f02db99a4))

# [2.0.0-beta.7](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.6...v2.0.0-beta.7) (2026-07-10)


### Bug Fixes

* unwrap SWC argument/element expression wrappers in pattern analyzers ([d3e2656](https://github.com/Gallevy/hermex/commit/d3e265665a1fcce6e327b9178f156e4340484398))


### Features

* **rules:** codeowners coverage rule — unowned scanned files fail comply ([d605ed9](https://github.com/Gallevy/hermex/commit/d605ed9c228027ff9c073afd0d09e0ad7f8b1e70))
* **rules:** forbid_package_fields, dot-path fields, and value assertions ([7a35675](https://github.com/Gallevy/hermex/commit/7a356752b1d553fec57c4e7355759dc9c3d9bd7a))

# [2.0.0-beta.6](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.5...v2.0.0-beta.6) (2026-07-10)


### Features

* populate ComponentUsage.files with the files using each component ([5c6c333](https://github.com/Gallevy/hermex/commit/5c6c333860f1b6a6b21ff54c365cec75b5ea6c4c))

# [2.0.0-beta.5](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.4...v2.0.0-beta.5) (2026-07-04)


### Bug Fixes

* populate hasVersionConflict/allVersions for yarn and pnpm lockfiles ([19a4695](https://github.com/Gallevy/hermex/commit/19a4695dd3a0520a5383f2dd8ef2015acd97dacd)), closes [#15](https://github.com/Gallevy/hermex/issues/15)

# [2.0.0-beta.4](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.3...v2.0.0-beta.4) (2026-07-04)


### Features

* **releaseAge:** cache npm registry responses ([05d6dd2](https://github.com/Gallevy/hermex/commit/05d6dd2b29a5dcfa29378033f7e8e2d26bc28e22))

# [2.0.0-beta.3](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.2...v2.0.0-beta.3) (2026-07-04)


### Features

* ship library entry point with typed config and scan result ([d5296f2](https://github.com/Gallevy/hermex/commit/d5296f23f51316cb5ac3a164207f2ee1014102b9))

# [2.0.0-beta.2](https://github.com/Gallevy/hermex/compare/v2.0.0-beta.1...v2.0.0-beta.2) (2026-07-04)


### Bug Fixes

* exclude prerelease versions from releaseAge minCompliantVersion/upgrades ([518962b](https://github.com/Gallevy/hermex/commit/518962b102eb53373db3e8a4abdda04ccc5ffc50)), closes [#20](https://github.com/Gallevy/hermex/issues/20)

# [2.0.0-beta.1](https://github.com/Gallevy/hermex/compare/v1.3.0-beta.4...v2.0.0-beta.1) (2026-07-03)


* feat(comply)!: add comply command and fix releaseAge/rules reporting ([6d7a232](https://github.com/Gallevy/hermex/commit/6d7a2323387569d4249db17ab324223b516a5fbb)), closes [#14](https://github.com/Gallevy/hermex/issues/14) [#18](https://github.com/Gallevy/hermex/issues/18) [#17](https://github.com/Gallevy/hermex/issues/17)


### BREAKING CHANGES

* forbid_files and allow_files rule types have been
removed. Use detect_files (with severity: 'warn'/'error') in place of
forbid_files, and require_files in place of allow_files.

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>

# [1.3.0-beta.4](https://github.com/Gallevy/hermex/compare/v1.3.0-beta.3...v1.3.0-beta.4) (2026-07-03)


### Bug Fixes

* JSX in .js files, absolute paths in output, stale --version ([2cbb495](https://github.com/Gallevy/hermex/commit/2cbb49522f88cdb7b63e58abdb3f1a02c138909a))

# [1.3.0-beta.3](https://github.com/Gallevy/hermex/compare/v1.3.0-beta.2...v1.3.0-beta.3) (2026-07-03)


### Bug Fixes

* move @semantic-release/github to devDependencies, remove unused @types/tmp ([7daa927](https://github.com/Gallevy/hermex/commit/7daa9273abfbf70798865e142653604feb7cb328))


### Features

* support HERMEX_REGISTRY_AUTH_TOKEN environment variable ([f8cb0c0](https://github.com/Gallevy/hermex/commit/f8cb0c06a0705be3431237623149f8024171562a))

# [1.3.0-beta.2](https://github.com/Gallevy/hermex/compare/v1.3.0-beta.1...v1.3.0-beta.2) (2026-06-27)


### Features

* --config flag, output.format json, fix js-yaml default import, replace defineConfig with import type pattern ([36699c4](https://github.com/Gallevy/hermex/commit/36699c40ee09081afc24925a9c31c87407385a35))

# [1.3.0-beta.1](https://github.com/Gallevy/hermex/compare/v1.2.0...v1.3.0-beta.1) (2026-06-27)


### Bug Fixes

* address all PR review comments ([3e26706](https://github.com/Gallevy/hermex/commit/3e26706993856ac23df4dfae9eebf8614b5b1743))
* address remaining PR review comments ([4cd7a99](https://github.com/Gallevy/hermex/commit/4cd7a991650a035ebf04d894c368d6b7fc4103c9))
* derive SWC parse options from file extension ([daadd80](https://github.com/Gallevy/hermex/commit/daadd8063d59a84496e578615b5f3cacddbd2a67))
* remove hardcoded DEFAULT_EXCLUDES from evaluator, require caller to pass config.excludes ([7714584](https://github.com/Gallevy/hermex/commit/7714584f6adc2361ef21301b41c49c07ad311d08))
* wire ignoreErrors from config into parseFile, remove noisy console.error ([7f13499](https://github.com/Gallevy/hermex/commit/7f134995a60f56049bfac294f8ddc5d797c43eae))


### Features

* additional compliance rule types ([56e2eba](https://github.com/Gallevy/hermex/commit/56e2eba61a20d83ce011f6d412776401a81ba524))
* compliance rules + banned packages ([61cc277](https://github.com/Gallevy/hermex/commit/61cc2773e6f11f0a8047759563de8991b0461dd8))
* config file system + internal package marking ([0569d7f](https://github.com/Gallevy/hermex/commit/0569d7fc0f46e0713eac4378d3321dd18cd78052))
* multiple version detection in lockfile ([ea07de5](https://github.com/Gallevy/hermex/commit/ea07de5d15910d6fa6340ac6bcd667ed7e55d5e2))
* release age + deprecated package detection ([ed7c3b5](https://github.com/Gallevy/hermex/commit/ed7c3b53e5e8941d0f7cc5b6d09b2e30587dda9b))
* upgrade to TypeScript 7 RC + replace tsup with esbuild ([dea350f](https://github.com/Gallevy/hermex/commit/dea350f95bad4bcb5f675ab25a45132e07ac29e7))
* versus package comparison + split tracking ([03a1b61](https://github.com/Gallevy/hermex/commit/03a1b613226a3a1a0174aa9cf956371cba2d955a))


### Reverts

* restore CHANGELOG.md to pre-merge state ([2eedcec](https://github.com/Gallevy/hermex/commit/2eedcec04025d0a993bca2783f969f3675cd8ff2))

# [1.2.0](https://github.com/Gallevy/hermex/compare/v1.1.2...v1.2.0) (2025-12-06)


### Features

* add --ignore-errors ([7469d92](https://github.com/Gallevy/hermex/commit/7469d9234d2071c360d9fc08232e417f272570f3))

## [1.1.2](https://github.com/Gallevy/hermex/compare/v1.1.1...v1.1.2) (2025-12-06)


### Bug Fixes

* --allow-packages & --ignore-packages ([cde1cab](https://github.com/Gallevy/hermex/commit/cde1cabd6d88a51c118a17f9d8b59db3136f1b5f))
* docs ([e5266c1](https://github.com/Gallevy/hermex/commit/e5266c16121c1f294973abba95296f9d49963316))
* lint ([a02bd48](https://github.com/Gallevy/hermex/commit/a02bd486d0a8a0c970083a286db3adec2cd27d39))
* lint ([de0fcf2](https://github.com/Gallevy/hermex/commit/de0fcf2ed233532e256e35e3b4b19c43b6f52e9c))

## [1.1.1](https://github.com/Gallevy/hermex/compare/v1.1.0...v1.1.1) (2025-12-06)


### Bug Fixes

* bin execution issue ([f844cd0](https://github.com/Gallevy/hermex/commit/f844cd0e1ee8b9aba271fb51f5739f4679a2b73c))

## [1.1.1-beta.1](https://github.com/Gallevy/hermex/compare/v1.1.0...v1.1.1-beta.1) (2025-12-06)


### Bug Fixes

* bin execution issue ([f844cd0](https://github.com/Gallevy/hermex/commit/f844cd0e1ee8b9aba271fb51f5739f4679a2b73c))

# [1.1.0](https://github.com/Gallevy/hermex/compare/v1.0.0...v1.1.0) (2025-12-06)


### Features

* add lock file detection ([a35bd77](https://github.com/Gallevy/hermex/commit/a35bd77ca243a0eb7fc049138c1305f67c121a7a))

# 1.0.0 (2025-12-05)


### Bug Fixes

* ci/cd flow ([cadfd5d](https://github.com/Gallevy/hermex/commit/cadfd5d8197e1d90c379ed72fbd3cbda99368f8a))
* trigger first semantic release ([51b986a](https://github.com/Gallevy/hermex/commit/51b986a8bf43b85cecb25922b19607965e7685ae))

# 1.0.0-beta.1 (2025-12-05)


### Bug Fixes

* ci/cd flow ([cadfd5d](https://github.com/Gallevy/hermex/commit/cadfd5d8197e1d90c379ed72fbd3cbda99368f8a))
* trigger first semantic release ([51b986a](https://github.com/Gallevy/hermex/commit/51b986a8bf43b85cecb25922b19607965e7685ae))

# 1.0.0-beta.1 (2025-12-05)


### Bug Fixes

* ci/cd flow ([cadfd5d](https://github.com/Gallevy/hermex/commit/cadfd5d8197e1d90c379ed72fbd3cbda99368f8a))
