# `repos/workspaces/`

A pnpm workspace whose root `package.json` declares nothing. Every dependency
belongs to `apps/web` or `apps/admin`.

## What it proves

A dependency declared by any workspace package counts as a direct dependency,
so the default `scope: 'root'` enforces it
([#271](https://github.com/Gallevy/hermex/issues/271)):

| Package | Declared by | Expected |
| --- | --- | --- |
| `react` | `apps/web` at 18.3.1, `apps/admin` at 17.0.2 | Both are checked. The violation is measured on 17.0.2, the worse one. |
| `moment` | `apps/admin`, never imported | `no-packages` flags it. |
| `@hermex/ui` | `apps/web`, linked from `packages/ui` | Listed with its uses, but never looked up in the registry. |

npm and Yarn v1 workspaces are covered by unit tests in
`tests/lock-parser/lock-parser.test.ts`.

## Cases that use it

| Case | Command | Expects |
| --- | --- | --- |
| `comply-workspaces` | `hermex comply` | exit 1 |
