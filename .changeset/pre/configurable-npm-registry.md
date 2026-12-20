---
"hermex": patch
---

`releaseAge.registry` is back: point registry lookups at an npm-compatible mirror (Artifactory, Verdaccio, Nexus, an internal proxy) instead of `registry.npmjs.org`. v3 beta had dropped the field, so v2 configs that set it failed validation, and scans behind a private proxy queried npmjs and silently skipped every private package. The config is TypeScript, so `registry: process.env.NPM_CONFIG_REGISTRY` keeps the npm convention without hermex reading that variable implicitly (#205).
