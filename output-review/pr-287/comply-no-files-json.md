---
layout: default
title: "comply-no-files-json — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-no-files-json`

_changed_

**Asserts** — Nothing matched `includes`, in a repo that breaks its rules: the JSON is complete, with `filesAnalyzed: 0`, and the violations that need no source file still exit 1 (#272).

**Ran** `hermex comply --format json --config configs/no-files.config.ts` in `fixtures/` → exit 1, as asserted

**Config** [`fixtures/configs/no-files.config.ts`](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/configs/no-files.config.ts) · **Fixture** [`fixtures`](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures) ([overview](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/README.md)) · **Case** [`comply-no-files-json`](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/cases/comply-no-files-json.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-no-files-json`</sub>

## Config

[`fixtures/configs/no-files.config.ts`](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/configs/no-files.config.ts) — resolved, as the loader sees it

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
--- target/stdout.json
+++ current/stdout.json
@@ -152,7 +152,7 @@
       "entries": [
         {
           "packageName": "@design-system/foundation",
-          "count": 0,
+          "importingFileCount": 0,
           "usageCount": 0,
           "renderCount": 0,
           "callCount": 0,
@@ -162,7 +162,7 @@
         },
         {
           "packageName": "@new-system/arc",
-          "count": 0,
+          "importingFileCount": 0,
           "usageCount": 0,
           "renderCount": 0,
           "callCount": 0,
@@ -171,7 +171,7 @@
           "present": false
         }
       ],
-      "totalCount": 0
+      "totalImportingFileCount": 0
     },
     {
       "name": "Utility Library Migration",
@@ -182,7 +182,7 @@
       "entries": [
         {
           "packageName": "lodash",
-          "count": 0,
+          "importingFileCount": 0,
           "usageCount": 0,
           "renderCount": 0,
           "callCount": 0,
@@ -192,7 +192,7 @@
         },
         {
           "packageName": "es-toolkit",
-          "count": 0,
+          "importingFileCount": 0,
           "usageCount": 0,
           "renderCount": 0,
           "callCount": 0,
@@ -201,7 +201,7 @@
           "present": true
         }
       ],
-      "totalCount": 0
+      "totalImportingFileCount": 0
     }
   ],
   "ruleViolations": [
```

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "summary": {
    "filesAnalyzed": 0,
    "filesFailed": 0,
    "lockfileFailed": false,
    "registryLookupsFailed": 0,
    "registryPackagesNotFound": 0,
    "packages": 7,
    "externalComponents": 0,
    "totalUsages": 0
  },
  "packages": [
    {
      "packageName": "@design-system/foundation",
      "version": "2.5.3",
      "rootVersion": "2.5.3",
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
        "2.5.3"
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
      "renderCount": 0,
      "callCount": 0,
      "otherCount": 0,
      "importingFileCount": 0,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "1.39.10"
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
      "renderCount": 0,
      "callCount": 0,
      "otherCount": 0,
      "importingFileCount": 0,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "4.17.21"
      ]
    },
    {
      "packageName": "react",
      "version": "18.3.1",
      "rootVersion": "18.3.1",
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
    },
    {
      "packageName": "react-dom",
      "version": "18.3.1",
      "rootVersion": "18.3.1",
      "declaredIn": [],
      "componentCount": 0,
      "usageCount": 0,
      "renderCount": 0,
      "callCount": 0,
      "otherCount": 0,
      "importingFileCount": 0,
      "percentage": 0,
      "hasVersionConflict": false,
      "allVersions": [
        "18.3.1"
      ]
    }
  ],
  "components": [],
  "versus": [
    {
      "name": "Design System Migration",
      "packages": [
        "@design-system/foundation",
        "@new-system/arc"
      ],
      "entries": [
        {
          "packageName": "@design-system/foundation",
          "importingFileCount": 0,
          "usageCount": 0,
          "renderCount": 0,
          "callCount": 0,
          "otherCount": 0,
          "percentage": 0,
          "present": true
        },
        {
          "packageName": "@new-system/arc",
          "importingFileCount": 0,
          "usageCount": 0,
          "renderCount": 0,
          "callCount": 0,
          "otherCount": 0,
          "percentage": 0,
          "present": false
        }
      ],
      "totalImportingFileCount": 0
    },
    {
      "name": "Utility Library Migration",
      "packages": [
        "lodash",
        "es-toolkit"
      ],
      "entries": [
        {
          "packageName": "lodash",
          "importingFileCount": 0,
          "usageCount": 0,
          "renderCount": 0,
          "callCount": 0,
          "otherCount": 0,
          "percentage": 0,
          "present": true
        },
        {
          "packageName": "es-toolkit",
          "importingFileCount": 0,
          "usageCount": 0,
          "renderCount": 0,
          "callCount": 0,
          "otherCount": 0,
          "percentage": 0,
          "present": true
        }
      ],
      "totalImportingFileCount": 0
    }
  ],
  "ruleViolations": [
    {
      "ruleId": "no-packages",
      "severity": "error",
      "patterns": [
        "moment"
      ],
      "message": "Use date-fns or dayjs",
      "packageName": "moment"
    },
    {
      "ruleId": "require-packages",
      "severity": "error",
      "patterns": [
        "typescript"
      ],
      "message": "TypeScript is required"
    },
    {
      "ruleId": "require-files",
      "severity": "error",
      "patterns": [
        ".nvmrc"
      ]
    },
    {
      "ruleId": "require-files",
      "severity": "warn",
      "patterns": [
        ".editorconfig"
      ]
    }
  ],
  "pendingUpgrades": [],
  "compliance": {
    "status": "non-compliant",
    "compliant": false,
    "counts": {
      "errorRuleViolations": 3,
      "warningRuleViolations": 1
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
✖ No files found matching includes: no-such-directory/**/*.{tsx,jsx,ts,js}
```

</details>

{% endraw %}