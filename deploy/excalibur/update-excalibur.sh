#!/usr/bin/env bash
# ==============================================================================
# update-excalibur.sh(8) — Actualizacion live desde Git para labyrinth.t42.pro
#
# Excalibur corre en Linux live nativo con systemd (cero Docker).
# Si hay cambios locales sin commitear, los guarda en un stash con marca de
# tiempo antes de hacer pull, compila Vite y reinicia t42-lsdlaberinto.service.
# Nunca pisa .env ni config.local.json.
#
# Uso:
#   bash deploy/excalibur/update-excalibur.sh [rama]
# ==============================================================================
set -euo pipefail

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '2,13p' "$0"
  exit 0
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET_BRANCH="${1:-}"

cd "${ROOT_DIR}"

echo "=============================================================================="
echo "  EXCALIBUR(8) · Actualizando servidor live en ${ROOT_DIR}"
echo "=============================================================================="

if [[ ! -d ".git" ]]; then
  echo "[ERROR] ${ROOT_DIR} no es un repositorio Git." >&2
  exit 1
fi

CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
BRANCH="${TARGET_BRANCH:-${CURRENT_BRANCH}}"

# 1. Guardar cambios locales sucios sin perder trabajo
if ! git diff --quiet || ! git diff --cached --quiet; then
  STASH_MSG="excalibur-auto-stash-$(date -u +%Y%m%dT%H%M%SZ)"
  echo "[AVISO] Arbol de trabajo con cambios locales. Guardando en stash: ${STASH_MSG}"
  git stash push -u -m "${STASH_MSG}"
fi

# 2. Traer ultimos commits del remoto
echo "[..] git fetch origin ${BRANCH}"
git fetch origin "${BRANCH}"
if [[ "${CURRENT_BRANCH}" != "${BRANCH}" ]]; then
  git checkout "${BRANCH}"
fi
git pull --ff-only origin "${BRANCH}"

# 3. Instalar dependencias y compilar frontend (conservando .env y config.local.json)
echo "[..] Instalando dependencias y compilando Vite..."
if [[ -f "package-lock.json" ]]; then
  npm ci
else
  npm install
fi
npm run build

# 4. Reiniciar daemon web nativo en systemd
if systemctl list-unit-files t42-lsdlaberinto.service >/dev/null 2>&1; then
  echo "[..] Reiniciando systemd t42-lsdlaberinto.service..."
  sudo systemctl restart t42-lsdlaberinto.service
else
  echo "[AVISO] t42-lsdlaberinto.service no esta instalado todavia."
  echo "        Ejecuta: sudo bash deploy/excalibur/install-daemons.sh --enable-web"
fi

# 5. Verificacion rapida de salud web y LLMs locales
sleep 2
echo "[..] Probando http://127.0.10.1:3000/api/health ..."
curl -fsS --max-time 5 http://127.0.10.1:3000/api/health && echo ""
echo "[..] Probando http://127.0.10.1:3000/api/ai/local-health ..."
curl -fsS --max-time 8 http://127.0.10.1:3000/api/ai/local-health && echo ""

echo "[OK] Excalibur live actualizado y sirviendo. Hay tiempo para una taza de te."
