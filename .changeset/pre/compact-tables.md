---
'hermex': patch
---

The terminal tables no longer draw a line between rows, so more rows fit on a screen and the output is much shorter: `hermex scan` on a repo with 1,323 components prints 170 KB instead of 614 KB. The rows and columns are the same. JSON output and `--summary-file` don't change.
