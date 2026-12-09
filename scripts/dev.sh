#!/usr/bin/env bash
# Start the Fonte API and the Next.js UI in one terminal.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 is required" >&2
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "npm is required" >&2
  exit 1
fi

if [[ ! -d "$ROOT/.venv" ]]; then
  python3 -m venv "$ROOT/.venv"
fi

STAMP="$ROOT/.venv/.requirements-stamp"
if [[ ! -x "$ROOT/.venv/bin/uvicorn" || "$ROOT/backend/requirements.txt" -nt "$STAMP" ]]; then
  "$ROOT/.venv/bin/pip" install -r "$ROOT/backend/requirements.txt"
  touch "$STAMP"
fi

if [[ ! -d "$ROOT/frontend/node_modules" ]]; then
  npm ci --prefix "$ROOT/frontend"
fi

if [[ -f "$ROOT/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env"
  set +a
fi

export API_URL="${API_URL:-http://127.0.0.1:8000}"
export MOCK_TOKEN_DELAY_MS="${MOCK_TOKEN_DELAY_MS:-8}"
export PYTHONUNBUFFERED=1

API_PORT="${API_PORT:-8000}"
WEB_PORT="${WEB_PORT:-3000}"

if command -v ss >/dev/null 2>&1; then
  if ss -ltn | grep -q ":${API_PORT} "; then
    echo "port ${API_PORT} is already in use" >&2
    exit 1
  fi
  if ss -ltn | grep -q ":${WEB_PORT} "; then
    echo "port ${WEB_PORT} is already in use" >&2
    exit 1
  fi
fi

cleanup() {
  local status=$?
  trap - EXIT INT TERM
  if [[ -n "${BACK_PID:-}" ]]; then
    kill "$BACK_PID" 2>/dev/null || true
  fi
  if [[ -n "${FRONT_PID:-}" ]]; then
    kill "$FRONT_PID" 2>/dev/null || true
  fi
  wait 2>/dev/null || true
  exit "$status"
}
trap cleanup EXIT INT TERM

if [[ -z "${OPENAI_API_KEY:-}" ]]; then
  echo "Fonte API: mock mode (OPENAI_API_KEY is empty)"
else
  echo "Fonte API: provider ${LLM_MODEL:-gpt-4o-mini}"
fi
echo "API  http://127.0.0.1:${API_PORT}"
echo "Web  http://127.0.0.1:${WEB_PORT}"

"$ROOT/.venv/bin/uvicorn" app.main:app \
  --app-dir "$ROOT/backend" \
  --host 127.0.0.1 \
  --port "$API_PORT" \
  --reload &
BACK_PID=$!

npm run dev --prefix "$ROOT/frontend" -- --hostname 127.0.0.1 --port "$WEB_PORT" &
FRONT_PID=$!

wait -n "$BACK_PID" "$FRONT_PID"
