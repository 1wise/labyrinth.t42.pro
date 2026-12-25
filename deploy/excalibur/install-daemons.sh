#!/usr/bin/env bash
# ==============================================================================
# install-daemons.sh(8) — Instalador completo de daemons y servicios en Excalibur
#
# "Do one thing and do it well — excepto cuando hay una triada LLM local, Nginx,
#  logrotate, sysctl y un laberinto entero esperando su taza de te."
#
# Instala (servidor LIVE bare-metal, SIN Docker):
#   - /etc/systemd/system/excalibur-llm@.service   (plantilla llama-server)
#   - /etc/systemd/system/excalibur-llms.target    (triada activa :17001/:17003/:17005)
#   - /etc/systemd/system/t42-lsdlaberinto.service (web + API + RAG en :3000)
#   - /etc/systemd/system/t42-rag-healthcheck.{service,timer} (sonda cada 5m)
#   - /etc/excalibur-llms/{gemma,deepseek,gpt-oss,ministral,llama}.env (qwen.env omitido/retirado)
#   - (--install-nginx)    /etc/nginx/sites-available/labyrinth.t42.pro + reload
#   - (--install-services) /etc/logrotate.d/labyrinth-t42, /etc/sysctl.d/99-excalibur-t42.conf
#                          y entrada loopback 127.0.10.1 en /etc/hosts
#
# Uso:
#   sudo bash deploy/excalibur/install-daemons.sh [opciones]
#
# Opciones:
#   --enable-llms      Activa y arranca excalibur-llms.target (:17001 Gemma · :17003 DeepSeek · :17005 GPT-OSS)
#   --enable-web       Activa y arranca t42-lsdlaberinto.service + healthcheck timer
#   --install-nginx    Instala vhost Nginx de labyrinth.t42.pro, valida (nginx -t) y recarga
#   --install-services Instala logrotate, sysctl (vm.swappiness=10) y asegura 127.0.10.1 en /etc/hosts
#   --enable-all|--all Activa TODO lo anterior en una sola pasada limpia
# ==============================================================================
set -euo pipefail

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '2,28p' "$0"
  exit 0
fi

if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "[ERROR] Ejecuta este script con sudo (systemd y Nginx exigen root, no magia negra)." >&2
  exit 1
fi

ENABLE_LLMS=0
ENABLE_WEB=0
INSTALL_NGINX=0
INSTALL_SERVICES=0

for arg in "$@"; do
  case "$arg" in
    --enable-llms)      ENABLE_LLMS=1 ;;
    --enable-web)       ENABLE_WEB=1 ;;
    --install-nginx)    INSTALL_NGINX=1 ;;
    --install-services) INSTALL_SERVICES=1 ;;
    --enable-all|--all)
      ENABLE_LLMS=1
      ENABLE_WEB=1
      INSTALL_NGINX=1
      INSTALL_SERVICES=1
      ;;
    *)
      echo "[AVISO] Argumento ignorado: $arg (usa --help para ver opciones)" >&2
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DAEMONS_DIR="${SCRIPT_DIR}/daemons"
SERVICES_DIR="${SCRIPT_DIR}/services"
ETC_LLM_DIR="/etc/excalibur-llms"
SYSTEMD_DIR="/etc/systemd/system"

echo "=============================================================================="
echo "  EXCALIBUR(8) · Instalando daemons y servicios de labyrinth.t42.pro (LIVE)"
echo "  (Nota: fox.t42.pro vive en su propio repo 1wise/fox.t42.pro; no se toca)"
echo "=============================================================================="

# 1. Usuario de servicio sin shell de login (principio de minimo privilegio)
if ! id -u t42 >/dev/null 2>&1; then
  useradd --system --home-dir /opt/labyrinth.t42.pro --shell /usr/sbin/nologin t42
  echo "[OK] Usuario del sistema 't42' creado (sin login interactivo)."
else
  echo "[OK] Usuario del sistema 't42' ya existe."
fi

# 2. Copiar unidades systemd
install -m 0644 "${DAEMONS_DIR}/excalibur-llm@.service" "${SYSTEMD_DIR}/excalibur-llm@.service"
install -m 0644 "${DAEMONS_DIR}/excalibur-llms.target" "${SYSTEMD_DIR}/excalibur-llms.target"
install -m 0644 "${DAEMONS_DIR}/t42-rag-healthcheck.service" "${SYSTEMD_DIR}/t42-rag-healthcheck.service"
install -m 0644 "${DAEMONS_DIR}/t42-rag-healthcheck.timer" "${SYSTEMD_DIR}/t42-rag-healthcheck.timer"
install -m 0644 "${SCRIPT_DIR}/t42-lsdlaberinto.service" "${SYSTEMD_DIR}/t42-lsdlaberinto.service"
echo "[OK] Unidades systemd instaladas en ${SYSTEMD_DIR}."

# 3. Copiar configuraciones de los LLMs locales activos (omitiendo qwen.env retirado) sin pisar ediciones propias
install -d -m 0755 "${ETC_LLM_DIR}"
install -d -m 0750 -o t42 -g t42 /var/log/excalibur-llms
for env_src in "${DAEMONS_DIR}"/env/*.env; do
  base="$(basename "${env_src}")"
  if [[ "${base}" == "qwen.env" ]]; then
    echo "[SKIP] Omitiendo ${base} (servicio :17002 retirado/apagado en Excalibur)."
    continue
  fi
  dest="${ETC_LLM_DIR}/${base}"
  if [[ -f "${dest}" ]]; then
    echo "[SKIP] Conservando ${dest} existente (usa diff si quieres ver novedades)."
  else
    install -m 0640 -o root -g t42 "${env_src}" "${dest}"
    echo "[OK] Instalado ${dest}"
  fi
done

# 4. Recargar systemd
systemctl daemon-reload
echo "[OK] systemctl daemon-reload completado."

# 5. Servicios complementarios del sistema (logrotate, sysctl, /etc/hosts)
if [[ "${INSTALL_SERVICES}" -eq 1 ]]; then
  if [[ -f "${SERVICES_DIR}/t42-logrotate.conf" ]]; then
    install -m 0644 "${SERVICES_DIR}/t42-logrotate.conf" /etc/logrotate.d/labyrinth-t42
    echo "[OK] Logrotate instalado en /etc/logrotate.d/labyrinth-t42."
  fi

  if [[ -f "${SERVICES_DIR}/99-excalibur-t42.conf" ]]; then
    install -m 0644 "${SERVICES_DIR}/99-excalibur-t42.conf" /etc/sysctl.d/99-excalibur-t42.conf
    sysctl --system >/dev/null 2>&1 || sysctl -p /etc/sysctl.d/99-excalibur-t42.conf || true
    echo "[OK] Tuning de kernel aplicado (/etc/sysctl.d/99-excalibur-t42.conf)."
  fi

  if ! grep -qE '^127\.0\.10\.1[[:space:]]' /etc/hosts; then
    printf '\n# Excalibur loopback dedicado para labyrinth.t42.pro\n127.0.10.1  labyrinth.t42.pro t42.pro ask-jeeves.pro t42\n' >> /etc/hosts
    echo "[OK] Anadida linea 127.0.10.1 en /etc/hosts."
  else
    echo "[OK] Entrada 127.0.10.1 ya presente en /etc/hosts."
  fi
fi

# 6. Nginx vhost (si se solicita y nginx esta disponible)
if [[ "${INSTALL_NGINX}" -eq 1 ]]; then
  if command -v nginx >/dev/null 2>&1; then
    install -d -m 0755 /etc/nginx/sites-available /etc/nginx/sites-enabled
    install -m 0644 "${SCRIPT_DIR}/nginx-t42.conf" /etc/nginx/sites-available/labyrinth.t42.pro
    ln -sf /etc/nginx/sites-available/labyrinth.t42.pro /etc/nginx/sites-enabled/labyrinth.t42.pro
    if nginx -t; then
      systemctl enable nginx >/dev/null 2>&1 || true
      systemctl reload nginx || systemctl restart nginx
      echo "[OK] Nginx validado y recargado para labyrinth.t42.pro."
    else
      echo "[AVISO] nginx -t fallo (revisa si ya existen certificados TLS en /etc/letsencrypt/live/labyrinth.t42.pro/)." >&2
      echo "        Puedes emitirlos con: sudo certbot --nginx -d labyrinth.t42.pro -m jeeves@t42.pro --agree-tos" >&2
    fi
  else
    echo "[AVISO] nginx no esta instalado; si prefieres Caddy usa deploy/excalibur/Caddyfile." >&2
  fi
fi

# 7. Activacion opcional de daemons systemd
if [[ "${ENABLE_LLMS}" -eq 1 ]]; then
  systemctl enable --now excalibur-llms.target
  echo "[OK] excalibur-llms.target activado (puertos 127.0.10.1:17001..17006)."
fi

if [[ "${ENABLE_WEB}" -eq 1 ]]; then
  systemctl enable --now t42-lsdlaberinto.service
  systemctl enable --now t42-rag-healthcheck.timer
  echo "[OK] t42-lsdlaberinto.service y t42-rag-healthcheck.timer activados."
fi

echo ""
echo "Comandos utiles de bolsillo (man excalibur):"
echo "  # Instalacion completa de un golpe (daemons + Nginx + logrotate + sysctl):"
echo "  sudo bash deploy/excalibur/install-daemons.sh --all"
echo "  # Ver que reglas de cortafuegos firewalld aplicaria (dry-run seguro):"
echo "  bash deploy/excalibur/services/t42-firewalld-rules.sh"
echo "  # Comprobar salud de la web, los 6 LLMs locales y el RAG asimetrico:"
echo "  curl -fsS http://127.0.10.1:3000/api/ai/local-health | jq ."
echo "=============================================================================="
