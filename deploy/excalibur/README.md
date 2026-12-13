# Excalibur · Fedora, systemd y nginx

Objetivo de laboratorio con dos procesos locales y dos nombres HTTPS. La instalación usa `/opt/labyrinth.t42.pro`. Los servicios son independientes de AUX, Go y el portal raíz. Antes de compartir la beta, revisar las restricciones de acceso del laboratorio, las cuotas de IA y el alcance de [las pruebas](../../docs/pruebas.md).

| Servicio systemd | Destino local | Nombre previsto | Estado |
|---|---|---|---|
| `t42-lsdlaberinto` | `127.0.10.1:3000` | `labyrinth.t42.pro` | Sesiones en memoria |
| `t42d` | `127.0.10.1:8042` | `pxe.t42.pro` | `/var/lib/t42d/t42.sqlite3` |

En Excalibur la dirección de loopback de Labyrinth y del vestíbulo iPXE es `127.0.10.1`. Los puertos distinguen los servicios. nginx elige el destino por el nombre solicitado. La dirección es interna y no debe publicarse en DNS público. El portal conserva su gestión independiente. Go usa `127.0.9.1` para `go.t42.pro` y `go.1wise.es`. Este kit conserva la configuración existente de Go. Docker publica la web sobre la misma IP del anfitrión y mantiene su propia red interior.

## 1. Revisar el equipo y el clon

```bash
python3 --version
node --version
npm --version
command -v node
sudo ss -lntp | grep -E ':(3000|8042)\b' || true
sudo systemctl cat t42d.service t42-lsdlaberinto.service
```

En una primera instalación es normal que falten las unidades. Revisar cualquier servicio existente antes de reemplazar archivos. Se necesitan Git, Make, Python con SQLite, Node 24 disponible en el PATH de systemd y npm. En Fedora comprobar los paquetes disponibles con `dnf info nodejs npm` y verificar la versión instalada. Evitar rutas de Node que dependan de un directorio personal protegido por `ProtectHome`.

### Si ya existe la carpeta de la instalación anterior

Tras publicar la rama desde [bebe](../../CONTRIBUTING.md), revisar el trabajo local.

```bash
cd /opt/labyrinth.t42.pro
git status --short --branch
git remote -v
git fetch origin --tags
git branch -a
git log -1 --oneline
```

Si hay cambios pendientes, conservarlos en su rama o probar la integración primero con `git worktree add --detach ../labyrinth-prueba origin/integration/labyrinth-t42d`. No apuntar systemd a una copia distinta sin ajustar sus directorios. Si el árbol está limpio, usar la siguiente secuencia desde el clon.

```bash
git switch integration/labyrinth-t42d
git pull --ff-only origin integration/labyrinth-t42d
```

Si el clon antiguo solo obtiene una rama, ejecutar primero `git fetch origin refs/heads/integration/labyrinth-t42d:refs/remotes/origin/integration/labyrinth-t42d`. Tras la fusión usar `main` en los dos comandos. No volver a cambiar a la etiqueta antigua, que contiene únicamente el prototipo del vestíbulo.

### Si se parte de cero

Solo para una ruta nueva y vacía. El usuario encargado de desplegar compila sin privilegios.

```bash
sudo install -d -m 0755 -o "$(id -un)" -g "$(id -gn)" /opt/labyrinth.t42.pro
git clone --branch integration/labyrinth-t42d https://github.com/1wise/labyrinth.t42.pro.git /opt/labyrinth.t42.pro
cd /opt/labyrinth.t42.pro
```

## 2. Comprobar antes de instalar

```bash
test -f t42d/t42d.py && test -f web/server.ts && test -f web/package-lock.json
umask 022
make install-web && make check
systemd-analyze verify deploy/excalibur/t42d.service web/deploy/excalibur/t42-lsdlaberinto.service
```

Continuar solo si se encuentran los tres archivos, pasan las pruebas y las unidades son válidas. La unidad web usa el código compilado de `web/dist/`. No ejecutar npm como root.

## 3. Configuración y servicios locales

Se puede arrancar sin claves. Si más adelante se habilitan proveedores, crear `/etc/t42/web.env` con propietario root y modo 0600, fuera del clon. Usar únicamente las variables necesarias de `web/.env.example`. La unidad fija la escucha de la web. El usuario dinámico de Python necesita poder leer la carpeta de código y systemd gestiona su directorio de estado.

Guardar copias de unidades anteriores si existen antes de instalarlas. Los siguientes comandos corresponden a una instalación nueva o a la sustitución revisada de dichas unidades.

```bash
sudo install -m 0644 deploy/excalibur/t42d.service /etc/systemd/system/
sudo install -m 0644 web/deploy/excalibur/t42-lsdlaberinto.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now t42-lsdlaberinto.service t42d.service
sudo systemctl status t42-lsdlaberinto t42d --no-pager
curl --noproxy 127.0.10.1 -fsS http://127.0.10.1:3000/api/health
curl --noproxy 127.0.10.1 -fsS http://127.0.10.1:3000/t42.ipxe | head -n 5
curl --noproxy 127.0.10.1 -fsS http://127.0.10.1:8042/t42.ipxe | head -n 5
```

El diagnóstico web debe responder con `ok=true` y `platformMode=excalibur_web`. Los dos guiones comienzan por `#!ipxe`. La unidad de Python ofrece el paso a `https://labyrinth.t42.pro`, por lo que una VM necesita resolver ese nombre y confiar en el certificado. El servicio Python puede operar sin enlace omitiendo `--web-origin` en una ejecución independiente.

## 4. Publicación controlada

Preparar por separado los registros DNS y los certificados de los dos nombres. Revisar `sudo nginx -T` localmente por si ya existen servidores virtuales o zonas con los mismos nombres. Las plantillas suponen certificados individuales bajo `/etc/letsencrypt/live/`. Adaptar las rutas si se usa un certificado comodín. Verificar también qué clientes de la red de pruebas pueden llegar a los hosts. Un certificado no restringe el acceso.

```bash
sudo install -m 0644 web/deploy/excalibur/nginx-t42.conf /etc/nginx/conf.d/labyrinth.t42.pro.conf
sudo install -m 0644 deploy/excalibur/nginx-pxe.conf /etc/nginx/conf.d/pxe.t42.pro.conf
sudo nginx -t && sudo systemctl reload nginx
curl -fsS https://labyrinth.t42.pro/api/health
curl -fsS https://pxe.t42.pro/t42.ipxe | head -n 5
```

Activar estas plantillas solo en ubicaciones revisadas. Si falla la validación, retirar los archivos nuevos o restaurar sus copias antes de otro intento. Se mantienen los puertos internos en loopback. Conservar SELinux Enforcing. Ante un 502, comparar la respuesta local con los registros de nginx y `sudo ausearch -m AVC -ts recent`. El perfil Caddy del módulo web es una alternativa a nginx y requiere puertos propios.

Una vez verificados ambos hosts, incorporar [la entrada de AUX](../../t42d/README.md) y probar con dos VM. La versión de Excalibur no requiere exponer SSH 2222.

## 5. Actualización y vuelta atrás

Para conservar la versión anterior, registrar `git rev-parse HEAD` y probar primero el nuevo commit en un árbol de trabajo separado. Planificar una ventana sin equipos activos. Express pierde los expedientes en memoria al reiniciarse.

```bash
sudo systemctl stop t42d t42-lsdlaberinto
sudo install -d -m 0700 /var/backups/t42
sudo cp -a /var/lib/t42d/. "/var/backups/t42/estado-$(date -u +%Y%m%dT%H%M%SZ)"
git pull --ff-only
make install-web && make check
```

Verificar cada resultado. Si todo es correcto, reinstalar las unidades que hayan cambiado, ejecutar `sudo systemctl daemon-reload`, `sudo systemctl restart t42-lsdlaberinto t42d` y repetir los diagnósticos. Si la compilación falla, volver con `git switch --detach COMMIT_ANTERIOR` al identificador guardado, restaurar sus unidades y recompilar con su procedimiento. Si se requiere recuperar SQLite, hacerlo con Python detenido y conservar tanto la copia anterior como el estado actual. Para investigar fallos usar `sudo journalctl -u t42d -u t42-lsdlaberinto -n 80 --no-pager`.
