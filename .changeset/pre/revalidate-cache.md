---
'hermex': patch
---

When a cached registry entry is older than `registry.cacheTtlMs` (1 hour by default), hermex now asks the registry whether the package changed instead of downloading it again. On a repo with 100 lookups where nothing changed, such a run goes from 2.7 s to 0.95 s, and its peak memory from about 500 MB to 175 MB.
