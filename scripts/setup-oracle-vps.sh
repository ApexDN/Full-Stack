#!/usr/bin/env bash
# EventFlow EMS — one-time VPS setup (Oracle Cloud Ubuntu, ARM or x86).
# Run on the server as the ubuntu user:
#   bash scripts/setup-oracle-vps.sh
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/eventflow-ems}"
REPO_URL="${REPO_URL:-https://github.com/ApexDN/Full-Stack.git}"

echo "==> Installing Docker (if needed)"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
  echo "    Docker installed. Log out/in (or run: newgrp docker) so the docker group applies."
fi
docker --version
docker compose version

echo "==> Opening firewall ports 80/443 (Oracle Ubuntu images ship restrictive iptables)"
if command -v iptables >/dev/null 2>&1; then
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT || true
  sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT || true
  if command -v netfilter-persistent >/dev/null 2>&1; then
    sudo netfilter-persistent save || true
  fi
fi

echo "==> Cloning/updating repo in $APP_DIR"
if [ -d "$APP_DIR/.git" ]; then
  git -C "$APP_DIR" pull --ff-only
else
  git clone "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"

if [ ! -f .env ]; then
  cp .env.example .env
  echo ""
  echo "!!! Created .env from .env.example — EDIT IT NOW with real values:"
  echo "    JWT_SECRET, QR_SECRET, SITE_ADDRESS=<your-domain>, FRONTEND_URL=https://<your-domain>"
  echo "    RESEND_API_KEY=<your Resend API key>, MAIL_FROM=EventFlow EMS <noreply@<your-domain>>, MAIL_MOCK=false"
  echo "    Then re-run:  bash scripts/deploy.sh"
  exit 1
fi

echo "==> .env present. Deploy with:  bash scripts/deploy.sh"
