---
'hermex': patch
---

The npm package now bundles its dependencies, except `oxc-parser` and `@yarnpkg/lockfile`. Installing hermex adds 5 packages instead of 54 and 7.5 MB instead of 18.6 MB to `node_modules`, and `hermex --version` starts about 30% faster. The licenses of the bundled packages are in `dist/THIRD_PARTY_LICENSES.txt`.
