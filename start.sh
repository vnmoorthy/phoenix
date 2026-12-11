#!/usr/bin/env bash
# PHOENIX: start the API (which supervises both workers) and the web UI.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT/backend"
uv sync --quiet
pkill -9 -f "uvicorn phoenix.api" 2>/dev/null || true
pkill -9 -f "phoenix.worker" 2>/dev/null || true
pkill -9 -f "phoenix.ghost" 2>/dev/null || true
mkdir -p data/logs
uv run uvicorn phoenix.api:app --host 127.0.0.1 --port 8000 --timeout-graceful-shutdown 2 > data/logs/api.log 2>&1 &
echo "API      → http://localhost:8000  (logs: backend/data/logs/)"
cd "$ROOT/frontend"
[ -d node_modules ] || npm install
echo "PHOENIX  → http://localhost:5173"
npm run dev -- --port 5173
