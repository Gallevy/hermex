# Migrating from hermex 2.x to 3.x

Most repos only need to edit `hermex.config.ts`. If a script reads the JSON output or the
`--summary-file`, check those sections too.

**Not ready yet?** `npx hermex` runs the latest version, so pin it in CI: `npx hermex@2 comply`.

## Checklist

1. [Rename the rule ids](#1-rename-the-rule-ids) under `rules` and `overrides[].rules`.
2. [Move `releaseAge`](#2-move-releaseage) to `rules['no-outdated-packages']` and `registry`. If you
   left `enforceOn` empty, `comply` stops failing on outdated packages until you add an `error` entry.
3. [Delete the removed settings](#3-delete-the-removed-settings).
4. [Handle exit code `2`](#4-handle-exit-code-2-from-comply) from `comply`.
5. [Expect different usage and versus numbers](#5-expect-different-usage-and-versus-numbers).
6. [Update scripts that read the JSON](#6-update-scripts-that-read-the-json), the
   [summary file](#7-update-scripts-that-read-the-summary-file) or the
   [TypeScript types](#8-update-typescript-imports).

Then run `npx hermex@3 comply`. An unknown config key was ignored in 2.x and is an error in 3.x, so a
key you missed, or an old typo, stops the run and is named in the error:

```
"message": "Unrecognized key: \"releaseAge\""
```

A config file without a default export is an error too.

## A full config, before and after

```ts
// 2.x
import { defineConfig } from 'hermex';

export default defineConfig({
  packages: { internal: ['@my-org/*'], ignore: ['react-dom'] },
  rules: {
    detect_files: [{ severity: 'error', patterns: ['.env*'] }],
    forbid_packages: [{ severity: 'warn', patterns: ['moment'] }],
    engine_version: { severity: 'warn', range: '>=24' },
  },
  output: { patterns: false, details: true },
  releaseAge: {
    enabled: true,
    registry: 'https://npm.example.com',
    authToken: process.env.NPM_TOKEN,
    thresholds: { patch: 30, minor: 45, major: 90 },
    enforceOn: ['react', '@my-org/*'],
  },
});
```

```ts
// 3.x
import type { HermexConfigInput } from 'hermex';

const thresholds = { patch: 30, minor: 45, major: 90 };

export default {
  packages: { ignore: ['react-dom'] },
  rules: {
    'no-files': [{ severity: 'error', patterns: ['.env*'] }],
    'no-packages': [{ severity: 'warn', patterns: ['moment'] }],
    'require-engine-version': { severity: 'warn', range: '>=24' },
    'no-outdated-packages': [
      { severity: 'warn', patterns: ['**'], thresholds },
      { severity: 'error', patterns: ['react', '@my-org/*'], thresholds },
    ],
  },
  registry: {
    url: 'https://npm.example.com',
    authToken: process.env.NPM_TOKEN,
  },
} satisfies HermexConfigInput;
```

`defineConfig` still works. The examples use `satisfies` because a config that imports `defineConfig`
can't load under `npx hermex` in a repo where hermex isn't installed.

## 1. Rename the rule ids

Only the names change. `severity`, `patterns`, `message` and the other fields stay the same.

| 2.x | 3.x |
| --- | --- |
| `detect_files` | `no-files` |
| `require_files` | `require-files` |
| `forbid_packages` | `no-packages` |
| `require_packages` | `require-packages` |
| `require_scripts` | `require-scripts` |
| `require_package_fields` | `require-package-fields` |
| `forbid_package_fields` | `no-package-fields` |
| `engine_version` | `require-engine-version` |
| `codeowners` | `require-codeowners` |

## 2. Move `releaseAge`

Skip this section if your config has no `releaseAge` block. If you have one with `enabled` missing or
`false`, delete the policy keys and don't add a rule entry, because any entry turns the check on.

The block is split in two. What to enforce is now a rule, and how to reach the registry is `registry`:

| 2.x `releaseAge` | 3.x |
| --- | --- |
| `enabled: true` | any `rules['no-outdated-packages']` entry |
| `enforceOn: ['react']` | `{ severity: 'error', patterns: ['react'] }` |
| `enforceOn` empty or missing | `{ severity: 'error', patterns: ['**'] }`, see below |
| `thresholds`, `scope` | the same fields, on each entry |
| `scopeExceptions: ['x']` | a later entry for `x` with the other `scope` |
| `registry` | `registry.url` |
| `authToken`, `cacheTtlMs`, `cacheDisabled` | the same names under `registry` |

When several entries match a package, the last one wins. `thresholds` and `scope` aren't shared between
entries, so repeat them on each one that needs them.

A package that no entry matches is still checked, as `warn` with the default thresholds (30, 45 and
60 days). If you had custom thresholds, start the list with a `['**']` entry at `warn` that sets them, as
in the example above.

### If `enforceOn` was empty

In 2.x an empty `enforceOn` made every checked package mandatory. In 3.x nothing is mandatory until an
`error` entry names it, so **`comply` can start passing without telling you**. To keep everything
mandatory:

```ts
rules: {
  'no-outdated-packages': [{ severity: 'error', patterns: ['**'] }],
},
```

Use `['**']`, not `['*']`: a single `*` doesn't match scoped names such as `@my-org/ui`.

### More packages are checked

2.x checked the packages you rendered as JSX components, plus any that `enforceOn` matched. 3.x checks
every package the repo depends on directly, including `lodash` or `typescript`. Expect:

- new overdue packages. With `['**']` at `error` they fail `comply`. To phase them in, name the packages
  that must block and leave the rest at `warn`.
- dependencies of workspace packages. In a monorepo, 2.x enforced only what the root `package.json`
  declared. 3.x also enforces what each workspace declares, and checks every version when workspaces
  differ. `no-packages` covers them too.
- more registry requests. If your registry rate-limits, lower `registry.concurrency` (default 8).
- deprecated packages listed by a new rule, `no-deprecated-packages`. It reports them as `info`, which
  never fails `comply`, unless you add an entry for it.

See [Outdated Packages](./examples.md#outdated-packages-opt-in) and
[Deprecated Packages](./examples.md#deprecated-packages) for all the options.

## 3. Delete the removed settings

| Setting | In 3.x |
| --- | --- |
| `packages.internal` | An error. It only added an `[int]` marker and skipped the release-age check. To keep skipping it, add a last `no-outdated-packages` entry with `severity: 'off'` for those packages. |
| `output.patterns`, `output.details` | Ignored with a warning, and a type error in a typed config. Both sections are gone. |

## 4. Handle exit code `2` from `comply`

2.x could pass even when it failed to read part of the repo. In 3.x, `comply` prints "Could not verify"
and exits `2` when it finds no mandatory violation but:

- a file matched by `includes` doesn't parse. Fix it or add it to `excludes`.
- the lockfile doesn't parse. This includes every Yarn 2+ lockfile, which 2.x silently read as empty.
- a registry lookup fails for a package under an `error` entry of `no-outdated-packages` or
  `no-deprecated-packages`.

In 2.x, `comply` also exited `2` when no files matched `includes`, but both commands stopped there and
printed no JSON. Now they carry on and print the full report. `comply` exits `1` if a rule that doesn't
need source files, such as `no-packages`, finds a mandatory violation, and `2` otherwise. `scan` still exits `0`.

Exit codes `0` (passed) and `1` (mandatory violation) mean the same as before.

## 5. Expect different usage and versus numbers

The numbers move without any change to your code, so don't compare them with ones stored from 2.x.

- **Usage** counts every use of a package. 2.x counted a component once per file and ignored function
  calls. Now three `<Button />` in one file count as 3, and `moment()` counts too.
- **Versus** percentages compare how many files import each side, not usages. A `moment` to `date-fns`
  migration, which 2.x showed as 0% on both sides, now shows real progress.

## 6. Update scripts that read the JSON

### `summary`

| 2.x | 3.x |
| --- | --- |
| `totalComponents` | `externalComponents`, which leaves out components hermex couldn't trace to a package. For the old number, use the length of `components`. |
| `totalImports`, `totalUsagePatterns`, `patternCounts` | removed |

New fields: `packages`, `totalUsages`, `filesFailed`, `lockfileFailed`, `registryLookupsFailed` and
`registryPackagesNotFound`. The top-level `failedRegistryLookups` names the packages that
`registryLookupsFailed` counts.

### `ruleViolations[]`

- `type` is now `ruleId`, with the new ids from [step 1](#1-rename-the-rule-ids).
- `matchedFiles` is gone. `no-files` and `require-codeowners` have one entry per file, with the path in
  `matchedFile`. Two matching files are now two violations, so the counts go up.
- Outdated and deprecated packages are listed here too, as `no-outdated-packages` and
  `no-deprecated-packages`.
- Entries are sorted by severity: `error`, `warn`, then `info`.

### `compliance`

- `status` can also be `incomplete`, with `compliant: false`. It matches exit code `2`.
- `status` is `warning` when a package is overdue under a `warn` entry. 2.x said `compliant`.
- `counts.releaseAgeViolations` is gone. Those violations are part of `counts.errorRuleViolations`.

### `packages[]`

`internal` is gone, and `usageCount` is split into `renderCount`, `callCount` and `otherCount`. The
`releaseAge` object is gone too. The verdict is on the package's `no-outdated-packages` violation, and
the release dates are in `packages[].releases`:

| 2.x `packages[].releaseAge` | 3.x |
| --- | --- |
| `severity`, `scope` | the same names on the violation |
| `worstLevel: 'major_overdue'` | `overdueTier: 'major'` on the violation. Not overdue means no violation. |
| `installedVersion` | `measuredVersion` on the violation |
| `breachReleasedDaysAgo` minus `thresholdDays` | `daysOverdue` on the violation |
| `minCompliantVersion`, `minCompliantBump`, `minCompliantReleasedDaysAgo` | `target.version`, `target.semverBump`, `target.releasedDaysAgo` on the violation |
| `minCompliantInWindow` | removed. `target` always clears the breach. |
| `upgrades[]` | `releases.resolved[].tiers`, with the oldest and newest release of each bump |
| `pendingUpgrade` | the top-level `pendingUpgrades[]`, one entry per package, with `daysRemaining` and `thresholdDays` |
| `latestVersion`, `latestReleasedDaysAgo` | the same names under `releases` |
| `deprecated` | `packages[].deprecated` |
| `evaluatedVersions`, `advisoryBreaches` | removed. `releases.resolved[]` lists every installed copy. |

### `versus[]`

`count` counted component usage in 2.x. 3.x compares packages by the files that import them, so the
fields have new names:

| 2.x | 3.x |
|---|---|
| `entries[].count` | `entries[].importingFileCount`, the number of files importing the package. The number of uses is in the new `entries[].usageCount`. |
| `totalCount` | `totalImportingFileCount`, the sum of the entries' `importingFileCount` |

### `components[]`

`count` is now `renderCount`, the name `packages[]` uses for the same thing.

### Sections you turned off

`output.packages: false`, `output.components: false` and `output.versus: false` now also remove
`packages`, `components` and `versus` from the JSON. 2.x always wrote them. If a script needs a section,
don't turn it off.

See [Reading the JSON output](./examples.md#reading-the-json-output) for the full format.

## 7. Update scripts that read the summary file

- The verdict comes right after the title, not at the end.
- It reads `Compliant` or `Not compliant`, not `COMPLIANT` or `NOT COMPLIANT`. The terminal output
  changed the same way.
- The Packages table has a `Minimum target` column instead of `Target`, and a new `Flags` column.
- `--summary-title ""` is rejected. Use `--no-summary-title` to leave the title out.

A script that searches this text for the verdict is safer reading the exit code or
`compliance.status`.

## 8. Update TypeScript imports

| 2.x export | 3.x |
| --- | --- |
| `ReleaseAgeConfig` | `RegistryConfig` for the connection, `ReleaseAgeRuleConfig` for a rule entry |
| `PatternCount` | removed |
| `RuleViolation` | a union: check `ruleId` before reading a field that only one rule has |
| `HermexScanResult` | `packages`, `components` and `versus` are optional |

## What's new

Nothing here is needed to upgrade:

- [`max-file-size`](./examples.md#file-size-limits) limits the size of files that match a pattern.
- [Plugins](./plugins.md) add another tool's findings to the hermex verdict.
- [Versus sides](./examples.md#versus--migration-tracking) can group several packages and have a name.
- `target: 'latest-patch'` [recommends the newest patch](./examples.md#choosing-the-target-oldest-or-latest-patch)
  of the version line to upgrade to.
