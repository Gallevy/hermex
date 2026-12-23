# `repos/corrupt-lockfile/`

A repo whose `package-lock.json` is cut off, as an interrupted write or a bad
merge leaves it.

## What it proves

A lockfile hermex can't parse is not a repo with no packages: `comply` exits 2
with `status: "incomplete"`, and the JSON says why
([#129](https://github.com/Gallevy/hermex/issues/129)). It has no config, so
nothing else can decide the verdict.

## Cases that use it

| Case | Command | Expects |
| --- | --- | --- |
| `comply-corrupt-lockfile-json` | `hermex comply --format json` | exit 2, `lockfileFailed: true` |
