---
"hermex": minor
---

`usageCount` counts every render of a component, as documented, instead of once per component per file (#234).

Three `<Button />` in one file now count as 3, not 1. `usageCount`, `components[].count` and versus `renderCount` go up, and `percentage` shifts to match. `summary.patternCounts` is unchanged.
