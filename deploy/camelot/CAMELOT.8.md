# CAMELOT(8) — Manual de Operaciones Bare-Metal (Camelot · OVH BHS2)

```text
CAMELOT(8)          Manual de Sysadmin t42.pro · Hierro Puro          CAMELOT(8)
```

> **AVISO DE COMPATIBILIDAD (revisión 26/12/2026):**
> En el servidor Camelot ya desplegado (Fedora 45, SELinux `Enforcing`, HDD, `t42-labyrinth.service`, certificado HTTPS con autenticación de beta, enlace WireGuard operativo con Excalibur, Fox Malapinta Guild independiente y VMs KVM aisladas), **NO ejecutar** los scripts históricos `provision-camelot.sh`, `camelot-firewalld-selinux.sh`, `camelot-kvm-ssd.sh` ni sustituir el virtualhost de Nginx.
> Consulta **`deploy/camelot/INTEGRATION-NOTES-WS-SSH.md`** para la integración manual revisada.

## NOMBRE

**camelot** (`camelot.t42.pro`) — fortaleza bare-metal OVH East Canada (BHS2) sobre **discos HDD** (cero Docker), con **Fedora 45**, **SELinux en `Enforcing`**, **Nginx + TLS**, enlace privado **WireGuard** hacia **Excalibur** y virtualhost independiente para **Fox Malapinta Guild**.

---

## POLÍTICA DE RED Y SEPARACIÓN DE SERVICIOS

- **SSH administrativo**: exclusivamente por la **VPN privada existente**.
- **Puertos 2222 y 2223**: **NO se abren públicamente**. La consola interactiva del jugador entra únicamente por **`wss://camelot.t42.pro/ws/camelot-ssh`** detrás del HTTPS autenticado de Camelot.
- **Separación de procesos**:
  1. **`t42-labyrinth.service`** (motor web/narrativo): mantiene acceso exclusivo a los modelos de Excalibur por el túnel WireGuard existente, guarda los borradores privados del Despacho en `T42_PRIVATE_STATE_DIR` (fuera de `public/expedientes`) y emite autorizaciones HMAC de un solo uso vinculadas a partida y VM.
  2. **`t42-camelot-ws-gateway.service`** (pasarela WebSocket SSH dedicada): corre bajo un usuario sin privilegios (`t42-ssh-gw`), sin acceso a claves SSH personales del anfitrión ni a WireGuard/modelos; solo dispone de acceso de red estricto hacia las VMs KVM asignadas, con verificación obligatoria de huella SSH (`SHA-256`) y credenciales efímeras revocadas al cerrar.
- **Configuración local privada**: las direcciones IP concretas de red, puertos internos, claves y rutas privadas de explotación pertenecen exclusivamente a la configuración local del servidor, nunca al repositorio público.

### Mapa lógico de servicios en Camelot

| Servicio / Canal | Alcance | Política |
| --- | --- | --- |
| `443/tcp` (`nginx`) | Público (HTTPS autenticado en beta) | Conserva vhost, certificado y auth de Camelot + vhost independiente de Fox |
| `wss://camelot.t42.pro/ws/camelot-ssh` | Solo HTTPS + `Origin` exacto | Ruta específica hacia la pasarela dedicada (añadir tras superar pruebas) |
| SSH administrativo | **Solo VPN privada** | No abrir `2222` ni `2223` a Internet |
| Motor web (`t42-labyrinth.service`) | Loopback local | Acceso exclusivo a modelos por WireGuard; sin claves SSH de VMs |
| Pasarela WS SSH (`t42-camelot-ws-gateway.service`) | Loopback local | Usuario sin privilegios; red solo hacia VM asignada; sin acceso a modelos |
| VMs KVM en HDD (`Psicodélica` / `Taller`) | Redes libvirt aisladas | Plantillas de laboratorio; aislamiento por partida y restauración limpia |

---

## LAS 3 EDICIONES Y PROGRESIÓN

Un único repositorio (`1wise/labyrinth.t42.pro`) mantiene las modalidades separadas sin mezclar credenciales ni estado:

1. **Edición Web / Excalibur (`excalibur_web` · `labyrinth.t42.pro`)**:
   - `CAMELOT_WS_SSH_ENABLED="0"`. Sirve el recorrido completo, el emulador interactivo Alpine Virt + BusyBox `ash`, el guardado JSON/HTML y el Guion local.
2. **Edición Camelot · Pasarela WebSocket SSH dedicada (`ovh_baremetal` · `camelot.t42.pro`)**:
   - **`Psicodélica` (Alpine)**: usuario no administrador **`angelito`**, una sola instancia descartable por partida en la prueba inicial (y clones/equipos aislados con limpieza posterior para multijugador).
   - **`Taller` (Fedora)**: **bloqueado hasta superar la fase correspondiente**; nunca utiliza cuentas administrativas existentes como identidad general de jugador.
   - **Fase Gentoo**: permanece separada y pendiente.
3. **Acceso de laboratorio por VPN (solo administración / mantenimiento)**:
   - Exclusivamente por la VPN privada y credenciales administrativas separadas; nunca compartido con las cuentas de jugadores ni expuesto en puertos `2222`/`2223`.

---

## NOTAS HISTÓRICAS DE REFERENCIA (SOLO CONSULTA)

> Las secciones siguientes se conservan únicamente como registro histórico del salto inicial Fedora 44 → 45. **No ejecutar sobre la máquina Camelot ya operativa.**

---

## FASE 0 — SALTO DE FEDORA 44 A FEDORA 45 (`testing`) EN OVH KS-1 (SIN IPMI)

> **Nota real del hierro (`camelot.1wise.es` · KS-1 · BHS2/T02B14)**:
> - **Buenas noticias**: Tu servidor ya tiene **Modo de arranque: ● Disco duro** activo (no usa netboot OVH).
> - **Aviso importante de KS-1**: **Este modelo NO dispone de IPMI/KVM**, pero sí tiene **OVH Modo Rescue**. Por eso verificamos `sshd`, la configuración de red y la lista exacta de paquetes antes de lanzar `dnf system-upgrade reboot`.

### 0.1. Comprobación de kernel de disco local y red persistente (sin IPMI)

```bash
uname -r
cat /etc/fedora-release
systemctl is-enabled sshd NetworkManager || true
sudo grubby --info=ALL | grep -E '^(index|kernel|title)='
```

- **Confirmado**: `uname -r` debe incluir `.fc44.` y `sshd` debe aparecer como `enabled`. Si por cualquier motivo OVH hubiese cargado otro kernel, verifica **Modo de arranque: Disco duro** en el panel antes de continuar.

### 0.2. Pre-vuelo automático (modo solo lectura)

```bash
# Clona primero el repo (o copia el script) para tener la caja de herramientas a mano
sudo dnf install -y git
sudo mkdir -p /opt && sudo git clone https://github.com/1wise/labyrinth.t42.pro.git /opt/labyrinth.t42.pro
cd /opt/labyrinth.t42.pro

# Diagnóstico de seguridad previo al salto (espacio /boot, /var, kernel, SELinux)
sudo bash deploy/camelot/upgrade-f44-to-f45.sh --precheck
```

### 0.3. Actualizar Fedora 44 al día y preparar llaves GPG de Fedora 45

```bash
# Respaldo rápido de /etc por si las moscas (ocupa pocos MB)
sudo tar -czf "/root/etc-backup-f44-$(date -u +%Y%m%d).tar.gz" /etc

# Subir Fedora 44 al último estado (trae fedora-gpg-keys actualizadas y dnf5 al día)
sudo dnf upgrade --refresh -y
sudo dnf install -y dnf5-plugin-system-upgrade rpmconf

# Si entró kernel nuevo en F44, reinicia una vez en limpio antes de saltar a F45:
# sudo reboot
```

### 0.4. Descargar Fedora 45 (`testing`) y verificar la transacción *offline*

Puedes ejecutar el asistente o los comandos directos de `dnf5`:

```bash
# Con el asistente (baja todo y verifica, NUNCA reinicia sin ti):
sudo bash deploy/camelot/upgrade-f44-to-f45.sh --download

# Equivalente manual exacto en dnf5:
# sudo dnf system-upgrade download --releasever=45 --enablerepo=updates-testing --allowerasing
# sudo dnf system-upgrade status
```

> **Truco de guardia**: Si algún paquete menor bloquea la resolución en la rama `testing`, revisa la salida antes de aceptar `--allowerasing` (nunca permitas que borre `openssh-server`, `systemd`, `kernel` o `NetworkManager`).

### 0.5. Reinicio *offline* hacia Fedora 45 (vigilancia ciega en KS-1 + salvavidas Modo Rescue)

1. Confirma en la salida de `--download` que **NO** se desinstalan `openssh-server`, `NetworkManager`, `systemd` ni `kernel`.
2. Desde tu ordenador local, deja corriendo un ping continuo en otra ventana: `ping 192.99.35.15` (verás 2 reinicios breves: primero entra al target *offline* de `dnf5`, aplica los paquetes y reinicia de nuevo ya en Fedora 45).
3. Lanza el reinicio *offline* en Camelot:

```bash
sudo dnf system-upgrade reboot
```

Ve a prepararte un té (suele tardar 4–8 minutos en bare-metal). **Si pasados 15 minutos no vuelve SSH**: entra en **OVH Manager → `camelot.1wise.es` → `Modo rescue`**, arranca el Rescue por SSH, monta tu disco raíz en `/mnt` y revisa `journalctl -D /mnt/var/log/journal -b -1` o `/mnt/var/log/dnf5.log` para reparar al instante y volver a **Disco duro**.

### 0.6. Post-chequeo en Fedora 45 (`testing`)

```bash
cd /opt/labyrinth.t42.pro
sudo bash deploy/camelot/upgrade-f44-to-f45.sh --post-check --enable-testing
```

Este paso comprueba:
- `/etc/fedora-release` → **Fedora release 45** y kernel `.fc45.` activo.
- Activa permanentemente el repo `updates-testing` (`dnf config-manager setopt updates-testing.enabled=1`) para mantener Camelot sincronizado con vuestra rama `testing`.
- Revisa archivos `.rpmnew` / `.rpmsave` (`sudo rpmconf -a`), limpia cachés de la transacción (`sudo dnf5 offline clean`), verifica paquetes rotos (`sudo dnf repoquery --unsatisfied`) y comprueba que **SELinux** sigue en `Enforcing` sin denegaciones AVC críticas.

---

## FASE 1 — APROVISIONAMIENTO BARE-METAL EN FEDORA 45 (`testing`)

Una vez Camelot respira tranquilo sobre Fedora 45 `testing`, ejecuta el aprovisionador modular:

```bash
cd /opt/labyrinth.t42.pro

# Vista previa de todo lo que hará sin tocar nada:
sudo bash deploy/camelot/provision-camelot.sh --all --dry-run

# Instalación real (paquetes dnf, usuario t42, loopback 127.0.10.1, sysctl, Nginx, systemd y /srv/fox.malapinta.es):
sudo bash deploy/camelot/provision-camelot.sh --all
```

### ¿Qué deja preparado exactamente `--all`?

1. **Paquetes Fedora 45 (`dnf`)**: `nodejs`, `npm`, `nginx`, `certbot`, `python3-certbot-nginx`, `wireguard-tools`, `firewalld`, `fail2ban`, `policycoreutils-python-utils`, `jq`, `curl`, `git`, `rsync`.
2. **Usuario del sistema `t42`**: Sin shell interactivo (`/sbin/nologin`), dueño de `/opt/labyrinth.t42.pro` y `/srv/fox.malapinta.es`.
3. **Configuración `.env` de Camelot**: Si no existe `/opt/labyrinth.t42.pro/.env`, copia `deploy/camelot/camelot.env.example` con permisos `640` (`root:t42`) para que edites solo los ajustes locales (nunca se pisa en actualizaciones futuras).
4. **Compilación de `labyrinth.t42.pro`**: `npm ci` + `npm run build` como usuario `t42`, e instalación de `/etc/systemd/system/t42-camelot-labyrinth.service` (atado a `127.0.10.1:3000`).
5. **Vhosts de Nginx en `/etc/nginx/conf.d/`**:
   - `/etc/nginx/conf.d/labyrinth.t42.pro.conf`
   - `/etc/nginx/conf.d/fox.malapinta.es.conf`
6. **Tuning `sysctl`**: `/etc/sysctl.d/99-camelot-t42.conf` (`net.core.somaxconn`, BBR si el kernel lo soporta, `vm.swappiness=10`, `fs.inotify.max_user_watches`).
7. **Directorio independiente de `fox.malapinta.es`**: `/srv/fox.malapinta.es` listo para recibir el clon limpio de `1wise/fox.t42.pro`.

---

## FASE 2 — DESPLIEGUE INDEPENDIENTE DE `fox.malapinta.es`

`fox.malapinta.es` comparte el hierro de Camelot (`192.99.35.15`), pero vive en su **propio castillo** (`/srv/fox.malapinta.es`), con su **propio repo** (`1wise/fox.t42.pro`) y su **propio vhost Nginx** (`/etc/nginx/conf.d/fox.malapinta.es.conf`).

```bash
# Clonar el repositorio independiente de Fox en /srv/fox.malapinta.es
sudo rm -rf /srv/fox.malapinta.es
sudo git clone https://github.com/1wise/fox.t42.pro.git /srv/fox.malapinta.es
sudo chown -R t42:t42 /srv/fox.malapinta.es

# Etiquetar contexto SELinux de lectura web (indispensable en Fedora 45 Enforcing)
sudo semanage fcontext -a -t httpd_sys_content_t "/srv/fox.malapinta.es(/.*)?" 2>/dev/null || \
  sudo semanage fcontext -m -t httpd_sys_content_t "/srv/fox.malapinta.es(/.*)?"
sudo restorecon -Rv /srv/fox.malapinta.es
```

> **¿Y si `fox.malapinta.es` compila a `dist/` o usa su propio servidor Node?**
> - Si `1wise/fox.t42.pro` sirve archivos estáticos desde la raíz del repo, ya funciona directo.
> - Si compila a `dist/`, cambia `root /srv/fox.malapinta.es;` por `root /srv/fox.malapinta.es/dist;` en `/etc/nginx/conf.d/fox.malapinta.es.conf`.
> - Si más adelante corre un backend propio (ej. `127.0.10.4:3004`), tienes el bloque `upstream fox_malapinta_backend` ya redactado y comentado dentro de `nginx-fox.malapinta.es.conf`.

Para actualizar `fox.malapinta.es` en cualquier momento sin tocar `labyrinth.t42.pro`:

```bash
sudo -u t42 git -C /srv/fox.malapinta.es pull --ff-only
sudo restorecon -Rv /srv/fox.malapinta.es
```

---

## FASE 3 — `firewalld`, SELINUX ENFORCING Y HTTPS CON CERTBOT

### 3.1. Aplicar reglas de `firewalld` y políticas SELinux

```bash
# 1. Revisión dry-run (imprime cada comando exacto sin ejecutarlo):
sudo bash deploy/camelot/camelot-firewalld-selinux.sh

# 2. Aplicar de verdad en Camelot:
sudo bash deploy/camelot/camelot-firewalld-selinux.sh --apply
```

Qué hace exactamente `--apply`:
- Permite `ssh` (`22/tcp`), `http` (`80/tcp`), `https` (`443/tcp`) y WireGuard (`51820/udp`) en zona `public`.
- Rechaza explícitamente el tráfico entrante público hacia `3000/tcp`, `7860/tcp` y `17001-17006/tcp`.
- Activa `setsebool -P httpd_can_network_connect 1` para que Nginx pueda hablar con `127.0.10.1:3000` sin caer en `502 Bad Gateway` bajo SELinux `Enforcing`.
- Etiqueta `/srv/fox.malapinta.es` como `httpd_sys_content_t` para evitar `403 Forbidden`.

### 3.2. Emitir certificados Let's Encrypt con Certbot

> **Nota práctica**: Los dos *vhosts* incluyen bloques `80` (ACME) y `443` (SSL). En un servidor totalmente nuevo **antes** de que existan los archivos `/etc/letsencrypt/live/.../fullchain.pem`, obtén los certificados primero con `--webroot` o con el modo `certonly --standalone` (con Nginx detenido 10 segundos), y luego arranca Nginx ya con TLS real:

```bash
# Opción A (la más limpia en Día 0 antes del primer arranque de Nginx):
sudo systemctl stop nginx || true
sudo certbot certonly --standalone \
  -d labyrinth.t42.pro -d camelot.t42.pro \
  -m jeeves@t42.pro --agree-tos --non-interactive
sudo certbot certonly --standalone \
  -d fox.malapinta.es \
  -m jeeves@t42.pro --agree-tos --non-interactive

# Validar sintaxis de ambos vhosts y levantar Nginx + renovación automática
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl enable --now certbot-renew.timer

# Simulacro de renovación (debe terminar sin errores)
sudo certbot renew --dry-run
```

*(Certbot instala un hook o puedes añadir `--deploy-hook "systemctl reload nginx"` en `/etc/letsencrypt/renewal/*.conf` para recargar Nginx automáticamente en cada renovación trimestral.)*

---

## FASE 4 — TÚNEL WIREGUARD (`wg0`): CAMELOT ↔ EXCALIBUR

Este es el puente secreto entre la fortaleza pública de Canadá (`192.99.35.15`) y tus GPUs/CPUs locales en Excalibur.

- **Camelot** (`10.42.0.1/24`): escucha en `192.99.35.15:51820/udp`.
- **Excalibur** (`10.42.0.2/24`): inicia la conexión saliente hacia `192.99.35.15:51820` con `PersistentKeepalive = 25`. **No abres ningún puerto en el router de Excalibur.**

### 4.1. Generar claves en ambas máquinas (NUNCA subir claves privadas a Git)

En **Camelot**:

```bash
sudo bash deploy/camelot/provision-camelot.sh --wireguard-keys
# Imprime tu clave PÚBLICA de Camelot (guarda la privada en /etc/wireguard/camelot.key con permiso 600)
```

En **Excalibur**:

```bash
sudo install -d -m 700 /etc/wireguard
(umask 077 && wg genkey | sudo tee /etc/wireguard/excalibur.key | wg pubkey | sudo tee /etc/wireguard/excalibur.pub)
sudo cat /etc/wireguard/excalibur.pub
```

### 4.2. Instalar `/etc/wireguard/wg0.conf` en ambos extremos

1. En **Camelot**, copia `deploy/camelot/wireguard-camelot-wg0.conf.example` a `/etc/wireguard/wg0.conf`, sustituye `<CAMELOT_PRIVATE_KEY>` y `<EXCALIBUR_PUBLIC_KEY>`, aplica `sudo chmod 600 /etc/wireguard/wg0.conf`, y arranca:

```bash
sudo systemctl enable --now wg-quick@wg0
sudo wg show
```

2. En **Excalibur**, copia `deploy/camelot/wireguard-excalibur-wg0.conf.example` a `/etc/wireguard/wg0.conf`, sustituye `<EXCALIBUR_PRIVATE_KEY>` y `<CAMELOT_PUBLIC_KEY>`, aplica `sudo chmod 600 /etc/wireguard/wg0.conf`, y arranca:

```bash
sudo systemctl enable --now wg-quick@wg0
sudo wg show
ping -c 3 10.42.0.1
```

### 4.3. Exponer los motores de Excalibur SOLO al túnel `wg0` (`10.42.0.2`)

En Excalibur, tus `llama-server` escuchan en `127.0.10.1:17001/17003/17005` y `sd-server` en `127.0.10.1:7860`. Para que Camelot (`10.42.0.1`) pueda hablar con ellos **sin exponerlos jamás en la LAN ni en Internet**, elige una de estas dos vías limpias en Excalibur:

- **Vía A (recomendada — `socat` o `systemd-socket-proxyd` atado solo a `10.42.0.2`)**: Mantiene `llama-server` en `127.0.10.1` y reenvía `10.42.0.2:17001 → 127.0.10.1:17001` (y `:17003`, `:17005`, `:7860`).
- **Vía B (directa — `firewalld` en zona `trusted` solo para `wg0` + bind `0.0.0.0` con bloqueo en `public`)**: Si enlazas `llama-server` a `10.42.0.2` o a `0.0.0.0`, asegúrate antes de que `deploy/excalibur/services/t42-firewalld-rules.sh --apply` bloquea `17001-17006` y `7860` en la zona pública y solo acepta `src=10.42.0.1/32` sobre la interfaz `wg0`.

En **Camelot**, edita `/opt/labyrinth.t42.pro/.env` (basado en `deploy/camelot/camelot.env.example`) apuntando a `http://10.42.0.2:17001/v1`, `:17003/v1`, `:17005/v1` y `:7860`, y reinicia:

```bash
sudo systemctl restart t42-camelot-labyrinth.service
curl -fsS http://127.0.10.1:3000/api/ai/local-health | jq .
```

Si Excalibur está apagado, `/api/ai/local-health` indicará con calma que los nodos remotos no responden y el juego continuará en **modo 100 % IA-less** sin errores ni saltos a APIs de pago (`DISABLE_GEMINI_API=1`).

---

## FASE 5 — FÁBRICA KVM/QEMU EN SSD (CERO DOCKER): FEDORA GENERAL + VM PSICODÉLICA

> **Aviso de pureza bare-metal**: En Camelot **NO se usa Docker** (el antiguo directorio `deploy/ovh-baremetal/` queda como reliquia histórica que no se instala aquí). Aprovechamos el **SSD** y la virtualización por hardware **Intel VT-x del Xeon-D 1520** mediante **KVM / QEMU / `libvirt`**, con discos `qcow2` *thin-provisioned* sobre imagen base (*backing file*), `discard=unmap` + `fstrim.timer` para mimar el SSD, y *snapshots* instantáneos.

### 5.1. Arquitectura de imágenes en SSD (`/var/lib/libvirt/images/`)

```text
/var/lib/libvirt/images/
├── base/
│   └── fedora-cloud-base.qcow2          (Imagen dorada solo lectura · 1 copia en SSD)
├── fedora-general/
│   ├── camelot-fedora-gen.qcow2         (Overlay 30G · VM 1: Fedora general · 2 vCPU / 4 GB)
│   └── camelot-fedora-gen-seed.iso      (cloud-init · solo clave SSH)
└── psicodelica/
    ├── camelot-psicodelica.qcow2        (Overlay 20G · VM 2: VM Psicodélica /subroot · 2 vCPU / 2 GB)
    └── camelot-psicodelica-seed.iso     (cloud-init · usuario 'angelito' + /subroot + snapshot)
```

### 5.2. Instalar KVM + TRIM del SSD y levantar ambas VMs

```bash
# 1. Comprobar VT-x (/dev/kvm) y espacio SSD
sudo bash deploy/camelot/camelot-kvm-ssd.sh --check-vt

# 2. Instalar qemu-kvm, libvirt, virt-install, cloud-utils y activar fstrim.timer
sudo bash deploy/camelot/camelot-kvm-ssd.sh --install-kvm --apply

# 3. Descargar la imagen oficial Fedora Cloud Base (x86_64 qcow2) a la carpeta base del SSD
#    (obtén el enlace vigente de https://fedoraproject.org/cloud/download/)
sudo curl -fL -o /var/lib/libvirt/images/base/fedora-cloud-base.qcow2 \
  <URL_OFICIAL_FEDORA_CLOUD_BASE_X86_64_QCOW2>

# 4. Crear VM 1: Fedora General (t42admin · 2 vCPU · 4 GB RAM · 30 GB thin SSD)
sudo bash deploy/camelot/camelot-kvm-ssd.sh --create-fedora-general --apply

# 5. Crear VM 2: La Máquina Virtual Psicodélica (angelito · /subroot · 2 vCPU · 2 GB RAM)
sudo bash deploy/camelot/camelot-kvm-ssd.sh --create-psicodelica --apply
```

### 5.3. Snapshot dorado y reseteo en 1 segundo de la VM Psicodélica

Cuando `camelot-psicodelica` haya arrancado y completado `cloud-init` (~30 segundos), saca su fotografía virgen **`clean-tea-zero`**:

```bash
# Ver IPs internas NAT de tus dos VMs (o entrar por consola serie sin red)
sudo virsh list --all
sudo virsh domifaddr camelot-fedora-gen
sudo virsh domifaddr camelot-psicodelica
# Consola serie directa (salir con Ctrl+]):
# sudo virsh console camelot-psicodelica

# Fijar snapshot dorado de la VM Psicodélica
sudo virsh snapshot-create-as camelot-psicodelica clean-tea-zero \
  "Estado virgen de la VM psicodelica (/subroot limpio)"

# ¿Un jugador desarmó el espejo o llenó el laberinto? Vuelta a cero en 1 segundo:
sudo bash deploy/camelot/camelot-kvm-ssd.sh --reset-psicodelica --apply
```

*(Acceso SSH cómodo desde tu portátil a cualquiera de las VMs sin abrirles puertos públicos, saltando por Camelot: `ssh -J root@192.99.35.15 angelito@<IP_NAT_PSICODELICA>`.)*

### 5.4. Dimensionado real para 5–10 usuarios simultáneos (KS-1 · Xeon-D 1520)

Para una carga máxima prevista de **5 a 10 usuarios concurrentes**, el Xeon-D 1520 (4 núcleos / 8 hilos · 500 Mbps · SSD) va sobradísimo sin necesidad de clústeres ni contenedoras:

| Bloque | Presupuesto típico | Comportamiento con 5–10 usuarios |
| ------ | ------------------ | -------------------------------- |
| Host Fedora 45 + Nginx + `labyrinth.t42.pro` + `fox.malapinta.es` | ~300–450 MB RAM · <5 % CPU | Respuesta instantánea en HTTPS/HTTP2 y modo 100 % IA-less |
| VM 1 · `camelot-fedora-gen` (KVM SSD) | 2 vCPU · 4 GB RAM · 30 GB *thin* | Margen cómodo para laboratorio general y compilaciones |
| VM 2 · `camelot-psicodelica` (KVM SSD) | 2 vCPU · 2 GB RAM · 20 GB *thin* | `/subroot` aislado para hasta 10 sesiones SSH y *reset* en 1 s |
| Túnel WireGuard `wg0` → Excalibur | UDP `51820` · MTU `1420` | Cifrado despreciable en CPU; el cuello real son solo las colas de inferencia en Excalibur (timeout Nginx 600 s cubre picos sin `504`) |

---

## FLUJO GIT DIARIO (AI STUDIO → GITHUB → EXCALIBUR & CAMELOT)

```bash
# 1. En AI Studio: usa el botón de GitHub para hacer push de 1wise/labyrinth.t42.pro

# 2. En Excalibur (tu servidor local):
cd /opt/labyrinth.t42.pro
sudo bash deploy/excalibur/update-excalibur.sh

# 3. En Camelot (192.99.35.15 · OVH East Canada):
cd /opt/labyrinth.t42.pro
sudo bash deploy/camelot/update-camelot.sh

# 4. Cuando actualices fox.malapinta.es (repo independiente 1wise/fox.t42.pro):
sudo -u t42 git -C /srv/fox.malapinta.es pull --ff-only && sudo restorecon -Rv /srv/fox.malapinta.es
```

---

## DIAGNÓSTICO Y RESCATE RÁPIDO (CUANDO ALGO CHIRRÍA A LAS 3 AM)

| Síntoma | Causa probable en Fedora 45 / OVH | Comando de diagnóstico y cura |
| ------- | --------------------------------- | ----------------------------- |
| `502 Bad Gateway` en `labyrinth.t42.pro` | SELinux bloqueando conexión Nginx → `127.0.10.1:3000` o servicio caído | `getsebool httpd_can_network_connect` → `sudo setsebool -P httpd_can_network_connect 1`; `sudo journalctl -u t42-camelot-labyrinth -n 50` |
| `403 Forbidden` en `fox.malapinta.es` | Contexto SELinux incorrecto o permisos en `/srv/fox.malapinta.es` | `ls -Z /srv/fox.malapinta.es` → `sudo restorecon -Rv /srv/fox.malapinta.es` y verifica permiso `o+rx` en `/srv` |
| `dnf system-upgrade` no arranca F45 tras reboot | Kernel netboot de OVH activo en lugar del disco local | `uname -r` → cambia a *Boot from hard disk* en OVH Manager y reintenta |
| `wg0` no tiene *handshake* | UDP `51820` cerrado en `firewalld` o claves invertidas | `sudo wg show`; `sudo firewall-cmd --list-ports`; confirma `PersistentKeepalive = 25` en Excalibur |
| Corte `504` durante una forja larga de Puck | Timeout corto en Nginx o buffering activo | Verifica `proxy_buffering off` y `proxy_read_timeout 600s` en `/etc/nginx/conf.d/labyrinth.t42.pro.conf` |
| AVC inesperado tras un `dnf upgrade` en `testing` | Política SELinux recién llegada en F45 `updates-testing` | `sudo ausearch -m avc -ts recent \| audit2why` antes de tocar nada |

### Lista de comprobación de guardia (todos en verde = hora del té)

```bash
cat /etc/fedora-release                                     # Fedora release 45
getenforce                                                  # Enforcing
sudo systemctl is-active nginx t42-camelot-labyrinth wg-quick@wg0 firewalld fail2ban
curl -fsSI https://labyrinth.t42.pro | head -n 5            # HTTP/2 200
curl -fsSI https://fox.malapinta.es   | head -n 5            # HTTP/2 200
curl -fsS  https://labyrinth.t42.pro/api/health | jq .
sudo wg show wg0 latest-handshakes
```

---

## VÉASE TAMBIÉN

- `deploy/excalibur/EXCALIBUR.8.md` — Manual espejo del servidor local Excalibur (`127.0.10.1`).
- `deploy/camelot/upgrade-f44-to-f45.sh` — Asistente paso a paso Fedora 44 → Fedora 45 (`testing`).
- `deploy/camelot/provision-camelot.sh` — Aprovisionador modular bare-metal de Camelot.
- `deploy/camelot/camelot-firewalld-selinux.sh` — Cortafuegos `firewalld` y contextos SELinux (`--apply`).
- `deploy/camelot/camelot-kvm-ssd.sh` — Fábrica KVM/QEMU en SSD (CERO Docker): VM Fedora general + VM Psicodélica con *snapshots*.
- `deploy/camelot/update-camelot.sh` — Actualización live desde Git con verificación de salud.
