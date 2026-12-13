#!/usr/bin/env bash
# Runs on the Ubuntu Lightsail machine after the files are copied there.
set -euo pipefail

APP=/opt/orion
cd "$APP"

if ! swapon --show | grep -q .; then
  if [ ! -f /swapfile ]; then
    sudo fallocate -l 2G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=2048
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
  fi
  sudo swapon /swapfile || true
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
fi

# Caddy (in Docker) replaced Nginx; it needs ports 80 and 443.
sudo systemctl disable --now nginx 2>/dev/null || true

# HTTPS name. Without a real domain, sslip.io turns the IP into one (1.2.3.4 -> 1-2-3-4.sslip.io).
export ORION_DOMAIN="${ORION_DOMAIN:-${LIGHTSAIL_HOST//./-}.sslip.io}"

if ! command -v uv >/dev/null 2>&1 && [ ! -x "$HOME/.local/bin/uv" ]; then
  curl -LsSf https://astral.sh/uv/install.sh | sh
fi
export PATH="$HOME/.local/bin:$PATH"

cd "$APP/backend"
DC=(sudo ORION_DOMAIN="$ORION_DOMAIN" docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env)
"${DC[@]}" up -d

ready=0
for _ in $(seq 1 30); do
  if "${DC[@]}" exec -T postgres pg_isready >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 2
done
if [ "$ready" -ne 1 ]; then
  echo "PostgreSQL did not become ready." >&2
  exit 1
fi

uv sync --frozen --no-dev
uv run alembic upgrade head

sudo tee /etc/systemd/system/orion-api.service >/dev/null <<EOF
[Unit]
Description=ORION API
After=docker.service
[Service]
Type=simple
User=${USER}
WorkingDirectory=${APP}/backend
Environment=PATH=${HOME}/.local/bin:/usr/bin
ExecStart=${HOME}/.local/bin/uv run uvicorn orion.api:app --host 127.0.0.1 --port 8000
Restart=on-failure
RestartSec=5
[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable orion-api
sudo systemctl restart orion-api

echo "ORION is serving on http://${LIGHTSAIL_HOST} and https://${ORION_DOMAIN}."
