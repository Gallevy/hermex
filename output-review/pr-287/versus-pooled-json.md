---
layout: default
title: "versus-pooled-json — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `versus-pooled-json`

_changed_

**Asserts** — The JSON for pooled and named versus sides: members[] on each pooled side, and name on the two named ones (#274). packageName stays the joined patterns whether or not a side has a name.

**Ran** `hermex scan --format json` in `fixtures/repos/versus-pooled` → exit 0, as asserted

**Config** [`fixtures/repos/versus-pooled/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/hermex.config.ts) · **Fixture** [`fixtures/repos/versus-pooled`](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled) ([overview](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/README.md)) · **Case** [`versus-pooled-json`](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/cases/versus-pooled-json.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter versus-pooled-json`</sub>

## Config

[`fixtures/repos/versus-pooled/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "output": {
    "packages": false,
    "components": false,
    "rules": false
  },
  "versus": [
    {
      "name": "Design system (array)",
      "packages": [
        [
          "@acme/ui",
          "@acme/core",
          "@acme/icons"
        ],
        "@new/ds"
      ]
    },
    {
      "name": "Design system (glob)",
      "packages": [
        "@acme/*",
        "@new/ds"
      ]
    },
    {
      "name": "Design system (glob, icons excluded)",
      "packages": [
        [
          "@acme/*",
          "!@acme/icons"
        ],
        "@new/ds"
      ]
    },
    {
      "name": "Design system (named sides)",
      "packages": [
        {
          "name": "Old UI",
          "packages": [
            "@acme/*",
            "!@acme/icons"
          ]
        },
        {
          "name": "New UI",
          "packages": [
            "@new/ds"
          ]
        }
      ]
    }
  ]
}
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.json
+++ current/stdout.json
@@ -23,7 +23,7 @@
           "members": [
             {
               "packageName": "@acme/ui",
-              "count": 2,
+              "importingFileCount": 2,
               "usageCount": 3,
               "renderCount": 3,
               "callCount": 0,
@@ -31,7 +31,7 @@
             },
             {
               "packageName": "@acme/core",
-              "count": 1,
+              "importingFileCount": 1,
               "usageCount": 1,
               "renderCount": 0,
               "callCount": 1,
@@ -39,14 +39,14 @@
             },
             {
               "packageName": "@acme/icons",
-              "count": 1,
+              "importingFileCount": 1,
               "usageCount": 1,
               "renderCount": 1,
               "callCount": 0,
               "otherCount": 0
             }
           ],
-          "count": 2,
+          "importingFileCount": 2,
           "usageCount": 5,
           "renderCount": 4,
           "callCount": 1,
@@ -56,7 +56,7 @@
         },
         {
           "packageName": "@new/ds",
-          "count": 2,
+          "importingFileCount": 2,
           "usageCount": 3,
           "renderCount": 3,
           "callCount": 0,
@@ -65,7 +65,7 @@
           "present": true
         }
       ],
-      "totalCount": 4
+      "totalImportingFileCount": 4
     },
     {
       "name": "Design system (glob)",
@@ -79,7 +79,7 @@
           "members": [
             {
               "packageName": "@acme/ui",
-              "count": 2,
+              "importingFileCount": 2,
               "usageCount": 3,
               "renderCount": 3,
               "callCount": 0,
@@ -87,7 +87,7 @@
             },
             {
               "packageName": "@acme/core",
-              "count": 1,
+              "importingFileCount": 1,
               "usageCount": 1,
               "renderCount": 0,
               "callCount": 1,
@@ -95,14 +95,14 @@
             },
             {
               "packageName": "@acme/icons",
-              "count": 1,
+              "importingFileCount": 1,
               "usageCount": 1,
               "renderCount": 1,
               "callCount": 0,
               "otherCount": 0
             }
           ],
-          "count": 2,
+          "importingFileCount": 2,
           "usageCount": 5,
           "renderCount": 4,
           "callCount": 1,
@@ -112,7 +112,7 @@
         },
         {
           "packageName": "@new/ds",
-          "count": 2,
+          "importingFileCount": 2,
           "usageCount": 3,
           "renderCount": 3,
           "callCount": 0,
@@ -121,7 +121,7 @@
           "present": true
         }
       ],
-      "totalCount": 4
+      "totalImportingFileCount": 4
     },
     {
       "name": "Design system (glob, icons excluded)",
@@ -135,7 +135,7 @@
           "members": [
             {
               "packageName": "@acme/ui",
-              "count": 2,
+              "importingFileCount": 2,
               "usageCount": 3,
               "renderCount": 3,
               "callCount": 0,
@@ -143,14 +143,14 @@
             },
             {
               "packageName": "@acme/core",
-              "count": 1,
+              "importingFileCount": 1,
               "usageCount": 1,
               "renderCount": 0,
               "callCount": 1,
               "otherCount": 0
             }
           ],
-          "count": 2,
+          "importingFileCount": 2,
           "usageCount": 4,
           "renderCount": 3,
           "callCount": 1,
@@ -160,7 +160,7 @@
         },
         {
           "packageName": "@new/ds",
-          "count": 2,
+          "importingFileCount": 2,
           "usageCount": 3,
           "renderCount": 3,
           "callCount": 0,
@@ -169,7 +169,7 @@
           "present": true
         }
       ],
-      "totalCount": 4
+      "totalImportingFileCount": 4
     },
     {
       "name": "Design system (named sides)",
@@ -184,7 +184,7 @@
           "members": [
             {
               "packageName": "@acme/ui",
-              "count": 2,
+              "importingFileCount": 2,
               "usageCount": 3,
               "renderCount": 3,
               "callCount": 0,
@@ -192,14 +192,14 @@
             },
             {
               "packageName": "@acme/core",
-              "count": 1,
+              "importingFileCount": 1,
               "usageCount": 1,
               "renderCount": 0,
               "callCount": 1,
               "otherCount": 0
             }
           ],
-          "count": 2,
+          "importingFileCount": 2,
           "usageCount": 4,
           "renderCount": 3,
           "callCount": 1,
@@ -213,14 +213,14 @@
           "members": [
             {
               "packageName": "@new/ds",
-              "count": 2,
+              "importingFileCount": 2,
               "usageCount": 3,
               "renderCount": 3,
               "callCount": 0,
               "otherCount": 0
             }
           ],
-          "count": 2,
+          "importingFileCount": 2,
           "usageCount": 3,
           "renderCount": 3,
           "callCount": 0,
@@ -229,7 +229,7 @@
           "present": true
         }
       ],
-      "totalCount": 4
+      "totalImportingFileCount": 4
     }
   ],
   "ruleViolations": [],
```

## Counted uses

Both branches count the same uses.

Every use this branch counts:

<details markdown="1"><summary><code>@acme/core</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/legacy-page.tsx:5](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/src/legacy-page.tsx#L5) | <code>const theme = createTheme();</code> |

</details>

<details markdown="1"><summary><code>@acme/ui</code>, render: 3</summary>

| Where | Code |
| --- | --- |
| [src/legacy-page.tsx:8](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/src/legacy-page.tsx#L8) | <code>return &#60;Card theme=&#123;theme&#125; /&#62;;</code> |
| [src/legacy-settings.tsx:6](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/src/legacy-settings.tsx#L6) | <code>&#60;Panel&#62;</code> |
| [src/legacy-settings.tsx:7](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/src/legacy-settings.tsx#L7) | <code>&#60;Button&#62;</code> |

</details>

<details markdown="1"><summary><code>@acme/icons</code>, render: 1</summary>

| Where | Code |
| --- | --- |
| [src/legacy-settings.tsx:8](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/src/legacy-settings.tsx#L8) | <code>&#60;GearIcon /&#62;</code> |

</details>

<details markdown="1"><summary><code>@new/ds</code>, render: 3</summary>

| Where | Code |
| --- | --- |
| [src/new-page.tsx:5](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/src/new-page.tsx#L5) | <code>&#60;Card&#62;</code> |
| [src/new-page.tsx:6](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/src/new-page.tsx#L6) | <code>&#60;Button /&#62;</code> |
| [src/new-settings.tsx:4](https://github.com/Gallevy/hermex/blob/c077fc827dd1c327247fa849f00237497fe03020/fixtures/repos/versus-pooled/src/new-settings.tsx#L4) | <code>return &#60;Panel /&#62;;</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "summary": {
    "filesAnalyzed": 5,
    "filesFailed": 0,
    "lockfileFailed": false,
    "registryLookupsFailed": 0,
    "registryPackagesNotFound": 0,
    "packages": 5,
    "externalComponents": 7,
    "totalUsages": 8
  },
  "versus": [
    {
      "name": "Design system (array)",
      "packages": [
        "@acme/ui, @acme/core, @acme/icons",
        "@new/ds"
      ],
      "entries": [
        {
          "packageName": "@acme/ui, @acme/core, @acme/icons",
          "members": [
            {
              "packageName": "@acme/ui",
              "importingFileCount": 2,
              "usageCount": 3,
              "renderCount": 3,
              "callCount": 0,
              "otherCount": 0
            },
            {
              "packageName": "@acme/core",
              "importingFileCount": 1,
              "usageCount": 1,
              "renderCount": 0,
              "callCount": 1,
              "otherCount": 0
            },
            {
              "packageName": "@acme/icons",
              "importingFileCount": 1,
              "usageCount": 1,
              "renderCount": 1,
              "callCount": 0,
              "otherCount": 0
            }
          ],
          "importingFileCount": 2,
          "usageCount": 5,
          "renderCount": 4,
          "callCount": 1,
          "otherCount": 0,
          "percentage": 50,
          "present": true
        },
        {
          "packageName": "@new/ds",
          "importingFileCount": 2,
          "usageCount": 3,
          "renderCount": 3,
          "callCount": 0,
          "otherCount": 0,
          "percentage": 50,
          "present": true
        }
      ],
      "totalImportingFileCount": 4
    },
    {
      "name": "Design system (glob)",
      "packages": [
        "@acme/*",
        "@new/ds"
      ],
      "entries": [
        {
          "packageName": "@acme/*",
          "members": [
            {
              "packageName": "@acme/ui",
              "importingFileCount": 2,
              "usageCount": 3,
              "renderCount": 3,
              "callCount": 0,
              "otherCount": 0
            },
            {
              "packageName": "@acme/core",
              "importingFileCount": 1,
              "usageCount": 1,
              "renderCount": 0,
              "callCount": 1,
              "otherCount": 0
            },
            {
              "packageName": "@acme/icons",
              "importingFileCount": 1,
              "usageCount": 1,
              "renderCount": 1,
              "callCount": 0,
              "otherCount": 0
            }
          ],
          "importingFileCount": 2,
          "usageCount": 5,
          "renderCount": 4,
          "callCount": 1,
          "otherCount": 0,
          "percentage": 50,
          "present": true
        },
        {
          "packageName": "@new/ds",
          "importingFileCount": 2,
          "usageCount": 3,
          "renderCount": 3,
          "callCount": 0,
          "otherCount": 0,
          "percentage": 50,
          "present": true
        }
      ],
      "totalImportingFileCount": 4
    },
    {
      "name": "Design system (glob, icons excluded)",
      "packages": [
        "@acme/*, !@acme/icons",
        "@new/ds"
      ],
      "entries": [
        {
          "packageName": "@acme/*, !@acme/icons",
          "members": [
            {
              "packageName": "@acme/ui",
              "importingFileCount": 2,
              "usageCount": 3,
              "renderCount": 3,
              "callCount": 0,
              "otherCount": 0
            },
            {
              "packageName": "@acme/core",
              "importingFileCount": 1,
              "usageCount": 1,
              "renderCount": 0,
              "callCount": 1,
              "otherCount": 0
            }
          ],
          "importingFileCount": 2,
          "usageCount": 4,
          "renderCount": 3,
          "callCount": 1,
          "otherCount": 0,
          "percentage": 50,
          "present": true
        },
        {
          "packageName": "@new/ds",
          "importingFileCount": 2,
          "usageCount": 3,
          "renderCount": 3,
          "callCount": 0,
          "otherCount": 0,
          "percentage": 50,
          "present": true
        }
      ],
      "totalImportingFileCount": 4
    },
    {
      "name": "Design system (named sides)",
      "packages": [
        "@acme/*, !@acme/icons",
        "@new/ds"
      ],
      "entries": [
        {
          "packageName": "@acme/*, !@acme/icons",
          "name": "Old UI",
          "members": [
            {
              "packageName": "@acme/ui",
              "importingFileCount": 2,
              "usageCount": 3,
              "renderCount": 3,
              "callCount": 0,
              "otherCount": 0
            },
            {
              "packageName": "@acme/core",
              "importingFileCount": 1,
              "usageCount": 1,
              "renderCount": 0,
              "callCount": 1,
              "otherCount": 0
            }
          ],
          "importingFileCount": 2,
          "usageCount": 4,
          "renderCount": 3,
          "callCount": 1,
          "otherCount": 0,
          "percentage": 50,
          "present": true
        },
        {
          "packageName": "@new/ds",
          "name": "New UI",
          "members": [
            {
              "packageName": "@new/ds",
              "importingFileCount": 2,
              "usageCount": 3,
              "renderCount": 3,
              "callCount": 0,
              "otherCount": 0
            }
          ],
          "importingFileCount": 2,
          "usageCount": 3,
          "renderCount": 3,
          "callCount": 0,
          "otherCount": 0,
          "percentage": 50,
          "present": true
        }
      ],
      "totalImportingFileCount": 4
    }
  ],
  "ruleViolations": [],
  "pendingUpgrades": [],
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
✔ Found pnpm lockfile (supports: v5, v6, v9) - 5 packages
✔ Found 5 files
✔ Analysis complete! Analyzed 5/5 files
```

</details>

{% endraw %}