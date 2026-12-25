---
"hermex": major
---

The JSON `summary` shows the same numbers as the terminal Summary ([#236](https://github.com/Gallevy/hermex/issues/236)).

- Added `packages`, `externalComponents` and `totalUsages`.
- Removed `totalImports`, which has no replacement.
- Removed `totalComponents`. Use `externalComponents`, which leaves out components that hermex couldn't trace to a package. For the old number, count the entries in `components`.
