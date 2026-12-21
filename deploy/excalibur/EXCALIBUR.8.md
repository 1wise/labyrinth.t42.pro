# EXCALIBUR(8) — Manual de Operaciones del Servidor Live `labyrinth.t42.pro`

```text
EXCALIBUR(8)               Manual de Sysadmin t42.pro               EXCALIBUR(8)
```

## NOMBRE

**excalibur** — suite de daemons nativos `systemd`, proxy inverso `Nginx`/`Caddy`, rotación de logs, tuning de kernel `sysctl` y 6 servidores locales `llama-server` para **labyrinth.t42.pro** (hierro puro Linux, **CERO Docker**).

## SINOPSIS

```bash
# Instalación completa (daemons systemd + Nginx + logrotate + sysctl + /etc/hosts)
sudo bash deploy/excalibur/install-daemons.sh --all

# Arranque selectivo de la tríada mínima (Mariane + Puck + Miniyo.v2)
sudo systemctl enable --now excalibur-llm@deepseek excalibur-llm@gpt-oss excalibur-llm@gemma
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
2. **RAG asimétrico**: `excalibur-llm@deepseek` (`:17002`, Mariane) bebe de todo `rag/qwen/` para mantenerse lúcida; los otros 5 modelos reciben únicamente selecciones del Core RAG (Biblioteca Alawise) para que el jugador detecte y juegue con su delirio controlado.
3. **Privacidad de serie**: `DISABLE_GEMINI_API=1` por defecto; el libro de `fox.t42.pro` se importa en el navegador del jugador sin almacenarlo en servidores intermedios.
4. **Repositorios separados**: `1wise/fox.t42.pro` vive en su propio repo y jamás se toca desde aquí.

## MAPA DE PUERTOS (`127.0.10.1`)

| Puerto | Servicio `systemd` | Rol en la Mesa | RAG |
| ------ | ------------------ | -------------- | --- |
| `443`  | `nginx` / `caddy`  | TLS público (`labyrinth.t42.pro`), `/api/` sin buffering (600s), subida 4 MB | — |
| `3000` | `t42-lsdlaberinto.service` | Express + Vite + Forja secuencial + ZIP completo | Motor RAG |
| `17001` | `excalibur-llm@gemma` | **Miniyo.v2** (Gemma 3 12B · Laberinto `/subroot`) | Core RAG |
| `17002` | `excalibur-llm@deepseek` | **Mariane** (DeepSeek R1 7B · Motor de Historias (Qwen retirado) · `temp >= 0.1`) | **RAG completo** |
| `17003` | `excalibur-llm@deepseek` | Auditoría lógica (DeepSeek R1 7B) | Core RAG |
| `17004` | `excalibur-llm@ministral` | Lectura del margen (Ministral 3 8B) | Core RAG |
| `17005` | `excalibur-llm@gpt-oss` | **Puck** (GPT-OSS 20B · Pruebas y Ángel) | Core RAG |
| `17006` | `excalibur-llm@llama` | Memoria de campo (Llama 3.1 8B) | Core RAG |

## SERVICIOS DEL SISTEMA INCLUIDOS

- **Systemd (`deploy/excalibur/daemons/`)**:
  - `excalibur-llm@.service` + `excalibur-llms.target` + 6 archivos `env/*.env` en `/etc/excalibur-llms/`.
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
- **UFW (`deploy/excalibur/services/t42-ufw-rules.sh`)**:
  - Abre 22/80/443 y bloquea explícitamente accesos externos a `3000` y `17001:17006`. Ejecuta sin `--apply` para simulación segura.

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
- **¿DeepSeek entra en bucle filosófico? (Qwen retirado)** Revisa que en `/etc/excalibur-llms/deepseek.env` nunca pongas `TEMP=0.0` (el mínimo sano para Qwen3 es `0.1`).
- **¿Un modelo delira sobre algo fuera del libro?** No es un bug, es la mecánica de la mesa: solo DeepSeek lleva los RAG completos (Qwen retirado).

## VÉASE TAMBIÉN

`systemctl(1)`, `journalctl(1)`, `nginx(8)`, `logrotate(8)`, `sysctl(8)`, `ufw(8)` y `README.md`.
