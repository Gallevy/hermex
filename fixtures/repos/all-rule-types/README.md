# `repos/all-rule-types/`

A repo engineered so **every one of the thirteen rule types fires at once**, at
three different severities.

## What it proves

The primary fixture repo only ever trips three of the thirteen. Without this
repo the rules table has never been reviewed with a `max-file-size` row, an
`require-engine-version` row, a `codeowners` row, or either of the two
package-field shapes in it — so nothing would catch a renderer that
mishandles `fieldPath`, `installedRange`, a rendered byte size, or a long
`matchedFiles` list.

It also covers both halves of the package-field renderer, which are
different shapes: a **missing** field reports the absence, a **forbidden**
field reports the offending value.

## What trips what

| Rule | Severity | Tripped by |
| --- | --- | --- |
| `no-files` | error | `jest.config.js` and `.babelrc` exist |
| `require-files` | error | `.nvmrc` does not exist |
| `max-file-size` | warn | `assets/logo.svg` is 1410 B, over its 1 KB ceiling |
| `no-packages` | error | `moment` is declared |
| `require-packages` | error | `typescript` is not declared |
| `require-usage` | warn | `react` is used fewer than 10 times |
| `require-scripts` | error | no `build`, no `test` — only `lint` |
| `require-package-fields` | warn | `license` is missing |
| `no-package-fields` | warn | `publishConfig.registry` points at an internal registry |
| `require-engine-version` | error | `engines.node` is `>=16`, below the required `>=20` |
| `codeowners` | info | fires **twice** — see below |
| `release-age` | error | `react@18.3.1` is overdue on a major, with `19.1.0` still in-window |
| `no-deprecated-packages` | warn | the registry reports `moment@2.29.4` deprecated |

`release-age` is the only rule that renders no row in the Rules table at
all — its display is the Packages table. `no-deprecated-packages` renders in
both: a Rules row carrying npm's own notice, and a Status badge on the
Packages row. Since `moment` is also forbidden, that row is the one place in
the fixtures where two Status badges appear together at different
severities.

`includes` is scoped to `src/` so `jest.config.js` is found by
`no-files` without also being parsed as source — the same scoping keeps
`assets/logo.svg` out of the parser.

`assets/logo.svg` is one line with no trailing newline on purpose: its byte
count is what the baseline records, so it must not change with a checkout's
line-ending handling.

## The CODEOWNERS trap

`.github/CODEOWNERS` covers two of the three scanned files, and one of those
belongs to a team outside `requiredOwners`:

| File | Owner | Outcome |
| --- | --- | --- |
| `src/owned.tsx` | `@org/platform` | required owner — no violation |
| `src/legacy.tsx` | `@org/legacy` | owned, but by the **wrong** team |
| `src/orphan.tsx` | — | matches nothing, **unowned** |

**[#95](https://github.com/Gallevy/hermex/issues/95) fixed.** The recorded
output used to describe both violations as "have no owner", which was false
for `src/legacy.tsx` — it has an owner, just not a required one. Giving each
atomic codeowners violation its own `reason` (`'unowned'` vs. `'wrong-owner'`)
— needed so `require-codeowners`'s two violation groups have distinct
grouping keys — fixed the wording as a side effect: `src/legacy.tsx` now
reads "have the wrong owner".

## Cases that use it

| Case | Command | Expects |
| --- | --- | --- |
| `comply-all-rule-types` | `hermex comply` | exit 1, every rule type represented — twelve in the Rules table, release-age in the Packages table |
| `comply-all-rule-types-json` | `hermex comply --format json` | exit 1, the machine-readable shape of each rule type |

## Layout

```
.babelrc                 no-files hit
.github/CODEOWNERS       two of three src files covered
assets/logo.svg          1410 B, over the 1 KB max-file-size ceiling
hermex.config.ts         all thirteen rules, three severities
jest.config.js           no-files hit
package.json             engines >=16, no license, publishConfig.registry, moment (forbidden + deprecated)
src/legacy.tsx           owned by the wrong team
src/orphan.tsx           owned by nobody
src/owned.tsx            correctly owned
```
