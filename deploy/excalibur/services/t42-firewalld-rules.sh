#!/usr/bin/env bash
# ==============================================================================
# t42-firewalld-rules.sh(8) — Reglas firewalld para Excalibur LIVE
#
# Filosofia Unix de seguridad:
#   - Permitir http (80/tcp), https (443/tcp) y ssh (22/tcp) en la zona publica.
#   - Asegurar que 3000/tcp (Node), 7860/tcp (sd-server) y 17001-17006/tcp
#     (llama-server) NUNCA queden expuestos en la interfaz publica (solo loopback
#     127.0.10.1).
#
# Uso:
#   sudo bash deploy/excalibur/services/t42-firewalld-rules.sh [--apply]
#   (Sin --apply ejecuta en modo dry-run mostrando los comandos exactos.)
# ==============================================================================
set -euo pipefail

APPLY=0
if [[ "${1:-}" == "--apply" ]]; then
  APPLY=1
fi

run_or_echo() {
  if [[ "$APPLY" -eq 1 ]]; then
    "$@"
  else
    echo "[DRY-RUN] $*"
  fi
}

if [[ "$APPLY" -eq 1 && "${EUID:-$(id -u)}" -ne 0 ]]; then
  echo "[ERROR] Usa sudo para aplicar reglas reales de firewalld." >&2
  exit 1
fi

if ! command -v firewall-cmd >/dev/null 2>&1; then
  echo "[AVISO] firewall-cmd no esta instalado en esta maquina." >&2
  exit 0
fi

ZONE="$(firewall-cmd --get-default-zone 2>/dev/null || echo public)"
echo "==> Configurando firewalld (zona=${ZONE}, APPLY=${APPLY})"

run_or_echo firewall-cmd --permanent --zone="$ZONE" --add-service=ssh
run_or_echo firewall-cmd --permanent --zone="$ZONE" --add-service=http
run_or_echo firewall-cmd --permanent --zone="$ZONE" --add-service=https

# Retirar puertos internos si alguien los abrio antes por pruebas
run_or_echo firewall-cmd --permanent --zone="$ZONE" --remove-port=3000/tcp
run_or_echo firewall-cmd --permanent --zone="$ZONE" --remove-port=7860/tcp
run_or_echo firewall-cmd --permanent --zone="$ZONE" --remove-port=17001-17006/tcp

# Cinturon y tirantes: rechazo explicito entrante en zona publica (loopback 127.0.10.1 intacto)
run_or_echo firewall-cmd --permanent --zone="$ZONE" --add-rich-rule='rule family="ipv4" port port="3000" protocol="tcp" reject'
run_or_echo firewall-cmd --permanent --zone="$ZONE" --add-rich-rule='rule family="ipv4" port port="7860" protocol="tcp" reject'
run_or_echo firewall-cmd --permanent --zone="$ZONE" --add-rich-rule='rule family="ipv4" port port="17001-17006" protocol="tcp" reject'

run_or_echo firewall-cmd --reload

if [[ "$APPLY" -eq 0 ]]; then
  echo ""
  echo "Simulacion completada. Para aplicar realmente ejecuta:"
  echo "  sudo bash deploy/excalibur/services/t42-firewalld-rules.sh --apply"
else
  firewall-cmd --zone="$ZONE" --list-all
fi
