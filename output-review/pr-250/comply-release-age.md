---
layout: default
title: "comply-release-age — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-release-age`

_changed_

**Asserts** — The flagged-packages table, against a recorded registry: an overdue package with no in-window target (#26), one with a real target, and one merely coming due. The react target is 19.0.2, not 19.0.1: 19.0.1 is the oldest in-window release, but once installed 19.0.2 would already be a 40-day-old patch past the 30-day threshold, so recommending it would fail the next run (#198). `rules['release-age']` names two of them at severity error, so the same three packages split across both severity tiers via the implicit `['**']` baseline for everything else — pair it with comply-release-age-unscoped, where the identical repo is checked with nothing enforced.

**Ran** `hermex comply --config configs/release-age.config.ts` in `fixtures/` → exit 1, as asserted

**Config** [`fixtures/configs/release-age.config.ts`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/configs/release-age.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/README.md)) · **Case** [`comply-release-age`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/cases/comply-release-age.md))

**Registry** offline, served from `fixtures/registry/timelines.ts` — no network

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-release-age`</sub>

## Config

[`fixtures/configs/release-age.config.ts`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/configs/release-age.config.ts) — resolved, as the loader sees it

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
    },
    "no-outdated-packages": [
      {
        "severity": "error",
        "patterns": [
          "moment",
          "react-dom"
        ]
      }
    ]
  },
  "output": {
    "details": false,
    "patterns": false
  },
  "releaseAge": {
    "cacheDisabled": true
  }
}
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.txt
+++ current/stdout.txt
@@ -42,12 +42,12 @@
 ├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
 │ react                     │ 18.3.1    │ 🟡 19.0.2 (major, 340 days overdue) │                            │
 ├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
-│ react-dom                 │ 18.3.1    │ 🟢 18.3.2 (patch, due in 20 days)   │                            │
-├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
 │ lodash                    │ 4.17.21   │ —                                   │                            │
 ├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
 │ es-toolkit                │ 1.39.10   │ —                                   │                            │
 ├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
+│ react-dom                 │ 18.3.1    │ 🟢 18.3.2 (patch, due in 20 days)   │                            │
+├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
 │ eslint                    │ N/A       │ —                                   │                            │
 ├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
 │ moment                    │ 2.29.4    │ 🔴 2.30.1 (minor, 455 days overdue) │ 🔴 forbidden 🔵 deprecated │
@@ -62,13 +62,13 @@
 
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
 
 
 🔴 Not compliant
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


✔ Release age fetched (3 packages skipped — registry unreachable or not found)

🔍 Rules

┌────────────────────────┬────────────────────────────────────────────────────────────────────────────────────┐
│ Rule                   │ Description                                                                        │
├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
│ no-packages            │ 🔴 moment is forbidden — Use date-fns or dayjs                                     │
├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
│ require-packages       │ 🔴 typescript not installed — TypeScript is required                               │
├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
│ require-files          │ 🔴 .nvmrc not found                                                                │
├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
│ require-files          │ 🟡 .editorconfig not found                                                         │
├────────────────────────┼────────────────────────────────────────────────────────────────────────────────────┤
│ no-deprecated-packages │ 🔵 moment is deprecated — Moment is in maintenance mode — prefer date-fns or dayjs │
└────────────────────────┴────────────────────────────────────────────────────────────────────────────────────┘

3 errors, 1 warning, 1 info

📦 Packages

┌───────────────────────────┬───────────┬─────────────────────────────────────┬────────────────────────────┐
│ Package                   │ Installed │ Minimum target                      │ Flags                      │
├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ @design-system/foundation │ 2.5.3     │ —                                   │                            │
├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ react                     │ 18.3.1    │ 🟡 19.0.2 (major, 340 days overdue) │                            │
├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ lodash                    │ 4.17.21   │ —                                   │                            │
├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ es-toolkit                │ 1.39.10   │ —                                   │                            │
├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ react-dom                 │ 18.3.1    │ 🟢 18.3.2 (patch, due in 20 days)   │                            │
├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ eslint                    │ N/A       │ —                                   │                            │
├───────────────────────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ moment                    │ 2.29.4    │ 🔴 2.30.1 (minor, 455 days overdue) │ 🔴 forbidden 🔵 deprecated │
└───────────────────────────┴───────────┴─────────────────────────────────────┴────────────────────────────┘

Notes:
  🔵 moment → deprecated: Moment is in maintenance mode — prefer date-fns or dayjs

1 error, 1 warning

⚖️ Versus

  Design System Migration
  ──────────────────────────────────────────────────
  @design-system/foundation  ██████████████████████████████ 100.0% (8 files, 115 renders, 113 other uses)
  @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)

  Utility Library Migration
  ──────────────────────────────────────────────────
  lodash      ███████████████████████░░░░░░░ 75.0% (3 files, 3 calls, 1 other use)
  es-toolkit  ████████░░░░░░░░░░░░░░░░░░░░░░ 25.0% (1 file, 2 calls)


🔴 Not compliant
  4 mandatory violations found
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}