#!/usr/bin/env bash
# Log agent-browser into the local app (past the /app auth proxy)
#
# Mints a session in the local DB, sets the cookie in
# this worktree's agent-browser session, opens /app and
# saves the browser state to .agent-browser/auth.json for reuse.
#
# Usage (from apps/web, with `pnpm dev` running): pnpm dev:login [path]
#   path defaults to /app
set -euo pipefail
cd "$(dirname "$0")/.."

# Mint a session
out="$(pnpm --silent dev:session)" || {
  echo "dev:session failed:" >&2
  echo "$out" | grep -v '^COOKIE_VALUE=' >&2
  exit 1
}

# Extract base url and cookie
get() { echo "$out" | sed -n "s/^$1=//p"; }
base_url="$(get BASE_URL)"
cookie_name="$(get COOKIE_NAME)"
cookie_value="$(get COOKIE_VALUE)"
echo "Session created for $(get VERIFY_SESSION_USER)"

# Set agent-browser session and shorthand for running commands with that session
session="$(agent-browser session id --scope worktree --prefix afinia)"
ab() { agent-browser --session "$session" "$@"; }

# Add some flags for https
flags=(--domain localhost --path / --http-only)
open_flags=()
if [[ "$base_url" == https://* ]]; then
  flags+=(--secure)
  open_flags+=(--ignore-https-errors) # self-signed dev certificate
fi

# Open with no URL first so the cookie applies on the first real navigation
ab ${open_flags[@]+"${open_flags[@]}"} open >/dev/null
ab cookies set "$cookie_name" "$cookie_value" "${flags[@]}" >/dev/null
ab open "${base_url}${1:-/app}"

mkdir -p .agent-browser
ab state save .agent-browser/auth.json >/dev/null

echo "agent-browser session: $session"
echo "Saved state: apps/web/.agent-browser/auth.json"
echo "Reuse with: agent-browser --session $session ... or --state .agent-browser/auth.json"
