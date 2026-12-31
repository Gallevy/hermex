---
layout: default
title: "comply-corrupt-lockfile-json — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-corrupt-lockfile-json`

_changed_

**Asserts** — A lockfile that does not parse is not a repo with no packages: `status` is `incomplete`, `compliant` is false, and `summary.lockfileFailed` says why (#129).

**Ran** `hermex comply --format json` in `fixtures/repos/corrupt-lockfile` → exit 2, as asserted

**Config** _none — the loader found no `hermex.config.ts` in the cwd, so this ran on schema defaults_ · **Fixture** [`fixtures/repos/corrupt-lockfile`](https://github.com/Gallevy/hermex/blob/bb4d1ebb3b58e02335a31cd2930353577416c1e6/fixtures/repos/corrupt-lockfile) ([overview](https://github.com/Gallevy/hermex/blob/bb4d1ebb3b58e02335a31cd2930353577416c1e6/fixtures/repos/corrupt-lockfile/README.md)) · **Case** [`comply-corrupt-lockfile-json`](https://github.com/Gallevy/hermex/blob/bb4d1ebb3b58e02335a31cd2930353577416c1e6/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/bb4d1ebb3b58e02335a31cd2930353577416c1e6/fixtures/cases/comply-corrupt-lockfile-json.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-corrupt-lockfile-json`</sub>

## Config

None. `src/config/loader.ts` looks for `hermex.config.ts` in the working directory and does not walk up, so this case runs on the built-in schema defaults.

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.json
+++ current/stdout.json
@@ -1,5 +1,8 @@
 {
   "version": "<version>",
+  "packageName": "hermex-fixture-corrupt-lockfile",
+  "commit": "6b37406fff0cca368468a237c60d4ee76e086730",
+  "configHash": "6719ab58ad9f",
   "summary": {
     "filesAnalyzed": 1,
     "filesFailed": 0,
```

## Counted uses

Both branches count the same uses.

Every use this branch counts:

<details markdown="1"><summary><code>unknown</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/app.tsx:4](https://github.com/Gallevy/hermex/blob/bb4d1ebb3b58e02335a31cd2930353577416c1e6/fixtures/repos/corrupt-lockfile/src/app.tsx#L4) | <code>const &#91;count&#93; = useState(0);</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "packageName": "hermex-fixture-corrupt-lockfile",
  "commit": "6b37406fff0cca368468a237c60d4ee76e086730",
  "configHash": "6719ab58ad9f",
  "summary": {
    "filesAnalyzed": 1,
    "filesFailed": 0,
    "lockfileFailed": true,
    "registryLookupsFailed": 0,
    "registryPackagesNotFound": 0,
    "packages": 1,
    "externalComponents": 0,
    "totalUsages": 0
  },
  "packages": [
    {
      "packageName": "react",
      "version": null,
      "rootVersion": null,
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
      "allVersions": []
    }
  ],
  "components": [],
  "versus": [],
  "ruleViolations": [],
  "pendingUpgrades": [],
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
Warning: Could not parse package-lock.json: Expected property name or '}' in JSON at position 115 (line 6 column 1)
✔ Found npm lockfile (supports: v2, v3) - 0 packages
✔ Found 1 files
✔ Analysis complete! Analyzed 1/1 files
```

</details>

{% endraw %}