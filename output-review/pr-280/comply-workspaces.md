---
layout: default
title: "comply-workspaces — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-workspaces`

_no baseline_

**Asserts** — A dependency declared only by a workspace package is direct: the default scope: root fails on the worse of the two react versions, and no-packages catches a moment that nothing imports. The linked @hermex/ui is listed but not looked up (#271).

**Ran** `hermex comply` in `fixtures/repos/workspaces` → exit 1, as asserted

**Config** [`fixtures/repos/workspaces/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/131a48c77882342813c24ef194ad3f9b600917a0/fixtures/repos/workspaces/hermex.config.ts) · **Fixture** [`fixtures/repos/workspaces`](https://github.com/Gallevy/hermex/blob/131a48c77882342813c24ef194ad3f9b600917a0/fixtures/repos/workspaces) ([overview](https://github.com/Gallevy/hermex/blob/131a48c77882342813c24ef194ad3f9b600917a0/fixtures/repos/workspaces/README.md)) · **Case** [`comply-workspaces`](https://github.com/Gallevy/hermex/blob/131a48c77882342813c24ef194ad3f9b600917a0/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/131a48c77882342813c24ef194ad3f9b600917a0/fixtures/cases/comply-workspaces.md))

**Registry** offline, served from `fixtures/registry/timelines.ts` — no network

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-workspaces`</sub>

## Config

[`fixtures/repos/workspaces/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/131a48c77882342813c24ef194ad3f9b600917a0/fixtures/repos/workspaces/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "registry": {
    "cacheDisabled": true
  },
  "rules": {
    "no-packages": [
      {
        "severity": "error",
        "patterns": [
          "moment"
        ]
      }
    ],
    "no-outdated-packages": [
      {
        "severity": "error",
        "patterns": [
          "react"
        ]
      }
    ]
  },
  "output": {
    "components": false,
    "versus": false
  }
}
```

## No baseline

The target branch's build ran this case and printed nothing to stdout (it exited -1). There is no baseline, so the diff below has no left-hand side: every added line is the whole output appearing, not changing, and the removed lines are the reference's own error output going away.

This is what a config key the target branch's schema does not recognise looks like, and it resolves itself the moment this merges. What it is not is an output change anyone can read from the diff.

The reference build's stderr:

```text
fixtures/repos/workspaces does not exist at a6e8e5f — this case is new in this branch.
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/exit-code.txt
+++ current/exit-code.txt
@@ -0,0 +1,2 @@
+1
+

--- target/stdout.txt
+++ current/stdout.txt
@@ -0,0 +1,41 @@
+hermex v<version>
+- Parsing lockfile...
+✔ Found pnpm lockfile (supports: v5, v6, v9) - 3 packages
+✔ Found 2 files
+✔ Analysis complete! Analyzed 2/2 files
+✔ Release age fetched
+
+🔍 Rules
+
+┌────────────────────────┬────────────────────────────────────────────────────────────────────────────────────┐
+│ Rule                   │ Description                                                                        │
+├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
+│ no-packages            │ 🔴 moment is forbidden                                                             │
+├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
+│ no-deprecated-packages │ 🔵 moment is deprecated — Moment is in maintenance mode — prefer date-fns or dayjs │
+└────────────────────────┴────────────────────────────────────────────────────────────────────────────────────┘
+
+1 error, 1 info
+
+📦 Packages
+
+┌────────────┬──────────────────┬─────────────────────────────────────┬────────────────────────────┐
+│ Package    │ Installed        │ Minimum target                      │ Flags                      │
+├────────────┼──────────────────┼─────────────────────────────────────┼────────────────────────────┤
+│ @hermex/ui │ link:packages/ui │ —                                   │                            │
+├────────────┼──────────────────┼─────────────────────────────────────┼────────────────────────────┤
+│ react      │ 17.0.2           │ 🔴 19.0.2 (major, 640 days overdue) │                            │
+├────────────┼──────────────────┼─────────────────────────────────────┼────────────────────────────┤
+│ moment     │ 2.29.4           │ 🟡 2.30.1 (minor, 455 days overdue) │ 🔴 forbidden 🔵 deprecated │
+└────────────┴──────────────────┴─────────────────────────────────────┴────────────────────────────┘
+
+Notes:
+  🔵 react → 2 versions installed (bundle impact): 17.0.2, 18.3.1
+  🔵 moment → deprecated: Moment is in maintenance mode — prefer date-fns or dayjs
+
+1 error, 1 warning
+
+🔴 Not compliant
+  2 mandatory violations found
+
+


```

## Counted uses

The target branch has no list of its counted uses, so only this branch's are shown.

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [apps/web/src/app.tsx:5](https://github.com/Gallevy/hermex/blob/131a48c77882342813c24ef194ad3f9b600917a0/fixtures/repos/workspaces/apps/web/src/app.tsx#L5) | <code>const &#91;count, setCount&#93; = useState(0);</code> |

</details>

<details markdown="1"><summary><code>@hermex/ui</code>, render: 1</summary>

| Where | Code |
| --- | --- |
| [apps/web/src/app.tsx:6](https://github.com/Gallevy/hermex/blob/131a48c77882342813c24ef194ad3f9b600917a0/fixtures/repos/workspaces/apps/web/src/app.tsx#L6) | <code>return &#60;Button onClick=&#123;() =&#62; setCount(count + 1)&#125;&#62;&#123;count&#125;&#60;/Button&#62;;</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 3 packages
✔ Found 2 files
✔ Analysis complete! Analyzed 2/2 files
✔ Release age fetched

🔍 Rules

┌────────────────────────┬────────────────────────────────────────────────────────────────────────────────────┐
│ Rule                   │ Description                                                                        │
├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
│ no-packages            │ 🔴 moment is forbidden                                                             │
├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
│ no-deprecated-packages │ 🔵 moment is deprecated — Moment is in maintenance mode — prefer date-fns or dayjs │
└────────────────────────┴────────────────────────────────────────────────────────────────────────────────────┘

1 error, 1 info

📦 Packages

┌────────────┬──────────────────┬─────────────────────────────────────┬────────────────────────────┐
│ Package    │ Installed        │ Minimum target                      │ Flags                      │
├────────────┼──────────────────┼─────────────────────────────────────┼────────────────────────────┤
│ @hermex/ui │ link:packages/ui │ —                                   │                            │
├────────────┼──────────────────┼─────────────────────────────────────┼────────────────────────────┤
│ react      │ 17.0.2           │ 🔴 19.0.2 (major, 640 days overdue) │                            │
├────────────┼──────────────────┼─────────────────────────────────────┼────────────────────────────┤
│ moment     │ 2.29.4           │ 🟡 2.30.1 (minor, 455 days overdue) │ 🔴 forbidden 🔵 deprecated │
└────────────┴──────────────────┴─────────────────────────────────────┴────────────────────────────┘

Notes:
  🔵 react → 2 versions installed (bundle impact): 17.0.2, 18.3.1
  🔵 moment → deprecated: Moment is in maintenance mode — prefer date-fns or dayjs

1 error, 1 warning

🔴 Not compliant
  2 mandatory violations found
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}