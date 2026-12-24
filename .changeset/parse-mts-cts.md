---
"hermex": patch
---

`.mts` and `.cts` files are parsed as TypeScript. Adding them to `includes` used to parse them as JavaScript, so any type annotation was reported as a parse error.

The default `includes` doesn't change, so these files are still only analyzed when your config asks for them.
