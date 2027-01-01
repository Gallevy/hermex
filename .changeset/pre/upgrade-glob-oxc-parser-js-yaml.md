---
"hermex": patch
---

Upgrade `glob` to 15.0.20, `oxc-parser` to 0.165.1 and `js-yaml` to 5.6.2. The `glob` upgrade clears four security advisories in `glob` and its dependencies. The new parser rejects parameter decorators on TypeScript overload signatures, so a file with such code can now be reported as a parse error.
