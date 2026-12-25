# [OBSOLETO] Antiguo borrador VPS OVH Francia → sustituido por Camelot (`deploy/camelot/`)

> **NO usar en producción (legacy Docker):** esta carpeta quedó sustituida por el servidor dedicado real **Camelot** (`camelot.1wise.es` · `192.99.35.15` · OVH Canadá Este BHS2 · KS-1 Xeon-D 1520 · Fedora 45 `testing`, **sin Docker**, KVM/QEMU nativo sobre SSD + WireGuard hacia Excalibur).  
> Consulta el kit oficial y el manual operativo en [`deploy/camelot/CAMELOT.8.md`](../camelot/CAMELOT.8.md).

---

Esta carpeta conservaba el borrador histórico de la **Cátedra de Seniors** antes de aprovisionar Camelot:

- Arranque de red real **`t42.ipxe`** sobre HTTP plano (`:80`, sin redirección 301 a HTTPS para ROMs BIOS/UEFI antiguas y `ipxe.iso`).
- Dos daemons en vivo (`aux-pasarela-d` y `cronista-espejo-d`) coordinando el handshake B17/R17 → AUX-R2 (Alpine Virt 512 MB).
- Puerta **SSH `2222/tcp`** hacia contenedores Alpine aislados por equipo (`/subroot` real).
- Aplicación web sobre HTTPS (`:443`) con `T42_PLATFORM_MODE="ovh_baremetal"`.

---

## Puertos previstos en la VPS OVH Francia

- `80/tcp` — Reto ACME + arranque Bare-Metal `http://<dominio-baremetal>/t42.ipxe` y `/scripts/vm-bootstrap-ssh.sh`.
- `443/tcp` (`443/udp`) — Interfaz web HTTPS.
- `2222/tcp` — Pasarela SSH hacia los contenedores Alpine `/subroot`.

## Variables clave para OVH Francia (`.env`)

```env
GEMINI_API_KEY="tu_clave_real_de_gemini"
APP_URL="https://baremetal.t42.pro"
T42_PLATFORM_MODE="ovh_baremetal"
T42_HOST_LABEL="ovh-fr"
T42_DOMAIN="baremetal.t42.pro"
T42_ADMIN_EMAIL="jeeves@t42.pro"
T42_IPXE_URL="http://baremetal.t42.pro"
T42_SSH_HOST="baremetal.t42.pro"
T42_SSH_PORT="2222"
```

## Preparación y arranque (HTTP iPXE + HTTPS + Sandbox SSH 2222)

```bash
chmod +x deploy/ovh-baremetal/provision-ovh.sh
./deploy/ovh-baremetal/provision-ovh.sh baremetal.t42.pro jeeves@t42.pro

# Añade claves públicas SSH en deploy/ovh-baremetal/ssh-keys/authorized_keys y arranca:
T42_DOMAIN=baremetal.t42.pro T42_ADMIN_EMAIL=jeeves@t42.pro \
  docker compose -f deploy/ovh-baremetal/docker-compose.yml --profile caddy --profile ssh up -d --build
```

## Prueba real desde QEMU / PXE y SSH 2222

```ipxe
dhcp && chain http://baremetal.t42.pro/t42.ipxe
```

```bash
ssh -p 2222 angelito@baremetal.t42.pro
```
