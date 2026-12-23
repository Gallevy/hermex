---
"hermex": major
---

`comply` no longer passes when it couldn't read part of the repo (#129). A run that finds no mandatory violation now ends as "Could not verify" and exits `2` instead of `0` when:

- a file matched by `includes` doesn't parse. Fix it, or add it to `excludes`.
- the lockfile doesn't parse.
- a registry lookup fails for a package governed by an `error` entry of `no-outdated-packages` or `no-deprecated-packages`. A package the registry doesn't have (`404`) doesn't count.

A run that does find a mandatory violation still exits `1`.

In the JSON, `compliance.status` can now be `incomplete`, with `compliant: false`. `summary` gains `filesFailed`, `lockfileFailed` and `registryLookupsFailed`.

Yarn 2+ lockfiles were never parsed, so `comply` now exits `2` on those repos when it finds no mandatory violation. The lockfile line no longer lists `v2+` as supported.
