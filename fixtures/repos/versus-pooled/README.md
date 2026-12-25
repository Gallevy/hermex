# `repos/versus-pooled/`

A design-system migration away from a **family** of packages —
`@acme/ui`, `@acme/core`, `@acme/icons` — to one replacement, `@new/ds`.

## What it proves

A `versus` side can pool several packages (#206), either as an array of
names or as a glob, and the two forms agree:

| Group | Old side | Expected |
| --- | --- | --- |
| Design system (array) | `['@acme/ui', '@acme/core', '@acme/icons']` | 2 files, 4 renders, 1 call |
| Design system (glob) | `'@acme/*'` | 2 files, 4 renders, 1 call |
| Design system (glob, icons excluded) | `['@acme/*', '!@acme/icons']` | 2 files, 3 renders, 1 call |
| Design system (named sides) | `{ name: 'Old UI', packages: ['@acme/*', '!@acme/icons'] }` | same as above, labelled `Old UI` |

`src/legacy-page.tsx` imports both `@acme/ui` and `@acme/core`. It counts
**once** for the pooled side: summing the per-package counts would report
3 files and tilt the split toward the old family.

The last group names both sides (#274). The terminal shows the name, and JSON
carries it as `entries[].name` beside an unchanged `packageName`. `New UI` is
one package, and still gets a row so the package behind the name is visible.

Every pooled side prints one row per matched package under its bar (and
`members[]` in JSON), so the split inside the old family is visible too:
`@acme/ui` 2 files, `@acme/core` 1, `@acme/icons` 1 — 4 between them
against the side's 2, because the two legacy files each import two members.

## Cases that use it

| Case | Command | Expects |
| --- | --- | --- |
| `versus-pooled` | `hermex scan` | exit 0 |
| `versus-pooled-json` | `hermex scan --format json` | exit 0 |

## Layout

```
hermex.config.ts         four versus groups, other sections off
package.json             the @acme family, @new/ds, react
pnpm-lock.yaml           resolves every dependency
src/legacy-page.tsx      @acme/ui + @acme/core in one file
src/legacy-settings.tsx  @acme/ui + @acme/icons
src/new-page.tsx         @new/ds
src/new-settings.tsx     @new/ds
```
