---
layout: default
title: "scan-human-charts — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `scan-human-charts`

_changed_

**Asserts** — The bar-chart renderer: bar scaling and label alignment for packages, components and patterns.

**Ran** `hermex scan --config configs/charts.config.ts` in `fixtures/` → exit 0, as asserted

**Config** [`fixtures/configs/charts.config.ts`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/configs/charts.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/README.md)) · **Case** [`scan-human-charts`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/cases/scan-human-charts.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter scan-human-charts`</sub>

## Config

[`fixtures/configs/charts.config.ts`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/configs/charts.config.ts) — resolved, as the loader sees it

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
    "summary": "log",
    "packages": "chart",
    "components": "chart",
    "patterns": "chart",
    "details": false,
    "versus": true,
    "rules": true
  }
}
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.txt
+++ current/stdout.txt
@@ -16,20 +16,23 @@
 
 📦 Packages
 
-@design-system/foundation ████████████████████████████████████████ 90.6% (96)
-react                     ████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 9.4% (10)
+@design-system/foundation ████████████████████████████████████████ 80.3% (228)
+react                     █████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 17.3% (49)
+lodash                    █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1.4% (4)
+es-toolkit                ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.7% (2)
+react-dom                 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.4% (1)
 
 ⚖️ Versus
 
   Design System Migration
   ──────────────────────────────────────────────────
-  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 96 renders)
+  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 115 renders, 113 other uses)
   @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
 
   Utility Library Migration
   ──────────────────────────────────────────────────
-  lodash      ███████████████████████░░░░░░░ 75.0% (3 files)
-  es-toolkit  ████████░░░░░░░░░░░░░░░░░░░░░░ 25.0% (1 file)
+  lodash      ███████████████████████░░░░░░░ 75.0% (3 files, 3 calls, 1 other use)
+  es-toolkit  ████████░░░░░░░░░░░░░░░░░░░░░░ 25.0% (1 file, 2 calls)
 
 
 🔍 Rules
@@ -50,19 +53,19 @@
 
 ⚛️ Components
 
-Button              ██████████████████████████████████████████████████ 36
+Button              ██████████████████████████████████████████████████ 43
 
-Input               ██████████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 16
+Input               ████████████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░ 21
 
-Typography          █████████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 15
+Typography          █████████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 18
 
-Card                ██████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 10
+Card                ████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 14
 
-Suspense            ██████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 10
+Suspense            ████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 10
 
-Child               ███████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 5
+Child               ██████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 5
 
-CaseBoth            ███░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 2
+CaseBoth            ██░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 2
 
 Icon                █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1
 
@@ -133,6 +136,6 @@
 ├─────────────────────┼───────┤
 │ External Components │ 19    │
 ├─────────────────────┼───────┤
-│ Total Usages        │ 106   │
+│ Total Usages        │ 284   │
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

@design-system/foundation ████████████████████████████████████████ 80.3% (228)
react                     █████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 17.3% (49)
lodash                    █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1.4% (4)
es-toolkit                ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.7% (2)
react-dom                 ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.4% (1)

⚖️ Versus

  Design System Migration
  ──────────────────────────────────────────────────
  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 115 renders, 113 other uses)
  @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)

  Utility Library Migration
  ──────────────────────────────────────────────────
  lodash      ███████████████████████░░░░░░░ 75.0% (3 files, 3 calls, 1 other use)
  es-toolkit  ████████░░░░░░░░░░░░░░░░░░░░░░ 25.0% (1 file, 2 calls)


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

Button              ██████████████████████████████████████████████████ 43

Input               ████████████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░ 21

Typography          █████████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 18

Card                ████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 14

Suspense            ████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 10

Child               ██████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 5

CaseBoth            ██░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 2

Icon                █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

Modal               █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseChild           █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseCond            █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseMap             █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseVar             █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseReturn          █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseAttr            █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseAttrSelfClosing █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseAttrCond        █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseAttrHost        █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1

CaseAttrFragment    █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1


🧩 Code Patterns

JSX Usage               ██████████████████████████████████████████████████ 64

Props Analyzed          ██████████████████████████████████████████████████ 64

Named Imports           █████████████████████████████████░░░░░░░░░░░░░░░░░ 42

Default Imports         ███████████████████████████████░░░░░░░░░░░░░░░░░░░ 40

Dynamic Imports         ████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 20

Object Mappings         ███████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 19

Variable Assignments    ███████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 9

Conditional Usage       █████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 7

Named Imports (aliased) █████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 6

Lazy Loading            █████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 6

Higher-Order Components ████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 5

Namespace Imports       ███░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 4

Destructuring           ██░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 2

Array Mappings          ██░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 2

Portal Usage            █░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 1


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
│ Total Usages        │ 284   │
└─────────────────────┴───────┘
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}