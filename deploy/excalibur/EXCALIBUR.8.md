# EXCALIBUR(8) — Manual de Operaciones del Servidor Live `labyrinth.t42.pro`

```text
EXCALIBUR(8)               Manual de Sysadmin t42.pro               EXCALIBUR(8)
```

## NOMBRE

**excalibur** — suite de daemons nativos `systemd`, proxy inverso `Nginx`/`Caddy`, rotación de logs, tuning de kernel `sysctl` y la tríada local `llama-server` para **labyrinth.t42.pro** (hierro puro Linux, **CERO Docker**).

## SINOPSIS

```bash
# Instalación completa (daemons systemd + Nginx + logrotate + sysctl + /etc/hosts)
sudo bash deploy/excalibur/install-daemons.sh --all

# Arranque selectivo de la tríada activa (Mariane/Gemma :17001 + Miniyo.v2/DeepSeek :17003 + Puck/GPT-OSS :17005)
sudo systemctl enable --now excalibur-llm@gemma excalibur-llm@deepseek excalibur-llm@gpt-oss
sudo systemctl enable --now t42-lsdlaberinto.service t42-rag-healthcheck.timer

# Actualización live desde GitHub sin parar el mundo
sudo bash deploy/excalibur/update-excalibur.sh

# Repoblar un clon Git antiguo sustituyendo todo el árbol obsoleto
bash deploy/excalibur/repopulate-repo.sh ~/Downloads/labyrinth.t42.pro-full.zip ~/labyrinth.t42.pro
```

## DESCRIPCIÓN

Excalibur es un servidor Linux **live** que ejecuta `labyrinth.t42.pro` directamente sobre `systemd` y `Nginx` (o `Caddy`), atado al loopback dedicado **`127.0.10.1`**.

Reglas de oro de la casa:
1. **Sin contenedores innecesarios**: Node 20+ y `llama-server` hablan por loopback local a latencia sub-milisegundo.
2. **RAG asimétrico**: `excalibur-llm@gemma` (`:17001`, **Mariane**, Motor de Historias) recibe el RAG completo (`rag/qwen/` + `rag/human_research_shared/` + `rag/mariane_hr/`) para mantenerse lúcida; `excalibur-llm@deepseek` (`:17003`, **Miniyo.v2**) y `excalibur-llm@gpt-oss` (`:17005`, **Puck**) reciben únicamente selecciones del Core RAG (Biblioteca Alawise) para jugar con su delirio controlado.
3. **Privacidad de serie**: `DISABLE_GEMINI_API=1` por defecto; el libro de `fox.t42.pro` / `fox.malapinta.es` se importa en el navegador del jugador sin almacenarlo en servidores intermedios.
4. **Repositorios separados**: `1wise/fox.t42.pro` vive en su propio repo y jamás se toca desde aquí.

## MAPA DE PUERTOS (`127.0.10.1`)

| Puerto | Servicio `systemd` | Rol en la Mesa | RAG / Función |
| ------ | ------------------ | -------------- | ------------- |
| `443`  | `nginx` / `caddy`  | TLS público (`labyrinth.t42.pro`), `/api/` sin buffering (600s), subida 4 MB | Proxy inverso |
| `3000` | `t42-lsdlaberinto.service` | Express + Vite + Motor Fase 2 Go + Bibliotecas estáticas | Motor RAG |
| `17001` | `excalibur-llm@gemma.service` | **Mariane** (Gemma 3 12B · Motor de Historias, continuidad, rigor Holmes y contraste SBI) | RAG completo (`rag/qwen/` + `rag/human_research_shared/` + `rag/mariane_hr/`) |
| `17002` | *(APAGADO / RETIRADO)* | Antiguo puerto Qwen3 4B apagado en Excalibur; no se arranca ni se sondea | — |
| `17003` | `excalibur-llm@deepseek.service` | **Miniyo.v2** (DeepSeek R1 7B · Laberinto `/subroot`, reacción mimética, poda y delirio controlado) | Core RAG |
| `17005` | `excalibur-llm@gpt-oss.service` | **Puck** (GPT-OSS 20B · el Ángel, Las Pruebas, Despacho de Expedientes, Shakespeare & Lupin e indicios visuales) | Core RAG |
| `7860`  | `excalibur-sd.service` | **Visual Engine SD 1.5** (`dreamshaper_8.safetensors` · perfil Holmes nítido `steps:18 cfg:7.0 euler_a 512x512`) | Cambio de fase / reorganización |

## SERVICIOS DEL SISTEMA INCLUIDOS

- **Systemd (`deploy/excalibur/daemons/`)**:
  - `excalibur-llm@.service` + `excalibur-llms.target` (tríada activa: `gemma`, `deepseek`, `gpt-oss`; opcionales: `ministral`, `llama`).
  - `t42-lsdlaberinto.service` endurecido (`NoNewPrivileges`, `PrivateTmp`, `ProtectSystem=strict`).
  - `t42-rag-healthcheck.{service,timer}` que vigila `/api/ai/local-health` cada 5 minutos.
- **Nginx (`deploy/excalibur/nginx-t42.conf`)**:
  - Proxy inverso con `keepalive 16`, `client_max_body_size 4m`, compresión `gzip`, caché inmutable en `/assets/` y bloque `/api/` con `proxy_buffering off` y `proxy_read_timeout 600s` (cero errores `504` durante forjas largas).
- **Caddy (`deploy/excalibur/Caddyfile`)**:
  - Alternativa directa a `127.0.10.1:3000` con `flush_interval -1` y TLS automático.
- **Logrotate (`deploy/excalibur/services/t42-logrotate.conf`)**:
  - Rota logs de Nginx y `/var/log/excalibur-llms/*.log` para que el disco nunca muera en silencio.
- **Sysctl (`deploy/excalibur/services/99-excalibur-t42.conf`)**:
  - `vm.swappiness=10` (mantiene tus GGUF en RAM), `net.core.somaxconn=1024`, `fs.inotify.max_user_watches=262144`.
- **firewalld (`deploy/excalibur/services/t42-firewalld-rules.sh`)**:
  - Abre `ssh`/`http`/`https` y rechaza explícitamente accesos externos a `3000`, `7860` y `17001-17006`. Ejecuta sin `--apply` para simulación segura.

## DIAGNÓSTICO RÁPIDO (CHULETA DE TRINCHERA)

```bash
# Ver estado de los 6 LLMs + web + sonda RAG
systemctl status t42-lsdlaberinto excalibur-llms.target t42-rag-healthcheck.timer --no-pager

# Seguir los logs en vivo como un operador de 1998
journalctl -u t42-lsdlaberinto -u 'excalibur-llm@*' -f

# Comprobar que Nginx está contento y escucha en 443
sudo nginx -t && ss -tlnp | grep -E ':443|:3000|:1700'

# Comprobar cuántos LLMs responden y qué chunks RAG están cargados
curl -fsS http://127.0.10.1:3000/api/ai/local-health | jq .
```

## FALLOS CONOCIDOS Y HUMOR OPERATIVO

- **¿`nginx -t` protesta por `fullchain.pem` la primera vez?** Normal si aún no emitiste certificado: ejecuta `sudo certbot --nginx -d labyrinth.t42.pro -m jeeves@t42.pro --agree-tos`.
- **¿Qué pasó con Qwen (`:17002`)?** El servicio `:17002` está apagado y retirado de `excalibur-llms.target` y de `/api/ai/local-health`; Mariane (Motor de Historias + RAG completo) corre en Gemma 3 12B (`:17001`).
- **¿Un modelo delira sobre algo fuera del libro?** No es un bug, es la mecánica de la mesa: solo Mariane (Gemma 3 12B `:17001`) lleva los RAG completos.

## VÉASE TAMBIÉN

`systemctl(1)`, `journalctl(1)`, `nginx(8)`, `logrotate(8)`, `sysctl(8)`, `firewall-cmd(1)` y `README.md`.
