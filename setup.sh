#!/usr/bin/env bash
# One-time setup on a new computer. Run: bash setup.sh
set -euo pipefail
cd "$(dirname "$0")"

for tool in git gh node npm; do
  if ! command -v "$tool" >/dev/null; then
    echo "Missing: $tool. Do step 1 in README.md, then run this again."
    exit 1
  fi
done
if ! gh auth status --hostname github.com >/dev/null 2>&1; then
  echo "You're not signed in to GitHub. Do step 2 in README.md, then run this again."
  exit 1
fi
gh auth setup-git

# Save changes in this folder under the signed-in GitHub account, with its private email address.
if ! git config --local user.email >/dev/null; then
  git config user.name "$(gh api user --jq '.name // .login')"
  git config user.email "$(gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"')"
fi

# The owner's private notes live in a second repo. Everyone else skips this.
notes="https://github.com/MaDaAi/MacFoody-notes.git"
if [ ! -d .notes-git ] && GIT_TERMINAL_PROMPT=0 git ls-remote "$notes" >/dev/null 2>&1; then
  echo "Getting your private notes..."
  git clone --quiet --bare "$notes" .notes-git
  git --git-dir=.notes-git --work-tree=. checkout --quiet -f main
fi
if [ -d .notes-git ]; then node .notes-sync.mjs; fi

echo "Installing the app's parts (this can take a few minutes)..."
npm ci --no-audit --no-fund --loglevel=error
cp package-lock.json node_modules/.installed-lock.json

if [ -f .notes-setup.sh ]; then bash .notes-setup.sh; fi

echo
echo "All set. To open the app, run:  bash start.sh"
