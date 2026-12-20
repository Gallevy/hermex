---
'hermex': patch
---

Scans are about 2.8x faster and use a third less memory. The analyzers now read oxc's AST directly, instead of reading a copy of it converted to swc's node shape first. On supabase (9,264 files), `hermex scan` goes from 6.5 s to 2.3 s and peak memory from 836 MB to 547 MB, with byte-identical output ([#220](https://github.com/Gallevy/hermex/issues/220)).
