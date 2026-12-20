---
layout: default
title: "versus-pooled — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `versus-pooled`

_unchanged_

**Asserts** — A versus side can pool a family of packages (#206): the old @acme family as an array and as a glob reads the same 2 files — legacy-page imports two @acme packages and counts once — with one row per matched package under the bar (their counts overlap, so they add up to more than the side); a negation drops @acme/icons from the third group.

**Ran** `hermex scan` in `fixtures/repos/versus-pooled` → exit 0, as asserted

**Config** [`fixtures/repos/versus-pooled/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/ecefb4c949a1bea89dd54f12c54faaff5c3aa913/fixtures/repos/versus-pooled/hermex.config.ts) · **Fixture** [`fixtures/repos/versus-pooled`](https://github.com/Gallevy/hermex/blob/ecefb4c949a1bea89dd54f12c54faaff5c3aa913/fixtures/repos/versus-pooled) ([overview](https://github.com/Gallevy/hermex/blob/ecefb4c949a1bea89dd54f12c54faaff5c3aa913/fixtures/repos/versus-pooled/README.md)) · **Case** [`versus-pooled`](https://github.com/Gallevy/hermex/blob/ecefb4c949a1bea89dd54f12c54faaff5c3aa913/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/ecefb4c949a1bea89dd54f12c54faaff5c3aa913/fixtures/cases/versus-pooled.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter versus-pooled`</sub>

## Config

[`fixtures/repos/versus-pooled/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/ecefb4c949a1bea89dd54f12c54faaff5c3aa913/fixtures/repos/versus-pooled/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "output": {
    "packages": false,
    "components": false,
    "rules": false
  },
  "versus": [
    {
      "name": "Design system (array)",
      "packages": [
        [
          "@acme/ui",
          "@acme/core",
          "@acme/icons"
        ],
        "@new/ds"
      ]
    },
    {
      "name": "Design system (glob)",
      "packages": [
        "@acme/*",
        "@new/ds"
      ]
    },
    {
      "name": "Design system (glob, icons excluded)",
      "packages": [
        [
          "@acme/*",
          "!@acme/icons"
        ],
        "@new/ds"
      ]
    }
  ]
}
```

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 5 packages
✔ Found 5 files
✔ Analysis complete! Analyzed 5/5 files

⚖️ Versus

  Design system (array)
  ──────────────────────────────────────────────────
  @acme/ui, @acme/core, @acme/icons  ███████████████░░░░░░░░░░░░░░░ 50.0% (2 files, 4 renders)
    ↳ @acme/ui     (2 files, 3 renders)
    ↳ @acme/core   (1 file)
    ↳ @acme/icons  (1 file, 1 render)
  @new/ds                            ███████████████░░░░░░░░░░░░░░░ 50.0% (2 files, 3 renders)

  Design system (glob)
  ──────────────────────────────────────────────────
  @acme/*  ███████████████░░░░░░░░░░░░░░░ 50.0% (2 files, 4 renders)
    ↳ @acme/ui     (2 files, 3 renders)
    ↳ @acme/core   (1 file)
    ↳ @acme/icons  (1 file, 1 render)
  @new/ds  ███████████████░░░░░░░░░░░░░░░ 50.0% (2 files, 3 renders)

  Design system (glob, icons excluded)
  ──────────────────────────────────────────────────
  @acme/*, !@acme/icons  ███████████████░░░░░░░░░░░░░░░ 50.0% (2 files, 3 renders)
    ↳ @acme/ui    (2 files, 3 renders)
    ↳ @acme/core  (1 file)
  @new/ds                ███████████████░░░░░░░░░░░░░░░ 50.0% (2 files, 3 renders)


🧩 Code Patterns

┌────────────────┬───────┐
│ Pattern        │ Count │
├────────────────┼───────┤
│ Named Imports  │ 9     │
├────────────────┼───────┤
│ JSX Usage      │ 7     │
├────────────────┼───────┤
│ Props Analyzed │ 7     │
└────────────────┴───────┘

Total: 23 patterns detected

📊 Summary

┌─────────────────────┬───────┐
│ Metric              │ Count │
├─────────────────────┼───────┤
│ Files Analyzed      │ 5     │
├─────────────────────┼───────┤
│ Packages            │ 5     │
├─────────────────────┼───────┤
│ External Components │ 7     │
├─────────────────────┼───────┤
│ Total Usages        │ 7     │
└─────────────────────┴───────┘
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}