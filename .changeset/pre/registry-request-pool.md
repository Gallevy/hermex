---
"hermex": patch
---

Registry lookups for `no-outdated-packages` and `no-deprecated-packages` now run as a pool of 8 requests in flight instead of fixed batches of 8 that each waited for their slowest request. Looking up 283 packages with an empty cache takes about 2.6 s instead of 3.6 s. Set `registry.concurrency` to lower it for a registry that rate-limits (#217).
