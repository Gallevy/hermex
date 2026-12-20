---
layout: default
title: "comply-summary-embedded — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-summary-embedded`

_no baseline_

**Asserts** — --no-summary-title and --no-summary-verdict, for a consumer that wraps the markdown in its own heading and pass/fail badge (#197): no heading, no Compliant / Not compliant line, but the violation count stays so the file still says how much failed.

**Ran** `hermex comply --summary-file $OUT/summary.md --no-summary-title --no-summary-verdict` in `fixtures/` → exit 1, as asserted

**Config** [`fixtures/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/790031b129268a85ed82e482a2c10854ce998879/fixtures/hermex.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/790031b129268a85ed82e482a2c10854ce998879/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/790031b129268a85ed82e482a2c10854ce998879/fixtures/README.md)) · **Case** [`comply-summary-embedded`](https://github.com/Gallevy/hermex/blob/790031b129268a85ed82e482a2c10854ce998879/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/790031b129268a85ed82e482a2c10854ce998879/fixtures/cases/comply-summary-embedded.md))

**Writes** `summary.md` into `$OUT` — captured and diffed the same as stdout

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-summary-embedded`</sub>

## Config

[`fixtures/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/790031b129268a85ed82e482a2c10854ce998879/fixtures/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "excludes": [
    "**/node_modules/**",
    "**/dist/**",
    "**/build/**",
    "cases.ts",
    "configs/**",
    "registry/**",
    "repos/**"
  ],
  "versus": [
    {
      "name": "Design System Migration",
      "packages": [
        "@design-system/foundation",
        "@new-system/arc"
      ]
    },
    {
      "name": "Utility Library Migration",
      "packages": [
        "lodash",
        "es-toolkit"
      ]
    }
  ],
  "rules": {
    "no-files": [
      {
        "severity": "error",
        "patterns": [
          "jest.config.*",
          ".babelrc"
        ],
        "message": "Use vitest + Vite"
      }
    ],
    "no-packages": [
      {
        "severity": "error",
        "patterns": [
          "moment"
        ],
        "message": "Use date-fns or dayjs"
      }
    ],
    "require-files": [
      {
        "severity": "error",
        "patterns": [
          ".nvmrc"
        ]
      },
      {
        "severity": "warn",
        "patterns": [
          ".editorconfig"
        ]
      }
    ],
    "require-packages": [
      {
        "severity": "error",
        "patterns": [
          "typescript"
        ],
        "message": "TypeScript is required"
      }
    ],
    "require-scripts": [
      {
        "severity": "error",
        "patterns": [
          "build",
          "test"
        ],
        "message": "Required npm scripts"
      }
    ],
    "require-package-fields": [
      {
        "severity": "warn",
        "patterns": [
          "engines",
          "license"
        ]
      }
    ],
    "require-engine-version": {
      "severity": "warn",
      "range": ">=20",
      "message": "Minimum Node 20 required"
    }
  },
  "output": {
    "details": false,
    "patterns": false
  }
}
```

## No baseline

The target branch's build ran this case and printed nothing to stdout (it exited 1). There is no baseline, so the diff below has no left-hand side: every added line is the whole output appearing, not changing, and the removed lines are the reference's own error output going away.

This is what a config key the target branch's schema does not recognise looks like, and it resolves itself the moment this merges. What it is not is an output change anyone can read from the diff.

The reference build's stderr:

```text
error: unknown option '--no-summary-title'
(Did you mean --summary-title?)
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.txt
+++ current/stdout.txt
@@ -0,0 +1,52 @@
+hermex v<version>
+- Parsing lockfile...
+✔ Found pnpm lockfile (supports: v5, v6, v9) - 7 packages
+✔ Found 22 files
+✔ Analysis complete! Analyzed 21/22 files
+
+⚠ 1 file(s) failed to parse:
+  broken/unparseable.tsx
+      x Expression expected
+   ,----
+ 1 | export const Broken = ( : : :;
+   :                         ^
+   `----
+
+
+Caused by:
+    Syntax Error
+
+
+🔍 Rules
+
+┌──────────────────┬──────────────────────────────────────────────────────┐
+│ Rule             │ Description                                          │
+├──────────────────┼──────────────────────────────────────────────────────┤
+│ no-packages      │ 🔴 moment is forbidden — Use date-fns or dayjs       │
+├──────────────────┼──────────────────────────────────────────────────────┤
+│ require-packages │ 🔴 typescript not installed — TypeScript is required │
+├──────────────────┼──────────────────────────────────────────────────────┤
+│ require-files    │ 🔴 .nvmrc not found                                  │
+├──────────────────┼──────────────────────────────────────────────────────┤
+│ require-files    │ 🟡 .editorconfig not found                           │
+└──────────────────┴──────────────────────────────────────────────────────┘
+
+3 errors, 1 warning
+
+⚖️ Versus
+
+  Design System Migration
+  ──────────────────────────────────────────────────
+  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 33 renders)
+  @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
+
+  Utility Library Migration
+  ──────────────────────────────────────────────────
+  lodash      ███████████████████████░░░░░░░ 75.0% (3 files)
+  es-toolkit  ████████░░░░░░░░░░░░░░░░░░░░░░ 25.0% (1 file)
+
+
+🔴 Not compliant
+  3 mandatory violations found
+
+

--- target/stderr.txt
+++ current/stderr.txt
@@ -1,3 +0,0 @@
-error: unknown option '--no-summary-title'
-(Did you mean --summary-title?)
-

--- target/summary.md
+++ current/summary.md
@@ -1,2 +1,13 @@
-<file was not written>
+3 mandatory violations found
 
+### Rules
+
+| | Rule | Description |
+|---|---|---|
+| 🔴 | no-packages | moment is forbidden — Use date-fns or dayjs |
+| 🔴 | require-packages | typescript not installed — TypeScript is required |
+| 🔴 | require-files | .nvmrc not found |
+| 🟡 | require-files | .editorconfig not found |
+
+3 errors, 1 warning
+
```

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 7 packages
✔ Found 22 files
✔ Analysis complete! Analyzed 21/22 files

⚠ 1 file(s) failed to parse:
  broken/unparseable.tsx
      x Expression expected
   ,----
 1 | export const Broken = ( : : :;
   :                         ^
   `----


Caused by:
    Syntax Error


🔍 Rules

┌──────────────────┬──────────────────────────────────────────────────────┐
│ Rule             │ Description                                          │
├──────────────────┼──────────────────────────────────────────────────────┤
│ no-packages      │ 🔴 moment is forbidden — Use date-fns or dayjs       │
├──────────────────┼──────────────────────────────────────────────────────┤
│ require-packages │ 🔴 typescript not installed — TypeScript is required │
├──────────────────┼──────────────────────────────────────────────────────┤
│ require-files    │ 🔴 .nvmrc not found                                  │
├──────────────────┼──────────────────────────────────────────────────────┤
│ require-files    │ 🟡 .editorconfig not found                           │
└──────────────────┴──────────────────────────────────────────────────────┘

3 errors, 1 warning

⚖️ Versus

  Design System Migration
  ──────────────────────────────────────────────────
  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 33 renders)
  @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)

  Utility Library Migration
  ──────────────────────────────────────────────────
  lodash      ███████████████████████░░░░░░░ 75.0% (3 files)
  es-toolkit  ████████░░░░░░░░░░░░░░░░░░░░░░ 25.0% (1 file)


🔴 Not compliant
  3 mandatory violations found
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

<details markdown="1"><summary><code>summary.md</code></summary>

```markdown
3 mandatory violations found

### Rules

| | Rule | Description |
|---|---|---|
| 🔴 | no-packages | moment is forbidden — Use date-fns or dayjs |
| 🔴 | require-packages | typescript not installed — TypeScript is required |
| 🔴 | require-files | .nvmrc not found |
| 🟡 | require-files | .editorconfig not found |

3 errors, 1 warning
```

</details>

{% endraw %}