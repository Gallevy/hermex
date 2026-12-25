# hermex

Published to npm: the JSON output and the exports of `src/index.ts` are a public
contract.

## Commands

- Use pnpm, never npm or yarn.
- All CI gates: `bash scripts/check.sh`
- One test file: `pnpm vitest run tests/utils/versus.test.ts`
- Output review (the real CLI over `fixtures/`, diffed against `main`):
  `pnpm run test:output`, or `-- --filter <name>` for one case. It uses the local
  `main` ref, so in a fresh clone run
  `git fetch origin main && git branch -f main origin/main` first.

## Gotchas

- Before adding tests, read "Unit test or output review?" in
  `fixtures/README.md`. A change to default output that shows 0 changed cases
  means a fixture is missing: extend an existing one, for example
  `fixtures/registry/timelines.ts`.
- A change users can see needs a changeset (`pnpm changeset`). CI doesn't fail
  without one.
- pnpm holds back versions published in the last 24 hours, so
  `pnpm up --latest` can pick an older version than npm's `latest` tag.
- Before creating or editing a GitHub issue, use the `file-issue` skill.
- Before asking the user to choose between options that change the output, the
  config or the public API, use the `decision-page` skill.
