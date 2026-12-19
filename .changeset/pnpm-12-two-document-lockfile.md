---
"hermex": patch
---

pnpm 12 lockfiles with `packageManager` pinned now parse. pnpm 12 writes those as two YAML documents (a boot document that locks pnpm itself, then the project lockfile), and hermex read them with a single-document parser, so it warned `Could not parse pnpm-lock.yaml` and reported no resolved versions for the whole project. hermex now reads the project lockfile, which pnpm always writes last, and ignores the boot document, so pnpm's own binaries never show up as dependencies (#142).
