---
"hermex": patch
---

A registry lookup that times out, or fails with a network error, `429` or `5xx`, is now tried up to two more times, after 1 and 3 seconds. Before, one failed request dropped the package from that run's results, so an overdue package could disappear from one report and be back in the next (#330). `registryLookupsFailed` counts only the lookups that fail every time. When the whole registry is down, hermex stops retrying early.
