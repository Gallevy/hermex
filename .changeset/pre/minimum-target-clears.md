---
"hermex": patch
---

`no-outdated-packages` no longer recommends a Minimum target that would itself be overdue once installed. The target was only checked for being inside its window relative to the installed version, so moving `1.0.0` to an in-window `2.4.0` could leave a 48-day-old `2.5.0` (now a minor bump) past the minor threshold, failing the next `comply` run while the table claimed the breach was cleared. Each candidate is now re-assessed as if installed, and the oldest one that actually passes is recommended (#198).
