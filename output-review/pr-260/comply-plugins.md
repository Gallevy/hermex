---
layout: default
title: "comply-plugins — Output Review"
---

{% raw %}
[← all cases](./index.html)

# `comply-plugins`

_no baseline_

**Asserts** — Plugin findings are first-class (#102, #166): the linter plugin's error sorts to the top of the Rules table, above hermex's own warning, and fails the run. The second plugin prints the findings it was given, and that list must be in the same order as the table: errors, then warnings, then info.

**Ran** `hermex comply --config ../../configs/plugins.config.ts` in `fixtures/repos/compliant` → exit 1, as asserted

**Config** [`fixtures/configs/plugins.config.ts`](https://github.com/Gallevy/hermex/blob/1c845a8c4ff2010b0b48d62645b902533bb6b948/fixtures/configs/plugins.config.ts) · **Fixture** [`fixtures/repos/compliant`](https://github.com/Gallevy/hermex/blob/1c845a8c4ff2010b0b48d62645b902533bb6b948/fixtures/repos/compliant) ([overview](https://github.com/Gallevy/hermex/blob/1c845a8c4ff2010b0b48d62645b902533bb6b948/fixtures/repos/compliant/README.md)) · **Case** [`comply-plugins`](https://github.com/Gallevy/hermex/blob/1c845a8c4ff2010b0b48d62645b902533bb6b948/fixtures/cases.ts) ([dossier](https://github.com/Gallevy/hermex/blob/1c845a8c4ff2010b0b48d62645b902533bb6b948/fixtures/cases/comply-plugins.md))

<sub>Reproduce locally: `pnpm run test:output -- --filter comply-plugins`</sub>

## Config

[`fixtures/configs/plugins.config.ts`](https://github.com/Gallevy/hermex/blob/1c845a8c4ff2010b0b48d62645b902533bb6b948/fixtures/configs/plugins.config.ts) — resolved, as the loader sees it

```json
{
  "rules": {
    "require-files": [
      {
        "severity": "warn",
        "patterns": [
          "CHANGELOG.md"
        ]
      },
      {
        "severity": "info",
        "patterns": [
          "SECURITY.md"
        ]
      }
    ]
  },
  "plugins": [
    {
      "name": "fake-linter",
      "hooks": {}
    },
    {
      "name": "reporter",
      "hooks": {}
    }
  ]
}
```

## No baseline

The target branch's build ran this case and printed nothing to stdout (it exited 1). There is no baseline, so the diff below has no left-hand side: every added line is the whole output appearing, not changing, and the removed lines are the reference's own error output going away.

This is what a config key the target branch's schema does not recognise looks like, and it resolves itself the moment this merges. What it is not is an output change anyone can read from the diff.

The reference build's stderr:

```text
file://<repo>/.output-review/reference/<sha>/dist/cli.mjs:1629
	if (explicitPath && !existsSync(configPath)) throw new Error(`Config file not found: ${configPath}`);
	                                                   ^

Error: Config file not found: <repo>/.output-review/reference/<sha>/fixtures/configs/plugins.config.ts
    at loadConfig (file://<repo>/.output-review/reference/<sha>/dist/cli.mjs:1629:53)
    at Command.<anonymous> (file://<repo>/.output-review/reference/<sha>/dist/cli.mjs:4011:29)
    at Command.listener [as _actionHandler] (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:569:17)
    at file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1616:14
    at Command._chainOrCall (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1500:12)
    at Command._parseCommand (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1615:27)
    at file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1379:27
    at Command._chainOrCall (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1500:12)
    at Command._dispatchSubcommand (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1375:25)
    at Command._parseCommand (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1571:19)

Node.js v26.15.1
```

## Diff against the target branch

<sub>Diffs are unified format: `-` is the target branch, `+` is this run. `@@ -12,7 +12,9 @@` is a hunk header — unchanged lines were skipped, and the hunk below covers 7 lines from line 12 of the target branch and 9 lines from line 12 of this run.</sub>

```diff
--- target/stdout.txt
+++ current/stdout.txt
@@ -0,0 +1,31 @@
+hermex v<version>
+- Parsing lockfile...
+✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
+✔ Found 2 files
+✔ Analysis complete! Analyzed 2/2 files
+[reporter] error fake-linter/no-debugger
+[reporter] warn require-files
+[reporter] info require-files
+[reporter] info fake-linter/prefer-const
+✔ Ran 2 plugin(s): fake-linter, reporter — 2 finding(s)
+
+🔍 Rules
+
+┌──────────────────────────┬────────────────────────────────────────────────────────┐
+│ Rule                     │ Description                                            │
+├──────────────────────────┼────────────────────────────────────────────────────────┤
+│ fake-linter/no-debugger  │ 🔴 `debugger` statement is not allowed (src/app.tsx:3) │
+├──────────────────────────┼────────────────────────────────────────────────────────┤
+│ require-files            │ 🟡 CHANGELOG.md not found                              │
+├──────────────────────────┼────────────────────────────────────────────────────────┤
+│ require-files            │ 🔵 SECURITY.md not found                               │
+├──────────────────────────┼────────────────────────────────────────────────────────┤
+│ fake-linter/prefer-const │ 🔵 `count` is never reassigned (src/app.tsx:4)         │
+└──────────────────────────┴────────────────────────────────────────────────────────┘
+
+1 error, 1 warning, 2 info
+
+🔴 Not compliant
+  1 mandatory violation found
+
+

--- target/stderr.txt
+++ current/stderr.txt
@@ -1,18 +0,0 @@
-file://<repo>/.output-review/reference/<sha>/dist/cli.mjs:1629
-	if (explicitPath && !existsSync(configPath)) throw new Error(`Config file not found: ${configPath}`);
-	                                                   ^
-
-Error: Config file not found: <repo>/.output-review/reference/<sha>/fixtures/configs/plugins.config.ts
-    at loadConfig (file://<repo>/.output-review/reference/<sha>/dist/cli.mjs:1629:53)
-    at Command.<anonymous> (file://<repo>/.output-review/reference/<sha>/dist/cli.mjs:4011:29)
-    at Command.listener [as _actionHandler] (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:569:17)
-    at file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1616:14
-    at Command._chainOrCall (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1500:12)
-    at Command._parseCommand (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1615:27)
-    at file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1379:27
-    at Command._chainOrCall (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1500:12)
-    at Command._dispatchSubcommand (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1375:25)
-    at Command._parseCommand (file://<repo>/.output-review/reference/<sha>/node_modules/.pnpm/commander@15.1.0/node_modules/commander/lib/command.js:1571:19)
-
-Node.js v26.15.1
-
```

## Counted uses

The target branch has no list of its counted uses, so only this branch's are shown.

Every use this branch counts:

<details markdown="1"><summary><code>react</code>, call: 1</summary>

| Where | Code |
| --- | --- |
| [src/app.tsx:4](https://github.com/Gallevy/hermex/blob/1c845a8c4ff2010b0b48d62645b902533bb6b948/fixtures/repos/compliant/src/app.tsx#L4) | <code>const &#91;count, setCount&#93; = useState(0);</code> |

</details>

## Full output

<details markdown="1"><summary><code>stdout.txt</code></summary>

```text
hermex v<version>
- Parsing lockfile...
✔ Found pnpm lockfile (supports: v5, v6, v9) - 2 packages
✔ Found 2 files
✔ Analysis complete! Analyzed 2/2 files
[reporter] error fake-linter/no-debugger
[reporter] warn require-files
[reporter] info require-files
[reporter] info fake-linter/prefer-const
✔ Ran 2 plugin(s): fake-linter, reporter — 2 finding(s)

🔍 Rules

┌──────────────────────────┬────────────────────────────────────────────────────────┐
│ Rule                     │ Description                                            │
├──────────────────────────┼────────────────────────────────────────────────────────┤
│ fake-linter/no-debugger  │ 🔴 `debugger` statement is not allowed (src/app.tsx:3) │
├──────────────────────────┼────────────────────────────────────────────────────────┤
│ require-files            │ 🟡 CHANGELOG.md not found                              │
├──────────────────────────┼────────────────────────────────────────────────────────┤
│ require-files            │ 🔵 SECURITY.md not found                               │
├──────────────────────────┼────────────────────────────────────────────────────────┤
│ fake-linter/prefer-const │ 🔵 `count` is never reassigned (src/app.tsx:4)         │
└──────────────────────────┴────────────────────────────────────────────────────────┘

1 error, 1 warning, 2 info

🔴 Not compliant
  1 mandatory violation found
```

</details>

<details markdown="1"><summary><code>stderr.txt</code></summary>

```text

```

</details>

{% endraw %}