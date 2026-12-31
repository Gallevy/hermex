# `repos/unreadable/`

A repo that breaks its own policy in two ways hermex can't see.

## What it proves

`comply` never reports "Compliant" for something it didn't check
([#129](https://github.com/Gallevy/hermex/issues/129)).

| Rule | Why it is really broken | Why hermex can't tell |
| --- | --- | --- |
| `no-packages` (`lodash`) | `src/legacy.tsx` imports it. | The file has a syntax error. |
| `no-outdated-packages` (`react`) | 18.3.1 is overdue. | The case points the registry at a closed port. |

Fix the syntax error and serve the registry, and the same repo is "Not
compliant", exit 1.

## Cases that use it

| Case | Command | Expects |
| --- | --- | --- |
| `comply-could-not-verify` | `hermex comply --summary-file` | exit 2, "Could not verify" with both reasons |
| `comply-could-not-verify-json` | `hermex comply --format json` | exit 2, `incomplete`, `react` in `failedRegistryLookups` |
