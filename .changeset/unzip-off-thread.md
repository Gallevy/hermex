---
'hermex': patch
---

Runs that download from the npm registry are faster, because hermex now unzips the package data outside the main thread. On a repo with 100 lookups, a first run goes from 2.7 s to 1.6 s and its peak memory from 455 MB to 303 MB.
