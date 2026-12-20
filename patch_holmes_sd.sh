#!/usr/bin/env bash
# ==============================================================================
# Timestamp: 2026-12-20
# Version: 1.0.0
# Author and Credits: https://www.alawise.es/1-s
# Description: Injects the Sherlock Holmes (The Strand / gaslight ink) visual
#              layer into the local SD 1.5 (:7860) txt2img payload in server.ts.
# ==============================================================================
set -euo pipefail

# System variables (abbreviated Latin/Greek): target path, timestamp, daemon
sys_via="/opt/labyrinth.t42.pro/server.ts"
chr_ts="$(date +%Y%m%d_%H%M%S)"
arc_bkp="${sys_via}.bak.sd.${chr_ts}"
dmn_nom="t42-lsdlaberinto.service"

# App variables (abbreviated Spanish): Holmes positive & negative style layers
img_hol="Victorian Edwardian detective study, The Strand Magazine ink engraving aesthetic, gaslight chiaroscuro, parchment blueprints, high-contrast sepia charcoal sketch"
neg_hol="modern neon, 3d render, photorealistic plastic, blurry, watermark, signature, text"

# Guard: skip if Holmes visual style is already wired into the SD payload
if grep -q "The Strand Magazine ink engraving aesthetic" "${sys_via}"; then
  echo "[OK] Holmes SD visual layer already present in ${sys_via}. Nothing to patch."
  exit 0
fi

# Backup before touching live TypeScript
cp "${sys_via}" "${arc_bkp}"
echo "[OK] Backup saved at ${arc_bkp}"

# Patch prompt and negative_prompt inside the :7860 txt2img block
sed -i \
  -e "s|prompt: \`\${safePrompt}, \${psySuffix}\`,|prompt: \`\${safePrompt}, ${img_hol}, \${psySuffix}\`,|" \
  -e "s|negative_prompt: negPrompt,|negative_prompt: \`\${negPrompt}, ${neg_hol}\`,|" \
  "${sys_via}"

# Verify patched lines and restart daemon
sed -n '4524,4536p' "${sys_via}"
sudo systemctl restart "${dmn_nom}"
sudo systemctl is-active "${dmn_nom}"
