# `configs/`

Config variants over the **primary fixture repo** (`fixtures/`). Every one
of them except `plugins.config.ts` spreads `../hermex.config.ts` and changes exactly one thing, so the
difference between two outputs is never a difference between two policies.

The files themselves are bare config objects. Why each exists is this
table's job, and `scripts/output-review.ts` prints every case's config
**fully resolved** — spreads applied — next to its output, so a reviewer
never has to reconstruct a policy from `...base`. A case names one of these
with `--config`, which `src/config/loader.ts` resolves relative to the
case's working directory.

| Config | Changes | Expected output | Cases |
| --- | --- | --- | --- |
| [`all-sections.config.ts`](./all-sections.config.ts) | Every `output.*` section switched on explicitly. | Every human renderer at once. | `scan-human-all-sections` |
| [`charts.config.ts`](./charts.config.ts) | `packages` and `components` set to `chart` instead of `table`. | Bar charts. Widths are derived from the largest value per section, so this is what catches scaling and label-alignment regressions. | `scan-human-charts` |
| [`minimal.config.ts`](./minimal.config.ts) | Every section off except `summary`. | Summary only. Switched-off sections must be **absent**, not empty and not rendered anyway ([#63](https://github.com/Gallevy/hermex/issues/63)) — the case's `absent` list enforces it. | `scan-human-minimal`, `scan-json-toggles` |
| [`no-files.config.ts`](./no-files.config.ts) | `includes` that match nothing. | The run carries on with zero files. `scan` exits **0**; `comply` exits **1** if a rule that needs no source file fails, otherwise **2** (could not verify). | `comply-exit-2`, `scan-no-files`, `comply-no-files-json` |
| [`overrides.config.ts`](./overrides.config.ts) | An `overrides[]` entry matching `hermex-fixtures`. | Resolved severities, not authored ones: `no-packages` on `moment` drops error → warn, and `require-files` on `.editorconfig` is off and **gone from the table**, not greyed out. Remaining error rules are untouched on purpose — an override that made the repo compliant would prove the rules vanished. | `comply-overrides` |
| [`parse-errors.config.ts`](./parse-errors.config.ts) | `includes` scoped to `broken/`, every section off. | The parse-error report as the whole output instead of three lines buried above the packages table ([#13](https://github.com/Gallevy/hermex/issues/13)). | `parse-errors` |
| [`plugins.config.ts`](./plugins.config.ts) | The exception: its own small policy over [`repos/compliant/`](../repos/compliant/README.md), with two inline plugins. | One plugin adds findings, the other prints the list it was given. That list and the Rules table must be in the same order: errors, warnings, info ([#166](https://github.com/Gallevy/hermex/issues/166)). | `comply-plugins` |
| [`release-age.config.ts`](./release-age.config.ts) | `no-outdated-packages` entries, pointed at the offline registry. | The flagged-packages table across both severity tiers — see below. | `comply-release-age` |
| [`release-age-unscoped.config.ts`](./release-age-unscoped.config.ts) | The same, with `enforceOn` emptied — the default. | The same packages checked, all advisory. An empty `enforceOn` names no mandatory packages and so enforces none, and release age cannot fail `comply` at all. The only case covering that path. | `comply-release-age-unscoped` |
| [`release-age-latest-patch.config.ts`](./release-age-latest-patch.config.ts) | The release-age config, plus a `react` entry with `target: 'latest-patch'`. | react's Minimum target moves from 19.0.2 (oldest that clears) to 19.0.3 (newest patch on that same 19.0 line), and never to the newer 19.1.0 ([#198](https://github.com/Gallevy/hermex/issues/198)). Every other row matches `comply-release-age`. | `comply-release-age-latest-patch` |
| [`warn-only.config.ts`](./warn-only.config.ts) | The same rules, none at `error`, and `broken/` excluded, since a file that doesn't parse can't end as compliant ([#129](https://github.com/Gallevy/hermex/issues/129)). | Every finding printed, exit **0**, and a verdict that says "compliant" without pretending the repo is clean. That wording is the point of the case. | `comply-human-warn-only` |

## `release-age.config.ts` in detail

Release age is the only part of hermex that reaches the network, so this
config reads `HERMEX_FIXTURE_REGISTRY` — set by `scripts/output-review.ts`,
which serves `../registry/timelines.ts` on localhost — and falls back to the
real registry so the config is still runnable by hand. The cache is disabled
deliberately: a warm `~/.hermex` entry from an earlier run against the real
registry would otherwise decide the output.

`enforceOn` names three packages so that all three are looked up *and* split
across both severity tiers, since a looked-up package that does not match
`enforceOn` is advisory:

| Package | Enforced | Age | Reported as |
| --- | --- | --- | --- |
| `moment` | yes | overdue | mandatory failure |
| `react-dom` | yes | coming due | advisory, "N days remaining" |
| `react` | no | overdue | warning, does not fail `comply` |

`enforceOn` decides severity only — every installed package is looked up
either way ([#171](https://github.com/Gallevy/hermex/issues/171)). Emptying
it enforces nothing rather than everything, which is what
[`release-age-unscoped.config.ts`](./release-age-unscoped.config.ts) covers.
