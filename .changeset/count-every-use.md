---
"hermex": major
---

`usageCount` counts every use of a package, not only JSX (#193).

A use is any place an imported name appears in the code. `usageCount` is now the sum of three new fields, on `packages[]` and on `versus[].entries[]` and their `members[]`:

- `renderCount`: `<Button />` and `<Ds.Button />`.
- `callCount`: `get()`, `useQuery()`, `new Client()`, tagged templates and decorators.
- `otherCount`: everything else, such as `extends Base`, `styled(Button)`, `Enum.Red`, `import('pkg')` or `require('pkg')`.

Unused imports, types and side-effect imports count 0.

What changes in existing output:

- `usageCount` and `percentage` change, and packages used only as functions no longer read 0.
- `<Ds.Button />` from a namespace import is reported as `Button` from its package, not as `Ds.Button` from `unknown`. `<Menu.Item />` and JSX in class methods are counted too.
- `importingFileCount` includes files that only `require()` or re-export the package.
- A package that is called but neither declared nor a direct dependency now has a `packages[]` row, so `no-packages` can flag it.
- Versus prints calls and other uses beside renders: `(3 files, 3 calls, 1 other use)`.
