---
"hermex": minor
---

`scan` and `comply` now print their report when no files match `includes` (#272). Before, they stopped early and `--format json` printed nothing.

`comply` still checks the rules that don't need source files, such as `no-packages`. It exits `1` if one of them finds a mandatory violation, and otherwise ends as "Could not verify" and exits `2`. `scan` still exits `0`.
