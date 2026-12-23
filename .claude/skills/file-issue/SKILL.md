---
name: file-issue
description: Rules for this repo's GitHub issues. Use before creating, retitling, merging or closing an issue.
---

The templates in `.github/ISSUE_TEMPLATE/` don't apply to issues created through
the API, so follow them by hand: same headings, same label (`bug`,
`enhancement`, or `documentation` for docs only).

- Search open and closed issues first. If one already covers the change, update
  it instead of opening another.
- One issue is one change, so it can be closed when that change ships.
- The title says what is wrong or what should change, in plain words: "comply
  passes even when files fail to parse", not "Degradation contract".
- A change to the JSON output, the config or the public API follows the
  principles in #236. Add open questions about them there, so they are decided
  together.
