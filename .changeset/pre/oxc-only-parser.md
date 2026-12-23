---
'hermex': minor
---

hermex now parses with [oxc-parser](https://oxc.rs/), and `@swc/core` and `@swc/types` are no longer dependencies. A linux-x64 install drops from about 33 MB to about 23 MB, below 2.11's ([#218](https://github.com/Gallevy/hermex/issues/218)).

Scans are also faster. On supabase (9,264 files), `hermex scan` takes 7.8 s, against 9.8 s with swc. The report is byte-for-byte the same as swc's.

A file that fails to parse now reports oxc's error, with a code frame that names the line and column (`[src/Broken.tsx:1:25]`), instead of swc's.
