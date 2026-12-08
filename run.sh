#!/bin/bash
# Start all of ORION: PostgreSQL, Redis, Qdrant, the API and the website. Ctrl+C stops the API and the website.
set -e
cd "$(dirname "$0")"

for port in 8000 5173; do
  if (echo > "/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    echo "Port $port is already in use. Stop the old server first: fuser -k $port/tcp"
    exit 1
  fi
done

[ -d frontend/node_modules ] || npm --prefix frontend install

cd backend
docker compose up -d
echo "Waiting for PostgreSQL..."
tries=0
until docker compose exec -T postgres pg_isready -q -h 127.0.0.1 < /dev/null; do
  tries=$((tries + 1))
  if [ "$tries" -ge 30 ]; then
    echo "PostgreSQL did not start. See: cd backend && docker compose logs postgres"
    exit 1
  fi
  sleep 1
done
uv run alembic upgrade head
cd ..

exec npm run dev
