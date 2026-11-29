#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
PORT="${1:-4173}"
URL="http://localhost:${PORT}"

echo "Starting Orbit PWA on ${URL} ..."

if command -v open >/dev/null 2>&1; then
  (sleep 1 && open "$URL") &
elif command -v xdg-open >/dev/null 2>&1; then
  (sleep 1 && xdg-open "$URL") &
fi

if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "$PORT" --bind 0.0.0.0
elif command -v python >/dev/null 2>&1; then
  exec python -m http.server "$PORT" --bind 0.0.0.0
elif command -v npx >/dev/null 2>&1; then
  exec npx --yes serve -l "$PORT" .
else
  echo "Error: Python 3 or Node.js is required to serve the PWA locally."
  echo "You can still open index.html directly in your browser."
  exit 1
fi
