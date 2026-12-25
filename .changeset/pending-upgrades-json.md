---
"hermex": minor
---

The JSON output has a new top-level `pendingUpgrades[]`: the "due in N days" countdown the Packages table already prints, for packages that aren't overdue yet (#232).

Each entry has `packageName`, `severity`, `measuredVersion`, `version`, `semverBump`, `thresholdDays` and `daysRemaining`, taken from the `no-outdated-packages` entry that governs the package, overrides included. Scripts no longer need to load the config to know which threshold applies. `packages[]` doesn't change, and pending upgrades never count toward `compliance`.
