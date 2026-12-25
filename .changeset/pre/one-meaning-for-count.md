---
"hermex": major
---

`count` in the JSON is replaced by names that say what is counted ([#236](https://github.com/Gallevy/hermex/issues/236)). Plugins see the same names.

- `components[].count` is now `renderCount`.
- `versus[].entries[].count` is now `importingFileCount`, and `versus[].totalCount` is now `totalImportingFileCount`. In 2.x they counted component usage, so a script that reads them needs to choose: `importingFileCount` for files, or `usageCount` for uses.
