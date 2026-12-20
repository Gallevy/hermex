# Plan 047: Extract a shared cli-table3 factory for the report tables

> **Executor instructions**: Follow the steps in order and run each
> verification. If a STOP condition occurs, stop and report.
>
> **Drift check (run first)**: `grep -rn "new Table(" src/` must list exactly
> the five sites under "Current state". If not, treat it as a STOP condition.

## Status

- **Priority**: P3 · **Effort**: S · **Risk**: LOW · **Category**: tech-debt
- **First written**: 2026-07-25 in PR #53. **Re-verified**: 2026-12-20 against
  `e0c26bd` (the fifth site, `print-rules.ts`, was added since).

## Why this matters

Five printers build a `cli-table3` table with the same
`style: { head: ['cyan'], border: ['gray'] }` literal. Only `head` differs. A
change to the table look has to be made in five places. One factory removes
the duplication with byte-identical output.

## Current state (`e0c26bd`)

| File | Line | `head` |
|---|---|---|
| `src/utils/print-summary.ts` | 13 | `['Metric', 'Count']` |
| `src/utils/print-components.ts` | 36 | `['Component', 'Package', 'Count']` |
| `src/utils/print-patterns.ts` | 31 | `['Pattern', 'Count']` |
| `src/utils/print-packages.ts` | 343 | `head`, built at 340–341 (`Flags` appended only when a row has flags) |
| `src/utils/print-rules.ts` | 281 | `['Rule', 'Description']` (style written on one line) |

All five import `Table from 'cli-table3'`. `tests/utils/print-utils.test.ts`
and the e2e suite render all five tables.

## Scope

- **Create** `src/utils/print-table.ts` exporting
  `createReportTable(head: string[]): Table`.
- **Change** the five files above to call it, and drop their `cli-table3`
  import.
- **Don't** change any `head` value, column order, the conditional `Flags`
  column, row building, or the style itself.

## Steps

1. Create the factory:

   ```ts
   import Table from 'cli-table3';

   /** A report table in hermex's standard style: cyan header, gray borders. */
   export function createReportTable(head: string[]): Table {
     return new Table({ head, style: { head: ['cyan'], border: ['gray'] } });
   }
   ```

   Verify: `pnpm run typecheck` exits 0.
2. Replace each `new Table({...})` with `createReportTable(<head>)`. Verify:
   `grep -rn "new Table(" src/` lists only `print-table.ts`.
3. Run `bash scripts/check.sh` and `pnpm run test:output`. Every gate passes
   and the output review shows 0 changed cases.

## STOP conditions

- A drift-check mismatch.
- The `: Table` return type fails to type-check. Don't fall back to `any`.
- Any print, e2e or output-review difference: the factory is not equivalent.
  Don't edit the tests.
