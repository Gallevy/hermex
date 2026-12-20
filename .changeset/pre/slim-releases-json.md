---
"hermex": minor
---

Slim `packages[].releases` in the JSON report, which made release-age output 5x to 12x larger than 2.x (#216). Each resolved copy now carries `tiers`: for `patch`, `minor` and `major`, the `count` of newer releases and the `oldest` and `newest` (`version`, `releasedDaysAgo`). That is enough to re-apply any thresholds.

**Removed by default:** `packages[].releases.resolved[].newer[]`. Set `output.releases: 'full'` to get it back, alongside `tiers`.

**Added:** `no-outdated-packages` violations carry `target` (the version to upgrade to, per the entry's `target` strategy) and `targetClearsBreach`, so the recommendation no longer has to be derived from the full release list.
