# Web de Excalibur

Este kit sirve `labyrinth.t42.pro`. El [repositorio completo](https://github.com/1wise/labyrinth.t42.pro) incluye la guía conjunta en `deploy/excalibur/README.md` y el vestíbulo de `pxe.t42.pro`. Ejecutar estos ejemplos desde la carpeta con `package.json`.

## Instalación nativa

Con Node 24 accesible para systemd, `bash deploy/excalibur/setup-excalibur.sh` prepara `.env` si falta, instala dependencias y comprueba tipos y compilación. No modifica los servicios. La unidad `t42-lsdlaberinto.service` apunta a `/opt/labyrinth.t42.pro/web` y lee opcionalmente `/etc/t42/web.env`. Para producción usar el archivo externo protegido. Las rutas de la unidad suponen la estructura de Git.

## Alternativa con Docker Compose

Usar un solo proceso para el puerto local 3000. Con nginx ya en el host, omitir el perfil Caddy. Mantener el archivo público `config.json` sin secretos.

```bash
bash deploy/excalibur/setup-excalibur.sh labyrinth.t42.pro --docker
docker compose -f deploy/excalibur/docker-compose.yml config --quiet
docker compose -f deploy/excalibur/docker-compose.yml up -d --build t42-web
curl --noproxy 127.0.10.1 -fsS http://127.0.10.1:3000/api/health
```

La plantilla con Caddy requiere 80 y 443 libres. Los ajustes `T42_BIND_IP` y `T42_DOMAIN` se pueden pasar al comando Compose. Para detener esta alternativa usar `docker compose -f deploy/excalibur/docker-compose.yml down`. Las sesiones de Express residen en memoria.

## Comprobaciones

Esperar `ok=true`, `platformMode=excalibur_web` y `baremetalReady=false` con la configuración inicial. Resolver DNS y preparar los certificados antes de activar `nginx-t42.conf`. Si aparece un error 502, comprobar primero el puerto local, el registro de nginx y las denegaciones de SELinux. Mantener SELinux en Enforcing.
