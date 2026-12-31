---
"hermex": patch
---

`no-outdated-packages` no longer reports nothing on the exact day an upgrade is due (#324). The Packages table says "due today" and the JSON lists it in `pendingUpgrades[]` with `daysRemaining: 0`. `comply` still passes on that day, and the upgrade is overdue from the day after.
