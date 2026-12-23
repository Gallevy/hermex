---
"hermex": patch
---

Plugins receive `ctx.inventory.violations` sorted by severity (errors, then warnings, then info), the same order as the Rules table and the JSON (#166). Before, it was in the order the findings were detected.
