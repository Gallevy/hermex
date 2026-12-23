---
layout: default
title: "comply-release-age-json — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-release-age-json`

_changed_

**Asserts** — The machine-readable shape of hermex's most consequential rule, against the same recorded registry as comply-release-age — which until #189 no case pinned at all, since the only JSON case that reached this rule (comply-all-rule-types-json) covers a single package on a single path. Here the whole surface is visible at once: `packages[].releases` as policy-free facts (every resolved copy, what was published after each summarized per bump tier since #216, `latest`) and `ruleViolations[]` as the verdict (`overdueTier`, `daysOverdue`, `measuredVersion`, `target`, `targetClearsBreach`, `scope`). Between them these packages cover an overdue package with no in-window target (#26), one with a real cross-tier target (#57), one merely coming due, one at an 'off' entry that carries full facts and no violation, and a version conflict whose nested copy is overdue but out of scope. The split is the thing to read: identical `releases` would be produced under any thresholds, and every threshold-derived answer sits on the violation instead.

**Ran** `hermex comply --format json --config configs/release-age.config.ts` in `fixtures/` → exit 1, as asserted

**Config** [`fixtures/configs/release-age.config.ts`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/configs/release-age.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/README.md)) · **Case** [`comply-release-age-json`](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/e36faa7baa1f2d7f9efb68d0c8909755f883b1b4/fixtures/cases/comply-release-age-json.md))

**Registry** offline, served from `fixtures/registry/timelines.ts` — no network

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-release-age-json`</sub>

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
@@ -31,9 +34,12 @@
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
+      "percentage": 17.253521126760564,
       "hasVersionConflict": false,
       "allVersions": [
         "18.3.1"
@@ -63,14 +69,55 @@
       }
     },
     {
+      "packageName": "lodash",
+      "version": "4.17.21",
+      "rootVersion": "4.17.21",
+      "declaredIn": [
+        "dependencies"
+      ],
+      "componentCount": 0,
+      "usageCount": 4,
+      "renderCount": 0,
+      "callCount": 3,
+      "otherCount": 1,
+      "importingFileCount": 3,
+      "percentage": 1.4084507042253522,
+      "hasVersionConflict": false,
+      "allVersions": [
+        "4.17.21"
+      ]
+    },
+    {
+      "packageName": "es-toolkit",
+      "version": "1.39.10",
+      "rootVersion": "1.39.10",
+      "declaredIn": [
+        "dependencies"
+      ],
+      "componentCount": 0,
+      "usageCount": 2,
+      "renderCount": 0,
+      "callCount": 2,
+      "otherCount": 0,
+      "importingFileCount": 1,
+      "percentage": 0.7042253521126761,
+      "hasVersionConflict": false,
+      "allVersions": [
+        "1.39.10"
+      ]
+    },
+    {
       "packageName": "react-dom",
       "version": "18.3.1",
       "rootVersion": "18.3.1",
       "declaredIn": [],
       "componentCount": 0,
-      "usageCount": 0,
+      "usageCount": 1,
+      "renderCount": 0,
+      "callCount": 1,
+      "otherCount": 0,
       "importingFileCount": 1,
-      "percentage": 0,
+      "percentage": 0.35211267605633806,
       "hasVersionConflict": false,
       "allVersions": [
         "18.3.1"
@@ -100,38 +147,6 @@
       }
     },
     {
-      "packageName": "lodash",
-      "version": "4.17.21",
-      "rootVersion": "4.17.21",
-      "declaredIn": [
-        "dependencies"
-      ],
-      "componentCount": 0,
-      "usageCount": 0,
-      "importingFileCount": 3,
-      "percentage": 0,
-      "hasVersionConflict": false,
-      "allVersions": [
-        "4.17.21"
-      ]
-    },
-    {
-      "packageName": "es-toolkit",
-      "version": "1.39.10",
-      "rootVersion": "1.39.10",
-      "declaredIn": [
-        "dependencies"
-      ],
-      "componentCount": 0,
-      "usageCount": 0,
-      "importingFileCount": 1,
-      "percentage": 0,
-      "hasVersionConflict": false,
-      "allVersions": [
-        "1.39.10"
-      ]
-    },
-    {
       "packageName": "eslint",
       "version": null,
       "rootVersion": null,
@@ -140,6 +155,9 @@
       ],
       "componentCount": 0,
       "usageCount": 0,
+      "renderCount": 0,
+      "callCount": 0,
+      "otherCount": 0,
       "importingFileCount": 0,
       "percentage": 0,
       "hasVersionConflict": false,
@@ -154,6 +172,9 @@
       ],
       "componentCount": 0,
       "usageCount": 0,
+      "renderCount": 0,
+      "callCount": 0,
+      "otherCount": 0,
       "importingFileCount": 0,
       "percentage": 0,
       "hasVersionConflict": false,
@@ -190,11 +211,12 @@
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
@@ -202,10 +224,11 @@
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
@@ -213,10 +236,11 @@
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
@@ -224,10 +248,11 @@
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
@@ -255,16 +280,6 @@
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
@@ -273,35 +288,6 @@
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
@@ -359,14 +345,6 @@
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
@@ -391,15 +369,15 @@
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
@@ -407,8 +385,8 @@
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
@@ -506,14 +484,20 @@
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
@@ -530,14 +514,20 @@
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
      ],
      "releases": {
        "resolved": [
          {
            "version": "18.3.1",
            "isRoot": true,
            "tiers": {
              "major": {
                "count": 5,
                "oldest": {
                  "version": "19.0.0",
                  "releasedDaysAgo": 400
                },
                "newest": {
                  "version": "19.1.0",
                  "releasedDaysAgo": 10
                }
              }
            }
          }
        ],
        "latestVersion": "19.1.0",
        "latestReleasedDaysAgo": 10
      }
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
      ],
      "releases": {
        "resolved": [
          {
            "version": "18.3.1",
            "isRoot": true,
            "tiers": {
              "patch": {
                "count": 1,
                "oldest": {
                  "version": "18.3.2",
                  "releasedDaysAgo": 10
                },
                "newest": {
                  "version": "18.3.2",
                  "releasedDaysAgo": 10
                }
              }
            }
          }
        ],
        "latestVersion": "18.3.2",
        "latestReleasedDaysAgo": 10
      }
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
      ],
      "deprecated": "Moment is in maintenance mode — prefer date-fns or dayjs",
      "releases": {
        "resolved": [
          {
            "version": "2.29.4",
            "isRoot": true,
            "tiers": {
              "minor": {
                "count": 1,
                "oldest": {
                  "version": "2.30.1",
                  "releasedDaysAgo": 500
                },
                "newest": {
                  "version": "2.30.1",
                  "releasedDaysAgo": 500
                }
              }
            }
          }
        ],
        "latestVersion": "2.30.1",
        "latestReleasedDaysAgo": 500
      }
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
… 225 more line(s) — re-run locally for the full text.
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


✔ Release age fetched (3 packages skipped — registry unreachable or not found)
```

</details>

{% endraw %}