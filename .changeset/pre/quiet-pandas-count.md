---
"hermex": minor
---

Score `versus` on files that import a package, not on JSX renders.

`versus` is sold as migration tracking, but it scored each package with `usageCount` — which measured only JSX component rendering. Every migration people actually track this way is function-only (`moment` → `date-fns`, `lodash` → `es-toolkit`, `redux` → `zustand`), and on that axis both sides read 0, so a migration 80% finished rendered identically to one never started and the section fell through to "No usage detected for any package in this group". Component-library pairs worked, which is exactly what the fixtures covered.

Each entry's `count` — the number the percentages are computed from — is now how many scanned files import the package. Files rather than bound symbols, so consolidating `import { format, parse, addDays }` down to one helper does not read as migration progress, and one unit for every group, so the two sides of a comparison are always commensurable: a group with a component library on one side and a hook library on the other would otherwise be measured one way on the left and another on the right.

A file that only calls `require()` or re-exports the package counts too. A file that imports only its types doesn't (#235).

The same count is on every `packages[]` row as the new `importingFileCount`, beside `usageCount`. The two answer different questions: files are how much of a migration is done, uses are how much editing is left.

A `versus` group can also name a package the repo does not have — misspelled, under `packages.ignore`, or never installed. That now reports `not found in this repo` (`present: false` in JSON) instead of a confident 0%, because "nobody has migrated yet" and "hermex cannot see this package" call for opposite reactions from a reader.

Closes #174.
