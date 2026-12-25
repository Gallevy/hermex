---
"hermex": minor
---

`versus` sides can pool several packages (#206). Each item of a group's `packages` is one side: an exact name, a micromatch glob (`'@acme/*'`), or an array of names/globs pooled together (`[['@acme/ui', '@acme/core'], '@new/ds']`, negations allowed). A pooled side counts the distinct files importing any of its packages, so a file importing two of them counts once, and shows a per-package breakdown under its bar; in JSON that breakdown is `versus[].entries[].members[]` (`packageName`, `importingFileCount`, `renderCount`). Sides that are one exact name are unchanged, in both formats.
