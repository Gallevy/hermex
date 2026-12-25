---
'hermex': patch
---

Runs with `no-outdated-packages` and a warm registry cache are about 12% faster on a 100-package repo: each published version is now parsed once instead of up to four times.
