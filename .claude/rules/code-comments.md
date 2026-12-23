---
paths:
  - "src/**"
  - "scripts/**"
  - "tests/**"
---

# Code comments

Claude Code matches the comment density of the code around it, so long
comments breed longer ones. Keep them short:

- Say why the code is the way it is, in the present tense: a constraint, an
  invariant, a choice a reader would otherwise undo. Don't restate the code.
- History belongs in the commit message and PR, not the code: what an earlier
  version did, "used to", "until #174". `git blame` leads there.
- An issue link may follow a comment that already makes sense without it, as a
  pointer to the full discussion:
  `// Count files, not specifiers: a migration is done per file (#174).`
- Exported types and functions get JSDoc, because users read it on hover.
- An invariant that needs a paragraph to defend it needs a test instead. Name
  the test after the invariant.
