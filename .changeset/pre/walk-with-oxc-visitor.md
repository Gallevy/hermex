---
'hermex': patch
---

Analysis walks each file with oxc's own generated visitor instead of a hand-written one. That walk takes about a quarter less time on a 9,000-file repo, and the output is identical.
