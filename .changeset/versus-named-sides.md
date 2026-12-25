---
"hermex": minor
---

A `versus` side can have a name (#274). Write it as `{ name: 'New UI', packages: ['@acme/new-ui', '@acme/new-ui-*'] }`, next to the string and array forms, which work as before. The terminal shows the name instead of the joined patterns, and the JSON adds it as `versus[].entries[].name`, so adding a package to the side no longer changes the label you look it up by. `packageName` stays the same.
