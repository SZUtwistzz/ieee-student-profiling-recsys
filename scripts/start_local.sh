#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "[1/3] Checking MySQL 8.0 container..."
if ! docker ps --format '{{.Names}}' | grep -q '^ieee_profiling_mysql$'; then
  docker start ieee_profiling_mysql >/dev/null 2>&1 || \
    docker run -d --name ieee_profiling_mysql -p 3306:3306 \
      -e MYSQL_ROOT_PASSWORD=ieee_root_2026 \
      -e MYSQL_DATABASE=ieee_profiling_recsys \
      -e MYSQL_USER=ieee_app \
      -e MYSQL_PASSWORD=ieee_app_2026 \
      -e TZ=Asia/Shanghai \
      mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci --log-bin-trust-function-creators=1
fi

echo "[2/3] Starting FastAPI backend on http://127.0.0.1:8000 ..."
(
  cd "$ROOT_DIR/backend"
  PYTHONPATH=. .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
) &
BACK_PID=$!

echo "[3/3] Starting React + Vite frontend on http://127.0.0.1:5173 ..."
(
  cd "$ROOT_DIR/frontend"
  npm run dev -- --host 0.0.0.0 --port 5173
) &
FRONT_PID=$!

trap "kill $BACK_PID $FRONT_PID 2>/dev/null || true" EXIT INT TERM
echo "=========================================================="
echo " Frontend: http://127.0.0.1:5173"
echo " API Docs: http://127.0.0.1:8000/docs"
echo " Demo PWD: Ieee2026! (stu_lin / mentor_chen / mentor_wang / admin)"
echo " Press Ctrl+C to stop both services."
echo "=========================================================="
wait
