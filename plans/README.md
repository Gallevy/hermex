# Implementation plans

Step-by-step handoffs for work that is understood but not done yet. Each plan
names its issue, its drift check and its STOP conditions. Read the whole plan
before starting, and update its row here when you finish.

Plans go stale. Before executing one, confirm that its issue is still open and
that its "Current state" still matches the code. When a plan is done or its
premise no longer holds, delete the file and its row. Git history keeps the
record, so this index lists only open work.

Last reconciled **2026-12-20** against `e0c26bd`: every plan below was
re-checked against the code and its issue.

| Plan | What | Issue | Notes |
|---|---|---|---|
| [013](013-fix-line-numbers.md) | Report line numbers, not byte offsets, from the SWC parser | — | Still reproduces: `lineOf` in `src/swc-parser/utils/span.ts` returns `span.start`. |
| [016](016-parsefile-error-handling-tests.md) | Make `parseFile`'s `null` return honest, and record skipped files | — | Still reproduces in both parsers. Undecided between two directions, see below. Run after 013. |
| [022](022-small-cleanups-docs-sync.md) | Small cleanups: dead `reports` field, enricher lookup, yarn version label | — | Step 3 is already done (`config-v2/` is gone). Step 5 conflicts with `src/npm-registry/enricher.ts`, which calls the cache env vars internal, so decide before running it. |
| [034](034-dead-code-and-typecheck-tests.md) | Delete dead exports, retire the docs generator, type-check `tests/` | [#116](https://github.com/Gallevy/hermex/issues/116) | Coordinate with 022. |
| [035](035-coverage-record-and-verdict.md) | Record why each file was skipped; let `comply` fail on degraded coverage | [#129](https://github.com/Gallevy/hermex/issues/129) | Encodes assumptions #129 has not decided. |
| [036](036-authenticated-registry-cache.md) | Cache authenticated registry responses | [#112](https://github.com/Gallevy/hermex/issues/112) | Encodes assumptions. The cache is still off whenever a token is set (`src/npm-registry/cache.ts`). |
| [038](038-props-per-usage-and-values.md) | Record props per JSX usage and their static values | [#103](https://github.com/Gallevy/hermex/issues/103) | Encodes assumptions. Depends on 022. |
| [047](047-shared-cli-table-factory.md) | One factory for the five `cli-table3` report tables | — | From PR #53, refreshed against the current code. |

## Plan 016: two directions

Plan 016 makes `parseFile` return `null` on an I/O error and has the pipeline
record the file as skipped. PR #53 argued the opposite: `readFileSync` already
throws, the pipeline's `try/catch` records the real message (`ENOENT`,
`EACCES`), so the fix is to drop `| null` from the signature and delete the
unreachable `if (report)` check. Both agree the current contract is wrong.
Choose one before executing. The second keeps the more specific error
message.

## Not planned here

- **Map tickets own these, so don't plan them from here:** SARIF and the GitHub
  Action ([#106](https://github.com/Gallevy/hermex/issues/106)), Yarn berry
  ([#121](https://github.com/Gallevy/hermex/issues/121)), the full imported
  axis ([#163](https://github.com/Gallevy/hermex/issues/163)), the config
  schema ([#114](https://github.com/Gallevy/hermex/issues/114)) and the JSON
  contract ([#115](https://github.com/Gallevy/hermex/issues/115)).
- **Settled, don't re-audit:** a dynamic config import and the `--config` path
  are by design, the same as vite and eslint. `js-yaml` v4+ `load()` is safe by
  default. chalk, ora and cli-table3 are runtime dependencies of a CLI.
- The full evidence from the last audit is in
  [`docs/research/improve-audit-2026-08-15.md`](../docs/research/improve-audit-2026-08-15.md).
