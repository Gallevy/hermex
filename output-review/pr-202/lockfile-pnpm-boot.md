---
layout: default
title: "lockfile-pnpm-boot — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `lockfile-pnpm-boot`

_no baseline_

**Asserts** — pnpm 12's two-document pnpm-lock.yaml (a boot document for pnpm itself, then the project lockfile) produces the same inventory as its siblings, with pnpm's own binaries left out (#142).

**Ran** `hermex scan --format json` in `fixtures/repos/lockfile-pnpm-boot` → exit 0, as asserted

**Config** _none — the loader found no `hermex.config.ts` in the cwd, so this ran on schema defaults_ · **Fixture** [`fixtures/repos/lockfile-pnpm-boot`](https://github.com/Gallevy/hermex/blob/d79aae6c0069db2252b2cdee73007cce5f4b7e85/fixtures/repos/lockfile-pnpm-boot) ([overview](https://github.com/Gallevy/hermex/blob/d79aae6c0069db2252b2cdee73007cce5f4b7e85/fixtures/repos/lockfile-pnpm-boot/README.md)) · **Case** [`lockfile-pnpm-boot`](https://github.com/Gallevy/hermex/blob/d79aae6c0069db2252b2cdee73007cce5f4b7e85/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/d79aae6c0069db2252b2cdee73007cce5f4b7e85/fixtures/cases/lockfile-pnpm-boot.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter lockfile-pnpm-boot`</sub>

## Config

None. `src/config/loader.ts` looks for `hermex.config.ts` in the working directory and does not walk up, so this case runs on the built-in schema defaults.

## No baseline

The target branch's build ran this case and printed nothing to stdout (it exited -1). There is no baseline, so the diff below has no left-hand side: every added line is the whole output appearing, not changing, and the removed lines are the reference's own error output going away.

This is what a config key the target branch's schema does not recognise looks like, and it resolves itself the moment this merges. What it is not is an output change anyone can read from the diff.

The reference build's stderr:

```text
fixtures/repos/lockfile-pnpm-boot does not exist at 529997f — this case is new in this branch.
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/exit-code.txt
+++ current/exit-code.txt
@@ -0,0 +1,2 @@
+0
+

--- target/stdout.json
+++ current/stdout.json
@@ -0,0 +1,199 @@
+{
+  "version": "<version>",
+  "summary": {
+    "filesAnalyzed": 1,
+    "totalImports": 4,
+    "totalComponents": 3,
+    "totalUsagePatterns": 10,
+    "patternCounts": [
+      {
+        "patternType": "imports.named",
+        "displayName": "Named Imports",
+        "count": 4
+      },
+      {
+        "patternType": "usage.jsx",
+        "displayName": "JSX Usage",
+        "count": 3
+      },
+      {
+        "patternType": "usage.props",
+        "displayName": "Props Analyzed",
+        "count": 3
+      },
+      {
+        "patternType": "imports.default",
+        "displayName": "Default Imports",
+        "count": 0
+      },
+      {
+        "patternType": "imports.namespace",
+        "displayName": "Namespace Imports",
+        "count": 0
+      },
+      {
+        "patternType": "imports.named.aliased",
+        "displayName": "Named Imports (aliased)",
+        "count": 0
+      },
+      {
+        "patternType": "usage.variables",
+        "displayName": "Variable Assignments",
+        "count": 0
+      },
+      {
+        "patternType": "usage.destructuring",
+        "displayName": "Destructuring",
+        "count": 0
+      },
+      {
+        "patternType": "usage.conditional",
+        "displayName": "Conditional Usage",
+        "count": 0
+      },
+      {
+        "patternType": "usage.arrays",
+        "displayName": "Array Mappings",
+        "count": 0
+      },
+      {
+        "patternType": "usage.objects",
+        "displayName": "Object Mappings",
+        "count": 0
+      },
+      {
+        "patternType": "advanced.lazy",
+        "displayName": "Lazy Loading",
+        "count": 0
+      },
+      {
+        "patternType": "advanced.dynamic",
+        "displayName": "Dynamic Imports",
+        "count": 0
+      },
+      {
+        "patternType": "advanced.hoc",
+        "displayName": "Higher-Order Components",
+        "count": 0
+      },
+      {
+        "patternType": "advanced.memo",
+        "displayName": "Memoized Components",
+        "count": 0
+      },
+      {
+        "patternType": "advanced.forwardRef",
+        "displayName": "Forward Refs",
+        "count": 0
+      },
+      {
+        "patternType": "advanced.portal",
+        "displayName": "Portal Usage",
+        "count": 0
+      }
+    ]
+  },
+  "packages": [
+    {
+      "packageName": "@design-system/foundation",
+      "version": "2.5.0",
+      "rootVersion": "2.5.0",
+      "declaredIn": [
+        "dependencies"
+      ],
+      "componentCount": 2,
+      "usageCount": 2,
+      "importingFileCount": 1,
+      "percentage": 66.66666666666666,
+      "hasVersionConflict": false,
+      "allVersions": [
+        "2.5.0"
+      ]
+    },
+    {
+      "packageName": "@old-system/ui",
+      "version": "1.2.3",
+      "rootVersion": "1.2.3",
+      "declaredIn": [
+        "dependencies"
+      ],
+      "componentCount": 1,
+      "usageCount": 1,
+      "importingFileCount": 1,
+      "percentage": 33.33333333333333,
+      "hasVersionConflict": false,
+      "allVersions": [
+        "1.2.3"
+      ]
+    },
+    {
+      "packageName": "react",
+      "version": "18.2.0",
+      "rootVersion": "18.2.0",
+      "declaredIn": [
+        "dependencies"
+      ],
+      "componentCount": 0,
+      "usageCount": 0,
+      "importingFileCount": 1,
+      "percentage": 0,
+      "hasVersionConflict": false,
+      "allVersions": [
+        "18.2.0"
+      ]
+    },
+    {
+      "packageName": "react-dom",
+      "version": "18.2.0",
+      "rootVersion": "18.2.0",
+      "declaredIn": [
+        "dependencies"
+      ],
+      "componentCount": 0,
+      "usageCount": 0,
+      "importingFileCount": 0,
+      "percentage": 0,
+      "hasVersionConflict": false,
+      "allVersions": [
+        "18.2.0"
+      ]
+    }
+  ],
+  "components": [
+    {
+      "name": "Card",
+      "source": "@design-system/foundation",
+      "count": 1,
+      "files": [
+        "src/usage.tsx"
+      ]
+    },
+    {
+      "name": "LegacyBanner",
+      "source": "@old-system/ui",
+      "count": 1,
+      "files": [
+        "src/usage.tsx"
+      ]
+    },
+    {
+      "name": "Button",
+      "source": "@design-system/foundation",
+      "count": 1,
+      "files": [
+        "src/usage.tsx"
+      ]
+    }
+  ],
+  "versus": [],
+  "ruleViolations": [],
+  "compliance": {
+    "status": "compliant",
+    "compliant": true,
+    "counts": {
+      "errorRuleViolations": 0,
+      "warningRuleViolations": 0
+    }
+  }
+}
+

--- target/stderr.txt
+++ current/stderr.txt
@@ -0,0 +1,6 @@
+hermex v<version>
+- Parsing lockfile...
+✔ Found pnpm lockfile (supports: v5, v6, v9) - 7 packages
+✔ Found 1 files
+✔ Analysis complete! Analyzed 1/1 files
+
```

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
      "importingFileCount": 1,
      "percentage": 66.66666666666666,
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
      "importingFileCount": 1,
      "percentage": 33.33333333333333,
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
      "usageCount": 0,
      "importingFileCount": 1,
      "percentage": 0,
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