---
"hermex": minor
---

The JSON report says which repo and config it describes and when it was measured (#325): `name` (from `package.json`), `scannedAt`, `registryCheckedAt` (when a rule needed the registry) and `configHash`. An entry in `packages[]` also has `directVersions` when workspace packages depend on different versions of it.
