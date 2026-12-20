#!/usr/bin/env bash
# ==============================================================================
# Timestamp: 2026-12-20
# Version: 1.0.0
# Author and Credits: https://www.alawise.es/1-s
# Description: Injects the Sherlock Holmes forensic counterpoint into sysMariane
#              inside server.ts with automatic backup and idempotent guard.
# ==============================================================================
set -euo pipefail

# System variables (abbreviated Latin/Greek): paths, timestamp, daemon name
sys_via="/opt/labyrinth.t42.pro/server.ts"
chr_ts="$(date +%Y%m%d_%H%M%S)"
arc_bkp="${sys_via}.bak.${chr_ts}"
dmn_nom="t42-lsdlaberinto.service"

# App variables (abbreviated Spanish): target anchor & Holmes directive
anc_txt="MOTOR DE HISTORIAS: DeepSeek (Confucio)"
txt_hol="Contrapunto deductivo (Sherlock Holmes · era Belle Époque): frente a la picaresca de Lupin y la ironía teatral de Shakespeare, aplica rigor forense estricto. Observa antes de teorizar, exige fuentes independientes, distingue hechos registrados de hipótesis y descarta lo imposible sin inventar datos."

# Guard: avoid double-patching if Holmes is already in the room
if grep -q "Sherlock Holmes · era Belle Époque" "${sys_via}"; then
  echo "[OK] Holmes layer already present in ${sys_via}. Nothing to patch."
  exit 0
fi

# Backup before touching live TypeScript
cp "${sys_via}" "${arc_bkp}"
echo "[OK] Backup saved at ${arc_bkp}"

# Inject directive right after the sysMariane declaration line
sed -i "/${anc_txt}/a ${txt_hol}" "${sys_via}"

# Verify injection and restart daemon
grep -n -A 2 "${anc_txt}" "${sys_via}"
sudo systemctl restart "${dmn_nom}"
sudo systemctl is-active "${dmn_nom}"
