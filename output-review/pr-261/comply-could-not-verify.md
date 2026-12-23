---
layout: default
title: "comply-could-not-verify — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-could-not-verify`

_no baseline_

**Asserts** — A file that does not parse and a registry that is down end as "Could not verify", exit 2, never as "Compliant" (#129). The repo really does break both rules; hermex cannot see it, and the summary file says so too.

**Ran** `hermex comply --summary-file $OUT/summary.md` in `fixtures/repos/unreadable` → exit 2, as asserted

**Config** [`fixtures/repos/unreadable/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/37d2fd072cfd55ba16958b1ff62d4c8b02dece1a/fixtures/repos/unreadable/hermex.config.ts) · **Fixture** [`fixtures/repos/unreadable`](https://github.com/Gallevy/hermex/blob/37d2fd072cfd55ba16958b1ff62d4c8b02dece1a/fixtures/repos/unreadable) ([overview](https://github.com/Gallevy/hermex/blob/37d2fd072cfd55ba16958b1ff62d4c8b02dece1a/fixtures/repos/unreadable/README.md)) · **Case** [`comply-could-not-verify`](https://github.com/Gallevy/hermex/blob/37d2fd072cfd55ba16958b1ff62d4c8b02dece1a/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/37d2fd072cfd55ba16958b1ff62d4c8b02dece1a/fixtures/cases/comply-could-not-verify.md))

**Environment** `HERMEX_FIXTURE_REGISTRY=http://127.0.0.1:9`

**Writes** `summary.md` into `$OUT` — captured and diffed the same as stdout

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-could-not-verify`</sub>

## Config

[`fixtures/repos/unreadable/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/37d2fd072cfd55ba16958b1ff62d4c8b02dece1a/fixtures/repos/unreadable/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "releaseAge": {
    "cacheDisabled": true
  },
  "rules": {
    "no-packages": [
      {
        "severity": "error",
        "patterns": [
          "lodash"
        ],
        "message": "Use es-toolkit"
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
  }
}
```

## No baseline

The target branch's build ran this case and printed nothing to stdout (it exited -1). There is no baseline, so the diff below has no left-hand side: every added line is the whole output appearing, not changing, and the removed lines are the reference's own error output going away.

This is what a config key the target branch's schema does not recognise looks like, and it resolves itself the moment this merges. What it is not is an output change anyone can read from the diff.

The reference build's stderr:

```text
fixtures/repos/unreadable does not exist at ec89b8f — this case is new in this branch.
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/exit-code.txt
+++ current/exit-code.txt
@@ -0,0 +1,2 @@
+2
+

--- target/stdout.txt
+++ current/stdout.txt
@@ -0,0 +1,31 @@
+hermex v<version>
+- Parsing lockfile...
+✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
+✔ Found 3 files
+✔ Analysis complete! Analyzed 2/3 files
+
+⚠ 1 file(s) failed to parse:
+  src/legacy.tsx
+      x Unterminated regular expression
+   ,-[src/legacy.tsx:4:60]
+ 3 | // The missing brace is the fixture: it hides the forbidden import above.
+ 4 | export const Legacy = () => <p>{debounce(() => {}, 1).name</p>;
+   :                                                            ^^^^^
+   `----
+
+
+✔ Release age fetched (1 lookup failed)
+
+📦 Packages
+
+┌─────────┬─────────┐
+│ Package │ Version │
+├─────────┼─────────┤
+│ react   │ 18.3.1  │
+└─────────┴─────────┘
+
+🟡 Could not verify
+  1 file could not be parsed
+  1 package could not be checked against the registry
+
+



--- target/summary.md
+++ current/summary.md
@@ -0,0 +1,7 @@
+# Hermex Compliance Report
+
+### 🟡 Could not verify
+
+- 1 file could not be parsed
+- 1 package could not be checked against the registry
+
```

## Counted uses

The target branch has no list of its counted uses, so only this branch's are shown.

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/app.tsx:4](https://github.com/Gallevy/hermex/blob/37d2fd072cfd55ba16958b1ff62d4c8b02dece1a/fixtures/repos/unreadable/src/app.tsx#L4) | <code>const &#91;count&#93; = useState(0);</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
✔ Found 3 files
✔ Analysis complete! Analyzed 2/3 files

⚠ 1 file(s) failed to parse:
  src/legacy.tsx
      x Unterminated regular expression
   ,-[src/legacy.tsx:4:60]
 3 | // The missing brace is the fixture: it hides the forbidden import above.
 4 | export const Legacy = () => <p>{debounce(() => {}, 1).name</p>;
   :                                                            ^^^^^
   `----


✔ Release age fetched (1 lookup failed)

📦 Packages

┌─────────┬─────────┐
│ Package │ Version │
├─────────┼─────────┤
│ react   │ 18.3.1  │
└─────────┴─────────┘

🟡 Could not verify
  1 file could not be parsed
  1 package could not be checked against the registry
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

<details markdown="1"><summary><code>summary.md</code></summary>

```markdown
# Hermex Compliance Report

### 🟡 Could not verify

- 1 file could not be parsed
- 1 package could not be checked against the registry
```

</details>

{% endraw %}