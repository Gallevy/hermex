---
layout: default
title: "lockfile-pnpm-boot — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `lockfile-pnpm-boot`

_changed_

**Asserts** — pnpm 12's two-document pnpm-lock.yaml (a boot document for pnpm itself, then the project lockfile) produces the same inventory as its siblings, with pnpm's own binaries left out (#142).

**Ran** `hermex scan --format json` in `fixtures/repos/lockfile-pnpm-boot` → exit 0, as asserted

**Config** _none — the loader found no `hermex.config.ts` in the cwd, so this ran on schema defaults_ · **Fixture** [`fixtures/repos/lockfile-pnpm-boot`](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/lockfile-pnpm-boot) ([overview](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/lockfile-pnpm-boot/README.md)) · **Case** [`lockfile-pnpm-boot`](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/cases/lockfile-pnpm-boot.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter lockfile-pnpm-boot`</sub>

## Config

None. `src/config/loader.ts` looks for `hermex.config.ts` in the working directory and does not walk up, so this case runs on the built-in schema defaults.

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.json
+++ current/stdout.json
@@ -103,8 +103,11 @@
       ],
       "componentCount": 2,
       "usageCount": 2,
+      "renderCount": 2,
+      "callCount": 0,
+      "otherCount": 0,
       "importingFileCount": 1,
-      "percentage": 66.66666666666666,
+      "percentage": 50,
       "hasVersionConflict": false,
       "allVersions": [
         "2.5.0"
@@ -119,8 +122,11 @@
       ],
       "componentCount": 1,
       "usageCount": 1,
+      "renderCount": 1,
+      "callCount": 0,
+      "otherCount": 0,
       "importingFileCount": 1,
-      "percentage": 33.33333333333333,
+      "percentage": 25,
       "hasVersionConflict": false,
       "allVersions": [
         "1.2.3"
@@ -134,9 +140,12 @@
         "dependencies"
       ],
       "componentCount": 0,
-      "usageCount": 0,
+      "usageCount": 1,
+      "renderCount": 0,
+      "callCount": 1,
+      "otherCount": 0,
       "importingFileCount": 1,
-      "percentage": 0,
+      "percentage": 25,
       "hasVersionConflict": false,
       "allVersions": [
         "18.2.0"
@@ -151,6 +160,9 @@
       ],
       "componentCount": 0,
       "usageCount": 0,
+      "renderCount": 0,
+      "callCount": 0,
+      "otherCount": 0,
       "importingFileCount": 0,
       "percentage": 0,
       "hasVersionConflict": false,
```

## Counted uses

- <code>react</code>, call: 0 → 1

<details markdown="1"><summary><code>react</code>, call: 1 new</summary>

| Where | Code | On the target branch |
| --- | --- | --- |
| [src/usage.tsx:11](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L11) | <code>const &#91;open, setOpen&#93; = useState(false);</code> | not counted |

</details>

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/usage.tsx:11](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L11) | <code>const &#91;open, setOpen&#93; = useState(false);</code> |

</details>

<details markdown="1"><summary><code>@design-system/foundation</code>, render: 2</summary>

| Where | Code |
| --- | --- |
| [src/usage.tsx:13](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L13) | <code>&#60;Card&#62;</code> |
| [src/usage.tsx:15](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L15) | <code>&#60;Button onClick=&#123;() =&#62; setOpen(!open)&#125;&#62;toggle&#60;/Button&#62;</code> |

</details>

<details markdown="1"><summary><code>@old-system/ui</code>, render: 1</summary>

| Where | Code |
| --- | --- |
| [src/usage.tsx:14](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L14) | <code>&#60;LegacyBanner /&#62;</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "summary": {
    "filesAnalyzed": 1,
    "totalImports": 4,
    "totalComponents": 3,
    "totalUsagePatterns": 10,
    "patternCounts": [
      {
        "patternType": "imports.named",
        "displayName": "Named Imports",
        "count": 4
      },
      {
        "patternType": "usage.jsx",
        "displayName": "JSX Usage",
        "count": 3
      },
      {
        "patternType": "usage.props",
        "displayName": "Props Analyzed",
        "count": 3
      },
      {
        "patternType": "imports.default",
        "displayName": "Default Imports",
        "count": 0
      },
      {
        "patternType": "imports.namespace",
        "displayName": "Namespace Imports",
        "count": 0
      },
      {
        "patternType": "imports.named.aliased",
        "displayName": "Named Imports (aliased)",
        "count": 0
      },
      {
        "patternType": "usage.variables",
        "displayName": "Variable Assignments",
        "count": 0
      },
      {
        "patternType": "usage.destructuring",
        "displayName": "Destructuring",
        "count": 0
      },
      {
        "patternType": "usage.conditional",
        "displayName": "Conditional Usage",
        "count": 0
      },
      {
        "patternType": "usage.arrays",
        "displayName": "Array Mappings",
        "count": 0
      },
      {
        "patternType": "usage.objects",
        "displayName": "Object Mappings",
        "count": 0
      },
      {
        "patternType": "advanced.lazy",
        "displayName": "Lazy Loading",
        "count": 0
      },
      {
        "patternType": "advanced.dynamic",
        "displayName": "Dynamic Imports",
        "count": 0
      },
      {
        "patternType": "advanced.hoc",
        "displayName": "Higher-Order Components",
        "count": 0
      },
      {
        "patternType": "advanced.memo",
        "displayName": "Memoized Components",
        "count": 0
      },
      {
        "patternType": "advanced.forwardRef",
        "displayName": "Forward Refs",
        "count": 0
      },
      {
        "patternType": "advanced.portal",
        "displayName": "Portal Usage",
        "count": 0
      }
    ]
  },
  "packages": [
    {
      "packageName": "@design-system/foundation",
      "version": "2.5.0",
      "rootVersion": "2.5.0",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 2,
      "usageCount": 2,
      "renderCount": 2,
      "callCount": 0,
      "otherCount": 0,
      "importingFileCount": 1,
      "percentage": 50,
      "hasVersionConflict": false,
      "allVersions": [
        "2.5.0"
      ]
    },
    {
      "packageName": "@old-system/ui",
      "version": "1.2.3",
      "rootVersion": "1.2.3",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 1,
      "usageCount": 1,
      "renderCount": 1,
      "callCount": 0,
      "otherCount": 0,
      "importingFileCount": 1,
      "percentage": 25,
      "hasVersionConflict": false,
      "allVersions": [
        "1.2.3"
      ]
    },
    {
      "packageName": "react",
      "version": "18.2.0",
      "rootVersion": "18.2.0",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 0,
      "usageCount": 1,
      "renderCount": 0,
      "callCount": 1,
      "otherCount": 0,
      "importingFileCount": 1,
      "percentage": 25,
      "hasVersionConflict": false,
      "allVersions": [
        "18.2.0"
      ]
    },
    {
      "packageName": "react-dom",
      "version": "18.2.0",
      "rootVersion": "18.2.0",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 0,
      "usageCount": 0,
      "renderCount": 0,
      "callCount": 0,
      "otherCount": 0,
      "importingFileCount": 0,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "18.2.0"
      ]
    }
  ],
  "components": [
    {
      "name": "Card",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "src/usage.tsx"
      ]
    },
    {
      "name": "LegacyBanner",
      "source": "@old-system/ui",
      "count": 1,
      "files": [
        "src/usage.tsx"
      ]
    },
    {
      "name": "Button",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "src/usage.tsx"
      ]
    }
  ],
  "versus": [],
  "ruleViolations": [],
  "compliance": {
    "status": "compliant",
    "compliant": true,
    "counts": {
      "errorRuleViolations": 0,
      "warningRuleViolations": 0
    }
  }
}
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 7 packages
✔ Found 1 files
✔ Analysis complete! Analyzed 1/1 files
```

</details>

{% endraw %}