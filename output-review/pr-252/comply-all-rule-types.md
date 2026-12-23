---
layout: default
title: "comply-all-rule-types — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-all-rule-types`

_changed_

**Asserts** — Every one of the thirteen rule types in one run, at three severities — the only case that renders max-file-size, require-engine-version, require-usage, codeowners, both package-field shapes, release-age and no-deprecated-packages together. release-age itself never gets a Rules-table row (its display is the Packages table) — that split is what this case pins, along with the only multi-badge Status cell in the fixtures (moment is both forbidden and deprecated).

**Ran** `hermex comply` in `fixtures/repos/all-rule-types` → exit 1, as asserted

**Config** [`fixtures/repos/all-rule-types/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/repos/all-rule-types/hermex.config.ts) · **Fixture** [`fixtures/repos/all-rule-types`](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/repos/all-rule-types) ([overview](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/repos/all-rule-types/README.md)) · **Case** [`comply-all-rule-types`](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/cases/comply-all-rule-types.md))

**Registry** offline, served from `fixtures/registry/timelines.ts` — no network

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-all-rule-types`</sub>

## Config

[`fixtures/repos/all-rule-types/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/repos/all-rule-types/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "includes": [
    "src/**/*.{tsx,jsx,ts,js}"
  ],
  "releaseAge": {
    "cacheDisabled": true
  },
  "rules": {
    "no-outdated-packages": [
      {
        "severity": "error",
        "patterns": [
          "react"
        ]
      }
    ],
    "no-deprecated-packages": [
      {
        "severity": "warn",
        "patterns": [
          "moment"
        ]
      }
    ],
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
    "require-files": [
      {
        "severity": "error",
        "patterns": [
          ".nvmrc"
        ]
      }
    ],
    "max-file-size": [
      {
        "severity": "warn",
        "patterns": [
          "assets/**/*.svg"
        ],
        "maxSize": "1kb",
        "message": "Compress it or serve it from the CDN"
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
    "require-packages": [
      {
        "severity": "error",
        "patterns": [
          "typescript"
        ],
        "message": "TypeScript is required"
      }
    ],
    "require-usage": [
      {
        "severity": "warn",
        "patterns": [
          "react"
        ],
        "minUsage": 10,
        "message": "Build on the shared UI kit"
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
          "license"
        ]
      }
    ],
    "no-package-fields": [
      {
        "severity": "warn",
        "patterns": [
          "publishConfig.registry"
        ],
        "message": "Publish to the public registry"
      }
    ],
    "require-engine-version": {
      "severity": "error",
      "range": ">=20",
      "message": "Minimum Node 20 required"
    },
    "require-codeowners": {
      "severity": "info",
      "requiredOwners": [
        "@org/platform"
      ],
      "message": "Every file needs a platform owner"
    }
  },
  "output": {
    "components": false,
    "patterns": false,
    "versus": false
  }
}
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.txt
+++ current/stdout.txt
@@ -22,6 +22,8 @@
 ├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
 │ require-engine-version │ 🔴 engines.node is >=16, required >=20 — Minimum Node 20 required                             │
 ├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
+│ require-usage          │ 🟡 react used 3 times, needs at least 10 — Build on the shared UI kit                         │
+├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
 │ max-file-size          │ 🟡 assets/**/*.svg over 1 KB (logo.svg at 1.4 KB) — Compress it or serve it from the CDN      │
 ├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
 │ package-fields         │ 🟡 field license missing in package.json                                                      │
@@ -35,7 +37,7 @@
 │ require-codeowners     │ 🔵 1 scanned file(s) have the wrong owner: src/legacy.tsx — Every file needs a platform owner │
 └────────────────────────┴───────────────────────────────────────────────────────────────────────────────────────────────┘
 
-6 errors, 4 warnings, 2 info
+6 errors, 5 warnings, 2 info
 
 📦 Packages
 
```

## Counted uses

Both branches count the same uses.

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 2</summary>

| Where | Code |
| --- | --- |
| [src/legacy.tsx:4](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/repos/all-rule-types/src/legacy.tsx#L4) | <code>return &#60;span&#62;&#123;useMemo(() =&#62; 'legacy', &#91;&#93;)&#125;&#60;/span&#62;;</code> |
| [src/owned.tsx:4](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/repos/all-rule-types/src/owned.tsx#L4) | <code>const &#91;open, setOpen&#93; = useState(false);</code> |

</details>

<details markdown="1"><summary><code>react</code>, render: 1</summary>

| Where | Code |
| --- | --- |
| [src/orphan.tsx:4](https://github.com/Gallevy/hermex/blob/38b94b725cf1590244ab2f40d563669c5f8234c6/fixtures/repos/all-rule-types/src/orphan.tsx#L4) | <code>return &#60;Fragment&#62;orphan&#60;/Fragment&#62;;</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
✔ Found 3 files
✔ Analysis complete! Analyzed 3/3 files
✔ Release age fetched

🔍 Rules

┌────────────────────────┬───────────────────────────────────────────────────────────────────────────────────────────────┐
│ Rule                   │ Description                                                                                   │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ no-packages            │ 🔴 moment is forbidden — Use date-fns or dayjs                                                │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ require-packages       │ 🔴 typescript not installed — TypeScript is required                                          │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ no-files               │ 🔴 jest.config.*, .babelrc detected (.babelrc, jest.config.js) — Use vitest + Vite            │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ require-files          │ 🔴 .nvmrc not found                                                                           │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ require-scripts        │ 🔴 script build, test missing in package.json — Required npm scripts                          │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ require-engine-version │ 🔴 engines.node is >=16, required >=20 — Minimum Node 20 required                             │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ require-usage          │ 🟡 react used 3 times, needs at least 10 — Build on the shared UI kit                         │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ max-file-size          │ 🟡 assets/**/*.svg over 1 KB (logo.svg at 1.4 KB) — Compress it or serve it from the CDN      │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ package-fields         │ 🟡 field license missing in package.json                                                      │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ package-fields         │ 🟡 field publishConfig.registry is forbidden in package.json — Publish to the public registry │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ no-deprecated-packages │ 🟡 moment is deprecated — Moment is in maintenance mode — prefer date-fns or dayjs            │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ require-codeowners     │ 🔵 1 scanned file(s) have no owner: src/orphan.tsx — Every file needs a platform owner        │
├────────────────────────┼───────────────────────────────────────────────────────────────────────────────────────────────┤
│ require-codeowners     │ 🔵 1 scanned file(s) have the wrong owner: src/legacy.tsx — Every file needs a platform owner │
└────────────────────────┴───────────────────────────────────────────────────────────────────────────────────────────────┘

6 errors, 5 warnings, 2 info

📦 Packages

┌─────────┬───────────┬─────────────────────────────────────┬────────────────────────────┐
│ Package │ Installed │ Minimum target                      │ Flags                      │
├─────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ react   │ 18.3.1    │ 🔴 19.0.2 (major, 340 days overdue) │                            │
├─────────┼───────────┼─────────────────────────────────────┼────────────────────────────┤
│ moment  │ 2.29.4    │ 🟡 2.30.1 (minor, 455 days overdue) │ 🔴 forbidden 🟡 deprecated │
└─────────┴───────────┴─────────────────────────────────────┴────────────────────────────┘

Notes:
  🔵 moment → deprecated: Moment is in maintenance mode — prefer date-fns or dayjs

1 error, 1 warning

🔴 Not compliant
  8 mandatory violations found
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}