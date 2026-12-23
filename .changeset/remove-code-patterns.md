---
"hermex": major
---

The "Code Patterns" and "Details" sections are gone, with the numbers behind them. They counted code styles across the whole repo without saying which package they belong to; `usageCount` and its split answer that per package.

Removed:

- `summary.patternCounts` and `summary.totalUsagePatterns` from `--format json`, and from the `HermexScanResult` type.
- `totalUsagePatterns` from the `inventory.summary` a plugin receives.
- The `PatternCount` type export.
- The `output.patterns` and `output.details` settings. A config that still sets them keeps working for now: they are ignored with a warning. In a TypeScript config they are a type error, so delete them.
