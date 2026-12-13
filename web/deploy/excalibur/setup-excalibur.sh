#!/usr/bin/env bash
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# Prepare the web workspace without changing the host or opening ports.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
umask 077
dom_web="${1:-labyrinth.t42.pro}"
if [[ ! "$dom_web" =~ ^[a-zA-Z0-9.-]+$ ]]; then
    echo "Dominio incorrecto" >&2
    exit 2
fi
if [[ ! -e .env ]]; then
    cat > .env <<ENV
GEMINI_API_KEY=
APP_URL=https://$dom_web
T42_PLATFORM_MODE=excalibur_web
T42_HOST_LABEL=excalibur
HOST=127.0.10.1
PORT=3000
T42_DOMAIN=$dom_web
ENV
fi
if [[ "${2:-}" == "--docker" ]]; then
    echo "Desde web/ ejecutar docker compose -f deploy/excalibur/docker-compose.yml up -d --build"
    exit 0
fi
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) process.exit(1)' || {
    echo "Hace falta Node.js 24 o posterior." >&2
    exit 1
}
# The service account must be able to read compiled assets.
umask 022
npm ci
npm run lint
npm run build
echo "Web preparada. Consultar deploy/excalibur/README.md para arrancar."
