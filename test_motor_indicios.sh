#!/usr/bin/env bash
# ==============================================================================
# Timestamp: 2026-12-20
# Version: 1.0.0
# Author and Credits: https://www.alawise.es/1-s
# Description: Uses local GPT-OSS (:17005) as a forensic clue-to-prompt engine
#              and renders the resulting scene via local SD 1.5 (:7860).
# ==============================================================================
set -euo pipefail

# System variables (abbreviated Latin/Greek): local endpoints and output path
url_gpt="http://127.0.10.1:17005/v1/chat/completions"
url_sd="http://127.0.10.1:7860/sdapi/v1/txt2img"
arc_sal="/tmp/indicio_test.png"

# App variables (abbreviated Spanish): input clue & negative prompt
ind_txt="${1:-Recibo R17 sellado a las 07:39 junto a una lupa de latón y un reloj de bolsillo detenido sobre madera oscura}"
neg_hol="smoke, fog, blurry, abstract blob, modern neon, 3d render, watermark, text, deformed"

# Ask GPT-OSS to translate the forensic clue into a concrete SD 1.5 English prompt
prm_sd=$(curl -sS "${url_gpt}" \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg ind "${ind_txt}" '{
    model: "gpt-oss",
    temperature: 0.4,
    max_tokens: 140,
    messages: [
      {role: "system", content: "You are a Stable Diffusion 1.5 prompt engineer for a Sherlock Holmes / Belle Epoque detective mystery. Convert the given forensic clue into ONE concise, comma-separated English visual prompt (max 45 words). Focus on concrete physical objects, sharp focus, brass, paper, ink engraving, gaslight chiaroscuro. No fog or smoke. Output ONLY the prompt."},
      {role: "user", content: $ind}
    ]
  }')" | jq -r '.choices[0].message.content // empty' | tr '\n' ' ')

echo "[GPT-OSS :17005] Prompt generado:"
echo "${prm_sd}"

# Render image via local SD 1.5 (:7860)
curl -sS "${url_sd}" \
  -H "Content-Type: application/json" \
  -d "$(jq -n --arg p "${prm_sd}" --arg n "${neg_hol}" '{
    prompt: $p,
    negative_prompt: $n,
    steps: 18,
    cfg_scale: 7.0,
    width: 512,
    height: 512,
    sampler_name: "euler_a"
  }')" | jq -r '.images[0]' | sed 's/^data:image\/[^;]*;base64,//' | base64 -d > "${arc_sal}"

ls -lh "${arc_sal}"
