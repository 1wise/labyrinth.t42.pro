#!/usr/bin/env bash
# ==============================================================================
# t42-ufw-rules.sh(8) — Reglas de cortafuegos UFW para Excalibur LIVE
#
# Filosofia Unix de seguridad:
#   - Abrir 80/tcp y 443/tcp al mundo para Nginx/Caddy + Let's Encrypt.
#   - Bloquear explicitamente los puertos internos 3000 y 17001..17006 desde
#     interfaces externas (solo responden en loopback 127.0.10.1).
#   - Jamas cerrar SSH (22/tcp) para no quedarte fuera mirando el techo.
#
# Uso:
#   sudo bash deploy/excalibur/services/t42-ufw-rules.sh [--apply]
#   (Sin --apply solo muestra en modo dry-run que reglas aplicaria.)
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
  echo "[ERROR] Usa sudo para aplicar reglas reales de UFW." >&2
  exit 1
fi

if ! command -v ufw >/dev/null 2>&1; then
  echo "[AVISO] ufw no esta instalado en esta maquina (nada que configurar)." >&2
  exit 0
fi

echo "==> Configurando UFW para labyrinth.t42.pro en Excalibur (APPLY=${APPLY})"
run_or_echo ufw allow 22/tcp comment 'SSH administracion Excalibur'
run_or_echo ufw allow 80/tcp comment 'HTTP + ACME Let'\''s Encrypt'
run_or_echo ufw allow 443/tcp comment 'HTTPS Nginx/Caddy labyrinth.t42.pro'

# Cinturon y tirantes: aunque Node y llama-server escuchan en 127.0.10.1,
# denegamos explicitamente acceso entrante externo a 3000 y 17001:17006.
run_or_echo ufw deny in to any port 3000 proto tcp comment 'Bloqueo externo Node t42'
run_or_echo ufw deny in to any port 17001:17006 proto tcp comment 'Bloqueo externo 6 llama-server'

if [[ "$APPLY" -eq 0 ]]; then
  echo ""
  echo "Modo simulacion completado. Para aplicar de verdad ejecuta:"
  echo "  sudo bash deploy/excalibur/services/t42-ufw-rules.sh --apply"
else
  ufw status verbose
fi
