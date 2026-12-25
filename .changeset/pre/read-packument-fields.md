---
'hermex': patch
---

Registry lookups that aren't cached are faster and use less memory: hermex now reads only the fields it needs out of each package document instead of parsing all of it, README and manifests included. A first run over a 100-package repo goes from 3.1 s to 2.5 s, and its peak memory from about 610 MB to about 460 MB.
