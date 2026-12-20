---
"hermex": major
---

Release-age enforcement is now a plain glob list of the packages that are mandatory, with no special case for the empty one, and release-age enrichment covers every installed package the repo owns rather than only the ones it renders as JSX components.

**Reporting.** Enrichment previously required `usageCount > 0` or an `enforceOn` match. `usageCount` counts JSX component rendering, which has nothing to do with whether an installed version is stale, so every dependency consumed as functions or hooks was silently exempt from the check: it appeared in `packages[]` with a version and a blank Target cell, beside component-shaped siblings carrying full advisory rows (#171). Every installed package now gets a Target. The cost is one registry request per installed dependency rather than per rendered one.

**Enforcement.** Which packages are mandatory is decided by `rules['no-outdated-packages']` entries (#183). The `releaseAge.enforceOn` key described in an earlier version of this note does not exist in any 3.x release, and the strict config schema rejects it. Every package no entry matches is checked under an implicit `warn` entry, so it is reported but can't fail `comply`.

**Breaking — repos that leave `enforceOn` empty.** In 2.x an empty `enforceOn` made every checked package mandatory. 3.x enforces nothing until an `error` entry names something, so `comply` stops failing on overdue dependencies: a silent loosening, so check this before upgrading. Name the packages that must block:

```ts
rules: {
  'no-outdated-packages': [{ severity: 'error', patterns: ['next', 'react', '@my-org/*'] }],
}
```

Avoid `patterns: ['**']` at `error` as a stand-in for the old default. An `error` entry also pulls every matching transitive package into `packages[]` and looks each one up, and under the default `scope: 'root'` none of them can fail `comply`: on a 100-package app that is about 900 lookups and a 1 MB JSON report for the same verdict (#219). Use `['**']`, not `['*']`, when you do want a catch-all: these are micromatch globs and a single `*` stops at the `/` in a scoped name.

`isReleaseAgeTarget` is removed from the public API; the target set is now every entry in `packages[]` with a non-null `version`.
