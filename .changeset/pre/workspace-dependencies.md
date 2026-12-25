---
"hermex": minor
---

In a pnpm, npm or Yarn v1 workspace, a dependency declared by any workspace package now counts as a direct dependency (#271). Before, only the root `package.json` was read, so `comply` passed on an outdated package that `apps/web` declared. Repos with workspaces that pass today can start failing.

- `no-outdated-packages` under the default `scope: 'root'` checks these packages. When workspaces use different versions, each one is checked and the worst is reported.
- `no-packages` catches a forbidden package that a workspace declares but never imports.
- `declaredIn` in the JSON includes the workspaces' `package.json` files, and `rootVersion` falls back to the highest version a workspace declares.
- In a pnpm repo, `optionalDependencies` at the root count as direct too.
- npm workspace folders such as `apps/web` are no longer listed as packages, and packages linked from the repo itself are no longer looked up in the registry.
