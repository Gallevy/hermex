---
"hermex": patch
---

Upgrade dependencies to their latest versions, including `glob` 15 and `ora` 10. `no-files` and `max-file-size` violations are now listed in sorted path order. They followed glob's directory-walk order, which differs between filesystems and glob versions, so the same repo could list them in a different order on another machine.
