#!/usr/bin/env bash
# ==============================================================================
# repopulate-repo.sh(8) — Repoblador limpio de raiz para 1wise/labyrinth.t42.pro
#
# Cuando el repositorio antiguo tenia archivos obsoletos en raiz y una subcarpeta
# web/ heredada, este script sustituye el arbol completo de forma segura:
#   1. Conserva intactos .git/, .env, config.local.json y catalog.local.json.
#   2. Elimina ficheros obsoletos en la raiz (incluido el antiguo web/).
#   3. Repuebla la raiz con la app, rag/, y todo deploy/excalibur/ (daemons
#      systemd, Nginx, Caddyfile, logrotate, sysctl, UFW).
#   4. Hace git add -A y te muestra el diff listo para commit + push.
#
# Uso:
#   bash deploy/excalibur/repopulate-repo.sh <ruta-al-zip-full> [ruta-repo-git] [--push]
#
# Ejemplo:
#   bash deploy/excalibur/repopulate-repo.sh ~/Downloads/labyrinth.t42.pro-full.zip ~/labyrinth.t42.pro
#   bash deploy/excalibur/repopulate-repo.sh ~/Downloads/labyrinth.t42.pro-full.zip ~/labyrinth.t42.pro --push
# ==============================================================================
set -euo pipefail

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" || "$#" -lt 1 ]]; then
  sed -n '2,23p' "$0"
  exit 0
fi

ZIP_PATH="$1"
REPO_DIR="${2:-$(pwd)}"
DO_PUSH=0
for arg in "$@"; do
  if [[ "$arg" == "--push" ]]; then
    DO_PUSH=1
  fi
done

if [[ ! -f "$ZIP_PATH" ]]; then
  echo "[ERROR] No existe el archivo ZIP: $ZIP_PATH" >&2
  exit 1
fi

if [[ ! -d "$REPO_DIR/.git" ]]; then
  echo "[ERROR] $REPO_DIR no es un repositorio Git (.git no encontrado)." >&2
  exit 1
fi

for cmd in git unzip cp find mktemp; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "[ERROR] Falta el comando requerido: $cmd" >&2
    exit 1
  fi
done

TMP_DIR="$(mktemp -d)"
BACKUP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_DIR" "$BACKUP_DIR"
}
trap cleanup EXIT

echo "==> Descomprimiendo $ZIP_PATH ..."
unzip -q -o "$ZIP_PATH" -d "$TMP_DIR"

if [[ -d "$TMP_DIR/labyrinth.t42.pro" ]]; then
  SRC_ROOT="$TMP_DIR/labyrinth.t42.pro"
elif [[ -f "$TMP_DIR/package.json" ]]; then
  SRC_ROOT="$TMP_DIR"
else
  echo "[ERROR] El ZIP no parece ser un paquete completo de labyrinth.t42.pro." >&2
  exit 1
fi

cd "$REPO_DIR"
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
echo "==> Repositorio: $REPO_DIR (rama actual: $BRANCH)"

# Respaldar secretos locales (en raiz o heredados dentro de web/)
for local_file in .env config.local.json catalog.local.json; do
  if [[ -f "$local_file" ]]; then
    cp -p "$local_file" "$BACKUP_DIR/$local_file"
  elif [[ -f "web/$local_file" ]]; then
    cp -p "web/$local_file" "$BACKUP_DIR/$local_file"
  fi
done

echo "==> Eliminando arbol obsoleto (conservando .git/) ..."
find . -mindepth 1 -maxdepth 1 ! -name ".git" -exec rm -rf {} +

echo "==> Copiando arbol completo (app + RAG + deploy/excalibur daemons/nginx/services) ..."
cp -a "$SRC_ROOT/." .

# Restaurar secretos locales
for local_file in .env config.local.json catalog.local.json; do
  if [[ -f "$BACKUP_DIR/$local_file" ]]; then
    cp -p "$BACKUP_DIR/$local_file" "$local_file"
  fi
done

git add -A
echo "==> Resumen de cambios preparados (git status -s):"
git status -s | head -n 60

if [[ "$DO_PUSH" -eq 1 ]]; then
  if git diff --cached --quiet; then
    echo "==> Sin cambios nuevos que commitear."
  else
    git commit -m "release(excalibur): repoblacion completa de raiz, daemons systemd, Nginx y servicios live"
    git push -u origin "$BRANCH"
    echo "[OK] Cambios publicados en origin/$BRANCH."
  fi
else
  echo ""
  echo "Listo para revisar y publicar:"
  echo "  cd $REPO_DIR"
  echo "  git commit -m \"release(excalibur): repoblacion completa de raiz, daemons systemd, Nginx y servicios live\""
  echo "  git push -u origin $BRANCH"
fi
