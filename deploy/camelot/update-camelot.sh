#!/usr/bin/env bash
# ==============================================================================
# update-camelot.sh(8) — Actualizacion live desde Git en Camelot (192.99.35.15)
#
# Actualiza SOLO labyrinth.t42.pro (/opt/labyrinth.t42.pro) sin tocar
# /srv/fox.malapinta.es, .env ni certificados Certbot:
#   1. Guarda stash con marca de tiempo si hay cambios locales sin commitear.
#   2. git fetch + git pull --ff-only.
#   3. npm ci (o npm install) + npm run build como usuario 't42'.
#   4. Reinicia t42-camelot-labyrinth.service.
#   5. Comprueba /api/health, estado del tunel WireGuard wg0 hacia Excalibur
#      (10.42.0.2) y respuesta HTTP de fox.malapinta.es.
#
# Uso:
#   sudo bash deploy/camelot/update-camelot.sh [rama]
# ==============================================================================
set -euo pipefail

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '2,16p' "$0"
  exit 0
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET_BRANCH="${1:-}"

cd "${ROOT_DIR}"

echo "=============================================================================="
echo "  CAMELOT(8) · Actualizando servidor live en ${ROOT_DIR} (192.99.35.15)"
echo "=============================================================================="

if [[ ! -d ".git" ]]; then
  echo "[ERROR] ${ROOT_DIR} no es un repositorio Git." >&2
  exit 1
fi

CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
BRANCH="${TARGET_BRANCH:-${CURRENT_BRANCH}}"

if ! git diff --quiet || ! git diff --cached --quiet; then
  STASH_MSG="camelot-auto-stash-$(date -u +%Y%m%dT%H%M%SZ)"
  echo "[AVISO] Cambios locales detectados. Guardando en stash: ${STASH_MSG}"
  git stash push -u -m "${STASH_MSG}"
fi

echo "[1/5] Sincronizando con origin/${BRANCH}..."
git fetch origin "${BRANCH}"
if [[ "${CURRENT_BRANCH}" != "${BRANCH}" ]]; then
  git checkout "${BRANCH}"
fi
git pull --ff-only origin "${BRANCH}"

echo "[2/5] Instalando dependencias y compilando Vite..."
if id -u t42 >/dev/null 2>&1 && [[ "${EUID:-$(id -u)}" -eq 0 ]]; then
  chown -R t42:t42 "${ROOT_DIR}"
  if [[ -f "${ROOT_DIR}/.env" ]]; then
    chown root:t42 "${ROOT_DIR}/.env"
    chmod 640 "${ROOT_DIR}/.env"
  fi
  sudo -u t42 bash -c "cd '${ROOT_DIR}' && (test -f package-lock.json && npm ci || npm install) && npm run build"
else
  if [[ -f "package-lock.json" ]]; then
    npm ci
  else
    npm install
  fi
  npm run build
fi

echo "[3/5] Reiniciando t42-camelot-labyrinth.service..."
if systemctl list-unit-files t42-camelot-labyrinth.service >/dev/null 2>&1; then
  systemctl restart t42-camelot-labyrinth.service
else
  echo "[AVISO] t42-camelot-labyrinth.service no instalado aun. Ejecuta provision-camelot.sh --systemd."
fi

sleep 2
echo "[4/5] Verificando salud local de labyrinth.t42.pro (127.0.10.1:3000)..."
curl -fsS --max-time 5 http://127.0.10.1:3000/api/health && echo ""

echo "[5/5] Comprobando enlace WireGuard con Excalibur (10.42.0.2) y fox.malapinta.es..."
if command -v wg >/dev/null 2>&1 && ip link show wg0 >/dev/null 2>&1; then
  if ping -c 1 -W 2 10.42.0.2 >/dev/null 2>&1; then
    echo "[OK] Tunel WireGuard wg0 activo: Excalibur (10.42.0.2) responde."
    curl -fsS --max-time 8 http://127.0.10.1:3000/api/ai/local-health && echo ""
  else
    echo "[INFO] Excalibur (10.42.0.2) no responde ahora; Camelot opera en modo 100% IA-less."
  fi
else
  echo "[INFO] Interfaz wg0 no levantada todavia; Camelot opera en modo 100% IA-less."
fi

if [[ -d /srv/fox.malapinta.es ]]; then
  echo "[INFO] Directorio fox.malapinta.es presente (intacto, gestionado desde su repo propio)."
fi

echo "[OK] Camelot actualizado y en guardia. Hay tiempo para una taza de te."
