#!/usr/bin/env bash
# ==============================================================================
# setup-excalibur.sh(8) — Preparador live nativo para labyrinth.t42.pro
#
# Excalibur es un servidor Linux live (sin Docker): Node.js nativo + systemd +
# Nginx/Caddy sobre el loopback dedicado 127.0.10.1:3000 y 6 daemons locales
# llama-server en 127.0.10.1:17001..17006.
#
# Uso:
#   chmod +x deploy/excalibur/*.sh
#   ./deploy/excalibur/setup-excalibur.sh labyrinth.t42.pro
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DOMAIN="${1:-${T42_DOMAIN:-labyrinth.t42.pro}}"
BIND_IP="${T42_BIND_IP:-127.0.10.1}"

echo "=============================================================================="
echo "  EXCALIBUR(8) · Preparador Linux live para ${DOMAIN} (${BIND_IP}:3000)"
echo "=============================================================================="

# 1. Comprobar /etc/hosts y resolucion DNS
if grep -qE "^[[:space:]]*${BIND_IP}[[:space:]].*${DOMAIN}" /etc/hosts 2>/dev/null; then
  echo "[OK] Entrada en /etc/hosts detectada: ${BIND_IP} -> ${DOMAIN}"
else
  echo "[AVISO] Anade esta linea a /etc/hosts en Excalibur:"
  echo "        ${BIND_IP}  ${DOMAIN}  t42.pro  t42"
fi

if command -v getent >/dev/null 2>&1; then
  RESOLVED_IP="$(getent ahosts "${DOMAIN}" | awk '{print $1; exit}' || true)"
  if [[ -n "${RESOLVED_IP}" ]]; then
    echo "[OK] Resolucion actual de ${DOMAIN}: ${RESOLVED_IP}"
  else
    echo "[AVISO] ${DOMAIN} todavia no resuelve (revisa /etc/hosts o el DNS)."
  fi
fi

# 2. Preparar archivo .env si no existe (100% local, sin GEMINI_API_KEY ni Docker)
ENV_FILE="${ROOT_DIR}/.env"
if [[ ! -f "${ENV_FILE}" ]]; then
  cat > "${ENV_FILE}" <<EOF
# Generado para Excalibur Linux live (sin Docker, sin GEMINI_API_KEY) el $(date -u +"%Y-%m-%dT%H:%M:%SZ")
DISABLE_GEMINI_API="1"
LOCAL_LLM_TIMEOUT_MS="300000"
APP_URL="https://${DOMAIN}"
T42_PLATFORM_MODE="excalibur_web"
T42_HOST_LABEL="excalibur"
HOST="${BIND_IP}"
T42_BIND_IP="${BIND_IP}"
PORT="3000"
T42_DOMAIN="${DOMAIN}"
EOF
  chmod 600 "${ENV_FILE}"
  echo "[OK] Creado ${ENV_FILE} (permisos 600, enlazado a ${BIND_IP}:3000)."
else
  echo "[OK] Conservando ${ENV_FILE} existente."
fi

# 3. Comprobar Node.js nativo y compilar frontend
if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js 22+ no esta instalado en Excalibur (sin contenedores, aqui corremos en hierro)." >&2
  exit 1
fi

echo "[OK] Node.js nativo detectado: $(node -v)"
echo "[..] Instalando dependencias y compilando Vite en ${ROOT_DIR}..."
(
  cd "${ROOT_DIR}"
  if [[ -f "package-lock.json" ]]; then
    npm ci
  else
    npm install
  fi
  npm run build
)
echo "[OK] Compilacion completada en ${ROOT_DIR}/dist."

echo ""
echo "Siguientes pasos en Excalibur (100% systemd nativo):"
echo "  1) Instalar daemons systemd (web + triada LLM + sonda de salud):"
echo "     sudo bash deploy/excalibur/install-daemons.sh --enable-web"
echo "  2) Arrancar la triada local activa (Mariane :17001 · Miniyo.v2 :17003 · Puck :17005):"
echo "     sudo systemctl enable --now excalibur-llm@gemma excalibur-llm@deepseek excalibur-llm@gpt-oss"
echo "  3) Verificar pulso:"
echo "     curl -fsS http://${BIND_IP}:3000/api/ai/local-health | jq ."
echo "=============================================================================="
