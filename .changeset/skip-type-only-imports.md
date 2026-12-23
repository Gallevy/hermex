---
"hermex": major
---

A file that imports only types from a package no longer counts as importing it (#235). This covers `import type { Props } from 'pkg'` and `import { type Props } from 'pkg'`. A file that also imports a value from the package still counts.

`importingFileCount` and the versus file counts and percentages can go down in existing output.
