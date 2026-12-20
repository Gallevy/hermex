---
"hermex": patch
---

Registry lookups for `no-outdated-packages` and `no-deprecated-packages` now run as a pool of 16 requests in flight instead of fixed batches of 8 that each waited for their slowest request. Cold runs on 900 to 1,100 package repos are about 40% faster. Set `releaseAge.concurrency` to lower it for a registry that rate-limits (#217).
