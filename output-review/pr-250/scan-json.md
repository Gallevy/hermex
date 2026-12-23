---
layout: default
title: "scan-json — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `scan-json`

_changed_

**Asserts** — The full JSON contract: summary.patternCounts (#80), every owned package in packages[], de-duplicated components (#78, #79), and the compliance block (#55). Also the imported axis (#174): packages[].importingFileCount beside usageCount — and usageCount split into renderCount, callCount and otherCount (#193): lodash and es-toolkit have calls and no renders — and versus[].count keyed on it, with present:false marking a configured package the repo does not have.

**Ran** `hermex scan --format json` in `fixtures/` → exit 0, as asserted

**Config** [`fixtures/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/hermex.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/README.md)) · **Case** [`scan-json`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/cases/scan-json.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter scan-json`</sub>

## Config

[`fixtures/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/hermex.config.ts) — resolved, as the loader sees it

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
--- target/stdout.json
+++ current/stdout.json
@@ -3,7 +3,7 @@
   "summary": {
     "filesAnalyzed": 21,
     "totalImports": 86,
-    "totalComponents": 35,
+    "totalComponents": 30,
     "totalUsagePatterns": 291
   },
   "packages": [
@@ -15,9 +15,12 @@
         "dependencies"
       ],
       "componentCount": 18,
-      "usageCount": 96,
+      "usageCount": 228,
+      "renderCount": 115,
+      "callCount": 0,
+      "otherCount": 113,
       "importingFileCount": 8,
-      "percentage": 90.56603773584906,
+      "percentage": 80.28169014084507,
       "hasVersionConflict": false,
       "allVersions": [
         "2.5.3"
@@ -31,23 +34,12 @@
         "dependencies"
       ],
       "componentCount": 1,
-      "usageCount": 10,
+      "usageCount": 49,
+      "renderCount": 10,
+      "callCount": 38,
+      "otherCount": 1,
       "importingFileCount": 6,
-      "percentage": 9.433962264150944,
-      "hasVersionConflict": false,
-      "allVersions": [
-        "18.3.1"
-      ]
-    },
-    {
-      "packageName": "react-dom",
-      "version": "18.3.1",
-      "rootVersion": "18.3.1",
-      "declaredIn": [],
-      "componentCount": 0,
-      "usageCount": 0,
-      "importingFileCount": 1,
-      "percentage": 0,
+      "percentage": 17.253521126760564,
       "hasVersionConflict": false,
       "allVersions": [
         "18.3.1"
@@ -61,9 +53,12 @@
         "dependencies"
       ],
       "componentCount": 0,
-      "usageCount": 0,
+      "usageCount": 4,
+      "renderCount": 0,
+      "callCount": 3,
+      "otherCount": 1,
       "importingFileCount": 3,
-      "percentage": 0,
+      "percentage": 1.4084507042253522,
       "hasVersionConflict": false,
       "allVersions": [
         "4.17.21"
@@ -77,15 +72,35 @@
         "dependencies"
       ],
       "componentCount": 0,
-      "usageCount": 0,
+      "usageCount": 2,
+      "renderCount": 0,
+      "callCount": 2,
+      "otherCount": 0,
       "importingFileCount": 1,
-      "percentage": 0,
+      "percentage": 0.7042253521126761,
       "hasVersionConflict": false,
       "allVersions": [
         "1.39.10"
       ]
     },
     {
+      "packageName": "react-dom",
+      "version": "18.3.1",
+      "rootVersion": "18.3.1",
+      "declaredIn": [],
+      "componentCount": 0,
+      "usageCount": 1,
+      "renderCount": 0,
+      "callCount": 1,
+      "otherCount": 0,
+      "importingFileCount": 1,
+      "percentage": 0.35211267605633806,
+      "hasVersionConflict": false,
+      "allVersions": [
+        "18.3.1"
+      ]
+    },
+    {
       "packageName": "eslint",
       "version": null,
       "rootVersion": null,
@@ -94,6 +109,9 @@
       ],
       "componentCount": 0,
       "usageCount": 0,
+      "renderCount": 0,
+      "callCount": 0,
+      "otherCount": 0,
       "importingFileCount": 0,
       "percentage": 0,
       "hasVersionConflict": false,
@@ -108,6 +126,9 @@
       ],
       "componentCount": 0,
       "usageCount": 0,
+      "renderCount": 0,
+      "callCount": 0,
+      "otherCount": 0,
       "importingFileCount": 0,
       "percentage": 0,
       "hasVersionConflict": false,
@@ -120,11 +141,12 @@
     {
       "name": "Button",
       "source": "@design-system/foundation",
-      "count": 36,
+      "count": 43,
       "files": [
         "patterns/01-direct-usage.tsx",
         "patterns/03-object-mapping.tsx",
         "patterns/04-lazy-loading.tsx",
+        "patterns/05-namespace-imports.tsx",
         "patterns/06-common-patterns.tsx",
         "patterns/07-comprehensive-usage.tsx"
       ]
@@ -132,10 +154,11 @@
     {
       "name": "Input",
       "source": "@design-system/foundation",
-      "count": 16,
+      "count": 21,
       "files": [
         "patterns/01-direct-usage.tsx",
         "patterns/03-object-mapping.tsx",
+        "patterns/05-namespace-imports.tsx",
         "patterns/06-common-patterns.tsx",
         "patterns/07-comprehensive-usage.tsx"
       ]
@@ -143,10 +166,11 @@
     {
       "name": "Typography",
       "source": "@design-system/foundation",
-      "count": 15,
+      "count": 18,
       "files": [
         "patterns/01-direct-usage.tsx",
         "patterns/04-lazy-loading.tsx",
+        "patterns/05-namespace-imports.tsx",
         "patterns/06-common-patterns.tsx",
         "patterns/07-comprehensive-usage.tsx"
       ]
@@ -154,10 +178,11 @@
     {
       "name": "Card",
       "source": "@design-system/foundation",
-      "count": 10,
+      "count": 14,
       "files": [
         "patterns/01-direct-usage.tsx",
         "patterns/03-object-mapping.tsx",
+        "patterns/05-namespace-imports.tsx",
         "patterns/06-common-patterns.tsx",
         "patterns/07-comprehensive-usage.tsx"
       ]
@@ -185,16 +210,6 @@
       ]
     },
     {
-      "name": "Foundation.Button",
-      "source": "unknown",
-      "count": 5,
-      "files": [
-        "patterns/05-namespace-imports.tsx",
-        "patterns/06-common-patterns.tsx",
-        "patterns/07-comprehensive-usage.tsx"
-      ]
-    },
-    {
       "name": "Child",
       "source": "@design-system/foundation",
       "count": 5,
@@ -203,35 +218,6 @@
       ]
     },
     {
-      "name": "Foundation.Input",
-      "source": "unknown",
-      "count": 4,
-      "files": [
-        "patterns/05-namespace-imports.tsx",
-        "patterns/06-common-patterns.tsx",
-        "patterns/07-comprehensive-usage.tsx"
-      ]
-    },
-    {
-      "name": "Foundation.Card",
-      "source": "unknown",
-      "count": 4,
-      "files": [
-        "patterns/05-namespace-imports.tsx",
-        "patterns/06-common-patterns.tsx",
-        "patterns/07-comprehensive-usage.tsx"
-      ]
-    },
-    {
-      "name": "Foundation.Typography",
-      "source": "unknown",
-      "count": 3,
-      "files": [
-        "patterns/05-namespace-imports.tsx",
-        "patterns/06-common-patterns.tsx"
-      ]
-    },
-    {
       "name": "CaseBoth",
       "source": "@design-system/foundation",
       "count": 2,
@@ -289,14 +275,6 @@
       ]
     },
     {
-      "name": "FoundationComponents.Button",
-      "source": "unknown",
-      "count": 1,
-      "files": [
-        "patterns/05-namespace-imports.tsx"
-      ]
-    },
-    {
       "name": "Icon",
       "source": "@design-system/foundation",
       "count": 1,
@@ -321,15 +299,15 @@
       ]
     },
     {
-      "name": "MyButton",
-      "source": "unknown",
+      "name": "Modal",
+      "source": "@design-system/foundation",
       "count": 1,
       "files": [
         "patterns/07-comprehensive-usage.tsx"
       ]
     },
     {
-      "name": "MyInput",
+      "name": "MyButton",
       "source": "unknown",
       "count": 1,
       "files": [
@@ -337,8 +315,8 @@
       ]
     },
     {
-      "name": "Modal",
-      "source": "@design-system/foundation",
+      "name": "MyInput",
+      "source": "unknown",
       "count": 1,
       "files": [
         "patterns/07-comprehensive-usage.tsx"
@@ -436,14 +414,20 @@
         {
           "packageName": "@design-system/foundation",
           "count": 8,
-          "renderCount": 96,
+          "usageCount": 228,
+          "renderCount": 115,
+          "callCount": 0,
+          "otherCount": 113,
           "percentage": 100,
           "present": true
         },
         {
           "packageName": "@new-system/arc",
           "count": 0,
+          "usageCount": 0,
           "renderCount": 0,
+          "callCount": 0,
+          "otherCount": 0,
           "percentage": 0,
           "present": false
         }
@@ -460,14 +444,20 @@
         {
           "packageName": "lodash",
           "count": 3,
+          "usageCount": 4,
           "renderCount": 0,
+          "callCount": 3,
+          "otherCount": 1,
           "percentage": 75,
           "present": true
         },
         {
           "packageName": "es-toolkit",
           "count": 1,
+          "usageCount": 2,
           "renderCount": 0,
+          "callCount": 2,
+          "otherCount": 0,
           "percentage": 25,
           "present": true
         }
```

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "summary": {
    "filesAnalyzed": 21,
    "totalImports": 86,
    "totalComponents": 30,
    "totalUsagePatterns": 291
  },
  "packages": [
    {
      "packageName": "@design-system/foundation",
      "version": "2.5.3",
      "rootVersion": "2.5.3",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 18,
      "usageCount": 228,
      "renderCount": 115,
      "callCount": 0,
      "otherCount": 113,
      "importingFileCount": 8,
      "percentage": 80.28169014084507,
      "hasVersionConflict": false,
      "allVersions": [
        "2.5.3"
      ]
    },
    {
      "packageName": "react",
      "version": "18.3.1",
      "rootVersion": "18.3.1",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 1,
      "usageCount": 49,
      "renderCount": 10,
      "callCount": 38,
      "otherCount": 1,
      "importingFileCount": 6,
      "percentage": 17.253521126760564,
      "hasVersionConflict": false,
      "allVersions": [
        "18.3.1"
      ]
    },
    {
      "packageName": "lodash",
      "version": "4.17.21",
      "rootVersion": "4.17.21",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 0,
      "usageCount": 4,
      "renderCount": 0,
      "callCount": 3,
      "otherCount": 1,
      "importingFileCount": 3,
      "percentage": 1.4084507042253522,
      "hasVersionConflict": false,
      "allVersions": [
        "4.17.21"
      ]
    },
    {
      "packageName": "es-toolkit",
      "version": "1.39.10",
      "rootVersion": "1.39.10",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 0,
      "usageCount": 2,
      "renderCount": 0,
      "callCount": 2,
      "otherCount": 0,
      "importingFileCount": 1,
      "percentage": 0.7042253521126761,
      "hasVersionConflict": false,
      "allVersions": [
        "1.39.10"
      ]
    },
    {
      "packageName": "react-dom",
      "version": "18.3.1",
      "rootVersion": "18.3.1",
      "declaredIn": [],
      "componentCount": 0,
      "usageCount": 1,
      "renderCount": 0,
      "callCount": 1,
      "otherCount": 0,
      "importingFileCount": 1,
      "percentage": 0.35211267605633806,
      "hasVersionConflict": false,
      "allVersions": [
        "18.3.1"
      ]
    },
    {
      "packageName": "eslint",
      "version": null,
      "rootVersion": null,
      "declaredIn": [
        "devDependencies"
      ],
      "componentCount": 0,
      "usageCount": 0,
      "renderCount": 0,
      "callCount": 0,
      "otherCount": 0,
      "importingFileCount": 0,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": []
    },
    {
      "packageName": "moment",
      "version": "2.29.4",
      "rootVersion": "2.29.4",
      "declaredIn": [
        "devDependencies"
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
        "2.29.4"
      ]
    }
  ],
  "components": [
    {
      "name": "Button",
      "source": "@design-system/foundation",
      "count": 43,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
        "patterns/04-lazy-loading.tsx",
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Input",
      "source": "@design-system/foundation",
      "count": 21,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Typography",
      "source": "@design-system/foundation",
      "count": 18,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/04-lazy-loading.tsx",
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Card",
      "source": "@design-system/foundation",
      "count": 14,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Suspense",
      "source": "react",
      "count": 10,
      "files": [
        "patterns/04-lazy-loading.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Card",
      "source": "unknown",
      "count": 5,
      "files": [
        "aliasing/01-plain.tsx",
        "aliasing/02-alias.tsx",
        "aliasing/03-alias-again.tsx",
        "aliasing/04-plain-again.tsx",
        "patterns/05-namespace-imports.tsx"
      ]
    },
    {
      "name": "Child",
      "source": "@design-system/foundation",
      "count": 5,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseBoth",
      "source": "@design-system/foundation",
      "count": 2,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "Button",
      "source": "unknown",
      "count": 2,
      "files": [
        "versus/01-collision-classic-button.tsx",
        "versus/02-collision-pulse-button.tsx"
      ]
    },
    {
      "name": "Doc",
      "source": "local",
      "count": 1,
      "files": [
        "declarations/consumer.tsx"
      ]
    },
    {
      "name": "PrimaryButton",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/02-variable-assignment.tsx"
      ]
    },
    {
      "name": "UserInput",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/02-variable-assignment.tsx"
      ]
    },
    {
      "name": "InfoCard",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/02-variable-assignment.tsx"
      ]
    },
    {
      "name": "Typography",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/05-namespace-imports.tsx"
      ]
    },
    {
      "name": "Icon",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/06-common-patterns.tsx"
      ]
    },
    {
      "name": "SaveButton",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/06-common-patterns.tsx"
      ]
    },
    {
      "name": "UserCard",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/06-common-patterns.tsx"
      ]
    },
    {
      "name": "Modal",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "MyButton",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "MyInput",
      "source": "unknown",
      "count": 1,
      "files": [
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "CaseChild",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseCond",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseMap",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseVar",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseReturn",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseAttr",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseAttrSelfClosing",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseAttrCond",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseAttrHost",
      "source": "@design-system/foundation",
      "count": 1,
      "files": [
        "patterns/09-jsx-in-attributes.tsx"
      ]
    },
    {
      "name": "CaseAttrFragment",
      "source": "@design-system/foundation",
      "count": 1,
… 109 more line(s) — re-run locally for the full text.
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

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
```

</details>

{% endraw %}