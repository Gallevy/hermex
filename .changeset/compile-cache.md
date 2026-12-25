---
'hermex': patch
---

hermex starts faster from the second run on: it turns on Node's compile cache, so Node reuses the code it compiled last time. A scan of a small project takes about 0.27 s instead of 0.35 s. The cache is a few MB in the system's temporary directory. Set `NODE_DISABLE_COMPILE_CACHE=1` to turn it off.
