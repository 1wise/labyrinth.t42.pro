#!/usr/bin/env bash
# ==============================================================================
# AVISO CRITICO — NO EJECUTAR SOBRE EL CAMELOT YA DESPLEGADO
#   Este script historico de aprovisionamiento inicial contiene supuestos
#   distintos de la maquina real en produccion y podria interferir con
#   servicios, VPN administrativa, WireGuard o SELinux ya configurados.
#   Mantener SSH administrativo exclusivamente por la VPN privada existente.
#   NO abrir puertos 2222 ni 2223 publicamente.
#   Ver deploy/camelot/INTEGRATION-NOTES-WS-SSH.md.
# ==============================================================================
# camelot-firewalld-selinux.sh(8) — Plantilla historica firewalld + SELinux
#
# Uso (solo laboratorios limpios desde cero, NUNCA en produccion ya instalada):
#   sudo bash deploy/camelot/camelot-firewalld-selinux.sh           # dry-run seguro
#   sudo bash deploy/camelot/camelot-firewalld-selinux.sh --apply   # aplica cambios
# ==============================================================================
set -euo pipefail

APPLY=0
if [[ "${1:-}" == "--apply" ]]; then
  APPLY=1
elif [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '2,20p' "$0"
  exit 0
elif [[ -n "${1:-}" ]]; then
  echo "[ERROR] Argumento no reconocido: $1 (usa --apply o sin argumentos para dry-run)" >&2
  exit 1
fi

run_cmd() {
  if [[ "${APPLY}" -eq 1 ]]; then
    "$@"
  else
    echo "[DRY-RUN] $*"
  fi
}

if [[ "${APPLY}" -eq 1 && "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "[ERROR] Usa sudo junto con --apply." >&2
  exit 1
fi

echo "=============================================================================="
echo "  CAMELOT(8) · firewalld + SELinux Enforcing (APPLY=${APPLY})"
echo "=============================================================================="

# 1. firewalld
if command -v firewall-cmd >/dev/null 2>&1; then
  run_cmd systemctl enable --now firewalld
  ZONE="$(firewall-cmd --get-default-zone 2>/dev/null || echo public)"
  echo "[INFO] Zona por defecto de firewalld: ${ZONE}"

  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-service=ssh
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-service=http
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-service=https
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-port=51820/udp

  # Retirar puertos internos si se abrieron durante pruebas
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --remove-port=3000/tcp
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --remove-port=7860/tcp
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --remove-port=17001-17006/tcp

  # Cinturon y tirantes: rechazo explicito entrante en zona publica (IPv4 e IPv6)
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-rich-rule='rule family="ipv4" port port="3000" protocol="tcp" reject'
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-rich-rule='rule family="ipv4" port port="7860" protocol="tcp" reject'
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-rich-rule='rule family="ipv4" port port="17001-17006" protocol="tcp" reject'
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-rich-rule='rule family="ipv6" port port="3000" protocol="tcp" reject'
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-rich-rule='rule family="ipv6" port port="7860" protocol="tcp" reject'
  run_cmd firewall-cmd --permanent --zone="${ZONE}" --add-rich-rule='rule family="ipv6" port port="17001-17006" protocol="tcp" reject'

  run_cmd firewall-cmd --reload
else
  echo "[AVISO] firewall-cmd no instalado. Instala primero con provision-camelot.sh --packages." >&2
fi

# 2. SELinux (nunca desactivar)
if command -v getenforce >/dev/null 2>&1; then
  echo "[INFO] Estado actual SELinux: $(getenforce)"
  run_cmd setsebool -P httpd_can_network_connect 1

  if command -v semanage >/dev/null 2>&1; then
    if [[ "${APPLY}" -eq 1 ]]; then
      semanage fcontext -a -t httpd_sys_content_t '/srv/fox\.malapinta\.es(/.*)?' 2>/dev/null || \
        semanage fcontext -m -t httpd_sys_content_t '/srv/fox\.malapinta\.es(/.*)?'
    else
      echo "[DRY-RUN] semanage fcontext -a -t httpd_sys_content_t '/srv/fox\\.malapinta\\.es(/.*)?'"
    fi
  else
    echo "[AVISO] semanage no encontrado (instala policycoreutils-python-utils)." >&2
  fi

  if [[ -d /srv/fox.malapinta.es ]]; then
    run_cmd restorecon -Rv /srv/fox.malapinta.es
  else
    echo "[INFO] /srv/fox.malapinta.es aun no existe; ejecuta restorecon tras clonar fox.malapinta.es."
  fi
else
  echo "[AVISO] Utilidades SELinux no detectadas en este host." >&2
fi

echo ""
if [[ "${APPLY}" -eq 0 ]]; then
  echo "Simulacion completada. Para aplicar de verdad ejecuta:"
  echo "  sudo bash deploy/camelot/camelot-firewalld-selinux.sh --apply"
else
  firewall-cmd --list-all || true
  echo "[OK] firewalld y SELinux configurados en Camelot."
fi
