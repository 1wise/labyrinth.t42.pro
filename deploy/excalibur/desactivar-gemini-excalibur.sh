#!/usr/bin/env bash
# ==============================================================================
# Excalibur · Configurador 100% local (sin GEMINI_API_KEY)
# Quita GEMINI_API_KEY del .env, activa DISABLE_GEMINI_API="1" y
# LOCAL_LLM_TIMEOUT_MS="300000" (5 min), reinicia el servicio y verifica /api/health.
#
# Uso en Excalibur:
#   bash desactivar-gemini-excalibur.sh
#   # O indicando la carpeta del proyecto:
#   bash desactivar-gemini-excalibur.sh /opt/labyrinth.t42.pro/web
# ==============================================================================
set -euo pipefail

APP_DIR="${1:-}"

if [[ -z "$APP_DIR" ]]; then
  for candidate in \
    "$(pwd)" \
    "$(pwd)/web" \
    "/opt/labyrinth.t42.pro/web" \
    "/opt/labyrinth.t42.pro" \
    "$HOME/labyrinth.t42.pro/web" \
    "$HOME/labyrinth.t42.pro"
  do
    if [[ -f "$candidate/server.ts" || -f "$candidate/package.json" ]]; then
      APP_DIR="$candidate"
      break
    fi
  done
fi

if [[ -z "$APP_DIR" || ! -d "$APP_DIR" ]]; then
  echo "ERROR: No encontre la carpeta de labyrinth.t42.pro." >&2
  echo "Ejecutalo indicando la ruta, por ejemplo:" >&2
  echo "  bash $0 /opt/labyrinth.t42.pro/web" >&2
  exit 1
fi

ENV_FILE="$APP_DIR/.env"
echo "==> Carpeta detectada: $APP_DIR"
echo "==> Configurando $ENV_FILE en modo 100% local (sin Gemini API)..."

touch "$ENV_FILE"
cp -p "$ENV_FILE" "${ENV_FILE}.bak.$(date +%Y%m%d%H%M%S)"

TMP_ENV="$(mktemp)"
trap 'rm -f "$TMP_ENV"' EXIT

# Eliminar lineas previas de GEMINI_API_KEY, ENABLE_GEMINI_API, DISABLE_GEMINI_API y LOCAL_LLM_TIMEOUT_MS
grep -vE '^[[:space:]]*(export[[:space:]]+)?(GEMINI_API_KEY|ENABLE_GEMINI_API|DISABLE_GEMINI_API|LOCAL_LLM_TIMEOUT_MS)=' "$ENV_FILE" > "$TMP_ENV" || true

{
  cat "$TMP_ENV"
  echo ""
  echo "# Modo 100% local Excalibur (configurado $(date -u +"%Y-%m-%dT%H:%M:%SZ"))"
  echo 'DISABLE_GEMINI_API="1"'
  echo 'LOCAL_LLM_TIMEOUT_MS="300000"'
} > "$ENV_FILE"

chmod 600 "$ENV_FILE"
echo "[OK] $ENV_FILE actualizado (sin GEMINI_API_KEY, DISABLE_GEMINI_API=1, timeout 300s)."

# Reiniciar servicio si existe systemd o docker compose
if command -v systemctl >/dev/null 2>&1 && systemctl list-unit-files 2>/dev/null | grep -q '^t42-lsdlaberinto\.service'; then
  echo "==> Reiniciando servicio systemd t42-lsdlaberinto..."
  sudo systemctl restart t42-lsdlaberinto
  echo "[OK] Servicio t42-lsdlaberinto reiniciado."
elif command -v pm2 >/dev/null 2>&1 && pm2 list 2>/dev/null | grep -qi 'labyrinth\|t42'; then
  echo "==> Reiniciando proceso PM2..."
  pm2 restart all
  echo "[OK] PM2 reiniciado."
else
  echo "[AVISO] Reinicia manualmente tu proceso Node/Docker de labyrinth.t42.pro para aplicar el .env."
fi

# Verificacion rapida local
sleep 2
for url in "http://127.0.10.1:3000/api/health" "http://127.0.0.1:3000/api/health"; do
  if curl -fsS "$url" >/dev/null 2>&1; then
    echo "==> Respuesta de $url:"
    curl -fsS "$url"
    echo ""
    break
  fi
done

echo "==> Listo. Recarga la pagina en el navegador (Ctrl+Shift+R)."
