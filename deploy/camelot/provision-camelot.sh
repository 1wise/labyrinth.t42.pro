#!/usr/bin/env bash
# ==============================================================================
# provision-camelot.sh(8) — Aprovisionador bare-metal para Camelot (Fedora 45)
#                           192.99.35.15 · OVH East Canada (BHS)
#
# Instala y prepara sobre hierro puro (CERO Docker):
#   --packages       Paquetes dnf (nodejs, nginx, certbot, wireguard, fail2ban, SELinux)
#   --user           Usuario sin shell 't42', loopback 127.0.10.1 en /etc/hosts y .env base
#   --sysctl         Tuning de kernel /etc/sysctl.d/99-camelot-t42.conf
#   --nginx          Copia vhosts de labyrinth.t42.pro y fox.malapinta.es a /etc/nginx/conf.d/
#   --systemd        Compila app como 't42' e instala t42-camelot-labyrinth.service
#   --fox-scaffold   Prepara /srv/fox.malapinta.es aislado (sin mezclar con labyrinth)
#   --wireguard-keys Genera par de claves WireGuard en /etc/wireguard/ (umask 077)
#   --all            Ejecuta packages + user + sysctl + nginx + systemd + fox-scaffold
#   --dry-run        Muestra los comandos sin modificar el sistema
#
# Uso:
#   sudo bash deploy/camelot/provision-camelot.sh --all --dry-run
#   sudo bash deploy/camelot/provision-camelot.sh --all
#   sudo bash deploy/camelot/provision-camelot.sh --wireguard-keys
# ==============================================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CAMELOT_DIR="${ROOT_DIR}/deploy/camelot"

DRY_RUN=0
DO_PACKAGES=0
DO_USER=0
DO_SYSCTL=0
DO_NGINX=0
DO_SYSTEMD=0
DO_FOX=0
DO_WG_KEYS=0

if [[ $# -eq 0 ]]; then
  sed -n '2,22p' "$0"
  exit 0
fi

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --packages) DO_PACKAGES=1 ;;
    --user) DO_USER=1 ;;
    --sysctl) DO_SYSCTL=1 ;;
    --nginx) DO_NGINX=1 ;;
    --systemd) DO_SYSTEMD=1 ;;
    --fox-scaffold) DO_FOX=1 ;;
    --wireguard-keys) DO_WG_KEYS=1 ;;
    --all)
      DO_PACKAGES=1
      DO_USER=1
      DO_SYSCTL=1
      DO_NGINX=1
      DO_SYSTEMD=1
      DO_FOX=1
      ;;
    -h|--help)
      sed -n '2,22p' "$0"
      exit 0
      ;;
    *)
      echo "[ERROR] Flag desconocido: $arg" >&2
      exit 1
      ;;
  esac
done

run_cmd() {
  if [[ "${DRY_RUN}" -eq 1 ]]; then
    echo "[DRY-RUN] $*"
  else
    "$@"
  fi
}

if [[ "${DRY_RUN}" -eq 0 && "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "[ERROR] Ejecuta este script con sudo (o añade --dry-run para simular)." >&2
  exit 1
fi

echo "=============================================================================="
echo "  CAMELOT(8) · Aprovisionamiento Bare-Metal Fedora 45 (DRY_RUN=${DRY_RUN})"
echo "  Repo detectado: ${ROOT_DIR}"
echo "=============================================================================="

if [[ "${DO_PACKAGES}" -eq 1 ]]; then
  echo "[..] Instalando paquetes base con dnf..."
  run_cmd dnf install -y \
    nodejs npm nginx certbot python3-certbot-nginx \
    wireguard-tools firewalld fail2ban \
    policycoreutils-python-utils rpmconf git jq curl rsync
  run_cmd systemctl enable --now fail2ban
fi

if [[ "${DO_USER}" -eq 1 ]]; then
  echo "[..] Preparando usuario 't42', /etc/hosts y archivo .env..."
  if ! id -u t42 >/dev/null 2>&1; then
    run_cmd useradd --system --home-dir /opt/labyrinth.t42.pro --shell /sbin/nologin t42
  fi

  if ! grep -q "127.0.10.1" /etc/hosts 2>/dev/null; then
    if [[ "${DRY_RUN}" -eq 1 ]]; then
      echo "[DRY-RUN] Añadir '127.0.10.1 labyrinth.t42.pro camelot.t42.pro camelot.1wise.es t42' a /etc/hosts"
    else
      echo "127.0.10.1 labyrinth.t42.pro camelot.t42.pro camelot.1wise.es t42" >> /etc/hosts
    fi
  fi

  if [[ ! -f "${ROOT_DIR}/.env" ]]; then
    run_cmd cp "${CAMELOT_DIR}/camelot.env.example" "${ROOT_DIR}/.env"
    run_cmd chown root:t42 "${ROOT_DIR}/.env"
    run_cmd chmod 640 "${ROOT_DIR}/.env"
    echo "[INFO] Creado ${ROOT_DIR}/.env desde plantilla (ajusta rutas WireGuard si procede)."
  else
    echo "[INFO] Conservando ${ROOT_DIR}/.env existente sin sobrescribir."
  fi
fi

if [[ "${DO_SYSCTL}" -eq 1 ]]; then
  echo "[..] Aplicando tuning sysctl..."
  run_cmd install -m 0644 "${CAMELOT_DIR}/99-camelot-t42.conf" /etc/sysctl.d/99-camelot-t42.conf
  run_cmd sysctl --system
fi

if [[ "${DO_NGINX}" -eq 1 ]]; then
  echo "[..] Instalando vhosts Nginx en /etc/nginx/conf.d/..."
  run_cmd install -m 0644 "${CAMELOT_DIR}/nginx-labyrinth.t42.pro.conf" /etc/nginx/conf.d/labyrinth.t42.pro.conf
  run_cmd install -m 0644 "${CAMELOT_DIR}/nginx-fox.malapinta.es.conf" /etc/nginx/conf.d/fox.malapinta.es.conf
  echo "[INFO] Emite certificados Certbot antes de 'nginx -t && systemctl enable --now nginx'."
fi

if [[ "${DO_FOX}" -eq 1 ]]; then
  echo "[..] Preparando directorio independiente /srv/fox.malapinta.es..."
  run_cmd install -d -m 0755 -o t42 -g t42 /srv/fox.malapinta.es
  if [[ ! -d /srv/fox.malapinta.es/.git ]]; then
    echo "[INFO] /srv/fox.malapinta.es listo. Clona ahi el repo independiente de Fox:"
    echo "       sudo -u t42 git clone https://github.com/1wise/fox.t42.pro.git /srv/fox.malapinta.es"
  fi
fi

if [[ "${DO_SYSTEMD}" -eq 1 ]]; then
  echo "[..] Compilando labyrinth.t42.pro e instalando t42-camelot-labyrinth.service..."
  run_cmd chown -R t42:t42 "${ROOT_DIR}"
  if [[ -f "${ROOT_DIR}/.env" ]]; then
    run_cmd chown root:t42 "${ROOT_DIR}/.env"
    run_cmd chmod 640 "${ROOT_DIR}/.env"
  fi

  if [[ "${DRY_RUN}" -eq 1 ]]; then
    echo "[DRY-RUN] sudo -u t42 bash -c 'cd \"${ROOT_DIR}\" && (npm ci || npm install) && npm run build'"
  else
    sudo -u t42 bash -c "cd '${ROOT_DIR}' && (test -f package-lock.json && npm ci || npm install) && npm run build"
  fi

  run_cmd install -m 0644 "${CAMELOT_DIR}/t42-camelot-labyrinth.service" /etc/systemd/system/t42-camelot-labyrinth.service
  run_cmd systemctl daemon-reload
  run_cmd systemctl enable --now t42-camelot-labyrinth.service
fi

if [[ "${DO_WG_KEYS}" -eq 1 ]]; then
  echo "[..] Generando claves WireGuard para Camelot en /etc/wireguard/..."
  if [[ "${DRY_RUN}" -eq 1 ]]; then
    echo "[DRY-RUN] install -d -m 700 /etc/wireguard"
    echo "[DRY-RUN] (umask 077 && wg genkey > /etc/wireguard/camelot.key && wg pubkey < /etc/wireguard/camelot.key > /etc/wireguard/camelot.pub)"
  else
    install -d -m 700 /etc/wireguard
    if [[ -f /etc/wireguard/camelot.key ]]; then
      echo "[INFO] /etc/wireguard/camelot.key ya existe; no se sobrescribe."
    else
      (umask 077 && wg genkey | tee /etc/wireguard/camelot.key | wg pubkey > /etc/wireguard/camelot.pub)
      chmod 600 /etc/wireguard/camelot.key
      chmod 644 /etc/wireguard/camelot.pub
    fi
    echo ""
    echo "Clave PUBLICA de Camelot (copia esto en Excalibur /etc/wireguard/wg0.conf):"
    cat /etc/wireguard/camelot.pub
    echo ""
    echo "Plantilla disponible en: ${CAMELOT_DIR}/wireguard-camelot-wg0.conf.example"
  fi
fi

echo "[OK] Aprovisionamiento de Camelot finalizado."
