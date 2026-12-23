---
layout: default
title: "scan-json — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `scan-json`

_changed_

**Asserts** — The full JSON contract: summary.patternCounts (#80), every owned package in packages[], de-duplicated components (#78, #79), and the compliance block (#55). Also the imported axis (#174): packages[].importingFileCount beside usageCount — lodash and es-toolkit read non-zero on the first and 0 on the second — and versus[].count keyed on it, with present:false marking a configured package the repo does not have.

**Ran** `hermex scan --format json` in `fixtures/` → exit 0, as asserted

**Config** [`fixtures/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/b1243d8777a350d5b658698ed77ed483b1ae120f/fixtures/hermex.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/b1243d8777a350d5b658698ed77ed483b1ae120f/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/b1243d8777a350d5b658698ed77ed483b1ae120f/fixtures/README.md)) · **Case** [`scan-json`](https://github.com/Gallevy/hermex/blob/b1243d8777a350d5b658698ed77ed483b1ae120f/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/b1243d8777a350d5b658698ed77ed483b1ae120f/fixtures/cases/scan-json.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter scan-json`</sub>

## Config

[`fixtures/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/b1243d8777a350d5b658698ed77ed483b1ae120f/fixtures/hermex.config.ts) — resolved, as the loader sees it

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
@@ -15,9 +15,9 @@
         "dependencies"
       ],
       "componentCount": 18,
-      "usageCount": 33,
+      "usageCount": 96,
       "importingFileCount": 8,
-      "percentage": 91.66666666666666,
+      "percentage": 90.56603773584906,
       "hasVersionConflict": false,
       "allVersions": [
         "2.5.3"
@@ -31,9 +31,9 @@
         "dependencies"
       ],
       "componentCount": 1,
-      "usageCount": 3,
+      "usageCount": 10,
       "importingFileCount": 6,
-      "percentage": 8.333333333333332,
+      "percentage": 9.433962264150944,
       "hasVersionConflict": false,
       "allVersions": [
         "18.3.1"
@@ -120,7 +120,7 @@
     {
       "name": "Button",
       "source": "@design-system/foundation",
-      "count": 6,
+      "count": 36,
       "files": [
         "patterns/01-direct-usage.tsx",
         "patterns/03-object-mapping.tsx",
@@ -130,21 +130,9 @@
       ]
     },
     {
-      "name": "Card",
-      "source": "unknown",
-      "count": 5,
-      "files": [
-        "aliasing/01-plain.tsx",
-        "aliasing/02-alias.tsx",
-        "aliasing/03-alias-again.tsx",
-        "aliasing/04-plain-again.tsx",
-        "patterns/05-namespace-imports.tsx"
-      ]
-    },
-    {
       "name": "Input",
       "source": "@design-system/foundation",
-      "count": 5,
+      "count": 16,
       "files": [
         "patterns/01-direct-usage.tsx",
         "patterns/03-object-mapping.tsx",
@@ -153,23 +141,23 @@
       ]
     },
     {
-      "name": "Card",
+      "name": "Typography",
       "source": "@design-system/foundation",
-      "count": 4,
+      "count": 15,
       "files": [
         "patterns/01-direct-usage.tsx",
-        "patterns/03-object-mapping.tsx",
+        "patterns/04-lazy-loading.tsx",
         "patterns/06-common-patterns.tsx",
         "patterns/07-comprehensive-usage.tsx"
       ]
     },
     {
-      "name": "Typography",
+      "name": "Card",
       "source": "@design-system/foundation",
-      "count": 4,
+      "count": 10,
       "files": [
         "patterns/01-direct-usage.tsx",
-        "patterns/04-lazy-loading.tsx",
+        "patterns/03-object-mapping.tsx",
         "patterns/06-common-patterns.tsx",
         "patterns/07-comprehensive-usage.tsx"
       ]
@@ -177,7 +165,7 @@
     {
       "name": "Suspense",
       "source": "react",
-      "count": 3,
+      "count": 10,
       "files": [
         "patterns/04-lazy-loading.tsx",
         "patterns/06-common-patterns.tsx",
@@ -185,9 +173,21 @@
       ]
     },
     {
+      "name": "Card",
+      "source": "unknown",
+      "count": 5,
+      "files": [
+        "aliasing/01-plain.tsx",
+        "aliasing/02-alias.tsx",
+        "aliasing/03-alias-again.tsx",
+        "aliasing/04-plain-again.tsx",
+        "patterns/05-namespace-imports.tsx"
+      ]
+    },
+    {
       "name": "Foundation.Button",
       "source": "unknown",
-      "count": 3,
+      "count": 5,
       "files": [
         "patterns/05-namespace-imports.tsx",
         "patterns/06-common-patterns.tsx",
@@ -195,9 +195,17 @@
       ]
     },
     {
+      "name": "Child",
+      "source": "@design-system/foundation",
+      "count": 5,
+      "files": [
+        "patterns/09-jsx-in-attributes.tsx"
+      ]
+    },
+    {
       "name": "Foundation.Input",
       "source": "unknown",
-      "count": 3,
+      "count": 4,
       "files": [
         "patterns/05-namespace-imports.tsx",
         "patterns/06-common-patterns.tsx",
@@ -207,7 +215,7 @@
     {
       "name": "Foundation.Card",
       "source": "unknown",
-      "count": 3,
+      "count": 4,
       "files": [
         "patterns/05-namespace-imports.tsx",
         "patterns/06-common-patterns.tsx",
@@ -217,13 +225,21 @@
     {
       "name": "Foundation.Typography",
       "source": "unknown",
-      "count": 2,
+      "count": 3,
       "files": [
         "patterns/05-namespace-imports.tsx",
         "patterns/06-common-patterns.tsx"
       ]
     },
     {
+      "name": "CaseBoth",
+      "source": "@design-system/foundation",
+      "count": 2,
+      "files": [
+        "patterns/09-jsx-in-attributes.tsx"
+      ]
+    },
+    {
       "name": "Button",
       "source": "unknown",
       "count": 2,
@@ -369,14 +385,6 @@
       ]
     },
     {
-      "name": "Child",
-      "source": "@design-system/foundation",
-      "count": 1,
-      "files": [
-        "patterns/09-jsx-in-attributes.tsx"
-      ]
-    },
-    {
       "name": "CaseAttr",
       "source": "@design-system/foundation",
       "count": 1,
@@ -415,14 +423,6 @@
       "files": [
         "patterns/09-jsx-in-attributes.tsx"
       ]
-    },
-    {
-      "name": "CaseBoth",
-      "source": "@design-system/foundation",
-      "count": 1,
-      "files": [
-        "patterns/09-jsx-in-attributes.tsx"
-      ]
     }
   ],
   "versus": [
@@ -436,7 +436,7 @@
         {
           "packageName": "@design-system/foundation",
           "count": 8,
-          "renderCount": 33,
+          "renderCount": 96,
           "percentage": 100,
           "present": true
         },
```

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "summary": {
    "filesAnalyzed": 21,
    "totalImports": 86,
    "totalComponents": 35,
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
      "usageCount": 96,
      "importingFileCount": 8,
      "percentage": 90.56603773584906,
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
      "usageCount": 10,
      "importingFileCount": 6,
      "percentage": 9.433962264150944,
      "hasVersionConflict": false,
      "allVersions": [
        "18.3.1"
      ]
    },
    {
      "packageName": "react-dom",
      "version": "18.3.1",
      "rootVersion": "18.3.1",
      "declaredIn": [],
      "componentCount": 0,
      "usageCount": 0,
      "importingFileCount": 1,
      "percentage": 0,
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
      "usageCount": 0,
      "importingFileCount": 3,
      "percentage": 0,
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
      "usageCount": 0,
      "importingFileCount": 1,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "1.39.10"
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
      "count": 36,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
        "patterns/04-lazy-loading.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Input",
      "source": "@design-system/foundation",
      "count": 16,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Typography",
      "source": "@design-system/foundation",
      "count": 15,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/04-lazy-loading.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Card",
      "source": "@design-system/foundation",
      "count": 10,
      "files": [
        "patterns/01-direct-usage.tsx",
        "patterns/03-object-mapping.tsx",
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
      "name": "Foundation.Button",
      "source": "unknown",
      "count": 5,
      "files": [
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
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
      "name": "Foundation.Input",
      "source": "unknown",
      "count": 4,
      "files": [
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Foundation.Card",
      "source": "unknown",
      "count": 4,
      "files": [
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx",
        "patterns/07-comprehensive-usage.tsx"
      ]
    },
    {
      "name": "Foundation.Typography",
      "source": "unknown",
      "count": 3,
      "files": [
        "patterns/05-namespace-imports.tsx",
        "patterns/06-common-patterns.tsx"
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
      "name": "FoundationComponents.Button",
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
      "name": "Modal",
      "source": "@design-system/foundation",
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
… 119 more line(s) — re-run locally for the full text.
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