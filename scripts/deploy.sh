#!/usr/bin/env bash
# Build + start the full stack (only Caddy 80/443 public).
# Run from the repo root on the VPS:  bash scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "Missing .env — copy .env.example to .env and fill real secrets first."
  exit 1
fi

docker compose -f docker-compose.yml -f docker-compose.host.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.host.yml ps

echo ""
echo "Seed demo data (first deploy only):"
echo "  docker compose exec backend npm run seed:demo"
echo "Logs: docker compose logs -f backend caddy"
