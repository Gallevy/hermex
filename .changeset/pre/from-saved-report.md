---
"hermex": minor
---

`scan` and `comply` can read a saved report instead of the repo: `hermex comply --from scan.json` (#325). `no-outdated-packages` and `no-deprecated-packages` are checked against the registry again and everything else is kept, so an unchanged commit can be checked every day without cloning it. Save the report with `hermex scan --format json`. A report made with another config or another version of hermex is refused.
