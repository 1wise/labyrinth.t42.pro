#!/usr/bin/env bash
# ==============================================================================
# Timestamp: 2026-12-20
# Version: 1.0.0
# Author and Credits: https://www.alawise.es/1-s
# Description: Fixes smoky/blurry output on standard SD 1.5 by replacing LCM
#              parameters (6 steps, CFG 1.8) with standard euler_a settings.
# ==============================================================================
set -euo pipefail

# System variables (abbreviated Latin/Greek): target file, timestamp, daemon
sys_via="/opt/labyrinth.t42.pro/server.ts"
chr_ts="$(date +%Y%m%d_%H%M%S)"
dmn_nom="t42-lsdlaberinto.service"

cp "${sys_via}" "${sys_via}.bak.nitido.${chr_ts}"

# Swap LCM settings for standard SD 1.5 convergence
sed -i \
  -e "s/steps: 6,/steps: 18,/" \
  -e "s/cfg_scale: 1.8,/cfg_scale: 7.0,/" \
  -e "s/sampler_name: 'lcm',/sampler_name: 'euler_a',/" \
  "${sys_via}"

sed -n '4524,4538p' "${sys_via}"
sudo systemctl restart "${dmn_nom}"
sudo systemctl is-active "${dmn_nom}"
