---
name: decision-page
description: Builds a page that shows today's real hermex output next to the proposed one, with a recommendation for each choice. Use before asking the user to choose anything that changes CLI output, JSON, config or the public API, when reviewing one or more issues or proposals, and when they ask for a decision page, a before and after, or a visual, or say that options are unclear.
argument-hint: "[issue numbers or topic]"
---

The user decides by looking at output. Tables of options and abstract field
names have not been enough, so build the page first and ask afterwards. A plain
yes or no that changes nothing a user sees doesn't need a page.

## 1. Get the facts

- Read the issue, its comments, and earlier decisions on the same subject,
  including closed issues. If one was already turned down, say so on the page.
- Run the real CLI on current `main`, over `fixtures/` or a small throwaway repo.
  Note the commit and the date.
- Get the "after" from a throwaway prototype when that is cheap. Otherwise write
  it by hand and say so on the page. Don't commit the prototype.
- Look at the output before settling on a pick, and argue against the pick once.
  "No", "later" and "already possible today" are valid picks.

## 2. Build the page

Copy [template.html](template.html) and keep its styles, so that every page reads
the same way. It has one section per decision:

- **Heading:** the question in plain words, or what is wrong. Numbered, or with
  its issue number, so that the user can answer "1 yes, 2 no".
- **Why:** two or three sentences on who runs into this and what goes wrong. Use
  the reporter's own use case when there is one.
- **Panes:** today, then after. Show the whole block that changes, not only the
  new name: for a renamed config key, everything inside it. Show the terminal and
  the JSON when both matter, and the script or config a user would write when that
  is the point. Add a pane for the alternative when it is a real contender.
- **Pick:** one large word (yes, no or later) with the size of the PR under it.
  Beside it, what to do, the reason, and who it breaks. For a close call, also
  say what happens if nothing is done.

The header says where the outputs came from and what was written by hand. With two
or more decisions it also lists each question with its pick, so that the page can
be answered from the first screen.

Explain a term or an issue number where it is first used. Shorten long output, and
say so in the caption. Escape `&`, `<` and `>` inside panes.

## 3. Publish and ask

- Save the source outside the repo: in `/mnt/project-files/decisions/<topic>/` if
  that folder is available, else in a temporary directory.
- Look at it once in a browser, then publish it as an artifact. If this session
  can't publish one, give the user the HTML file.
- Declare the artifact's `comments` capability as `{"composer_only": true}`. The
  template's script needs it to open a comment box on right-click. Tell the user
  that they can comment this way.
- Reply with the link, one line per pick, and what you need back. Don't repeat the
  page in the reply.
- Don't start on a change until the user has answered. Then record the decisions
  in the issue. To answer a follow-up, update the same page.
