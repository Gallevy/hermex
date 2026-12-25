---
'hermex': patch
---

The npm package no longer ships `cli.mjs.map`, which was more than half of it. Node only reads source maps when started with `--enable-source-maps`, so no normal run used the file.
