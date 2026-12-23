---
layout: default
title: "release-age-root-scope — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `release-age-root-scope`

_unchanged_

**Asserts** — scope: root enforces only the direct copy, and still surfaces the overdue nested copy as an advisory breach rather than hiding it. The `error` entry also names @hermex/widget-runtime, which is purely transitive: under root it cannot fail, so it is neither looked up nor listed (#219).

**Ran** `hermex comply` in `fixtures/repos/version-conflict` → exit 1, as asserted

**Config** [`fixtures/repos/version-conflict/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/hermex.config.ts) · **Fixture** [`fixtures/repos/version-conflict`](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict) ([overview](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/README.md)) · **Case** [`release-age-root-scope`](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/cases/release-age-root-scope.md))

**Registry** offline, served from `fixtures/registry/timelines.ts` — no network

<sub>Reproduce locally: `pnpm run test:output -- --filter release-age-root-scope`</sub>

## Config

[`fixtures/repos/version-conflict/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "releaseAge": {
    "cacheDisabled": true
  },
  "rules": {
    "no-outdated-packages": [
      {
        "severity": "error",
        "patterns": [
          "react",
          "@hermex/widget-runtime"
        ],
        "scope": "root"
      }
    ]
  },
  "output": {
    "components": false,
    "patterns": false,
    "versus": false
  }
}
```

## Counted uses

- <code>react</code>, call: 0 → 1
- <code>local</code>, other: 0 → 2

<details markdown="1"><summary><code>react</code>, call: 1 new</summary>

| Where | Code | On the target branch |
| --- | --- | --- |
| [src/app.tsx:4](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/src/app.tsx#L4) | <code>const &#91;n, setN&#93; = useState(0);</code> | not counted |

</details>

<details markdown="1"><summary><code>local</code>, other: 2 new</summary>

| Where | Code | On the target branch |
| --- | --- | --- |
| [tree.config.ts:5](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/tree.config.ts#L5) | <code>...base,</code> | not counted |
| [tree.config.ts:7](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/tree.config.ts#L7) | <code>...base.rules,</code> | not counted |

</details>

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/app.tsx:4](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/src/app.tsx#L4) | <code>const &#91;n, setN&#93; = useState(0);</code> |

</details>

<details markdown="1"><summary><code>local</code>, other: 2</summary>

| Where | Code |
| --- | --- |
| [tree.config.ts:5](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/tree.config.ts#L5) | <code>...base,</code> |
| [tree.config.ts:7](https://github.com/Gallevy/hermex/blob/ab7b88ff016ad2e8957556a381dd4d6c523ae4ff/fixtures/repos/version-conflict/tree.config.ts#L7) | <code>...base.rules,</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 3 packages
✔ Found 3 files
✔ Analysis complete! Analyzed 3/3 files
✔ Release age fetched

📦 Packages

┌───────────────────────┬───────────┬─────────────────────────────────────┐
│ Package               │ Installed │ Minimum target                      │
├───────────────────────┼───────────┼─────────────────────────────────────┤
│ react                 │ 18.3.1    │ 🔴 19.0.2 (major, 340 days overdue) │
├───────────────────────┼───────────┼─────────────────────────────────────┤
│ @hermex/legacy-widget │ 1.0.0     │ 🟡 2.1.0 (major, 240 days overdue)  │
└───────────────────────┴───────────┴─────────────────────────────────────┘

Notes:
  🔵 react → 2 versions installed (bundle impact): 17.0.2, 18.3.1 → 1 nested copy overdue, not enforced but recommended to resolve

1 error, 1 warning

🔴 Not compliant
  1 mandatory violation found
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}