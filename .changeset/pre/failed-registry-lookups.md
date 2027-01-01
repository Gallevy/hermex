---
"hermex": minor
---

The JSON output has a new top-level `failedRegistryLookups`: the names of the packages whose registry lookup failed, which `summary.registryLookupsFailed` only counts. A script that compares two reports can now tell a package that was fixed from one that wasn't checked (#330).
