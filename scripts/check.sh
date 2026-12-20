#!/usr/bin/env bash
# Runs the same gates as .github/workflows/pull-request.yaml and reports every
# failure, not just the first. Exits non-zero if any gate failed.
set -u
cd "$(dirname "$0")/.."

failed=()
run() {
  local name=$1
  shift
  echo "==> $name"
  if ! "$@"; then
    failed+=("$name")
  fi
}

run format pnpm run --silent format:ci
run lint pnpm run --silent lint:ci
run typecheck pnpm run --silent typecheck
run test pnpm run --silent test:ci
run build pnpm run --silent build:ci

if [ ${#failed[@]} -gt 0 ]; then
  echo "Failed: ${failed[*]}" >&2
  exit 1
fi
echo "All checks passed."
