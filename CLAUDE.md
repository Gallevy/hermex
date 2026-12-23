# hermex

A CLI that statically analyzes how a frontend repo uses its packages and checks
that usage against rules (`hermex scan`, `hermex comply`). It is published to
npm, so the JSON output and the exports of `src/index.ts` are a public contract.

## Commands

- Use pnpm, never npm or yarn: the lockfile and `packageManager` are pnpm's.
- `bash scripts/check.sh` runs every CI gate (format, lint, typecheck, tests,
  build) and reports all failures. In cloud sessions a Stop hook runs it.
- `pnpm run test:ci` runs the suite once. One file:
  `pnpm vitest run tests/utils/versus.test.ts`
- `pnpm run typecheck`, `pnpm run lint`, `pnpm run format` (writes in place)
- `pnpm run dev:scan` builds and runs the CLI on `fixtures/`.
- `pnpm run test:output` is the output review: the real CLI over the fixture
  repos, diffed against `main`. It diffs against the local `main` ref, so in a
  fresh clone run `git fetch origin main && git branch -f main origin/main`
  first. `pnpm run test:output -- --filter <name>` runs one case.

## Gotchas

- `fixtures/` is excluded from oxfmt, oxlint and `tsc`. A syntax error in
  `fixtures/cases.ts` only shows up in `pnpm run test:output`.
- `tests/` is not type-checked: `tsconfig.json` includes only `src/` and
  `scripts/`, and vitest strips types without checking them.
- Unit tests cover logic and edge cases. Output-review cases stay few and cover
  major user-visible behavior (see `fixtures/README.md`). A change to default
  output that shows 0 changed cases means a fixture is missing: extend an
  existing fixture (for example `fixtures/registry/timelines.ts`).
- pnpm holds back versions published in the last 24 hours, so
  `pnpm up --latest` can pick an older version than npm's `latest` tag.
- A change users can see needs a changeset (`pnpm changeset`). Docs, CI and
  test-only changes don't. A bot comments on every PR saying whether one is
  there, but nothing fails without it.

## Code comments

Claude Code matches the comment density of the code around it, so long
comments breed longer ones. Keep them short:

- Say why the code is the way it is, in the present tense: a constraint, an
  invariant, a choice a reader would otherwise undo. Don't restate the code.
- History belongs in the commit message and PR, not the code: what an earlier
  version did, "used to", "until #174". `git blame` leads there.
- An issue link may follow a comment that already makes sense without it, as a
  pointer to the full discussion:
  `// Count files, not specifiers: a migration is done per file (#174).`
- Exported types and functions get JSDoc, because users read it on hover.
- An invariant that needs a paragraph to defend it needs a test instead. Name
  the test after the invariant.

## Issues

The templates in `.github/ISSUE_TEMPLATE/` don't apply to issues created through
the API, so follow them by hand: same headings, same label (`bug`,
`enhancement`, or `documentation` for docs only).

- Search open and closed issues first. If one already covers the change, update
  it instead of opening another.
- One issue is one change, so it can be closed when that change ships.
- The title says what is wrong or what should change, in plain words: "comply
  passes even when files fail to parse", not "Degradation contract".
- A change to the JSON output, the config or the public API follows the
  principles in #236. Add open questions about them there, so they are decided
  together.

## Plans

`plans/` holds step-by-step handoffs for open work, indexed in
`plans/README.md`. Before executing one, check that its issue is still open and
its "Current state" still matches the code.
