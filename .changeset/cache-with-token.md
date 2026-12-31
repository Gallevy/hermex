---
"hermex": minor
---

The registry cache also works when a registry token is set, with `registry.authToken` or `HERMEX_REGISTRY_AUTH_TOKEN`. Before, every run with a token downloaded everything again. Entries are kept apart by registry and token, only your user can read the ones fetched with a token, and the token is never written to disk. Set `registry.cacheDisabled: true` to store nothing.
