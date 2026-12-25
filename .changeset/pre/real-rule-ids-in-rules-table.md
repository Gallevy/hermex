---
"hermex": patch
---

The Rules table and the `--summary-file` report print the full rule id for package-field rules. Both `require-package-fields` and `no-package-fields` used to show under one shared label, so a row didn't say which rule failed. The JSON output doesn't change.
