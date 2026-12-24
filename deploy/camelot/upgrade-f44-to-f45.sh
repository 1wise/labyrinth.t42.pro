#!/usr/bin/env bash
# ==============================================================================
# upgrade-f44-to-f45.sh(8) — Salto controlado Fedora 44 -> Fedora 45 (testing)
#                            en Camelot (192.99.35.15 · OVH East Canada)
#
# Filosofia de guardia bare-metal:
#   - Por defecto (--precheck) es 100% SOLO LECTURA: revisa kernel local vs
#     netboot OVH, espacio en /boot y /var, estado de SELinux y version actual.
#   - --download prepara Fedora 44 al dia, respalda /etc, instala plugins dnf5
#     y descarga la transaccion offline de Fedora 45 (updates-testing).
#     NUNCA ejecuta reboot automaticamente (KS-1 no tiene IPMI; confirma primero
#     que sshd/red estan intactos y ten a mano OVH Modo Rescue).
#   - --post-check valida el arranque real en Fedora 45, activa opcionalmente
#     updates-testing (--enable-testing), limpia el cache offline y revisa AVC.
#
# Uso:
#   sudo bash deploy/camelot/upgrade-f44-to-f45.sh --precheck
#   sudo bash deploy/camelot/upgrade-f44-to-f45.sh --download
#   sudo bash deploy/camelot/upgrade-f44-to-f45.sh --post-check [--enable-testing]
# ==============================================================================
set -euo pipefail

MODE="precheck"
ENABLE_TESTING=0
TARGET_VER="45"

for arg in "$@"; do
  case "$arg" in
    --precheck) MODE="precheck" ;;
    --download) MODE="download" ;;
    --post-check) MODE="post-check" ;;
    --enable-testing) ENABLE_TESTING=1 ;;
    -h|--help)
      sed -n '2,23p' "$0"
      exit 0
      ;;
    *)
      echo "[ERROR] Argumento desconocido: $arg" >&2
      echo "        Usa --precheck, --download o --post-check [--enable-testing]" >&2
      exit 1
      ;;
  esac
done

require_root() {
  if [[ "${EUID:-$(id -u)}" -ne 0 ]]; then
    echo "[ERROR] Ejecuta este script con sudo." >&2
    exit 1
  fi
}

banner() {
  echo "=============================================================================="
  echo "  CAMELOT(8) · Salto Fedora 44 -> Fedora ${TARGET_VER} (testing) · Modo: ${MODE}"
  echo "=============================================================================="
}

check_fedora_basics() {
  if [[ ! -f /etc/fedora-release ]]; then
    echo "[ERROR] No se detecta /etc/fedora-release. Este asistente es exclusivo para Fedora." >&2
    exit 1
  fi

  local release kernel selinux_mode boot_mb var_mb
  release="$(cat /etc/fedora-release)"
  kernel="$(uname -r)"
  selinux_mode="$(getenforce 2>/dev/null || echo 'no-instalado')"
  boot_mb="$(df -Pm /boot 2>/dev/null | awk 'NR==2 {print $4}' || echo 0)"
  var_mb="$(df -Pm /var 2>/dev/null | awk 'NR==2 {print $4}' || echo 0)"

  local sshd_state
  sshd_state="$(systemctl is-enabled sshd 2>/dev/null || echo 'desconocido')"
  echo "[INFO] Release actual : ${release}"
  echo "[INFO] Kernel activo  : ${kernel}"
  echo "[INFO] SELinux        : ${selinux_mode}"
  echo "[INFO] sshd enabled   : ${sshd_state} (CRITICO en KS-1 sin IPMI)"
  echo "[INFO] Libre en /boot : ${boot_mb} MB (recomendado >= 350 MB)"
  echo "[INFO] Libre en /var  : ${var_mb} MB (recomendado >= 4096 MB)"

  if [[ "${kernel}" != *".fc"* ]]; then
    echo ""
    echo "[ALERTA CRITICA OVH] El kernel activo (${kernel}) NO parece un kernel Fedora de disco local."
    echo "  Si OVH esta arrancando un kernel netboot (-grs / -std-ipv6), dnf system-upgrade"
    echo "  NO arrancara en Fedora ${TARGET_VER}."
    echo "  Solucion antes de continuar:"
    echo "    1. sudo dnf install -y kernel kernel-core kernel-modules"
    echo "    2. OVH Manager -> Bare Metal -> Camelot -> Boot -> 'Boot from the hard disk'"
    echo "    3. sudo reboot && uname -r"
    echo ""
    return 1
  fi

  if [[ "${boot_mb}" -lt 350 ]]; then
    echo "[AVISO] Poco espacio libre en /boot (${boot_mb} MB). Revisa kernels viejos antes de continuar." >&2
  fi
  if [[ "${var_mb}" -lt 4096 ]]; then
    echo "[AVISO] Poco espacio libre en /var (${var_mb} MB). La descarga de F${TARGET_VER} suele pedir 2-4 GB." >&2
  fi
  return 0
}

run_precheck() {
  banner
  local ok=0
  check_fedora_basics || ok=1

  echo ""
  echo "[INFO] Entradas GRUB/BLS detectadas:"
  if command -v grubby >/dev/null 2>&1; then
    grubby --info=ALL | grep -E '^(index|kernel|title)=' || true
  else
    echo "  (grubby no instalado)"
  fi

  echo ""
  echo "[INFO] Repositorios dnf activos:"
  dnf repolist || true

  if [[ "$ok" -eq 0 ]]; then
    echo ""
    echo "[OK] Pre-vuelo superado. Siguiente paso recomendado:"
    echo "     sudo bash deploy/camelot/upgrade-f44-to-f45.sh --download"
  else
    echo ""
    echo "[DETENIDO] Corrige primero la alerta de kernel OVH antes de ejecutar --download."
    exit 2
  fi
}

run_download() {
  require_root
  banner
  check_fedora_basics

  local stamp backup_path
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  backup_path="/root/etc-backup-f44-${stamp}.tar.gz"

  echo "[1/5] Respaldando /etc en ${backup_path} ..."
  tar -czf "${backup_path}" /etc
  chmod 600 "${backup_path}"

  echo "[2/5] Actualizando Fedora 44 base y llaves GPG (fedora-gpg-keys)..."
  dnf upgrade --refresh -y

  echo "[3/5] Instalando dnf5-plugin-system-upgrade y rpmconf..."
  dnf install -y dnf5-plugin-system-upgrade rpmconf

  echo "[4/5] Descargando transaccion offline hacia Fedora ${TARGET_VER} (updates-testing)..."
  dnf system-upgrade download \
    --releasever="${TARGET_VER}" \
    --enablerepo=updates-testing \
    --allowerasing

  echo "[5/5] Estado de la transaccion offline preparada:"
  dnf system-upgrade status || dnf5 offline status || true

  echo ""
  echo "=============================================================================="
  echo "  LISTO PARA EL REINICIO OFFLINE HACIA FEDORA ${TARGET_VER} (TESTING) · KS-1"
  echo "=============================================================================="
  echo "  AVISO KS-1 (sin IPMI): revisa arriba que NO se borran openssh-server ni red."
  echo "  1. En tu equipo local, deja vigilando: ping 192.99.35.15"
  echo "  2. Ejecuta manualmente en Camelot:"
  echo "       sudo dnf system-upgrade reboot"
  echo "  3. Cuando vuelva SSH (4-8 min), verifica y consolida con:"
  echo "       sudo bash deploy/camelot/upgrade-f44-to-f45.sh --post-check --enable-testing"
  echo "  (Si SSH no vuelve tras 15 min: OVH Manager -> camelot.1wise.es -> Modo rescue)"
  echo "=============================================================================="
}

run_post_check() {
  require_root
  banner

  local release kernel
  release="$(cat /etc/fedora-release)"
  kernel="$(uname -r)"
  echo "[INFO] Release tras reinicio: ${release}"
  echo "[INFO] Kernel tras reinicio : ${kernel}"

  if [[ "${release}" != *"${TARGET_VER}"* ]]; then
    echo "[AVISO] El sistema todavia no muestra Fedora ${TARGET_VER}. Revisa la consola IPMI o 'journalctl -b -1'." >&2
  fi

  if [[ "${ENABLE_TESTING}" -eq 1 ]]; then
    echo "[..] Activando permanentemente el repositorio updates-testing en Fedora ${TARGET_VER}..."
    dnf config-manager setopt updates-testing.enabled=1
  fi

  echo "[..] Limpiando cache offline de system-upgrade y revisando dependencias..."
  dnf5 offline clean || dnf system-upgrade clean || true
  dnf repoquery --unsatisfied || true

  echo "[..] Buscando archivos .rpmnew / .rpmsave pendientes en /etc..."
  find /etc -name '*.rpmnew' -o -name '*.rpmsave' 2>/dev/null | head -n 30 || true
  echo "     (Si aparecen archivos arriba, concilialos interactivamente con: sudo rpmconf -a)"

  echo "[..] Estado de SELinux y posibles AVC recientes:"
  getenforce || true
  if command -v ausearch >/dev/null 2>&1; then
    ausearch -m avc -ts recent 2>/dev/null | tail -n 20 || echo "  (Sin denegaciones AVC recientes)"
  fi

  echo ""
  echo "[OK] Post-chequeo de Fedora ${TARGET_VER} completado. Siguiente paso:"
  echo "     sudo bash deploy/camelot/provision-camelot.sh --all"
}

case "${MODE}" in
  precheck) run_precheck ;;
  download) run_download ;;
  post-check) run_post_check ;;
esac
