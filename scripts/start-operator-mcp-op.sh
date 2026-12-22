#!/usr/bin/env bash
# Host/MCP-client launcher for packages/operator-mcp with least-privilege 1Password injection.
#
# Configure your MCP client (Antigravity, Claude Code, Codex) to spawn this script as a stdio
# MCP server. Credentials (`blackstory_admin` DATABASE_URL + SUPABASE_SECRET_KEY) are resolved
# once at server startup into the MCP server's own process memory and never exposed to the agent.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
command -v op >/dev/null 2>&1 || {
  echo "start-operator-mcp-op: 1Password CLI (op) is not installed" >&2
  exit 1
}

# Same vault/item/field IDs as scripts/env-local-op.sh (least-privilege blackstory_admin).
WEB_REF="op://orsmn55mjwru7jkycit6p3cmne/3vvt7hah7xe5s6nclzyf5gdkvm/connection_string"
ADMIN_PASSWORD_REF="op://orsmn55mjwru7jkycit6p3cmne/3vvt7hah7xe5s6nclzyf5gdkvm/3evojduuy76oh4ddt67lu23lsy"
STORAGE_KEY_REF="op://Private/7jhjw3akucs4ew2wt4xwrp765q/mqq5ii2a4xxltabvakpokxcvxa"

WEB_URL="$(op read "$WEB_REF" </dev/null)"
PLAIN_URL='^postgres(ql)?://[^][:space:]$`"'"'"'\\[]+$'
if [[ ! "$WEB_URL" =~ $PLAIN_URL ]]; then
  echo "start-operator-mcp-op: 1Password web DB reference did not return a plain postgres URL" >&2
  exit 1
fi
ADMIN_PASSWORD="$(op read "$ADMIN_PASSWORD_REF" </dev/null)"
if [[ -z "$ADMIN_PASSWORD" ]]; then
  echo "start-operator-mcp-op: 1Password admin password reference returned empty" >&2
  exit 1
fi

ENCODED=""
LC_ALL=C
for ((i = 0; i < ${#ADMIN_PASSWORD}; i++)); do
  ch="${ADMIN_PASSWORD:i:1}"
  case "$ch" in
    [A-Za-z0-9._~-]) ENCODED+="$ch" ;;
    *) ENCODED+="$(printf '%%%02X' "'$ch")" ;;
  esac
done
REST="${WEB_URL#*://}"
WEB_USER="${REST%%:*}"
SUFFIX=""
[[ "$WEB_USER" == *.* ]] && SUFFIX=".${WEB_USER#*.}"
export DATABASE_URL="${WEB_URL%%://*}://blackstory_admin${SUFFIX}:${ENCODED}@${REST##*@}"
export DATABASE_SSL=1
export SUPABASE_SECRET_KEY="$(op read "$STORAGE_KEY_REF" </dev/null)"

unset WEB_URL ADMIN_PASSWORD ENCODED REST WEB_USER SUFFIX WEB_REF ADMIN_PASSWORD_REF STORAGE_KEY_REF

cd "$ROOT"
exec node --conditions development --import tsx packages/operator-mcp/src/bin.ts
