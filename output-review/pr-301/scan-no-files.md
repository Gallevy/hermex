---
layout: default
title: "scan-no-files — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `scan-no-files`

_unchanged_

**Asserts** — `scan` with nothing matched by `includes` says so, then still reports the packages and the rules that need no source file, and exits 0 (#272).

**Ran** `hermex scan --config configs/no-files.config.ts` in `fixtures/` → exit 0, as asserted

**Config** [`fixtures/configs/no-files.config.ts`](https://github.com/Gallevy/hermex/blob/5e73cf7c3e51c8d9a69469fe16452dbbcc0ba29f/fixtures/configs/no-files.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/5e73cf7c3e51c8d9a69469fe16452dbbcc0ba29f/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/5e73cf7c3e51c8d9a69469fe16452dbbcc0ba29f/fixtures/README.md)) · **Case** [`scan-no-files`](https://github.com/Gallevy/hermex/blob/5e73cf7c3e51c8d9a69469fe16452dbbcc0ba29f/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/5e73cf7c3e51c8d9a69469fe16452dbbcc0ba29f/fixtures/cases/scan-no-files.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter scan-no-files`</sub>

## Config

[`fixtures/configs/no-files.config.ts`](https://github.com/Gallevy/hermex/blob/5e73cf7c3e51c8d9a69469fe16452dbbcc0ba29f/fixtures/configs/no-files.config.ts) — resolved, as the loader sees it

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
  "includes": [
    "no-such-directory/**/*.{tsx,jsx,ts,js}"
  ]
}
```

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 7 packages
✖ No files found matching includes: no-such-directory/**/*.{tsx,jsx,ts,js}

📦 Packages

┌───────────────────────────┬─────────┬──────────────┐
│ Package                   │ Version │ Flags        │
├───────────────────────────┼─────────┼──────────────┤
│ @design-system/foundation │ 2.5.3   │              │
├───────────────────────────┼─────────┼──────────────┤
│ es-toolkit                │ 1.39.10 │              │
├───────────────────────────┼─────────┼──────────────┤
│ lodash                    │ 4.17.21 │              │
├───────────────────────────┼─────────┼──────────────┤
│ react                     │ 18.3.1  │              │
├───────────────────────────┼─────────┼──────────────┤
│ eslint                    │ N/A     │              │
├───────────────────────────┼─────────┼──────────────┤
│ moment                    │ 2.29.4  │ 🔴 forbidden │
├───────────────────────────┼─────────┼──────────────┤
│ react-dom                 │ 18.3.1  │              │
└───────────────────────────┴─────────┴──────────────┘

⚖️ Versus

  Design System Migration
  ──────────────────────────────────────────────────
  @design-system/foundation  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (0 files)
  @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
  No imports detected for any package in this group.

  Utility Library Migration
  ──────────────────────────────────────────────────
  lodash      ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (0 files)
  es-toolkit  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (0 files)
  No imports detected for any package in this group.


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

  No external components found

📊 Summary

┌─────────────────────┬───────┐
│ Metric              │ Count │
├─────────────────────┼───────┤
│ Files Analyzed      │ 0     │
├─────────────────────┼───────┤
│ Packages            │ 7     │
├─────────────────────┼───────┤
│ External Components │ 0     │
├─────────────────────┼───────┤
│ Total Usages        │ 0     │
└─────────────────────┴───────┘
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}