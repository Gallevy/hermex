# `repos/lockfile-pnpm-boot/`

The **pnpm 12** arm of the lock-file parity set, alongside
[`../lockfile-npm/`](../lockfile-npm/README.md),
[`../lockfile-yarn/`](../lockfile-yarn/README.md) and
[`../lockfile-pnpm/`](../lockfile-pnpm/README.md).

## What it proves

Since pnpm 12, a project that pins `packageManager` in `package.json` gets a
**two-document** `pnpm-lock.yaml`: a leading boot document that locks pnpm
itself (`packageManagerDependencies`, `configDependencies`, and pnpm's
platform binaries under `packages`), then the project lockfile, which pnpm
always writes last ([pnpm docs](https://pnpm.io/lockfile)).

hermex reads only the project lockfile, so `scan --format json` here must
produce **identical stdout** to the other three arms — the same inventory,
with neither a parse failure (the original bug, #142, where hermex warned and
reported no resolved versions) nor pnpm's own binaries leaking in. The
`lockfile-parity` invariant in `scripts/output-review.ts` enforces it.

## How it differs from `lockfile-pnpm`

- `package.json` pins `"packageManager": "pnpm@12.1.0"` — the setting that
  makes pnpm 12 write the boot document. Name and description differ too;
  the dependencies are identical.
- `pnpm-lock.yaml` is the boot document followed by an exact copy of
  `../lockfile-pnpm/pnpm-lock.yaml`. The boot document is taken from a real
  pnpm 12.1.0 lockfile, trimmed to two of its eight platform binaries.
- `src/usage.tsx` is identical.

## Config

None, for the same reason as its siblings: the parity claim is about the lock
parsers, and a config would give it somewhere else to differ.

## Cases that use it

| Case | Command | Expects |
| --- | --- | --- |
| `lockfile-pnpm-boot` | `hermex scan --format json` | exit 0, identical to its three siblings |

## Layout

```
pnpm-lock.yaml  pnpm 12 boot document, then the shared resolved tree
package.json    the shared manifest, plus packageManager
src/usage.tsx   identical across all arms
```
