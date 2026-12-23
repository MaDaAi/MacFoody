#!/usr/bin/env bash
# Checks your changes, saves them to GitHub and updates the live site.
# Run: bash save.sh "what you changed"
set -euo pipefail
cd "$(dirname "$0")"

message="${1:-}"
if [ -z "$message" ]; then
  echo 'Say what you changed, like this:  bash save.sh "made the search bar bigger"'
  exit 1
fi
if [ "$(git branch --show-current)" != "main" ]; then
  echo "You're not on the main version, so nothing was saved."
  exit 1
fi

if [ -d .notes-git ]; then node .notes-sync.mjs; fi

if [ -n "$(git status --porcelain)" ]; then
  echo "These files will be saved:"
  git status --short
  echo "Checking that nothing is broken..."
  logs="$(mktemp -d)"
  trap 'rm -rf "$logs"' EXIT
  npm run --silent lint >"$logs/lint" 2>&1 & lint=$!
  npm run --silent typecheck >"$logs/types" 2>&1 & types=$!
  npm test --silent >"$logs/tests" 2>&1 & tests=$!
  broken=""
  wait "$lint" || { cat "$logs/lint"; broken=yes; }
  wait "$types" || { cat "$logs/types"; broken=yes; }
  wait "$tests" || { cat "$logs/tests"; broken=yes; }
  if [ -n "$broken" ]; then
    echo
    echo "Something is broken (see above), so nothing was saved. Fix it and try again."
    exit 1
  fi
  read -r -p "Save this and update the live site? Type yes: " answer
  if [ "$answer" != "yes" ]; then
    echo "Okay, nothing was saved."
    exit 1
  fi
  git add --all
  git commit --quiet --message "$message"
fi

git pull --quiet --rebase
if [ -z "$(git log --oneline '@{upstream}..HEAD')" ]; then
  echo "Nothing new to save."
  exit 0
fi
git push --quiet
echo "Saved. The live site updates in a few minutes."
