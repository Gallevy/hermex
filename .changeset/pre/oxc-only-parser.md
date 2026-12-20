---
'hermex': major
---

hermex now parses with [oxc-parser](https://oxc.rs/) only, and `@swc/core` and `@swc/types` are no longer dependencies. A linux-x64 install drops from about 33 MB to about 23 MB, below 2.11's ([#218](https://github.com/Gallevy/hermex/issues/218)).

Scans are also faster. Normalizing oxc's AST walked every call argument, array element and object property twice, so its cost doubled at each nesting level; each subtree is now walked once, and oxc hands the AST over by raw transfer instead of JSON where the platform supports it. On supabase (9,264 files), `hermex scan` takes 7.8 s, against 9.8 s with swc and 31 s with `parser: 'oxc-experimental'` in 3.0.0-beta.1. The report is byte-for-byte the same as swc's.

The `parser` config option is deprecated. Every value is ignored with a warning, and a later release will reject the key, so remove it from `hermex.config.ts`. `ParserName` is no longer exported.

A file that fails to parse now reports oxc's error, with a code frame that names the line and column (`[src/Broken.tsx:1:25]`), instead of swc's.
