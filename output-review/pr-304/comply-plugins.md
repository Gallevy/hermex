---
layout: default
title: "comply-plugins — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-plugins`

_changed_

**Asserts** — Plugin findings are first-class (#102, #166): the linter plugin's error sorts to the top of the Rules table, above hermex's own warning, and fails the run. The second plugin prints the findings it was given, and that list must be in the same order as the table: errors, then warnings, then info.

**Ran** `hermex comply --config ../../configs/plugins.config.ts` in `fixtures/repos/compliant` → exit 1, as asserted

**Config** [`fixtures/configs/plugins.config.ts`](https://github.com/Gallevy/hermex/blob/210a50e361f35c31166461e2decbc550a5647a5a/fixtures/configs/plugins.config.ts) · **Fixture** [`fixtures/repos/compliant`](https://github.com/Gallevy/hermex/blob/210a50e361f35c31166461e2decbc550a5647a5a/fixtures/repos/compliant) ([overview](https://github.com/Gallevy/hermex/blob/210a50e361f35c31166461e2decbc550a5647a5a/fixtures/repos/compliant/README.md)) · **Case** [`comply-plugins`](https://github.com/Gallevy/hermex/blob/210a50e361f35c31166461e2decbc550a5647a5a/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/210a50e361f35c31166461e2decbc550a5647a5a/fixtures/cases/comply-plugins.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-plugins`</sub>

## Config

[`fixtures/configs/plugins.config.ts`](https://github.com/Gallevy/hermex/blob/210a50e361f35c31166461e2decbc550a5647a5a/fixtures/configs/plugins.config.ts) — resolved, as the loader sees it

```json
{
  "rules": {
    "require-files": [
      {
        "severity": "warn",
        "patterns": [
          "CHANGELOG.md"
        ]
      },
      {
        "severity": "info",
        "patterns": [
          "SECURITY.md"
        ]
      }
    ]
  },
  "plugins": [
    {
      "name": "fake-linter",
      "hooks": {}
    },
    {
      "name": "reporter",
      "hooks": {}
    }
  ]
}
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.txt
+++ current/stdout.txt
@@ -15,11 +15,8 @@
 │ Rule                     │ Description                                            │
 ├──────────────────────────┼────────────────────────────────────────────────────────┤
 │ fake-linter/no-debugger  │ 🔴 `debugger` statement is not allowed (src/app.tsx:3) │
-├──────────────────────────┼────────────────────────────────────────────────────────┤
 │ require-files            │ 🟡 CHANGELOG.md not found                              │
-├──────────────────────────┼────────────────────────────────────────────────────────┤
 │ require-files            │ 🔵 SECURITY.md not found                               │
-├──────────────────────────┼────────────────────────────────────────────────────────┤
 │ fake-linter/prefer-const │ 🔵 `count` is never reassigned (src/app.tsx:4)         │
 └──────────────────────────┴────────────────────────────────────────────────────────┘
 
```

## Counted uses

Both branches count the same uses.

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/app.tsx:4](https://github.com/Gallevy/hermex/blob/210a50e361f35c31166461e2decbc550a5647a5a/fixtures/repos/compliant/src/app.tsx#L4) | <code>const &#91;count, setCount&#93; = useState(0);</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
✔ Found 2 files
✔ Analysis complete! Analyzed 2/2 files
[reporter] error fake-linter/no-debugger
[reporter] warn require-files
[reporter] info require-files
[reporter] info fake-linter/prefer-const
✔ Ran 2 plugin(s): fake-linter, reporter — 2 finding(s)

🔍 Rules

┌──────────────────────────┬────────────────────────────────────────────────────────┐
│ Rule                     │ Description                                            │
├──────────────────────────┼────────────────────────────────────────────────────────┤
│ fake-linter/no-debugger  │ 🔴 `debugger` statement is not allowed (src/app.tsx:3) │
│ require-files            │ 🟡 CHANGELOG.md not found                              │
│ require-files            │ 🔵 SECURITY.md not found                               │
│ fake-linter/prefer-const │ 🔵 `count` is never reassigned (src/app.tsx:4)         │
└──────────────────────────┴────────────────────────────────────────────────────────┘

1 error, 1 warning, 2 info

🔴 Not compliant
  1 mandatory violation found
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}