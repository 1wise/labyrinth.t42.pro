#!/usr/bin/env bash
# ==============================================================================
# Excalibur · Preparador para labyrinth.t42.pro (familia t42.pro)
# Loopback dedicado: 127.0.10.1:3000 (solo web HTTPS, sin PXE/SSH bare-metal)
# Uso:
#   chmod +x deploy/excalibur/setup-excalibur.sh
#   ./deploy/excalibur/setup-excalibur.sh labyrinth.t42.pro
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DOMAIN="${1:-${T42_DOMAIN:-labyrinth.t42.pro}}"
BIND_IP="${T42_BIND_IP:-127.0.10.1}"

echo "=============================================================================="
echo "  Excalibur · Plataforma Web ${DOMAIN} (${BIND_IP}:3000)"
echo "=============================================================================="

# 1. Comprobar /etc/hosts y DNS
if grep -qE "^[[:space:]]*${BIND_IP}[[:space:]].*${DOMAIN}" /etc/hosts 2>/dev/null; then
  echo "[OK] Entrada en /etc/hosts detectada: ${BIND_IP} -> ${DOMAIN}"
else
  echo "[AVISO] Anade esta linea a /etc/hosts en Excalibur:"
  echo "        ${BIND_IP}  ${DOMAIN}  t42.pro  t42"
fi

if command -v getent >/dev/null 2>&1; then
  RESOLVED_IP="$(getent ahosts "${DOMAIN}" | awk '{print $1; exit}' || true)"
  if [ -n "${RESOLVED_IP}" ]; then
    echo "[OK] Resolucion actual de ${DOMAIN}: ${RESOLVED_IP}"
  else
    echo "[AVISO] ${DOMAIN} todavia no resuelve (revisa /etc/hosts o el DNS)."
  fi
fi

# 2. Preparar archivo .env si no existe
ENV_FILE="${ROOT_DIR}/.env"
if [ ! -f "${ENV_FILE}" ]; then
  cat > "${ENV_FILE}" <<EOF
# Generado para Excalibur (Version Web Simplificada) el $(date -u +"%Y-%m-%dT%H:%M:%SZ")
GEMINI_API_KEY="PEGAR_AQUI_TU_GEMINI_API_KEY"
APP_URL="https://${DOMAIN}"
T42_PLATFORM_MODE="excalibur_web"
T42_HOST_LABEL="excalibur"
HOST="0.0.0.0"
T42_BIND_IP="${BIND_IP}"
PORT="3000"
T42_DOMAIN="${DOMAIN}"
EOF
  chmod 600 "${ENV_FILE}"
  echo "[OK] Creado ${ENV_FILE} (permisos 600). Edita GEMINI_API_KEY antes de arrancar."
else
  echo "[OK] Conservando ${ENV_FILE} existente."
fi

# 3. Comprobar entorno (Docker o Node.js 22+)
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  echo "[OK] Docker + Docker Compose detectados en Excalibur."
  echo ""
  echo "Pasos para arrancar la Plataforma Web Simplificada en Excalibur:"
  echo "  1) Edita ${ENV_FILE} y coloca tu GEMINI_API_KEY real."
  echo "  2) Con Caddy incluido (HTTPS automatico en 80/443):"
  echo "     T42_DOMAIN=${DOMAIN} T42_BIND_IP=${BIND_IP} docker compose -f deploy/excalibur/docker-compose.yml --profile caddy up -d --build"
  echo "  3) Si Excalibur ya tiene Nginx/Caddy en el host (escucha solo en ${BIND_IP}:3000):"
  echo "     T42_BIND_IP=${BIND_IP} docker compose -f deploy/excalibur/docker-compose.yml up -d --build"
elif command -v node >/dev/null 2>&1; then
  echo "[OK] Node.js detectado: $(node -v)"
  echo "[..] Instalando dependencias y compilando frontend en ${ROOT_DIR}..."
  (cd "${ROOT_DIR}" && npm install && npm run build)
  echo "[OK] Compilacion completada en ${ROOT_DIR}/dist."
  echo ""
  echo "Pasos con systemd + Nginx/Caddy (escucha en ${BIND_IP}:3000):"
  echo "  1) Edita ${ENV_FILE} con tu GEMINI_API_KEY real."
  echo "  2) Copia deploy/excalibur/t42-lsdlaberinto.service a /etc/systemd/system/ y ajusta rutas/usuario."
  echo "  3) sudo systemctl daemon-reload && sudo systemctl enable --now t42-lsdlaberinto"
else
  echo "[ERROR] No se encontro ni Docker ni Node.js 22+ en Excalibur."
  exit 1
fi

echo ""
echo "Comprobacion rapida tras arrancar:"
echo "  curl -fsS http://${BIND_IP}:3000/api/health"
echo "=============================================================================="
