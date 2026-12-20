---
'hermex': major
---

`--summary-file` can now be embedded under your own heading and pass/fail badge (#197). `--no-summary-title` omits the `# Hermex Compliance Report` heading, and `--no-summary-verdict` omits the `🟢 Compliant` / `🔴 Not compliant` heading while keeping the `N mandatory violations found` count. With both, a compliant run writes an empty file.

Breaking: the verdict now comes right after the title, before the Rules and Packages tables, since a reader of a PR comment can't see the exit code. An empty `--summary-title ""` is now rejected instead of writing a bare `# ` heading.
