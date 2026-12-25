---
'hermex': patch
---

Analysis walks each file with oxc's own generated visitor instead of a hand-written one, which makes that walk about a third faster on a 9,000-file repo. Output is identical.
