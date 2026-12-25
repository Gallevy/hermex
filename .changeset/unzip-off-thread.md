---
'hermex': patch
---

Runs that download from the npm registry are faster, because hermex now unzips the package data outside the main thread. On a repo with 100 lookups, a first run goes from 2.6 s to 1.7 s.
