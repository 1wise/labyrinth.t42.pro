---
bucket: rag_formacion
corpus_id: linux_foundation
subdomain: kernel_sysadmin
source_id: lf_studio_formacion_local
source_url: https://pxe.t42.pro/t42.ipxe
license_spdx: CC-BY-4.0
commercial_ok: true
allow_derivatives: true
citation_mode: standard
level: intermediate
lang: es
---

# Módulo Bare-Metal · Integración iPXE y RAG Offline en Excalibur

## Concepto clave (iPXE + SQLite autocontenido)

En talleres *bare-metal* o nodos de rescate arrancados por red con `https://pxe.t42.pro/t42.ipxe`, el índice `linux_foundation.db` actúa como documentación técnica autocontenida sin dependencias externas.

## Práctica guiada · Servicios `llama-server` en loopback (`127.0.10.1`)

```bash
# Embedding server (port 17005 — decoder model requires --pooling last)
llama-server -m /opt/t42/models/Qwen3-Embedding-0.6B-Q8_0.gguf \
  --alias qwen3-embed-0.6b --embedding --pooling last -ub 8192 \
  --host 127.0.10.1 --port 17005

# Reranker server (port 17006 — multilingual cross-encoder)
llama-server -m /opt/t42/models/bge-reranker-v2-m3-Q8_0.gguf \
  --alias bge-reranker-v2-m3 --reranking --pooling rank -ub 4096 -np 4 \
  --host 127.0.10.1 --port 17006
```

## Verificación rápida de endpoints locales

```bash
curl -s http://127.0.10.1:3000/api/rag/status | jq
curl -s "http://127.0.10.1:3000/api/rag/query?rag_mod=qwen_formacion&qry_txt=LFCS+networking&top_k=3" | jq
```
