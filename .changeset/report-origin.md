---
"hermex": minor
---

The JSON report says which repo, commit and config it describes (#325): `packageName` (the `name` in `package.json`), `commit` (absent when there are uncommitted changes) and `configHash`. An entry in `packages[]` also has `directVersions` when workspace packages depend on different versions of it.
