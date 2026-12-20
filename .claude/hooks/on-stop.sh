#!/usr/bin/env bash
# Stop hook: before Claude ends a turn in a cloud session, run scripts/check.sh
# and send Claude back with the failures. Gives up after three tries so a gate
# Claude can't fix doesn't loop forever.

[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 2

# Nothing to check when the turn changed no code: a clean tree whose HEAD is
# already on origin/main.
if git diff --quiet HEAD -- 2>/dev/null &&
  [ -z "$(git ls-files --others --exclude-standard)" ] &&
  git merge-base --is-ancestor HEAD origin/main 2>/dev/null; then
  exit 0
fi

tries=/tmp/hermex-check.tries
if bash scripts/check.sh >/tmp/hermex-check.log 2>&1 </dev/null; then
  rm -f "$tries"
  exit 0
fi

echo try >>"$tries"
if [ "$(wc -l <"$tries")" -gt 3 ]; then
  rm -f "$tries"
  echo '{"systemMessage": "scripts/check.sh is still failing after three tries"}'
  exit 0
fi

echo "scripts/check.sh failed:" >&2
tail -n 80 /tmp/hermex-check.log | tail -c 8000 >&2
echo "If a check is wrong or you can't reach something, don't work around it. Say what's blocking you." >&2
exit 2
