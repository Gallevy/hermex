---
"hermex": patch
---

Upgrade `oxc-parser` to 0.164.0 and `glob` to 15.0.10. The new parser rejects more invalid TypeScript, such as a trailing comma in a type argument list, so a file with such code can now be reported as a parse error.
