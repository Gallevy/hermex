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

**Config** _none — the loader found no `hermex.config.ts` in the cwd, so this ran on schema defaults_ · **Fixture** [`fixtures/repos/lockfile-pnpm-boot`](https://github.com/Gallevy/hermex/blob/db81ec7e3942ab7438377e071a8adf55e66fce7d/fixtures/repos/lockfile-pnpm-boot) ([overview](https://github.com/Gallevy/hermex/blob/db81ec7e3942ab7438377e071a8adf55e66fce7d/fixtures/repos/lockfile-pnpm-boot/README.md)) · **Case** [`lockfile-pnpm-boot`](https://github.com/Gallevy/hermex/blob/db81ec7e3942ab7438377e071a8adf55e66fce7d/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/db81ec7e3942ab7438377e071a8adf55e66fce7d/fixtures/cases/lockfile-pnpm-boot.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter lockfile-pnpm-boot`</sub>

## Config

None. `src/config/loader.ts` looks for `hermex.config.ts` in the working directory and does not walk up, so this case runs on the built-in schema defaults.

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.json
+++ current/stdout.json
@@ -92,7 +92,7 @@
     {
       "name": "Card",
       "source": "@design-system/foundation",
-      "count": 1,
+      "renderCount": 1,
       "files": [
         "src/usage.tsx"
       ]
@@ -100,7 +100,7 @@
     {
       "name": "LegacyBanner",
       "source": "@old-system/ui",
-      "count": 1,
+      "renderCount": 1,
       "files": [
         "src/usage.tsx"
       ]
@@ -108,7 +108,7 @@
     {
       "name": "Button",
       "source": "@design-system/foundation",
-      "count": 1,
+      "renderCount": 1,
       "files": [
         "src/usage.tsx"
       ]
```

## Counted uses

Both branches count the same uses.

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/usage.tsx:11](https://github.com/Gallevy/hermex/blob/db81ec7e3942ab7438377e071a8adf55e66fce7d/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L11) | <code>const &#91;open, setOpen&#93; = useState(false);</code> |

</details>

<details markdown="1"><summary><code>@design-system/foundation</code>, render: 2</summary>

| Where | Code |
| --- | --- |
| [src/usage.tsx:13](https://github.com/Gallevy/hermex/blob/db81ec7e3942ab7438377e071a8adf55e66fce7d/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L13) | <code>&#60;Card&#62;</code> |
| [src/usage.tsx:15](https://github.com/Gallevy/hermex/blob/db81ec7e3942ab7438377e071a8adf55e66fce7d/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L15) | <code>&#60;Button onClick=&#123;() =&#62; setOpen(!open)&#125;&#62;toggle&#60;/Button&#62;</code> |

</details>

<details markdown="1"><summary><code>@old-system/ui</code>, render: 1</summary>

| Where | Code |
| --- | --- |
| [src/usage.tsx:14](https://github.com/Gallevy/hermex/blob/db81ec7e3942ab7438377e071a8adf55e66fce7d/fixtures/repos/lockfile-pnpm-boot/src/usage.tsx#L14) | <code>&#60;LegacyBanner /&#62;</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.json</code></summary>

```json
{
  "version": "<version>",
  "summary": {
    "filesAnalyzed": 1,
    "filesFailed": 0,
    "lockfileFailed": false,
    "registryLookupsFailed": 0,
    "registryPackagesNotFound": 0,
    "packages": 4,
    "externalComponents": 3,
    "totalUsages": 4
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
      "renderCount": 1,
      "files": [
        "src/usage.tsx"
      ]
    },
    {
      "name": "LegacyBanner",
      "source": "@old-system/ui",
      "renderCount": 1,
      "files": [
        "src/usage.tsx"
      ]
    },
    {
      "name": "Button",
      "source": "@design-system/foundation",
      "renderCount": 1,
      "files": [
        "src/usage.tsx"
      ]
    }
  ],
  "versus": [],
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
✔ Found pnpm lockfile (supports: v5, v6, v9) - 7 packages
✔ Found 1 files
✔ Analysis complete! Analyzed 1/1 files
```

</details>

{% endraw %}