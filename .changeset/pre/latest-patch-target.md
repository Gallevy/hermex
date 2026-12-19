---
"hermex": minor
---

`no-outdated-packages` entries accept `target: 'oldest' | 'latest-patch'` (default `'oldest'`, today's behavior). `'latest-patch'` keeps the same conservative `major.minor` line the Minimum target would pick, but names its newest patch instead of its oldest compliant one, so the recommendation carries every bug fix already published on that line (#198).
