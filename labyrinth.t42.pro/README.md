# t42.pro · Tea for Two (Proyecto AlaWise)

> **t42 · Tea for Two**  
> *«Hay tiempo para una taza de té antes de decidir.»*

**t42** es una mesa compartida donde personas y diferentes inteligencias artificiales pueden conversar, estudiar un asunto, contrastar sus razonamientos —incluso aprovechando el valor pedagógico del desacuerdo entre IAs— y concederse tiempo antes de tomar una decisión. En t42 pueden convivir mesas de estudio, gabinetes de consulta, laboratorios técnicos, debates filosóficos, cazas del tesoro y laberintos.

### La filosofía del té y las cinco gemas de AlaWise

| Gema | Durante la conversación |
| --- | --- |
| **Dogma** | Conocer las escuelas y los principios heredados. |
| **Ética** | Examinar las responsabilidades y consecuencias. |
| **Moral** | Contrastar las convicciones individuales. |
| **Libertad** | Preservar la independencia de criterio. |
| **AlaWise** | Integrar las cuatro anteriores con sabiduría y cautela. |

**LSDLaberinto** es una de las primeras aplicaciones de **t42** y plantea una paradoja deliberada: Cronista genera constantemente situaciones de urgencia que invitan a precipitarse, y el equipo aprende a administrar esa presión sin perder la capacidad de reflexionar.

---

## Arquitectura por subdominios bajo `t42.pro`

El dominio raíz **`t42.pro`** engloba varios proyectos hermanos que comparten la filosofía del té:

| Subdominio | Proyecto | Plataforma / Servidor |
| --- | --- | --- |
| **`labyrinth.t42.pro`** | **El Laberinto** · Tres sagas (caza iPXE, `/subroot`, Escritorio de Mateo) + Mesa Tea for Two (Cronistas vs. Angelitos) | **Excalibur** (`excalibur_web` · `127.0.10.1:3000`, 8+ años) |
| **`go.t42.pro`** | **Plataforma de Go** (también en `go.1wise.es`) integrada bajo la filosofía del té | **Excalibur** (subdominio hermano) |
| **`baremetal.t42.pro`** | **Cátedra Seniors Bare-Metal** · Arranque PXE real `/t42.ipxe` por HTTP plano + SSH `2222` | **VPS OVH Francia** (`ovh_baremetal`, 12+ años, próxima fase) |
| **`*.t42.pro`** | Nuevos gabinetes de consulta, mesas de estudio y laboratorios técnicos afines | Escalable por subdominios |

---

## Dos plataformas diferenciadas para El Laberinto

1. **Plataforma 1 · Excalibur (`excalibur_web` · `labyrinth.t42.pro`) — Versión Web Simplificada (Activa · 8+ años en Modo Novicio)**  
   Despliegue inicial sobre **Excalibur** (`127.0.10.1:3000`, subdominio `labyrinth.t42.pro`). Todo el recorrido funciona en navegador sin instalar nada: caza del tesoro interactiva `t42.ipxe` con sus dos daemons en vivo (`aux-pasarela-d` y `cronista-espejo-d`), emulador de VM Alpine Virt (512 MB), terminal `ash` con aliases secuestrados en `/subroot`, Cuaderno de pruebas, Fase III en Fedora, Mesa Tea for Two (Cronistas vs. Angelitos) y Guía Logopédica y Técnico-Científica.
2. **Plataforma 2 · VPS OVH Francia (`ovh_baremetal` · `baremetal.t42.pro`) — Cátedra Bare-Metal (Próxima fase · 12+ años en Modo Senior)**  
   Despliegue reservado para la futura VPS en **OVH Francia**: arranque de red real `t42.ipxe` por HTTP plano (`:80`, compatible con ROMs PXE BIOS/UEFI y QEMU/VirtualBox) y pasarela **SSH en puerto 2222** hacia contenedores Alpine aislados por equipo.

---

## Estructura del repositorio

```text
t42.pro/
├── config.json                  # Configuración central comentada en español (sin secretos)
├── .env.example                 # Plantilla de variables de entorno y GEMINI_API_KEY
├── server.ts                    # Backend Express: SPA, API Cronista-IA, /t42.ipxe y 2 daemons
├── src/
│   ├── components/              # Portada, La pasarela, Emulador iPXE+VM, /subroot, Fedora, Dosier
│   ├── data/                    # Guion interactivo, catálogo t42, narrativa y generador t42.ipxe
│   ├── engine/                  # Motor de shell ash, aliases secuestrados y endurecimiento Alpine
│   ├── types/                   # Tipos TypeScript del estado de partida
│   └── utils/                   # Audio sutil y utilidades
├── deploy/
│   ├── excalibur/               # Kit Plataforma 1 (Web Simplificada en 127.0.10.1:3000)
│   │   ├── Dockerfile           # Imagen Node 22 Alpine multi-etapa (usuario no-root)
│   │   ├── docker-compose.yml   # Publica en 127.0.10.1:3000 + perfil opcional Caddy TLS
│   │   ├── Caddyfile            # Proxy HTTPS automático para t42.pro
│   │   ├── nginx-t42.conf       # Alternativa Nginx con upstream 127.0.10.1:3000
│   │   ├── t42-lsdlaberinto.service # Unidad systemd endurecida (HOST=127.0.10.1)
│   │   ├── setup-excalibur.sh   # Asistente de preparación y validación en Excalibur
│   │   └── README.md            # Guía específica de Excalibur
│   └── ovh-baremetal/           # Kit Plataforma 2 (futura VPS OVH Francia · PXE + SSH 2222)
│       ├── docker-compose.yml
│       ├── Caddyfile            # Excepción HTTP plano para /t42.ipxe + HTTPS web
│       └── README.md
└── package.json
```

---

## Desarrollo local

Requisitos: **Node.js 22+** y una clave `GEMINI_API_KEY` para las respuestas vivas de Cronista-IA.

```bash
cp .env.example .env
# Edita .env y coloca tu GEMINI_API_KEY real

npm install
npm run dev
```

La aplicación arranca en `http://localhost:3000`.

### Comprobaciones antes de subir cambios

```bash
npm run lint    # Verifica tipos TypeScript sin errores
npm run build   # Compila el frontend de producción en dist/
```

---

## Subida inicial al repositorio GitHub (`1wise/labyrinth.t42.pro`)

El archivo `.gitignore` ya protege `.env`, `config.local.json`, `node_modules/`, `dist/` y los borradores privados internos para que nunca se publiquen secretos ni notas de trabajo.

```bash
git init
git branch -M main
git add .
git status   # Comprueba que NO aparece .env ni ningún archivo privado
git commit -m "feat: lanzamiento inicial labyrinth.t42.pro (plataforma web Excalibur + base OVH bare-metal)"
git remote add origin git@github.com:1wise/labyrinth.t42.pro.git
git push -u origin main
```

---

## Primer despliegue en Excalibur (`labyrinth.t42.pro` en `127.0.10.1`)

### 1. `/etc/hosts` y DNS

En **Excalibur**, registra el loopback dedicado en `/etc/hosts`:

```text
127.0.10.1  labyrinth.t42.pro  t42.pro  t42
```

Apunta el registro DNS `A` (y `AAAA` si aplica) de `labyrinth.t42.pro` (y `go.t42.pro` / `*.t42.pro`) a la IP pública de Excalibur y deja abiertos únicamente los puertos web **`80/tcp`** y **`443/tcp`**.

### 2. Clonar y configurar

```bash
git clone git@github.com:1wise/labyrinth.t42.pro.git /opt/labyrinth.t42.pro
cd /opt/labyrinth.t42.pro

# Revisa o personaliza config.json (o crea config.local.json para sobreescrituras locales)
chmod +x deploy/excalibur/setup-excalibur.sh
./deploy/excalibur/setup-excalibur.sh labyrinth.t42.pro
```

Edita `.env` (permisos `600`) y añade tu `GEMINI_API_KEY` real.

### 3. Levantar en Excalibur

- **Opción A · Docker + Caddy automático (recomendada si Excalibur no tiene proxy previo):**
  ```bash
  T42_DOMAIN=labyrinth.t42.pro T42_BIND_IP=127.0.10.1 \
    docker compose -f deploy/excalibur/docker-compose.yml --profile caddy up -d --build
  ```
- **Opción B · Solo app en `127.0.10.1:3000` detrás de tu Nginx/Caddy existente:**
  ```bash
  T42_BIND_IP=127.0.10.1 \
    docker compose -f deploy/excalibur/docker-compose.yml up -d --build
  ```
  *(O en nativo sin Docker instalando `deploy/excalibur/t42-lsdlaberinto.service` y `deploy/excalibur/nginx-t42.conf`).*

### 4. Verificar despliegue

```bash
curl -fsS http://127.0.10.1:3000/api/health
curl -fsS http://127.0.10.1:3000/api/platform-config
```

---

## Configuración (`config.json`, `config.local.json` y `.env`)

- **`config.json`**: archivo central comentado en español con los parámetros de Excalibur, la futura VPS de OVH Francia, los límites de los dos daemons y el buzón del concurso.
- **`config.local.json`** *(opcional, ignorado por git)*: permite sobreescribir valores en un servidor concreto sin generar conflictos al hacer `git pull`.
- **`.env`** *(ignorado por git)*: guarda `GEMINI_API_KEY` y tiene prioridad máxima si defines variables de entorno en Docker o systemd.

---

## Próxima fase · Plataforma Bare-Metal en VPS OVH Francia

Cuando la VPS de OVH en Francia esté activa, consulta [`deploy/ovh-baremetal/README.md`](deploy/ovh-baremetal/README.md) para levantar `T42_PLATFORM_MODE=ovh_baremetal` con arranque HTTP plano para `/t42.ipxe` y puerta SSH `2222` hacia contenedores Alpine aislados.
