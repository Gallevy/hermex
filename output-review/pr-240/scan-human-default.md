---
layout: default
title: "scan-human-default — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `scan-human-default`

_changed_

**Asserts** — Baseline human output: the sections a repo gets with no output config of its own. Includes both Versus groups — a component pair and a function-only one — which is where #174 is visible: the function-only group reports a real split off files-that-import, where it used to read 0 vs 0 off JSX renders, and the package named by no lockfile entry says so instead of reporting a confident 0%.

**Ran** `hermex scan` in `fixtures/` → exit 0, as asserted

**Config** [`fixtures/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/437815a5c4a4e9eb475fe74b00184af793884f83/fixtures/hermex.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/437815a5c4a4e9eb475fe74b00184af793884f83/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/437815a5c4a4e9eb475fe74b00184af793884f83/fixtures/README.md)) · **Case** [`scan-human-default`](https://github.com/Gallevy/hermex/blob/437815a5c4a4e9eb475fe74b00184af793884f83/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/437815a5c4a4e9eb475fe74b00184af793884f83/fixtures/cases/scan-human-default.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter scan-human-default`</sub>

## Config

[`fixtures/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/437815a5c4a4e9eb475fe74b00184af793884f83/fixtures/hermex.config.ts) — resolved, as the loader sees it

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

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.txt
+++ current/stdout.txt
@@ -38,7 +38,7 @@
 
   Design System Migration
   ──────────────────────────────────────────────────
-  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 33 renders)
+  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 96 renders)
   @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
 
   Utility Library Migration
@@ -68,16 +68,20 @@
 ┌─────────────────────┬───────────────────────────┬───────┐
 │ Component           │ Package                   │ Count │
 ├─────────────────────┼───────────────────────────┼───────┤
-│ Button              │ @design-system/foundation │ 6     │
+│ Button              │ @design-system/foundation │ 36    │
 ├─────────────────────┼───────────────────────────┼───────┤
-│ Input               │ @design-system/foundation │ 5     │
+│ Input               │ @design-system/foundation │ 16    │
 ├─────────────────────┼───────────────────────────┼───────┤
-│ Card                │ @design-system/foundation │ 4     │
+│ Typography          │ @design-system/foundation │ 15    │
 ├─────────────────────┼───────────────────────────┼───────┤
-│ Typography          │ @design-system/foundation │ 4     │
+│ Card                │ @design-system/foundation │ 10    │
 ├─────────────────────┼───────────────────────────┼───────┤
-│ Suspense            │ react                     │ 3     │
+│ Suspense            │ react                     │ 10    │
 ├─────────────────────┼───────────────────────────┼───────┤
+│ Child               │ @design-system/foundation │ 5     │
+├─────────────────────┼───────────────────────────┼───────┤
+│ CaseBoth            │ @design-system/foundation │ 2     │
+├─────────────────────┼───────────────────────────┼───────┤
 │ Icon                │ @design-system/foundation │ 1     │
 ├─────────────────────┼───────────────────────────┼───────┤
 │ Modal               │ @design-system/foundation │ 1     │
@@ -92,8 +96,6 @@
 ├─────────────────────┼───────────────────────────┼───────┤
 │ CaseReturn          │ @design-system/foundation │ 1     │
 ├─────────────────────┼───────────────────────────┼───────┤
-│ Child               │ @design-system/foundation │ 1     │
-├─────────────────────┼───────────────────────────┼───────┤
 │ CaseAttr            │ @design-system/foundation │ 1     │
 ├─────────────────────┼───────────────────────────┼───────┤
 │ CaseAttrSelfClosing │ @design-system/foundation │ 1     │
@@ -103,8 +105,6 @@
 │ CaseAttrHost        │ @design-system/foundation │ 1     │
 ├─────────────────────┼───────────────────────────┼───────┤
 │ CaseAttrFragment    │ @design-system/foundation │ 1     │
-├─────────────────────┼───────────────────────────┼───────┤
-│ CaseBoth            │ @design-system/foundation │ 1     │
 └─────────────────────┴───────────────────────────┴───────┘
 
 📊 Summary
@@ -118,6 +118,6 @@
 ├─────────────────────┼───────┤
 │ External Components │ 19    │
 ├─────────────────────┼───────┤
-│ Total Usages        │ 36    │
+│ Total Usages        │ 106   │
 └─────────────────────┴───────┘
 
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
      x Unexpected token
   ,-[broken/unparseable.tsx:1:25]
 1 | export const Broken = ( : : :;
   :                         ^
   `----



📦 Packages

┌───────────────────────────┬─────────┬──────────────┐
│ Package                   │ Version │ Flags        │
├───────────────────────────┼─────────┼──────────────┤
│ @design-system/foundation │ 2.5.3   │              │
├───────────────────────────┼─────────┼──────────────┤
│ react                     │ 18.3.1  │              │
├───────────────────────────┼─────────┼──────────────┤
│ react-dom                 │ 18.3.1  │              │
├───────────────────────────┼─────────┼──────────────┤
│ lodash                    │ 4.17.21 │              │
├───────────────────────────┼─────────┼──────────────┤
│ es-toolkit                │ 1.39.10 │              │
├───────────────────────────┼─────────┼──────────────┤
│ eslint                    │ N/A     │              │
├───────────────────────────┼─────────┼──────────────┤
│ moment                    │ 2.29.4  │ 🔴 forbidden │
└───────────────────────────┴─────────┴──────────────┘

⚖️ Versus

  Design System Migration
  ──────────────────────────────────────────────────
  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 96 renders)
  @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)

  Utility Library Migration
  ──────────────────────────────────────────────────
  lodash      ███████████████████████░░░░░░░ 75.0% (3 files)
  es-toolkit  ████████░░░░░░░░░░░░░░░░░░░░░░ 25.0% (1 file)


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

⚛️ Components

┌─────────────────────┬───────────────────────────┬───────┐
│ Component           │ Package                   │ Count │
├─────────────────────┼───────────────────────────┼───────┤
│ Button              │ @design-system/foundation │ 36    │
├─────────────────────┼───────────────────────────┼───────┤
│ Input               │ @design-system/foundation │ 16    │
├─────────────────────┼───────────────────────────┼───────┤
│ Typography          │ @design-system/foundation │ 15    │
├─────────────────────┼───────────────────────────┼───────┤
│ Card                │ @design-system/foundation │ 10    │
├─────────────────────┼───────────────────────────┼───────┤
│ Suspense            │ react                     │ 10    │
├─────────────────────┼───────────────────────────┼───────┤
│ Child               │ @design-system/foundation │ 5     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseBoth            │ @design-system/foundation │ 2     │
├─────────────────────┼───────────────────────────┼───────┤
│ Icon                │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ Modal               │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseChild           │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseCond            │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseMap             │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseVar             │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseReturn          │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseAttr            │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseAttrSelfClosing │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseAttrCond        │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseAttrHost        │ @design-system/foundation │ 1     │
├─────────────────────┼───────────────────────────┼───────┤
│ CaseAttrFragment    │ @design-system/foundation │ 1     │
└─────────────────────┴───────────────────────────┴───────┘

📊 Summary

┌─────────────────────┬───────┐
│ Metric              │ Count │
├─────────────────────┼───────┤
│ Files Analyzed      │ 21    │
├─────────────────────┼───────┤
│ Packages            │ 7     │
├─────────────────────┼───────┤
│ External Components │ 19    │
├─────────────────────┼───────┤
│ Total Usages        │ 106   │
└─────────────────────┴───────┘
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}