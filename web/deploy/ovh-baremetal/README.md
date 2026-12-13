# Plataforma 2 · VPS OVH Francia (Versión Bare-Metal de t42 — Próxima fase)

Esta carpeta reserva toda la configuración específica de la **Cátedra de Seniors (Filosofía Bare-Metal)** que se desplegará cuando esté en marcha la **VPS de OVH en Francia**:

- Arranque de red real **`t42.ipxe`** sobre HTTP plano (`:80`, sin redirección 301 a HTTPS para ROMs BIOS/UEFI antiguas y `ipxe.iso`).
- Dos daemons en vivo (`aux-pasarela-d` y `cronista-espejo-d`) coordinando el handshake B17/R17 → AUX-R2 (Alpine Virt 512 MB).
- Puerta **SSH `2222/tcp`** hacia un contenedor de ensayo.
- Aplicación web sobre HTTPS (`:443`) con `T42_PLATFORM_MODE="ovh_baremetal"`.

---

## Puertos previstos en la VPS OVH Francia

- `80/tcp` — Reto ACME + arranque Bare-Metal `http://<dominio-baremetal>/t42.ipxe` y `/scripts/vm-bootstrap-ssh.sh`.
- `443/tcp` (`443/udp`) — Interfaz web HTTPS.
- `127.0.0.1:2222/tcp` — Perfil opcional SSH local.

## Variables clave para OVH Francia (`.env`)

```env
GEMINI_API_KEY=
APP_URL="https://baremetal.t42.pro"
T42_PLATFORM_MODE="ovh_baremetal"
T42_HOST_LABEL="ovh-fr"
T42_DOMAIN="baremetal.t42.pro"
T42_ADMIN_EMAIL="jeeves@t42.pro"
T42_IPXE_URL="http://baremetal.t42.pro"
T42_SSH_HOST="baremetal.t42.pro"
T42_SSH_PORT="2222"
```

## Alcance del laboratorio

El Compose actual define un único servicio SSH opcional que escucha en el loopback del anfitrión. No crea instancias por equipo ni aplica los sellos de juego al control de acceso. `provision-ovh.sh` prepara archivos y muestra instrucciones.

Mantener este prototipo separado de Excalibur y de las redes públicas. HTTP plano carece de protección de integridad. Para validar en un entorno aislado, revisar primero la procedencia de imágenes y guiones, los permisos y la separación de equipos. El recorrido habitual utiliza `pxe.t42.pro` y `labyrinth.t42.pro` por HTTPS.
