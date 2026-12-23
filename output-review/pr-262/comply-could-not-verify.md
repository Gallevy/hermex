---
layout: default
title: "comply-could-not-verify — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-could-not-verify`

_unchanged_

**Asserts** — A file that does not parse and a registry that is down end as "Could not verify", exit 2, never as "Compliant" (#129). The repo really does break both rules; hermex cannot see it, and the summary file says so too.

**Ran** `hermex comply --summary-file $OUT/summary.md` in `fixtures/repos/unreadable` → exit 2, as asserted

**Config** [`fixtures/repos/unreadable/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/f25425ac9585f4a8b5b610f52a6a56358408fb1b/fixtures/repos/unreadable/hermex.config.ts) · **Fixture** [`fixtures/repos/unreadable`](https://github.com/Gallevy/hermex/blob/f25425ac9585f4a8b5b610f52a6a56358408fb1b/fixtures/repos/unreadable) ([overview](https://github.com/Gallevy/hermex/blob/f25425ac9585f4a8b5b610f52a6a56358408fb1b/fixtures/repos/unreadable/README.md)) · **Case** [`comply-could-not-verify`](https://github.com/Gallevy/hermex/blob/f25425ac9585f4a8b5b610f52a6a56358408fb1b/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/f25425ac9585f4a8b5b610f52a6a56358408fb1b/fixtures/cases/comply-could-not-verify.md))

**Environment** `HERMEX_FIXTURE_REGISTRY=http://127.0.0.1:9`

**Writes** `summary.md` into `$OUT` — captured and diffed the same as stdout

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-could-not-verify`</sub>

## Config

[`fixtures/repos/unreadable/hermex.config.ts`](https://github.com/Gallevy/hermex/blob/f25425ac9585f4a8b5b610f52a6a56358408fb1b/fixtures/repos/unreadable/hermex.config.ts) — resolved, as the loader sees it

```json
{
  "releaseAge": {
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

## Counted uses

Both branches count the same uses.

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/app.tsx:4](https://github.com/Gallevy/hermex/blob/f25425ac9585f4a8b5b610f52a6a56358408fb1b/fixtures/repos/unreadable/src/app.tsx#L4) | <code>const &#91;count&#93; = useState(0);</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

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

📦 Packages

┌─────────┬─────────┐
│ Package │ Version │
├─────────┼─────────┤
│ react   │ 18.3.1  │
└─────────┴─────────┘

🟡 Could not verify
  1 file could not be parsed
  1 package could not be checked against the registry
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

<details markdown="1"><summary><code>summary.md</code></summary>

```markdown
# Hermex Compliance Report

### 🟡 Could not verify

- 1 file could not be parsed
- 1 package could not be checked against the registry
```

</details>

{% endraw %}