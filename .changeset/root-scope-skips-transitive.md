---
"hermex": minor
---

An `error` entry in `no-outdated-packages` no longer pulls purely transitive packages into `packages[]` under `scope: 'root'`, the default. Those packages can't fail `comply` under that scope, so they only cost a registry lookup each, and `patterns: ['**']` at `error` looked up the whole lockfile: 906 packages instead of 100 on shadcn-ui/taxonomy, for the same verdict. Under `scope: 'tree'`, where a transitive copy can fail, they are still pulled in. Which entry counts is the one that governs the package (last match wins), so a later `warn` or `'off'` entry now also keeps a transitive package out (#219).
