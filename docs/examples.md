# hermex - Examples Guide

Practical examples for configuring and running hermex v3. Upgrading from 2.x? See [Migrating from hermex 2.x to 3.x](./migrating-to-v3.md).

## Getting Started

hermex is fully config-driven. All configuration lives in `hermex.config.ts` at your project root — there are no CLI flags.

```bash
npx hermex scan
```

## Minimal Config

```ts
// hermex.config.ts
import type { HermexConfigInput } from 'hermex';

export default {} satisfies HermexConfigInput;
```

`import type` is erased before the config runs, so the config also loads under `npx hermex` in a repo
where hermex isn't installed. See [Keeping your config npx-safe](./plugins.md#keeping-your-config-npx-safe).

Running `hermex scan` with no config (or an empty one) uses defaults: scans `**/*.{tsx,jsx,ts,js}`, excludes `node_modules/dist/build`, shows packages + components + summary.

## File Targeting

Control which files are analyzed via `includes` and `excludes`:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  includes: ['src/**/*.{tsx,jsx}'],
  excludes: [
    '**/node_modules/**',
    '**/dist/**',
    '**/*.test.tsx',
    '**/*.stories.tsx',
  ],
} satisfies HermexConfigInput;
```

The default `includes` doesn't match `.mts` or `.cts` files. To analyze them too, add the extensions: `includes: ['**/*.{tsx,jsx,ts,js,mts,cts}']`.

## Ignoring Packages

Exclude packages from the packages table entirely:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  packages: {
    ignore: ['react', 'react-dom'], // exclude from output entirely
  },
} satisfies HermexConfigInput;
```

`ignore` is a *reporting* filter, not an uninstall: an ignored package is left out of the packages
table and is never flagged by `no-packages`, but it still counts as installed for
`require-packages` — otherwise ignoring a package would make a rule that requires it start failing.

## Versus — Migration Tracking

Track how a migration between competing packages is going:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  versus: [
    {
      name: 'Design System Migration',
      packages: ['@old/foundation', '@new/arc'],
    },
    {
      name: 'Date Library',
      packages: ['moment', 'date-fns'],
    },
  ],
} satisfies HermexConfigInput;
```

**One side, many packages.** Each item of `packages` is one *side* of the comparison, and a side
can pool several packages — so a migration away from a whole family reads as the family against
its replacement, not as an N-way split:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  versus: [
    {
      name: 'Design System Migration',
      // an array pools names (or globs) into one side
      packages: [['@acme/ui', '@acme/core', '@acme/forms'], '@new/ds'],
    },
    {
      name: 'Design System Migration (glob)',
      // a glob is one side too; negations work inside an array
      packages: [['@acme/*', '!@acme/icons'], '@new/ds'],
    },
  ],
} satisfies HermexConfigInput;
```

A pooled side counts **distinct files** importing any of its packages — a file importing both
`@acme/ui` and `@acme/core` counts once — and sums their uses. A glob only matches packages
hermex found in this repo (and never one under `packages.ignore`).

Under a pooled side (an array or a glob), each package it matched gets its own row, so you see both
the family against its replacement and which of the old packages is holding the migration back:

```
  @acme/*  ███████████████░░░░░░░░░░░░░░░ 50.0% (2 files, 4 renders, 1 call)
    ↳ @acme/ui     (2 files, 3 renders)
    ↳ @acme/core   (1 file, 1 call)
    ↳ @acme/icons  (1 file, 1 render)
  @new/ds  ███████████████░░░░░░░░░░░░░░░ 50.0% (2 files, 3 renders)
```

The rows have no percentages on purpose: a file importing two of the family counts on both rows but
once for the side, so the rows can add up to more than the side's total.

**Naming a side.** A pooled side is labelled with its patterns joined together, so the label changes
whenever you add a package to the pool. Write the side as `{ name, packages }` to give it a label
that stays the same:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  versus: [
    {
      name: 'Old UI to new UI',
      packages: [
        '@acme/old-ui',
        { name: 'New UI', packages: ['@acme/new-ui', '@acme/new-ui-*'] },
      ],
    },
  ],
} satisfies HermexConfigInput;
```

```
  New UI        ████████████████████░░░░░░░░░░ 66.7% (2 files, 2 renders)
    ↳ @acme/new-ui        (1 file, 1 render)
    ↳ @acme/new-ui-forms  (1 file, 1 render)
  @acme/old-ui  ██████████░░░░░░░░░░░░░░░░░░░░ 33.3% (1 file, 1 render)
```

`packages` takes the same names, globs and negations as the array form, and the counts are the same.
A named side always lists its packages, even when there is only one.

Output shows a neutral bar split per group — no directional assumption, just the share each
package holds.

**What the split is measured in.** Each package's share is **how many scanned files import it**.
That matters because most migrations worth tracking are function-only (`moment` → `date-fns`,
`lodash` → `es-toolkit`, `redux` → `zustand`), and those packages never appear in JSX at all —
scored on renders, both sides of such a group would read 0 forever. One unit for every group also keeps
the two sides comparable: a group with a component library on one side and a hook library on the
other would otherwise be measured one way on the left and another on the right.

A file importing three helpers from one package still depends on it once, so consolidating an
import does not read as progress. A file importing both packages counts for both — percentages
are a share of the group, not of your file count.

**Uses are shown too.** Beside the file count is how often those files use the package, split into
renders (`<Button />`), calls (`debounce()`, `useQuery()`, `new Client()`) and other uses
(`extends Base`, `styled(Button)`), because files and uses answer different questions:

```
  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 33 renders, 4 other uses)
```

Files are **progress** — 7 of 15 files converted is about half done. Uses are **effort** — the
same repo can be half converted by file and still have most of its call sites left, because the
old library is used densely in the files nobody has touched. A kind with no
uses is left out, rather than shown as a `0 renders` that would read as a finding.

**A package that isn't there.** A group can name a package this repo does not have — a typo, one
under `packages.ignore`, or one that was never installed. That is reported as *not found in this
repo* rather than as 0%, because "nobody has migrated yet" and "hermex cannot see this package"
call for opposite reactions:

```
  Date Library
  ──────────────────────────────────────────────────
  moment      ███████████████████████░░░░░░░ 75.0% (3 files, 9 calls)
  date-fns    ████████░░░░░░░░░░░░░░░░░░░░░░ 25.0% (1 file, 2 calls)

  Icon Library
  ──────────────────────────────────────────────────
  @icons/heroicons  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
  @icons/feather    ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
  None of these packages was found in this repo.
```

In `--format json`, the same split is under `versus[].entries[]` as `importingFileCount`, `usageCount`
(with its `renderCount`, `callCount` and `otherCount`), `percentage` and `present`. `packageName` is the package name, or the patterns joined together for a
pooled side. A named side also has `name`, and its `packageName` is the same as without one. A pooled or named side also carries
`members[]` — `packageName`, `importingFileCount` and the same usage counts for each package it matched; a side that is
just one package name has no `members`. `importingFileCount` is also on every row of `packages[]`,
beside `usageCount` — the first counts files, the second counts uses. A file that imports only types from a package doesn't count.

## Overrides — Repo-Scoped Rules

When one shared `hermex.config.ts` is reused across many repos, `overrides`
lets a subset of them get adjusted rules without forking the config. Each
entry checks the *current repo's* `package.json` `name` field against
`match` (micromatch patterns, same matching engine as `no-packages`);
when it matches, the entry's `rules` are upserted into the base `rules`
above, keyed by identity — a rule's `patterns` (or `range` for
`require-engine-version`).

- A rule whose `patterns` don't match any existing base rule is **added**.
- A rule whose `patterns` match an existing base rule **replaces** it
  (e.g. change its severity, message, or add a specific `patterns` set).
- A rule with severity **`'off'`** matched by `patterns` **removes** the
  base rule instead of replacing it with anything — like ESLint's
  per-rule `'off'`.

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'require-packages': [
      { severity: 'error', patterns: ['typescript'] },
      { severity: 'error', patterns: ['@acme/shell'] },
    ],
  },
  overrides: [
    {
      // 30 repos that must additionally depend on @acme/telemetry — edit
      // this array to add/remove repos, no other config changes needed
      match: ['@acme/checkout', '@acme/billing'],
      rules: {
        'require-packages': [
          { severity: 'error', patterns: ['@acme/telemetry'] },
        ],
      },
    },
    {
      // legacy repo can't adopt @acme/shell yet — exempt it entirely
      match: ['@acme/legacy-app'],
      rules: {
        'require-packages': [{ severity: 'off', patterns: ['@acme/shell'] }],
      },
    },
    {
      // this repo isn't ready to fail CI over it yet — nudge instead
      match: ['@acme/in-progress-app'],
      rules: {
        'require-packages': [
          {
            severity: 'warn',
            patterns: ['@acme/shell'],
            message: '@acme/shell will become mandatory here soon',
          },
        ],
      },
    },
  ],
} satisfies HermexConfigInput;
```

`@acme/checkout` ends up with all three `require-packages` rules
(`typescript` and `@acme/shell` from the base, `@acme/telemetry` from its
override — none of the `patterns` collide, so all are added).
`@acme/legacy-app` keeps the base `typescript` rule but loses `@acme/shell`
entirely (`'off'` matched it by `patterns` and removed it).
`@acme/in-progress-app` keeps `typescript` and gets `@acme/shell` at `warn`
instead of `error` (the override's `patterns: ['@acme/shell']` matched the
base rule with the same `patterns` and replaced it). A repo matching no
`match` pattern is completely unaffected. If `package.json` is missing or
has no `name`, no overrides can match.

`patterns` matching for upsert purposes is exact and order-independent (the
same set of strings), not a glob comparison — write the override's
`patterns` identically to the base rule you want to replace or cancel.

Every rule type supports this (`no-files`, `require-files`,
`max-file-size`, `no-packages`, `no-deprecated-packages`, `require-packages`,
`require-scripts`, `require-package-fields`, `no-package-fields`,
`require-engine-version`). The
exception is `require-codeowners`, which only ever holds a single rule — any
matching override's `require-codeowners` replaces the base one outright, and
severity `'off'` clears it.

When more than one override entry matches the same repo, all of them apply,
in array order.

### `'off'` isn't override-only

Severity `'off'` works the same way directly inside the base `rules` block,
with no `overrides` involved at all — same as ESLint/oxlint, `'off'` just
disables a rule wherever it's written:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'require-packages': [
      { severity: 'error', patterns: ['typescript'] },
      { severity: 'off', patterns: ['@acme/shell'] }, // written, but disabled
    ],
  },
} satisfies HermexConfigInput;
```

This repo only ever gets the `typescript` rule — the `@acme/shell` entry is
resolved away before it reaches anything that evaluates rules. It's the
same upsert-by-identity machinery `overrides` uses, just applied to the
base config against itself, so two rules sharing the same `patterns`
(or `range`, for `require-engine-version`) also collapse to the last one written,
last write wins — useful if you ever generate `rules` programmatically in
`hermex.config.ts` (it's plain TypeScript) rather than hand-authoring it.

## Compliance Rules

### File Rules

File rules fall into two axes: **presence-triggered** (`no-files`) and
**absence-triggered** (`require-files`). `no-files` supports three
severities — `info` for pure tracking (never a violation-style concern,
just recorded), `warn` for a nudge, and `error` for a hard requirement
that a file must NOT be present.

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'no-files': [
      {
        severity: 'error',
        patterns: ['jest.config.*', '.babelrc'],
        message: 'Use vitest + Vite',
      },
      { severity: 'warn', patterns: ['.eslintrc*'], message: 'Use oxlint' },
      {
        severity: 'info',
        patterns: ['orbis.config.*'],
        message: 'Orbis build toolchain detected',
      },
    ],
    'require-files': [
      { severity: 'error', patterns: ['.nvmrc', 'vitest.config.*'] },
      { severity: 'warn', patterns: ['.editorconfig'] },
    ],
  },
} satisfies HermexConfigInput;
```

### File Size Limits

`max-file-size` flags any file matching `patterns` that is bigger than
`maxSize`. Sizes are written either as a plain byte count (`204800`) or with
a unit — `'200kb'`, `'1.5mb'`, `'500b'`. Units are binary, so 1 KB is 1024 B
(`kib`/`mib`/`gib` are accepted spellings of the same values). A file sitting
exactly on the ceiling passes; only files strictly over it are reported.

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'max-file-size': [
      {
        severity: 'error',
        patterns: ['**/*.svg', '**/*.png'],
        maxSize: '200kb',
        message: 'Compress it or serve it from the CDN',
      },
      // Same rule, byte count instead of a unit — 50 KB.
      { severity: 'warn', patterns: ['src/**/*.json'], maxSize: 51200 },
    ],
  },
} satisfies HermexConfigInput;
```

Each rule reports a single violation listing every file over its ceiling, so
one pattern is one row in the rules table no matter how many assets it
catches. Under `--format json` the violation also carries `maxSizeBytes` and
an `oversizeFiles` array of `{ file, sizeBytes }`, largest first.

### Banned Packages

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'no-packages': [
      {
        severity: 'error',
        patterns: ['moment'],
        message: 'Use date-fns or dayjs',
      },
      {
        severity: 'warn',
        patterns: ['lodash'],
        message: 'Use lodash-es or native JS',
      },
    ],
    'require-packages': [
      {
        severity: 'error',
        patterns: ['typescript'],
        message: 'TypeScript is required',
      },
    ],
  },
} satisfies HermexConfigInput;
```

`no-packages` matches any package your repo owns — one that is imported in your scanned source,
declared in the root or a workspace `package.json` (`dependencies`, `devDependencies`,
`peerDependencies` or `optionalDependencies`), **or** recorded as a direct dependency by your lockfile. Build-only tooling
that is never imported — something run via `npx`, an npm script or a git hook — is covered, so there is
no need to spell it out as `'no-package-fields': ['dependencies.x', 'devDependencies.x']`.

Purely transitive dependencies are never flagged: they arrive through another package, so removing one
isn't something your repo can do. Packages excluded by `packages.ignore` are never flagged either.

Every banned package appears in the Rules and Compliance sections, and also gets a `forbidden` badge in
the packages table's **Flags** column. Since #78 that table lists every package the repo owns, so a
declared-but-unimported banned package has a row — and a badge on it — just like an imported one.

The badge used to read `[BANNED]` at `error` and `[RESTRICTED]` at anything softer, glued to the front of
the package name. That invented a distinction the config never had — there is one `no-packages` rule, not
two — and it collapsed `warn` and `info` into the same word. One badge names *why* the row is flagged and
the icon beside it says how hard the rule is enforced, which is what every other surface already did
([#86](https://github.com/Gallevy/hermex/issues/86)).

In the JSON output, each hit is an ordinary entry in `ruleViolations` with `ruleId: "no-packages"` —
`patterns` carries the rule's globs, `packageName` the package that matched, and `matchedFiles` is empty
(a package isn't a file, and a declared-but-unimported one has none):

```jsonc
{
  "ruleId": "no-packages",
  "severity": "error",
  "patterns": ["moment"],
  "message": "Use date-fns or dayjs",
  "matchedFiles": [],
  "packageName": "moment"
}
```

A glob rule that matches several packages produces one entry per package, all sharing the same `patterns`.

### Deprecated Packages

Flags packages whose publisher has deprecated them on npm.

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'no-deprecated-packages': [
      { severity: 'error', patterns: ['**'] },
    ],
  },
} satisfies HermexConfigInput;
```

`patterns` match package names, the same way `no-packages` does. The rules-table row carries npm's own
deprecation notice, unless you write a `message`, in which case yours is shown instead.

**You don't have to configure it to see it.** Any package no entry matches falls back to an implicit
`['**']` entry at severity `info`: reported, counted in the tally, never part of the pass/fail verdict.
So a deprecated package shows up with no configuration at all, and you only reach for this rule to make
it enforceable — or to silence it:

```ts
rules: {
  'no-deprecated-packages': [
    { severity: 'error', patterns: ['**'] },
    // Deprecated, but we're mid-migration and don't want CI red over it.
    { severity: 'off', patterns: ['@legacy/*'] },
  ],
},
```

Like [no-outdated-packages](#outdated-packages-opt-in) — and unlike every other rule — exactly one entry governs a
package, **last match wins**. That is why `'off'` genuinely exempts a package here rather than falling
through to the baseline.

**The baseline decides severity, not whether hermex looks.** Deprecation is a registry fact, so it costs
one request per installed dependency. That request is only made when `rules['no-deprecated-packages']` or
`rules['no-outdated-packages']` is non-empty for the repo — a run that configures neither makes no network calls
at all. When either is configured, both rules read the same fetched document, so enabling the second one
costs nothing extra.

Before v3 deprecation had no rule of its own: it was detected as a by-product of release-age enrichment,
so turning the rule off silently turned deprecation detection off with it, even though the two have
nothing to do with each other ([#107](https://github.com/Gallevy/hermex/issues/107)).

Purely transitive packages are out of scope, for the same reason they are for `no-packages`: you can't
un-deprecate someone else's dependency.

In the JSON output the fact and the judgment are separate. The fact is `packages[].deprecated` — npm's
notice for the installed version, present whenever the registry was consulted. The judgment is an
ordinary `ruleViolations` entry:

```jsonc
{
  "ruleId": "no-deprecated-packages",
  "severity": "error",
  "patterns": ["**"],
  "packageName": "request",
  "deprecated": "request has been deprecated, see request/request#3142"
}
```

### Reading the packages table

```
┌─────────┬───────────┬─────────────────────────────────────┬───────────────┐
│ Package │ Installed │ Minimum target                      │ Flags         │
├─────────┼───────────┼─────────────────────────────────────┼───────────────┤
│ react   │ 18.3.1    │ 🟢                                  │               │
│ zod     │ 3.23.8    │ 🟢 3.24.0 (minor, due in 12 days)   │               │
│ moment  │ 2.29.4    │ 🔴 4.2.0 (major, 40 days overdue)   │ 🔵 deprecated │
│ eslint  │ N/A       │ —                                   │ 🔴 forbidden  │
└─────────┴───────────┴─────────────────────────────────────┴───────────────┘
```

**Installed** and **Minimum target** appear only when the rule ran; they are that rule's display, and
its icon sits beside the target it judges. **Flags** is where every *other* package rule reports — one
badge per rule that flagged the row, blank when none did.

The target names the version to move to, then why: the bump tier, and how long the breached tier has
been out of compliance (counted from its *oldest* release, not from the recommended one — see
[#24](https://github.com/Gallevy/hermex/issues/24)). `N/A` under **Installed** means the package is
declared in `package.json` but missing from the lockfile, so there is no installed version to check.

The icons mean the same thing everywhere in hermex's output:

| Icon | Meaning |
| --- | --- |
| 🟢 | Checked, nothing to report. |
| 🔵 | Reported at `info` — counted in the tally, never part of the verdict. |
| 🟡 | Reported at `warn` — counted, and drops `compliance.status` to `"warning"`, but `comply` still exits 0. |
| 🔴 | Reported at `error` — `comply` exits 1. |
| *(none)* | No rule is judging this. A no-outdated-packages entry at `'off'` still shows the target it would have recommended, with no icon, because nothing about it is a verdict. |
| `—` | Nothing was checked: the package has no installed version, or the registry never answered for it. Distinct from 🟢, which is the claim that hermex looked and found nothing to do. |

Anything a badge can't hold — npm's deprecation notice, a package with several resolved copies, an
overdue nested copy the current scope doesn't enforce — is printed as a **Notes** line under the table.
Notes are stdout-only: `--summary-file` feeds CI checks and PR comments, where non-blocking context
rendered as a colored line reads like blame for something that isn't failing.

### CODEOWNERS Rule

Requires every scanned file to have an owner in your `CODEOWNERS` file
(checked at `.github/CODEOWNERS`, `CODEOWNERS`, or `docs/CODEOWNERS`, in
that order):

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'require-codeowners': {
      severity: 'error',
      message: 'Every scanned file must have a CODEOWNERS entry',
    },
  },
} satisfies HermexConfigInput;
```

Ownership follows CODEOWNERS' own gitignore-style pattern matching, with
the last matching pattern in the file winning — same semantics as GitHub's
CODEOWNERS. A pattern with no owners listed (e.g. `src/generated/**` with
nothing after it) explicitly un-assigns ownership for files it matches,
even if an earlier pattern owned them. If no CODEOWNERS file is found at
all, this rule reports a single violation rather than silently passing.

Require a *specific* owner (not just "owned by someone"), useful for
critical paths that must be reviewed by a particular team:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'require-codeowners': {
      severity: 'error',
      requiredOwners: ['@org/platform-team'],
      message: 'Critical paths must be owned by @org/platform-team',
    },
  },
} satisfies HermexConfigInput;
```

`requiredOwners` matches CODEOWNERS entries' owner strings exactly (as
written in the file, e.g. `@org/team` or `@individual`) — it does not
resolve GitHub team membership. Files with no CODEOWNERS coverage at all
are still reported as "unowned," separately from files owned by someone
who isn't in `requiredOwners`.

### Script and Field Requirements

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  rules: {
    'require-scripts': [
      {
        severity: 'error',
        patterns: ['build', 'test'],
        message: 'Required npm scripts',
      },
    ],
    'require-package-fields': [
      { severity: 'warn', patterns: ['engines', 'license', 'repository'] },
    ],
    'no-package-fields': [
      {
        severity: 'error',
        patterns: ['scripts.preinstall', 'scripts.postinstall'],
        message: 'Lifecycle install scripts are not allowed',
      },
      {
        severity: 'warn',
        patterns: ['license'],
        values: ['UNLICENSED', 'proprietary'],
        message: 'Package must not be marked unlicensed/proprietary',
      },
    ],
    'require-engine-version': {
      severity: 'error',
      range: '>=20',
      message: 'Node 20+ required',
    },
  },
} satisfies HermexConfigInput;
```

`no-package-fields` is the mirror of `require-package-fields`: it fires
when a field **is present** at the given dot-path (e.g. `scripts.preinstall`)
— optionally scoped further with `values` (micromatch patterns the field's
stringified value must match, same as `require-package-fields`'s `values`).
Omitting `values` means "forbidden if present at all, regardless of value."

## Outdated Packages (opt-in)

`no-outdated-packages` is a rule, authored the same way as every other rule (`rules['no-outdated-packages']`) — full `error`/`warn`/`info`/`off` severity, `patterns` naming which packages an entry governs, and its own `thresholds`/`scope`. Whether the rule runs at all is decided purely by whether this array is non-empty for a given repo — there's no separate `enabled` flag, the same way `no-files: []` already means "does nothing":

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  registry: {
    // Pure connection/infra settings — no policy here. Optional entirely;
    // omit it if you don't need url/authToken/cache tuning.
    // url: process.env.NPM_CONFIG_REGISTRY,  // npm-compatible mirror; npmjs when unset
    // authToken: process.env.NPM_TOKEN,  // for private registries
    // cacheTtlMs: 1000 * 60 * 60,
    // concurrency: 8,  // registry requests in flight; lower it if your registry rate-limits
  },
  rules: {
    'no-outdated-packages': [
      { severity: 'error', patterns: ['@my-org/*'] },
    ],
  },
} satisfies HermexConfigInput;
```

Splits the packages table's `Version` column into **Installed** and **Minimum target**, so the version
you have and the version that would clear the breach sit side by side. "Minimum" is the point: the target
is the most conservative release that clears the breach, not the newest one available — see
[Resolution](#resolution-one-governing-entry-per-package-last-match-wins) below. "Clears" is checked
against the target itself: a release only qualifies if, once installed, nothing published after it is
already past its own threshold, so adopting the target passes the next `comply` run
([#198](https://github.com/Gallevy/hermex/issues/198)).

Deprecation is a separate rule, [`no-deprecated-packages`](#deprecated-packages). It shares this rule's
registry request but does not depend on it.

> **Not the same set as `npm outdated`.** `npm outdated` lists a package the moment anything newer is
> published. This rule deliberately waits: a newer release only counts once it has aged past the
> threshold for its bump tier, so a patch published yesterday is not a violation. The thresholds are the
> policy — the rule is quieter than `npm outdated` by design.

> **Not the same as `minimumReleaseAge`.** That setting in Renovate and pnpm is the opposite check: don't
> install anything *younger* than N days.

### Resolution: one governing entry per package, last match wins

Unlike every other rule (where every matching entry fires independently), no-outdated-packages needs exactly one governing entry per package — a package can't be simultaneously `error` under one entry and `warn` under another. When more than one entry's `patterns` match a package, **the last one listed wins** — the same order-decides-priority convention as ESLint's `overrides`/flat config:

```ts
rules: {
  'no-outdated-packages': [
    { severity: 'warn', patterns: ['**'] },              // baseline for everything
    { severity: 'error', patterns: ['@my-org/*'] },       // org packages are mandatory
    { severity: 'off', patterns: ['@my-org/legacy-*'] },  // except these, listed last so they win
  ],
},
```

**You don't need to write a `['**']` catch-all to get "check everything."** Any package that no authored entry matches falls through to an implicit baseline — `{ severity: 'warn', patterns: ['**'], thresholds: { patch: 30, minor: 45, major: 60 }, scope: 'root' }` — so a single entry naming just the packages you care about is enough; everything else is still fetched and shown, advisory-only, for free:

```ts
rules: {
  // Only this entry authored — @my-org/* is mandatory, every other
  // installed package is still checked and shown, just advisory (the
  // implicit baseline), with no need to spell that out.
  'no-outdated-packages': [{ severity: 'error', patterns: ['@my-org/*'] }],
},
```

**`['**']` at `error` makes every package you own mandatory**, the way an empty `enforceOn` did in 2.x. Under the default `scope: 'root'` it looks up the same packages as the implicit baseline, because a purely transitive package can't fail `comply` there. Only under `scope: 'tree'` does an `error` entry pull matching transitive packages into the table, and then `['**']` means the whole lockfile: about 900 lookups instead of 100 on a small Next.js app ([#219](https://github.com/Gallevy/hermex/issues/219)).

`severity: 'off'` genuinely exempts the packages it matches — unlike other rules, an `'off'` no-outdated-packages entry is never silently dropped, since dropping it would just hand those packages back to a broader entry or the baseline instead of exempting them.

Per-entry `thresholds` and `scope` override the schema defaults (`{ patch: 30, minor: 45, major: 60 }`, `scope: 'root'`) for just the packages that entry governs:

```ts
rules: {
  'no-outdated-packages': [
    { severity: 'error', patterns: ['@my-org/*'] },
    {
      severity: 'error',
      patterns: ['legacy-widget'],
      thresholds: { patch: 30, minor: 45, major: 120 }, // slower cadence for this one
      scope: 'tree',
    },
  ],
},
```

### Choosing the target: `oldest` or `latest-patch`

By default the Minimum target is the **oldest** release that clears the breach — the most battle-tested
version that passes the policy, and the smallest move. A release still inside its threshold window is
preferred; when none of those clears the breach, an older one that does is named instead. Within a single `major.minor` line, though, the
later patches are only bug fixes on top of it, so some teams would rather be pointed at the newest one.
Set `target: 'latest-patch'` on an entry to keep the same conservative line but name its newest patch:

```ts
rules: {
  'no-outdated-packages': [
    { severity: 'error', patterns: ['**'], thresholds: { patch: false, minor: 60, major: 60 }, target: 'latest-patch' },
  ],
},
```

With `4.3.7` installed and `4.4.0`–`4.4.12` published, `oldest` names `4.4.2` (the oldest `4.4.x` still inside
the 60-day window) and `latest-patch` names `4.4.12`. Neither ever jumps to a newer minor or major line than
needed, and both are guaranteed to clear the breach: the line's later patches are the only releases that
drop out of view, and they can't make the target overdue. One caveat: the newest patch may have been
published today, so a package manager cooldown such as pnpm's `minimumReleaseAge` can refuse to install it
for a while ([#198](https://github.com/Gallevy/hermex/issues/198)).

Every package the repo declares is checked, not just packages hermex found imported as components, so a CSS-only or side-effect-only dependency (e.g. `import '@my-org/styles/button.css'`) still gets checked and can still fail `hermex comply`, even though it never shows up in component usage. Under `scope: 'tree'`, an `error` entry's patterns are also matched against the lockfile directly, so a purely transitive package it names gets a row too.

Which entry governs a package decides *severity, thresholds, scope and target* — never *whether the package is checked*, once the rule is on for the repo at all. Every package in the packages table with an installed version gets its release age looked up, so a dependency imported purely as functions or hooks (`@my-org/toolkit`) shows a Minimum target like any other — advisory 🟡 under the baseline, mandatory 🔴 when a specific entry names it `error`. Before v3 that lookup was gated on JSX component usage, which had nothing to do with whether an installed version is stale and silently exempted every function-only dependency ([#171](https://github.com/Gallevy/hermex/issues/171)). The cost is one registry request per installed dependency rather than per rendered one.

Severity only decides mandatory vs. advisory for a package that's already being enforced under its governing entry's `scope` — it doesn't override `scope` itself. Under `scope: 'root'` (the default), a package matched by an `error` entry that's only ever pulled in transitively (never a direct dependency in your root or a workspace `package.json`) can't fail `comply`: there's no root copy to hold accountable, so it isn't added to the table or looked up. Nested copies of a package you do own still show up as advisory context (see below).

### Rules-table display: none — see the Packages table instead

`no-outdated-packages` never renders a row in the `🔍 Rules` table, unlike every other rule — its per-package data (installed vs. target version, days overdue, upgrade path) doesn't compress into that table's one-line-per-violation format without losing the thing you came for. This is a declared choice in `print-rules.ts`'s per-rule-id renderer dispatch, the same kind every rule makes (some fold into one row and truncate, some render one row per violation) — its choice is just "render in the Packages table instead." Violations from it still count toward the error/warning tally and the overall compliance verdict; they just don't get their own Rules-table line.

### Root vs. tree scope

hermex's lockfile parsing always resolves **complete** data for every package, for all three package managers (npm, yarn, pnpm): both the versions your repo depends on directly, and every distinct version found anywhere in the lockfile. A rule entry's `scope` then decides which of that data counts toward `comply` — it's a policy choice layered on top of already-complete data, not a limit on what hermex extracts:

```ts
rules: {
  'no-outdated-packages': [
    { severity: 'error', patterns: ['**'], scope: 'root' }, // default — only direct dependencies can fail comply
    // scope: 'tree' checks every resolved copy; fail if any is overdue
    { severity: 'error', patterns: ['@vendor/pinned-*'], scope: 'tree' }, // this subset uses the opposite scope
  ],
},
```

- **`scope: 'root'`** (default) — only the versions your repo depends on directly are enforced. In a workspace (monorepo), a dependency declared by any workspace package counts, and when workspaces use different versions each one is checked and the worst is reported. Nested duplicate copies pulled in by transitive dependencies never independently fail `comply`.
- **`scope: 'tree'`** — every resolved copy in the lockfile is enforced; `comply` fails if *any* installed copy is overdue.

To give a subset of packages the opposite scope from your general policy, give them their own rule entry with `scope` set explicitly — listed after the broader entry so it wins for those packages (last match wins, above). Useful when most of your tree should be checked exhaustively but a handful of packages have transitive pins you don't control down to the root, or vice versa.

**Root scope never hides nested duplicates from local output.** The human `--format human` table always shows a single **Installed** version (the exact copy the verdict was measured against — the enforced baseline, which under `scope: 'tree'` may be a nested copy rather than a direct one) alongside the **Minimum target** (recommended upgrade). When a package has multiple resolved versions, or an overdue nested copy the current scope doesn't enforce, that context is printed as a Notes line beneath the table — informational, not part of the pass/fail verdict. Notes are stdout-only: `--summary-file` (meant for a PR comment or CI check) only ever shows mandatory violations, so a reviewer never sees non-blocking context rendered as if it needed attention.

For **yarn**, direct versions are found by reading the ranges declared in the root and workspace `package.json` files and matching each one exactly against the corresponding entry in the already-parsed `yarn.lock` — yarn.lock itself retains no root/nested distinction, unlike npm's and pnpm's lockfile formats. Workspace folders come from `workspaces` in `package.json`. If `package.json` can't be read, or a package isn't a direct dependency at all (purely transitive), hermex falls back to the highest resolved version found in the lockfile — but only for *display* (the `--format human` table, and `scan`'s Version column). That fallback is never treated as an enforced root version: under `scope: 'root'`, a package with no true root resolution can never fail `comply`, regardless of which rule entry governs it. Pnpm lockfiles without an `importers` field (before v9, outside a workspace) are always treated as root-only regardless of `scope` — those legacy formats don't retain a root/nested distinction either.

## Compliance Checking

`hermex scan` is purely informational and always exits `0`. Use `hermex comply` to gate CI on your rules and outdated-package policy — it runs the same analysis pipeline, reports every violation (it does not stop at the first one), then exits based on the result:

```bash
hermex comply
```

- **Exit `0`** — compliant: no `error`-severity rule violations (banned packages included), no `error`-severity outdated-package threshold breaches (minor/patch or major).
- **Exit `1`** — not compliant: at least one mandatory violation found.
- **Exit `2`** — hermex can't say either way. Either it couldn't run the check at all (an internal error), or it finished without finding a mandatory violation but couldn't read everything. The verdict is then "Could not verify".

A run is "Could not verify" when any of these could be hiding a violation:

| What failed | How to fix it |
|---|---|
| No files match `includes` | Fix `includes`, or run hermex from the folder it is relative to |
| A file matched by `includes` doesn't parse | Fix the file, or add it to `excludes` if it isn't meant to parse |
| The lockfile doesn't parse | Regenerate it |
| A registry lookup fails (network error, timeout, `401`, `5xx`) for a package governed by an `error` entry of `no-outdated-packages` or `no-deprecated-packages` | Re-run, or check `registry.url` and `registry.authToken`. hermex has already retried a timeout, network error, `429` or `5xx` twice |

A package the registry doesn't have (`404`, typically a private one) and a skipped `.d.ts` file don't affect the verdict. The JSON counts those packages in `summary.registryPackagesNotFound`. If hermex did find a mandatory violation, the exit code is `1` and the gaps are listed under the count.

`warn` and `info`-severity violations are always reported but never fail the build — only `error`-severity violations are mandatory. `hermex comply` respects `output.format: 'json'` the same way `scan` does, so CI pipelines can parse the full report while still relying on the exit code as the pass/fail signal.

### Reading compliance from the JSON

Both `hermex scan --format json` and `hermex comply --format json` emit a top-level `compliance` block — the **canonical, machine-readable verdict**. Read `compliance.status` rather than re-deriving a status from `packages` / `ruleViolations`, which is easy to get subtly wrong (e.g. treating a non-enforced overdue package or a not-yet-due pending upgrade as a failure).

```jsonc
"compliance": {
  "status": "compliant",   // "compliant" | "warning" | "incomplete" | "non-compliant"
  "compliant": true,        // mirrors the `comply` exit code (0 ⇔ true)
  "counts": {
    "errorRuleViolations": 0,
    "warningRuleViolations": 0
  }
}
```

- **`non-compliant`** — at least one mandatory (`error`) violation. The condition `comply` exits `1` on.
- **`incomplete`** — no mandatory violation was found, but part of the repo couldn't be read; the condition a finished `comply` run exits `2` on. `compliant` is `false`. The `summary` counters say what failed; `filesAnalyzed: 0` with `filesFailed: 0` means no files matched `includes`.
- **`warning`** — passes `comply` (exit `0`), but a `warn`-severity violation is present, no-outdated-packages included: a non-enforced (`severity: 'warn'`) overdue package counts toward `warningRuleViolations` the same way a `warn`-severity `no-packages` hit does. A not-yet-due `pendingUpgrade` is still pure advisory display data (Packages-table only) — it never becomes a violation at any severity, so it can't affect this on its own.
- **`compliant`** — no mandatory violations and nothing flagged at `warn`.

`status: 'warning'` never changes the exit code — it exists so dashboards and sheet syncs can surface a finer signal that still agrees with `comply` on pass/fail.

`errorRuleViolations` alone is the number of comply-failing violations — the same number the CLI prints as "N mandatory violations found". There's no separate outdated-packages bucket: no-outdated-packages violations are ordinary entries in `ruleViolations` (`ruleId: 'no-outdated-packages'`), so they're already counted here like any other rule.

Severity is the only thing that decides which bucket a rule violation lands in; the rule's `type` never does. An `error`-severity violation of any type counts toward `errorRuleViolations`, a `warn`-severity one toward `warningRuleViolations`, and an `info`-severity one toward neither while still appearing in `ruleViolations`.

### Reading the JSON output

`hermex scan --format json` and `hermex comply --format json` emit the same top-level shape:

| Field | What it holds |
|---|---|
| `version` | The hermex version that produced the report. |
| `packageName` | The `name` in the root `package.json`, which `overrides` match on. Absent when there is none. |
| `commit` | The git commit the repo was at. Absent when tracked files have uncommitted changes, or when git can't tell. Untracked files don't count. |
| `configHash` | Identifies the config the report was made with. It ignores the `output` and `registry` blocks, and doesn't notice a change inside a plugin's code. |
| `summary` | The same numbers as the terminal Summary: `filesAnalyzed`, `packages` (how many), `externalComponents` (components traced to a package) and `totalUsages` (the sum of `usageCount`). What couldn't be read: `filesFailed`, `lockfileFailed` and `registryLookupsFailed`, which counts every lookup that still failed after its retries, including ones that don't affect the verdict. `registryPackagesNotFound` counts the packages the registry doesn't have (`404`). It never affects the verdict, but if it isn't the number of private packages you expect, check `registry.url` and `registry.authToken`: npm also answers `404` for a private package when the token is missing or wrong. |
| `packages` | Every package the repo owns — see below. Carries version, `declaredIn`, usage counts, `deprecated` (npm's notice, when the registry was consulted) and `releases` — the registry timeline — whenever the registry was consulted. |
| `components` | Every component found, with its source package, `renderCount` and the files using it. The one place component names live. |
| `versus` | Head-to-head comparisons configured under `versus`. |
| `ruleViolations` | **Every rule hit, in one list** — `no-files`, `require-files`, `max-file-size`, `require-packages`, `no-packages`, `no-deprecated-packages`, `require-scripts`, `require-package-fields`, `no-package-fields`, `require-engine-version`, `require-codeowners`, `no-outdated-packages`. Filter on `ruleId`. |
| `pendingUpgrades` | `no-outdated-packages` upgrades coming due, with `daysRemaining`. Never part of the verdict. |
| `failedRegistryLookups` | The names of the packages whose registry lookup failed, as many as `summary.registryLookupsFailed` counts. `no-outdated-packages` and `no-deprecated-packages` couldn't check them, so a package listed here with no violation is not checked, rather than fixed. |
| `compliance` | The canonical verdict — see above. |

`ruleViolations` is the single source of truth for rule hits. Entries share a common shape (`ruleId`, `severity`, `patterns`, `message?`, `matchedFiles`) and add per-type fields where they apply: `packageName` for `no-packages`, `packageName`/`deprecated` for `no-deprecated-packages`, `fieldPath`/`actualValue` for the package-field rules, `maxSizeBytes`/`oversizeFiles` for `max-file-size`, `installedRange`/`requiredRange` for `require-engine-version`, `measuredVersion`/`overdueTier`/`scope` for `no-outdated-packages`.

#### How the format is versioned

The JSON follows hermex's own version, the one in its `version` field. There is no separate schema version.

- **During 3.x**, fields are only added. Ignore any field you don't recognize, and a 3.x upgrade won't break your parser.
- **Renaming or removing a field** needs a new major version, 4.0.

This starts with the stable 3.0.0. Fields can still change between the 3.0.0 betas.

#### Facts vs. verdict

`packages[].releases` and `ruleViolations[]` answer two different questions, and the split is strict.

**`packages[].releases` is facts — and only facts.** What the registry published, measured against what is installed:

```jsonc
"releases": {
  "resolved": [
    {
      "version": "18.3.1",
      "isRoot": true,
      "tiers": {
        "major": {
          "count": 2,
          "oldest": { "version": "19.0.0", "releasedDaysAgo": 400 },
          "newest": { "version": "19.1.0", "releasedDaysAgo": 10 }
        }
      }
    },
    { "version": "17.0.2", "isRoot": false, "tiers": { /* … */ } }
  ],
  "latestVersion": "19.1.0",
  "latestReleasedDaysAgo": 10
}
```

`tiers` groups everything published after a copy by its semver bump relative to that copy (`patch`, `minor`, `major`; a tier with nothing newer is absent). `oldest` is what a release-age threshold is measured against, `newest` is what upgrading within the tier moves you to. That is enough to re-apply any thresholds yourself. For every individual release, set `output.releases: 'full'`: each copy then also carries `newer`, the full list oldest first, each entry with `version`, `releasedDaysAgo`, `semverBump` and `isLatest` when it is the `latest` tag. It is off by default because on a repo with many outdated packages it is most of the payload.

Every resolved copy is listed, direct and nested alike, flagged but unranked. `isRoot` is true for each version the root or a workspace package depends on directly. **This object does not depend on your config.** Two repos with the same lockfile get the same `releases` whatever their thresholds, severities or scope say, because none of those are inputs to producing it. The one way config affects it: it is absent entirely when no registry-backed rule ran, since nothing fetched it.

**`ruleViolations[]` is the verdict**, and the only place policy has been applied:

```jsonc
{
  "ruleId": "no-outdated-packages",
  "severity": "error",
  "packageName": "moment",
  "measuredVersion": "2.29.4",
  "overdueTier": "minor",
  "daysOverdue": 946,
  "target": { "version": "2.30.1", "semverBump": "minor", "releasedDaysAgo": 600 },
  "scope": "root"
}
```

`measuredVersion` is the copy the verdict was measured against — the direct one under `scope: 'root'` (the worst one if workspaces differ), the worst offending one under `'tree'`. `overdueTier` is `'minor'` or `'major'`; a breached *patch* tier reports `'minor'`, since the tier names how far the upgrade moves you and patch and minor are the same answer to "is this breaking". `daysOverdue` is how far past its threshold the governing tier is. `target` is the version to upgrade to under the entry's `target` strategy; adopting it always makes the package compliant.

**`pendingUpgrades[]` is the countdown**: the "due in N days" the Packages table prints, for packages with nothing overdue yet. One entry per package, soonest first, taken from the entry that governs it, overrides included:

```jsonc
{
  "packageName": "@acme/ui",
  "severity": "error",
  "measuredVersion": "1.0.0",
  "version": "1.1.0",
  "semverBump": "minor",
  "thresholdDays": 60,
  "daysRemaining": 20
}
```

`daysRemaining` is `0` on the due date itself, which the table prints as "due today"; the package is overdue from the day after. `severity` is what the package will be reported at once it is overdue, `thresholdDays` is the governing entry's threshold for that tier, and `version` is the tier's newest release. An overdue package is in `ruleViolations` instead, and an entry at `severity: 'off'` gets neither. Pending upgrades never count toward `compliance`.

So "does this package fail `comply`?" is whether a violation exists for it. A package with newer releases and no violation is either compliant under your thresholds, or governed by an entry at `severity: 'off'` — and if you need to tell those apart, apply your own thresholds to `releases`, which is exactly what hermex does.

Deriving anything else from `releases` is deliberate: hermex does not cache its own answer there. That is what keeps the payload a description of your repo rather than a description of your config.

#### Trimming the JSON with `output.*`

The [output section toggles](#output-control) apply to `--format json` exactly as they do to the human printers. A section switched off is **omitted from the payload**, not emitted as an empty array — the point is a smaller file, and on a large repo `components[]` and `packages[]` are the bulk of it:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  output: {
    format: 'json',
    components: false, // no `components` key at all
    packages: false, // no `packages` key at all
  },
} satisfies HermexConfigInput;
```

| Config | Effect on the JSON |
|---|---|
| `output.packages: false` | omits `packages` |
| `output.components: false` | omits `components` |
| `output.versus: false` | omits `versus` |
| `output.releases: 'full'` | adds `newer[]`, every newer release, to each `packages[].releases.resolved[]` (JSON only; default `'summary'`) |
| `output.rules`, `output.summary` | **no effect** — see below |

`version`, `packageName`, `commit`, `configHash`, the `summary` counters, `ruleViolations` and `compliance` are always emitted. They are the machine-readable verdict, and `comply` prints rules in human mode regardless of `output.rules`, so gating them here would make the JSON lossier than the terminal output it mirrors — a silent way to blind CI. `output.summary` only hides the terminal Summary; the JSON `summary` has the same numbers and is always there.

Because a disabled section is absent rather than empty, narrow before reading it — `result.components ?? []` — and note that `TypeScript`'s `HermexScanResult` marks exactly these fields optional.

#### What `packages[]` contains

Every package the repo **owns**: declared in the root or a workspace `package.json` (any dependency bucket), recorded as a direct dependency by the lockfile, or imported by scanned source. Purely transitive dependencies are excluded — they arrive through another package, so this stays your own dependency surface rather than the whole lockfile.

```jsonc
{
  "packageName": "moment",
  "version": "2.29.4",           // null when declared but not installed
  "declaredIn": ["devDependencies"],  // empty for a phantom/lockfile-only dep
  "importingFileCount": 3,            // scanned files that import it, not counting type-only imports
  "usageCount": 4,                    // renderCount + callCount + otherCount
  "renderCount": 0,                   // <Button />, <Ds.Button />
  "callCount": 3,                     // moment(), useQuery(), new Client(), css`…`
  "otherCount": 1,                    // extends Base, styled(Button), Enum.Red, import()
  "componentCount": 0,
  "percentage": 12.5,                 // share of all packages' usageCount
  "hasVersionConflict": false,
  "allVersions": ["2.29.4"]
  // "directVersions": [...]        // only when workspace packages depend on different versions
}
```

**What counts as a use.** Every place an imported name appears in the code, apart from the import itself. Each one is a render, a call, or another use, and the three add up to `usageCount`:

| Field | Counts |
| --- | --- |
| `renderCount` | `<Button />`, `<Ds.Button />` — every render, not one per file |
| `callCount` | `get()`, `useQuery()`, `_.get()`, `new Client()`, `` css`…` ``, `@Decorator()` |
| `otherCount` | everything else: `extends Base`, `styled(Button)`, `onClick={fn}`, `Enum.Red`, `export { X }`; also `import('pkg')`, `require('pkg')` and `export … from 'pkg'`, one each |

Unused imports, types and side-effect imports (`import 'pkg/styles.css'`) count 0. A local variable that shares an import's name isn't counted as the import. hermex doesn't follow a value into a new name: after `const Fancy = styled(Button)`, ten `<Fancy />` are still one use of `Button`.

A package can be a real dependency with `usageCount: 0` (a CLI, a CSS package), so use the *presence of a row* to answer "does this repo depend on X?".

Before v3, `usageCount` counted components once per file, and `packages[]` held only packages with component usage, which made it empty for any project without JSX and silently omitted every function-only dependency.

Component **names** are not on these rows — they live in `components[]`, keyed by `source`. To list one package's components: `components.filter(c => c.source === pkg.packageName)`.

### Reusing a scan when the commit hasn't changed

A package can become overdue or deprecated without a commit, so a repo needs checking again even when its code is the same. `--from` does that from a saved report, with no clone:

```bash
hermex scan --format json > scan.json   # in the repo, once per commit
hermex comply --from scan.json          # anywhere, as often as you like
```

It works on `scan` and `comply`, with every other option, and gives the result a full run would give now:

| Checked again | Kept from the saved report |
|---|---|
| `no-outdated-packages`, `no-deprecated-packages`, release data, pending upgrades, the verdict | Every other rule, plugin findings, packages and their usage, components, versus, and what the scan couldn't read |

`commit` still names the commit that was scanned. Plugins don't run, so a plugin that reads something outside the repo shows its old findings until the next scan.

hermex refuses a saved report, and `comply` exits `2`, when it can't stand in for a new scan:

- It was made by another version of hermex.
- It was made with a different config. The `output` and `registry` blocks may differ. A change inside a plugin's code isn't noticed.
- It was made with `output.packages: false`, or without a section this run would show.

hermex doesn't check that the report is from the commit you mean, because there may be no repo to compare with. Keep the commit in the file name. For example, to check many repos every night and clone only the ones that changed:

```bash
config=$PWD/hermex.config.ts
key=$(cat "$config" <(hermex --version) | sha256sum | cut -c1-12)
mkdir -p scans reports

while read -r repo; do
  sha=$(git ls-remote "https://github.com/acme/$repo" HEAD | cut -f1)
  scan=$PWD/scans/$repo-$sha-$key.json
  if [ ! -f "$scan" ]; then
    git clone --depth 1 "https://github.com/acme/$repo" work
    (cd work && hermex scan --config "$config" --format json > scan.tmp) && mv work/scan.tmp "$scan"
    rm -rf work
  fi
  hermex comply --config "$config" --from "$scan" --format json > "reports/$repo.json"
done < repos.txt
```

Keep `~/.hermex` between runs too, so packages the repos share are downloaded once. With a registry token, use the same token for every repo: [what one token fetched is never used for another](../README.md#registry-cache).

### CI Job Summary / PR Comment

`--summary-file <path>` writes a concise, ANSI-free markdown summary (title, verdict, rules, flagged packages) to `<path>`, suitable for posting as a GitHub Actions job summary or a PR comment — the same file can be reused verbatim for both surfaces, no need to generate it twice. The verdict comes first, since a reader of a comment can't see the exit code:

```bash
hermex comply --summary-file summary.md
hermex comply --summary-file summary.md --summary-title "Custom Heading"  # default: "Hermex Compliance Report"
```

If you embed the file under your own heading and pass/fail badge, drop hermex's:

```bash
hermex comply --summary-file summary.md --no-summary-title --no-summary-verdict
```

| Flag | Removes | Keeps |
|---|---|---|
| `--no-summary-title` | the `# Hermex Compliance Report` heading | everything else |
| `--no-summary-verdict` | the `🟢 Compliant` / `🟡 Could not verify` / `🔴 Not compliant` heading | the `N mandatory violations found` count, the list of what couldn't be read, the Rules and Packages tables |

With both flags, a compliant run writes an empty file. An empty `--summary-title ""` is rejected; use `--no-summary-title` instead.

Because `hermex comply` exits non-zero on violations, and GitHub Actions `run:` steps default to `bash -eo pipefail` (errexit is already on), a step that's expected to sometimes fail will otherwise kill the job before later steps (like posting the comment) can run. Rather than wrapping the command in `set +e` / `set -e` and manually capturing `exit_code=$?`, use `continue-on-error` and read the step's `outcome` later:

```yaml
- name: Run comply
  id: comply
  run: hermex comply --summary-file summary.md
  continue-on-error: true

- name: Post/update PR comment
  run: cat summary.md >> "$GITHUB_STEP_SUMMARY" # and/or post via your comment action of choice

- name: Fail the job if not compliant or not verified
  if: steps.comply.outcome == 'failure'
  run: exit 1
```

`steps.comply.outcome` is readable in any step that follows, so the pass/fail signal from the exit code is preserved without any manual exit-code plumbing.

## Output Control

All output sections are toggled in config, not via CLI flags:

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  output: {
    summary: 'log', // 'log' | false
    packages: 'table', // 'table' | 'chart' | false
    components: 'table', // 'table' | 'chart' | false
    versus: true, // show versus section
    rules: true, // show compliance section
    releases: 'summary', // JSON only: 'summary' | 'full' (every newer release)
  },
} satisfies HermexConfigInput;
```

These are not human-format-only: `packages`, `components` and `versus` also drop the matching field from `--format json` — see [Trimming the JSON with `output.*`](#trimming-the-json-with-output).

## Full Example

```ts
import type { HermexConfigInput } from 'hermex';

export default {
  includes: ['src/**/*.{tsx,jsx,ts,js}'],
  excludes: ['**/node_modules/**', '**/dist/**', '**/*.test.*'],

  packages: {
    ignore: [],
  },

  versus: [
    { name: 'UI Library', packages: ['@mui/material', '@chakra-ui/react'] },
  ],

  rules: {
    'no-files': [
      { severity: 'error', patterns: ['jest.config.*'], message: 'Use vitest' },
    ],
    'require-files': [{ severity: 'error', patterns: ['.nvmrc'] }],
    'max-file-size': [
      { severity: 'error', patterns: ['**/*.svg'], maxSize: '200kb' },
    ],
    'no-packages': [
      { severity: 'warn', patterns: ['moment'], message: 'Use date-fns' },
    ],
    'require-scripts': [{ severity: 'error', patterns: ['build', 'test'] }],
    'require-engine-version': { severity: 'error', range: '>=20' },
    'no-outdated-packages': [{ severity: 'error', patterns: ['@my-org/*'] }],
  },

  output: {
    summary: 'log',
    packages: 'table',
    components: 'table',
    versus: true,
    rules: true,
  },
} satisfies HermexConfigInput;
```
