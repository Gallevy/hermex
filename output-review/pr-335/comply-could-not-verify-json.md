---
layout: default
title: "comply-could-not-verify-json — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-could-not-verify-json`

_changed_

**Asserts** — The same run as JSON: `failedRegistryLookups` names the package the registry gave no answer for, so a script can tell "not checked" from "fixed" (#330).

**Ran** `hermex comply --format json` in `fixtures/repos/unreadable` → exit 2, as asserted

**Config** [`fixtures/repos/unreadable/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/7fbc960509748036f0b5174b2a8688f1d8a98f08/fixtures/repos/unreadable/hermex.config.ts) · **Fixture** [`fixtures/repos/unreadable`](https://github.com/Gallevy/hermex/blob/7fbc960509748036f0b5174b2a8688f1d8a98f08/fixtures/repos/unreadable) ([overview](https://github.com/Gallevy/hermex/blob/7fbc960509748036f0b5174b2a8688f1d8a98f08/fixtures/repos/unreadable/README.md)) · **Case** [`comply-could-not-verify-json`](https://github.com/Gallevy/hermex/blob/7fbc960509748036f0b5174b2a8688f1d8a98f08/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/7fbc960509748036f0b5174b2a8688f1d8a98f08/fixtures/cases/comply-could-not-verify-json.md))

**Environment** `HERMEX_FIXTURE_REGISTRY=http://127.0.0.1:9`

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-could-not-verify-json`</sub>

## Config

[`fixtures/repos/unreadable/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/7fbc960509748036f0b5174b2a8688f1d8a98f08/fixtures/repos/unreadable/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "registry": {
    "cacheDisabled": true
  },
  "rules": {
    "no-packages": [
      {
        "severity": "error",
        "patterns": [
          "lodash"
        ],
        "message": "Use es-toolkit"
      }
    ],
    "no-outdated-packages": [
      {
        "severity": "error",
        "patterns": [
          "react"
        ]
      }
    ]
  }
}
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.json
+++ current/stdout.json
@@ -38,6 +38,9 @@
   "versus": [],
   "ruleViolations": [],
   "pendingUpgrades": [],
+  "failedRegistryLookups": [
+    "react"
+  ],
   "compliance": {
     "status": "incomplete",
     "compliant": false,
```

## Counted uses

Both branches count the same uses.

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/app.tsx:4](https://github.com/Gallevy/hermex/blob/7fbc960509748036f0b5174b2a8688f1d8a98f08/fixtures/repos/unreadable/src/app.tsx#L4) | <code>const &#91;count&#93; = useState(0);</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "packageName": "hermex-fixture-unreadable",
  "commit": "6b37406fff0cca368468a237c60d4ee76e086730",
  "configHash": "bd92b5c0a8de",
  "summary": {
    "filesAnalyzed": 2,
    "filesFailed": 1,
    "lockfileFailed": false,
    "registryLookupsFailed": 1,
    "registryPackagesNotFound": 0,
    "packages": 1,
    "externalComponents": 0,
    "totalUsages": 1
  },
  "packages": [
    {
      "packageName": "react",
      "version": "18.3.1",
      "rootVersion": "18.3.1",
      "declaredIn": [
        "dependencies"
      ],
      "componentCount": 0,
      "usageCount": 1,
      "renderCount": 0,
      "callCount": 1,
      "otherCount": 0,
      "importingFileCount": 1,
      "percentage": 100,
      "hasVersionConflict": false,
      "allVersions": [
        "18.3.1"
      ]
    }
  ],
  "components": [],
  "versus": [],
  "ruleViolations": [],
  "pendingUpgrades": [],
  "failedRegistryLookups": [
    "react"
  ],
  "compliance": {
    "status": "incomplete",
    "compliant": false,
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
✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
✔ Found 3 files
✔ Analysis complete! Analyzed 2/3 files

⚠ 1 file(s) failed to parse:
  src/legacy.tsx
      x Unterminated regular expression
   ,-[src/legacy.tsx:4:60]
 3 | // The missing brace is the fixture: it hides the forbidden import above.
 4 | export const Legacy = () => <p>{debounce(() => {}, 1).name</p>;
   :                                                            ^^^^^
   `----


✔ Release age fetched (1 lookup failed)
```

</details>

{% endraw %}