# labyrinth.t42.pro — LSDLaberinto · Arena IA & Tea for Two (v2.9.0)

> *«Hay tiempo para una taza de té antes de decidir.»*  
> Servidor **Excalibur** (Linux live bare-metal, **sin Docker**) · Tríada activa de LLMs locales en `127.0.10.1` (`:17001` Gemma 3 12B · Mariane, `:17003` DeepSeek R1 7B · Miniyo.v2, `:17005` GPT-OSS 20B · Puck; puerto `:17002` apagado/retirado) · **RAG asimétrico** · Importación de libro **100 % en el navegador**.  
> Nota: [`1wise/fox.t42.pro`](https://github.com/1wise/fox.t42.pro) (también servido en `fox.malapinta.es`) vive en su **propio repositorio Git independiente** y nunca se mezcla con este árbol.

---

## Arquitectura del repositorio (raíz completa)

Todo el proyecto vive ahora directamente en la raíz de `1wise/labyrinth.t42.pro` (el antiguo subdirectorio `web/` queda obsoleto y se sustituye al repoblar el repositorio):

```text
/
├── server.ts                          # Express + API + Forja secuencial + ZIP completo + RAG en caliente
├── config.json                        # Configuración central comentada en español (sin secretos)
├── package.json                       # React 19 + Vite + Tailwind + Express + tsx
├── src/                               # Interfaz (pantalla de ingreso en 3 pasos, Laberinto, Forja, Tea for Two)
├── rag/
│   ├── qwen/                          # Corpus RAG COMPLETO para Mariane (Gemma 3 12B · :17001 · ancla lúcida; ruta legada en disco)
│   └── otros/                         # Selecciones Core RAG (Biblioteca Alawise) para Miniyo.v2 (:17003) y Puck (:17005)
└── deploy/
    └── excalibur/                     # Kit completo Linux LIVE (SIN Docker)
        ├── EXCALIBUR.8.md             # Manual estilo man(8) para sysadmins
        ├── install-daemons.sh         # Instala systemd + Nginx + logrotate + sysctl + /etc/hosts
        ├── setup-excalibur.sh         # Preparación inicial Node + npm run build + .env local
        ├── update-excalibur.sh        # git pull + build + restart + healthcheck
        ├── repopulate-repo.sh         # Repuebla un clon Git existente borrando lo obsoleto
        ├── nginx-t42.conf             # Vhost Nginx (/api/ sin buffering y timeout 600s, 4m upload)
        ├── Caddyfile                  # Alternativa nativa Caddy hacia 127.0.10.1:3000
        ├── t42-lsdlaberinto.service   # Unidad systemd principal (:3000)
        ├── daemons/
        │   ├── excalibur-llm@.service # Plantilla systemd para los llama-server locales
        │   ├── excalibur-llms.target  # Objetivo maestro de la tríada activa (:17001, :17003, :17005)
        │   ├── t42-rag-healthcheck.{service,timer}
        │   └── env/{gemma,deepseek,gpt-oss}.env (+ opcionales ministral, llama; qwen :17002 retirado)
        └── services/
            ├── t42-logrotate.conf     # /etc/logrotate.d/labyrinth-t42
            ├── 99-excalibur-t42.conf  # /etc/sysctl.d/99-excalibur-t42.conf (vm.swappiness=10)
            ├── excalibur-hosts.conf   # Snippet 127.0.10.1 para /etc/hosts
            └── t42-ufw-rules.sh       # Cortafuegos UFW (dry-run por defecto)
```

---

## Puesta en marcha rápida en Excalibur (Linux LIVE, sin Docker)

```bash
# 1. Clonar en /opt/labyrinth.t42.pro y compilar nativamente
sudo git clone https://github.com/1wise/labyrinth.t42.pro.git /opt/labyrinth.t42.pro
cd /opt/labyrinth.t42.pro
bash deploy/excalibur/setup-excalibur.sh

# 2. Instalar TODOS los daemons systemd + Nginx + logrotate + sysctl + /etc/hosts
sudo bash deploy/excalibur/install-daemons.sh --all

# 3. (Opcional) Verificar reglas de cortafuegos UFW (simulación segura)
bash deploy/excalibur/services/t42-ufw-rules.sh

# 4. Comprobar salud de la web, la tríada activa de LLMs locales y el RAG en caliente
curl -fsS http://127.0.10.1:3000/api/ai/local-health | jq .
```

Consulta la página de manual completa en [`deploy/excalibur/EXCALIBUR.8.md`](deploy/excalibur/EXCALIBUR.8.md).

---

## Repoblar un repositorio existente (borrando el antiguo `web/` y ficheros obsoletos)

Desde la pestaña **Guía y Descarga** de la propia aplicación:
1. Pulsa **1. Descargar repo completo (.zip)** (`labyrinth.t42.pro-full.zip`).
2. Pulsa **2. Descargar actualizar-labyrinth.sh** (o usa `deploy/excalibur/repopulate-repo.sh`).
3. Ejecuta:

```bash
bash ~/Downloads/actualizar-labyrinth.sh
```

El script conserva intactos `.git/`, `.env`, `config.local.json` y `catalog.local.json`, limpia los archivos obsoletos de la raíz (incluido el antiguo `web/`), copia la raíz completa con los daemons, Nginx y servicios de Excalibur, y publica la rama en GitHub.

---

## Mecánica clave de v2.9.0

- **RAG asimétrico (`src/server/ragEngine.ts`)**: `local_gemma` (Mariane · Gemma 3 12B, `:17001`) carga el corpus completo de `rag/qwen/` como ancla lúcida (puerto `:17002` apagado/retirado); `local_deepseek` (Miniyo.v2, `:17003`) y `local_gpt_oss` (Puck, `:17005`) reciben únicamente selecciones del Core RAG (Biblioteca Alawise) para jugar con el contraste y el delirio controlado de las IAs.
- **Privacidad total del libro (`src/components/IntroScreen.tsx`)**: pantalla de ingreso en 3 pasos — (1) usuario y equipo, (2) clave de acceso o Demo, (3) importación local del libro de `fox.t42.pro` / `fox.malapinta.es` (`.json` / `.md` / `.txt` leído con `FileReader` en el navegador, sin subir datos personales a servidores intermedios) o libro Demo.
- **Modo 100 % local por defecto**: `DISABLE_GEMINI_API=1` en `.env` y `config.json`, con respaldo local limpio (`guion_local`) si se abre en un entorno sin la tríada local (`:17001`, `:17003`, `:17005`).
