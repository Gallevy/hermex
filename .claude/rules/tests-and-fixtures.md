---
paths:
  - "tests/**"
  - "fixtures/**"
---

# Tests and fixtures

- `fixtures/` is excluded from oxfmt, oxlint and `tsc`. A syntax error in
  `fixtures/cases.ts` only shows up in `pnpm run test:output`.
- `tests/` is type-checked by `pnpm run typecheck`, not by vitest, which strips
  types without checking them. A passing test run doesn't prove the types.
- Unit tests cover logic and edge cases. Output-review cases stay few and cover
  major user-visible behavior. See "Unit test or output review?" in
  `fixtures/README.md`.
