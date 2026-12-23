---
"hermex": patch
---

`no-outdated-packages` always recommends a version that makes the package compliant (#228). When every newer release was past its threshold, the Minimum target could name one that would still fail the next `comply` run, or name the right one with `targetClearsBreach: false`.

With `1.0.0` installed, a 200-day-old `1.5.0` and a 90-day-old `2.0.0`, the target is now `2.0.0` instead of `1.5.0`. Targets that already cleared the breach don't change, and `target: 'latest-patch'` now applies here too.
