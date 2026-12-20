---
"hermex": patch
---

The registry disk cache (`~/.hermex/cache/npm`) now keeps only the fields hermex reads from each package document (release times, dist-tags and deprecation notices) instead of the whole document with its README. A 900-package scan's cache shrinks from about 600 MB to about 13 MB, and warm runs parse far less JSON. Existing cache entries are fetched again once after upgrading (#215).
