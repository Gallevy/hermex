---
layout: default
title: "comply-exit-2 — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-exit-2`

_changed_

**Asserts** — Nothing matched `includes`, in a repo that breaks no rule: "Could not verify" and exit 2, never "Compliant" (#272).

**Ran** `hermex comply --config ../../configs/no-files.config.ts` in `fixtures/repos/compliant` → exit 2, as asserted

**Config** [`fixtures/configs/no-files.config.ts`](https://github.com/Gallevy/hermex/blob/3789aa6da3732c144317184b77a77510c03fff77/fixtures/configs/no-files.config.ts) · **Fixture** [`fixtures/repos/compliant`](https://github.com/Gallevy/hermex/blob/3789aa6da3732c144317184b77a77510c03fff77/fixtures/repos/compliant) ([overview](https://github.com/Gallevy/hermex/blob/3789aa6da3732c144317184b77a77510c03fff77/fixtures/repos/compliant/README.md)) · **Case** [`comply-exit-2`](https://github.com/Gallevy/hermex/blob/3789aa6da3732c144317184b77a77510c03fff77/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/3789aa6da3732c144317184b77a77510c03fff77/fixtures/cases/comply-exit-2.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-exit-2`</sub>

## Config

[`fixtures/configs/no-files.config.ts`](https://github.com/Gallevy/hermex/blob/3789aa6da3732c144317184b77a77510c03fff77/fixtures/configs/no-files.config.ts) — resolved, as the loader sees it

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

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.txt
+++ current/stdout.txt
@@ -3,3 +3,22 @@
 ✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
 ✖ No files found matching includes: no-such-directory/**/*.{tsx,jsx,ts,js}
 
+⚖️ Versus
+
+  Design System Migration
+  ──────────────────────────────────────────────────
+  @design-system/foundation  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
+  @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
+  None of these packages was found in this repo.
+
+  Utility Library Migration
+  ──────────────────────────────────────────────────
+  lodash      ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
+  es-toolkit  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
+  None of these packages was found in this repo.
+
+
+🟡 Could not verify
+  No files matched `includes`
+
+
```

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
✖ No files found matching includes: no-such-directory/**/*.{tsx,jsx,ts,js}

⚖️ Versus

  Design System Migration
  ──────────────────────────────────────────────────
  @design-system/foundation  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
  @new-system/arc            ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
  None of these packages was found in this repo.

  Utility Library Migration
  ──────────────────────────────────────────────────
  lodash      ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
  es-toolkit  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ 0.0% (not found in this repo)
  None of these packages was found in this repo.


🟡 Could not verify
  No files matched `includes`
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}