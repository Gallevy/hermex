---
"hermex": minor
---

New `require-usage` rule: fail when the packages matching `patterns` are used fewer than `minUsage` times in total (#233).

`require-packages` passes as soon as a package is installed, even if nothing uses it. `require-usage` counts uses as `usageCount` does, so unused, type-only and side-effect imports don't satisfy it. Installation isn't checked, so pair it with `require-packages` to require both.

```ts
'require-usage': [{ severity: 'error', patterns: ['@acme/ds', '@acme/ds-*'], minUsage: 20 }]
```

A failing entry adds one `ruleViolations` entry with `ruleId: 'require-usage'`, `usage` and `minUsage`.
