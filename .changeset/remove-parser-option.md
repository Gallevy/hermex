---
"hermex": major
---

Removed the deprecated `parser` config option. It only existed in the 3.0.0 betas, and hermex always parses with oxc-parser. A config that still sets it now fails to load with an unrecognized key error, so delete the line.
