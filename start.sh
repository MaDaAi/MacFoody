#!/usr/bin/env bash
# Gets the latest version and opens the app. Run: bash start.sh
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "This computer isn't set up yet. Run:  bash setup.sh"
  exit 1
fi

echo "Getting the latest version..."
git pull --quiet --rebase --autostash || echo "Couldn't get the latest version. Opening the one you have."
if [ -d .notes-git ]; then node .notes-sync.mjs || echo "Notes didn't sync. The app still works."; fi

if ! cmp -s package-lock.json node_modules/.installed-lock.json; then
  echo "Updating the app's parts..."
  npm ci --no-audit --no-fund --loglevel=error
  cp package-lock.json node_modules/.installed-lock.json
fi

url="http://localhost:3000"
open_browser() {
  for _ in $(seq 60); do
    if curl --silent --output /dev/null "$url"; then
      if command -v xdg-open >/dev/null; then xdg-open "$url"
      elif command -v cygstart >/dev/null; then cygstart "$url"
      elif command -v cmd.exe >/dev/null; then cmd.exe //c start "$url"
      elif command -v open >/dev/null; then open "$url"
      fi
      return
    fi
    sleep 1
  done
}
if [ -z "${NO_BROWSER:-}" ]; then open_browser >/dev/null 2>&1 & fi

echo "Opening $url  (to stop the app, press Ctrl+C here)"
npm run dev -- --port 3000
