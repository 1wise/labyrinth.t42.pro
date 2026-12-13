#!/usr/bin/env bash
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# ==============================================================================
# Plataforma 2 · VPS OVH Francia — Asistente de aprovisionamiento Bare-Metal
# Despliega baremetal.t42.pro (HTTP plano /t42.ipxe + HTTPS web + SSH 2222 Alpine)
# Uso:
#   chmod +x deploy/ovh-baremetal/provision-ovh.sh
#   ./deploy/ovh-baremetal/provision-ovh.sh baremetal.t42.pro jeeves@t42.pro
# ==============================================================================
set -euo pipefail
umask 077

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DOMAIN="${1:-${T42_DOMAIN:-baremetal.t42.pro}}"
ADMIN_EMAIL="${2:-${T42_ADMIN_EMAIL:-jeeves@t42.pro}}"
SSH_PORT="${T42_SSH_PORT:-2222}"

echo "=============================================================================="
echo "  OVH Francia · Plataforma Bare-Metal (${DOMAIN} · SSH ${SSH_PORT})"
echo "=============================================================================="

# 1. Preparar carpeta para clave publica autorizada de la pasarela SSH 2222
KEYS_DIR="${ROOT_DIR}/deploy/ovh-baremetal/ssh-keys"
mkdir -p "${KEYS_DIR}"
if [ ! -f "${KEYS_DIR}/authorized_keys" ]; then
  cat > "${KEYS_DIR}/authorized_keys" <<'EOF'
# Pega aqui una o mas claves publicas SSH (ssh-ed25519 ...) de los equipos Seniors
# autorizados a entrar en la pasarela Alpine /subroot por el puerto 2222.
EOF
  chmod 600 "${KEYS_DIR}/authorized_keys"
  echo "[AVISO] Creado ${KEYS_DIR}/authorized_keys. Anade tu clave publica SSH antes de activar --profile ssh."
else
  echo "[OK] Conservando ${KEYS_DIR}/authorized_keys existente."
fi

# 2. Crear .env base para OVH si no existe
ENV_FILE="${ROOT_DIR}/.env"
if [ ! -f "${ENV_FILE}" ]; then
  cat > "${ENV_FILE}" <<EOF
# Generado para VPS OVH Francia (Bare-Metal) el $(date -u +"%Y-%m-%dT%H:%M:%SZ")
GEMINI_API_KEY="PEGAR_AQUI_TU_GEMINI_API_KEY"
APP_URL="https://${DOMAIN}"
T42_PLATFORM_MODE="ovh_baremetal"
T42_HOST_LABEL="ovh-fr"
HOST="0.0.0.0"
PORT="3000"
T42_DOMAIN="${DOMAIN}"
T42_ADMIN_EMAIL="${ADMIN_EMAIL}"
T42_IPXE_URL="http://${DOMAIN}"
T42_SSH_HOST="${DOMAIN}"
T42_SSH_PORT="${SSH_PORT}"
EOF
  chmod 600 "${ENV_FILE}"
  echo "[OK] Creado ${ENV_FILE} (permisos 600). Edita GEMINI_API_KEY antes de arrancar."
else
  echo "[OK] Conservando ${ENV_FILE} existente."
fi

echo ""
echo "Puertos recomendados en el firewall de OVH Francia (ufw / OVH Edge):"
echo "  - 80/tcp   : HTTP plano para /t42.ipxe y reto ACME"
echo "  - 443/tcp  : Interfaz web HTTPS (${DOMAIN})"
echo "  - ${SSH_PORT}/tcp : Pasarela SSH hacia contenedores Alpine /subroot"
echo ""
echo "Arranque completo (Web + Caddy + Sandbox SSH Alpine ${SSH_PORT}):"
echo "  T42_DOMAIN=${DOMAIN} T42_ADMIN_EMAIL=${ADMIN_EMAIL} \\"
echo "    docker compose -f deploy/ovh-baremetal/docker-compose.yml --profile caddy --profile ssh up -d --build"
echo ""
echo "Prueba desde QEMU o iPXE real:"
echo "  dhcp && chain http://${DOMAIN}/t42.ipxe"
echo "=============================================================================="
