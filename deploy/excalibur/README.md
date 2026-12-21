# deploy/excalibur — Kit Live Bare-Metal (SIN Docker)

Directorio de infraestructura nativa para **Excalibur** (`labyrinth.t42.pro`).

## Contenido

- `EXCALIBUR.8.md` — Manual completo estilo `man(8)`.
- `install-daemons.sh` — Instala unidades `systemd`, `Nginx` (`--install-nginx`), `logrotate`, `sysctl` y `/etc/hosts` (`--install-services`, o todo junto con `--all`).
- `setup-excalibur.sh` — Instalación inicial de dependencias Node, `npm run build` y `.env` 100 % local.
- `update-excalibur.sh` — Actualización en caliente (`git pull`, build, reinicio y verificación de salud).
- `repopulate-repo.sh` — Repuebla un repositorio Git existente desde `labyrinth.t42.pro-full.zip` borrando el árbol obsoleto (incluido el antiguo `web/`) y protegiendo `.git/` y `.env`.
- `desactivar-gemini-excalibur.sh` — Asegura `DISABLE_GEMINI_API=1` y timeout de 5 min en `.env`.
- `nginx-t42.conf` — Vhost Nginx optimizado para `/api/` sin buffering (600s) y subidas de 4 MB.
- `Caddyfile` — Alternativa nativa Caddy apuntando a `127.0.10.1:3000`.
- `t42-lsdlaberinto.service` — Servicio `systemd` principal de la aplicación.
- `daemons/` — Plantilla `excalibur-llm@.service`, `excalibur-llms.target`, `t42-rag-healthcheck.{service,timer}` y `env/*.env` para los 6 modelos locales.
- `services/` — `t42-logrotate.conf`, `99-excalibur-t42.conf`, `excalibur-hosts.conf` y `t42-firewalld-rules.sh`.

## Instalación rápida en Excalibur

```bash
sudo bash deploy/excalibur/install-daemons.sh --all
```
