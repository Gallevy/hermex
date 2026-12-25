---
"hermex": minor
---

The JSON `summary` gains `registryPackagesNotFound`: how many packages the registry answered `404` for (#276). npm also answers `404` for a private package when the token is missing or wrong, so a higher number than expected means `no-outdated-packages` and `no-deprecated-packages` checked less than you think. It doesn't change the `comply` verdict.
