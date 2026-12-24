---
"hermex": major
---

Upgrade notes for release-age from 2.x (#219).

**The config moved.** The `releaseAge` policy keys became entries under `rules['no-outdated-packages']` (#183), and the strict config schema rejects the old keys. The connection settings moved to a `registry` block (#236).

| 2.x `releaseAge` | 3.x |
| --- | --- |
| `enabled: true` | any `no-outdated-packages` entry turns the rule on |
| `registry` | `registry.url` |
| `authToken`, `cacheTtlMs`, `cacheDisabled` | the same names under `registry` |
| `thresholds`, `scope` | the same fields on each entry |
| `scopeExceptions: ['x']` | another entry for `x` with the opposite `scope`, listed later (last match wins) |
| `enforceOn: ['@my-org/*']` | `{ severity: 'error', patterns: ['@my-org/*'] }` |
| `enforceOn: []` (everything mandatory) | see below |

Every package that no entry matches gets an implicit `warn` entry with the default thresholds, so it is checked and shown but can't fail `comply`.

**Replacing an empty `enforceOn`.** To keep every package mandatory, write:

```ts
rules: {
  'no-outdated-packages': [{ severity: 'error', patterns: ['**'] }],
},
```

Under the default `scope: 'root'` this looks up the packages the repo owns and nothing more. With `scope: 'tree'` it also pulls in every transitive package in the lockfile and looks each one up, which on shadcn-ui/taxonomy is 906 lookups instead of 100. If only some packages need to block, name those and let the implicit `warn` entry cover the rest.

**What release-age costs now.** 2.x looked up only packages rendered as JSX components. 3.x looks up every package the repo owns (#171), so turning the rule on makes more registry requests. Measured on shadcn-ui/taxonomy (127 files, 100 owned packages), `scan --format json`:

| | Cold cache | Warm cache | JSON |
| --- | --- | --- | --- |
| 2.11.1, `releaseAge` on | 1.3 s, 410 MB | 0.6 s, 290 MB | 75 KB |
| 3.x, any entry under `scope: 'root'` | 3.0 s, 700 MB | 0.5 s, 175 MB | 182 KB |
| 3.x, `['**']` at `error` with `scope: 'tree'` | 6.8 s, 720 MB | 0.9 s, 220 MB | 975 KB |
| 3.x, no registry rule | 0.4 s, 135 MB | | 69 KB |

With neither `no-outdated-packages` nor `no-deprecated-packages` configured, hermex makes no network requests and is as fast as 2.x or faster.
