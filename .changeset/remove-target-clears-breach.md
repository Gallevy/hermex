---
"hermex": major
---

Removed `targetClearsBreach` from `no-outdated-packages` violations in `--format json`, and from the exported `RuleViolation` type. `target` now always clears the breach (#228), so the field would always be `true`. It only existed in the 3.0.0 betas. If you read it, use `target` directly.
