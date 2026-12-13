# Plataforma 1 · Excalibur (`labyrinth.t42.pro` · Familia `t42.pro`)

Esta carpeta aloja **únicamente la versión web simplificada** de **El Laberinto** en **`labyrinth.t42.pro`** sobre **Excalibur** (Emulador web de `t42.ipxe` + dos daemons `aux-pasarela-d`/`cronista-espejo-d` + VM Alpine simulada + `/subroot` + Fase III Fedora + Mesa Tea for Two).

### Arquitectura por subdominios bajo `t42.pro`

- **`labyrinth.t42.pro`** → Esta aplicación en Excalibur (`127.0.10.1:3000`).
- **`go.t42.pro`** → Plataforma de Go (también publicada en `go.1wise.es`), servida en un subdominio hermano (ej. `127.0.10.2:3001`).
- **`baremetal.t42.pro`** → Cátedra Seniors Bare-Metal (`deploy/ovh-baremetal/`) en la futura **VPS de OVH en Francia** (HTTP plano `/t42.ipxe` + SSH `2222`).

---

## 1. `/etc/hosts` y DNS en Excalibur

En **Excalibur**, añade en `/etc/hosts`:

```text
127.0.10.1  labyrinth.t42.pro  t42.pro  t42
```

Apunta los registros DNS (`A` / `AAAA` o wildcard `*.t42.pro`) a la IP pública de Excalibur. Solo necesitas abiertos los puertos web **`80/tcp`** y **`443/tcp`**.

---

## 2. Preparación rápida

```bash
chmod +x deploy/excalibur/setup-excalibur.sh
./deploy/excalibur/setup-excalibur.sh labyrinth.t42.pro
```

Edita `.env` (permisos `600`) con tu `GEMINI_API_KEY` real (y opcionalmente las claves de Cronistas/Angelitos):

```env
GEMINI_API_KEY="tu_clave_real_de_gemini"
APP_URL="https://labyrinth.t42.pro"
T42_PLATFORM_MODE="excalibur_web"
T42_HOST_LABEL="excalibur"
T42_BIND_IP="127.0.10.1"
T42_DOMAIN="labyrinth.t42.pro"
```

---

## 3. Arranque

### Con Docker + Caddy (HTTPS automático)

```bash
T42_DOMAIN=labyrinth.t42.pro T42_BIND_IP=127.0.10.1 \
  docker compose -f deploy/excalibur/docker-compose.yml --profile caddy up -d --build
```

### Si Excalibur ya tiene Nginx o Caddy propio

1. Levanta solo el servicio en `127.0.10.1:3000`:
   ```bash
   T42_BIND_IP=127.0.10.1 docker compose -f deploy/excalibur/docker-compose.yml up -d --build
   ```
   *(O en nativo sin Docker con `deploy/excalibur/t42-lsdlaberinto.service`, ya enlazado a `HOST=127.0.10.1`).*
2. Usa `deploy/excalibur/nginx-t42.conf` (upstream `127.0.10.1:3000`) y certifica con `sudo certbot --nginx -d labyrinth.t42.pro`.

---

## 4. Verificación

```bash
curl -fsS http://127.0.10.1:3000/api/health
```

Debería devolver `"host": "excalibur"`, `"domain": "labyrinth.t42.pro"`, `"platformMode": "excalibur_web"` y `"baremetalReady": false`.
