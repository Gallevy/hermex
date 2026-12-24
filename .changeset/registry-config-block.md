---
"hermex": major
---

The `releaseAge` config block is now `registry`, and `releaseAge.registry` is now `registry.url` (#236). The block only holds connection settings, and `no-deprecated-packages` uses them too. `authToken`, `cacheTtlMs` and `cacheDisabled` keep their names. A config that still has `releaseAge` is rejected as an unrecognized key.

```ts
// 2.x
releaseAge: { registry: 'https://npm.example.com', authToken: process.env.NPM_TOKEN }

// 3.x
registry: { url: 'https://npm.example.com', authToken: process.env.NPM_TOKEN }
```

The exported `ReleaseAgeConfig` type is now `RegistryConfig`.
