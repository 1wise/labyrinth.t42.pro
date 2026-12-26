# Notas de integración — Camelot · Revisión WebSocket SSH (2ª revisión candidata)

> **Estado**: Rama candidata de aplicación + pruebas automáticas para revisión conjunta de **María, Ei y Enki**.
> **Regla operativa**: **NO desplegar automáticamente ni modificar producción** (Nginx, firewall, WireGuard, SELinux, redes libvirt ni almacenamiento HDD de VMs) hasta completar la validación conjunta.

---

## 1. Resumen de cambios implementados

### 1.1 Separación de servicios (motor narrativo vs. pasarela WebSocket SSH)
- Se ha eliminado la pasarela SSH embebida dentro de `server.ts` (`src/server/camelotSshBridge.ts`).
- **`server.ts` (`t42-labyrinth.service`)**:
  - Conserva el acceso exclusivo a los modelos de Excalibur por el túnel WireGuard existente.
  - Emite autorizaciones temporales, de un solo uso y firmadas con HMAC-SHA256 (`POST /api/camelot/ssh-grant`), vinculadas a `(sessionId, teamId?, vmId, slotId, allowedUser)`.
  - No posee ni lee claves SSH de las VMs ni del anfitrión.
- **`camelot-ws-gateway.ts` (`t42-camelot-ws-gateway.service`)**:
  - Servicio independiente ejecutado bajo un usuario sin privilegios (`t42-ssh-gw`), con `ProtectHome=true`, `ProtectSystem=strict`, `NoNewPrivileges=true`, `MemoryMax=256M`, `TasksMax=64`.
  - No tiene acceso a WireGuard ni a los endpoints de modelos ni a `/root` o `/home`.
  - Solo recibe acceso de red hacia las VMs KVM asignadas (puerto 22 interno).

### 1.2 Autenticación, origen, aislamiento y progresión
- **Autorización obligatoria de un solo uso**: sustituido el antiguo token global opcional por grants HMAC-SHA256 con TTL corto (`CAMELOT_SSH_GRANT_TTL_SEC`, 45s por defecto) y registro anti-reutilización (`SingleUseGrantVerifier`).
- **Validación exacta de `Origin`**: solo se aceptan upgrades desde orígenes HTTPS exactos listados en `CAMELOT_WS_ALLOWED_ORIGINS` (p. ej. `https://camelot.t42.pro`); nunca comodines.
- **Sin destinos arbitrarios del navegador**: si el cliente incluye `host`, `port`, `username`, `user`, `privateKey` o `password`, la conexión se rechaza inmediatamente (`forbidden_client_target_fields`).
- **Aislamiento por partida**:
  - Prueba inicial: una sola instancia descartable exclusiva de `psicodelica` por partida (dos partidas distintas no pueden compartir slot ni estado).
  - Multijugador: soporte de pool de clones/slots por equipo (`CAMELOT_VM_SLOTS_JSON`) con cierre y limpieza/restauración al finalizar.
- **Privilegios y progresión**:
  - `psicodelica` usa la cuenta no administradora `angelito`.
  - `taller` (Fedora) permanece bloqueado hasta acreditar la superación de la fase correspondiente (`phase >= 3 || VICTORY`) y **bloquea explícitamente** cuentas administrativas (`root`, `admin`, `t42admin`, `wheel`, `sudo`, `enki`, `sshd`).
  - La fase **Gentoo** permanece separada y pendiente.
- **Identidad SSH y credenciales efímeras**:
  - Verificación obligatoria de clave de anfitrión (`hostVerifier`) contra huella `SHA-256` fijada por VM (fail-closed si falta o no coincide).
  - Proveedor de credenciales efímeras por sesión con revocación automática al cierre; rechaza rutas en `/root`, `/home` o `~`.
- **Cuotas y registro mínimo**:
  - Límites de conexiones pendientes y activas, timeout de autenticación, inactividad y duración máxima, cuotas de entrada/salida en bytes y registro técnico mínimo en JSON (nunca contraseñas, tokens ni contenido de terminal).

### 1.3 Motor narrativo (`T42-2.9.2-final-only.patch`)
- Integrado en `src/server/narrativeFinalOnly.ts` y aplicado a `callExcaliburLlamaServer`, `/api/recreate-world` y `/api/despacho/construir`.
- **Solo una respuesta final válida** (`message.content` / `choice.text`) puede llegar al jugador.
- Se rechazan `reasoning_content`, `reasoning`, bloques `<think>` sin cierre o canales Harmony `analysis` sin canal `final`.
- Ante texto no estructurado, razonamiento sin respuesta final o timeout, el motor activa el **Guion local** e informa expresamente del respaldo (`usedLocalFallback`, `fallbackReason`, `fallbackNotice`).
- Atribución preservada sin cambios: **Puck** crea y guía; **Miniyo.v2** controla; **Mariane** coteja.

### 1.4 Separación entre borradores privados del Despacho y expedientes públicos
- Creado `src/server/despachoPrivateStore.ts` con almacenamiento en `T42_PRIVATE_STATE_DIR` (por defecto fuera de `public/`; en Camelot se recomienda `/var/lib/t42/private-state`), persistente entre actualizaciones del código.
- `POST /api/despacho/construir` guarda borradores **únicamente** en el almacén privado, nunca en `public/expedientes` ni en `public/expedientes/index.json`.
- El acceso a `GET /api/despacho/borradores` y `GET /api/despacho/borradores/:filename` requiere `X-T42-Draft-Token` (verificado con hash SHA-256 y comparación en tiempo constante).
- Un navegador anónimo recibe `404` en `/expedientes/<borrador>.json` y `/public/expedientes/<borrador>.json`, y los borradores no aparecen en ninguno de los dos listados públicos.

---

## 2. Compatibilidad con la infraestructura ya instalada en Camelot

- **No ejecutar** `deploy/camelot/provision-camelot.sh`, `deploy/camelot/camelot-firewalld-selinux.sh`, `deploy/camelot/camelot-kvm-ssd.sh` ni sustituir el virtualhost actual de Nginx.
- **No tocar** WireGuard, SELinux (`Enforcing`), redes libvirt, almacenamiento HDD de las VMs ni el virtualhost independiente de **Fox Malapinta Guild**.
- **SSH administrativo**: exclusivamente por la VPN privada existente.
- **Puertos 2222 y 2223**: no abrirlos públicamente.

---

## 3. Pasos manuales de integración (SOLO tras validación conjunta)

### 3.1 Preparar estado privado persistente en `t42-labyrinth.service`
1. Crear directorio persistente fuera del árbol de despliegue:
   ```bash
   sudo install -d -m 0750 -o t42 -g t42 /var/lib/t42/private-state
   ```
2. Añadir a la configuración local del servicio web (sin subir a Git):
   ```env
   T42_PRIVATE_STATE_DIR="/var/lib/t42/private-state"
   CAMELOT_WS_SSH_ENABLED="0"   # mantener en 0 hasta probar la pasarela
   ```

### 3.2 Configurar y probar la pasarela dedicada (en fase posterior)
1. Crear usuario sin privilegios y entorno local privado:
   ```bash
   sudo useradd --system --home-dir /nonexistent --shell /usr/sbin/nologin t42-ssh-gw
   sudo install -d -m 0750 -o root -g t42-ssh-gw /etc/t42-ssh-gw
   ```
2. Rellenar `/etc/t42-ssh-gw/gateway.env` a partir de la Sección B de `deploy/camelot/camelot.env.example` con:
   - Puerto local de loopback (`CAMELOT_WS_GW_PORT`)
   - `CAMELOT_WS_ALLOWED_ORIGINS="https://camelot.t42.pro"`
   - `CAMELOT_SSH_GRANT_SECRET` compartido exclusivamente entre ambos servicios
   - IPs internas de la VM asignada, usuario no administrador (`angelito` / cuenta no admin de Taller) y huellas fijadas (`CAMELOT_VM_*_HOST_KEY_SHA256`, obtenidas con `ssh-keyscan` + `ssh-keygen -lf`).
   - Directorio de credenciales efímeras por sesión (`/run/t42-ssh-gw/keys`).
3. Restringir red saliente del usuario `t42-ssh-gw` para que solo alcance la red aislada de la VM asignada (sin acceso a WireGuard ni a los modelos de Excalibur).
4. Instalar `deploy/camelot/t42-camelot-ws-gateway.service` (ajustando rutas locales si difieren) y verificar `http://127.0.0.1:<PUERTO_LOCAL_WS_GATEWAY>/healthz`.
5. **Solo cuando la pasarela haya superado las pruebas**, añadir únicamente este bloque al virtualhost HTTPS existente de `camelot.t42.pro` (conservando certificado, autenticación de beta y el vhost de Fox intactos):
   ```nginx
   location = /ws/camelot-ssh {
       proxy_pass http://127.0.0.1:<PUERTO_LOCAL_WS_GATEWAY>;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "upgrade";
       proxy_set_header Host $host;
       proxy_set_header Origin $http_origin;
       proxy_set_header X-Forwarded-Host $host;
       proxy_set_header X-Forwarded-Proto https;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_buffering off;
       proxy_read_timeout 900s;
       proxy_send_timeout 900s;
   }
   ```
   Validar con `sudo nginx -t` antes de recargar.

---

## 4. Plan escalonado de apertura pública

1. **Etapa 1 (beta autenticada actual)**: mantener autenticación HTTP de beta en `camelot.t42.pro`, validar borradores privados en `T42_PRIVATE_STATE_DIR` y confirmar persistencia tras actualización.
2. **Etapa 2 (primera apertura sin cuenta)**: abrir únicamente el itinerario individual con **Guion local** y datos ficticios (`CAMELOT_WS_SSH_ENABLED="0"`, sin generación remota libre).
3. **Etapa 3 (generación remota y terminal real)**: habilitar posteriormente bajo sus propios límites de cuota, aislamiento por partida/equipo y limpieza automática al cerrar.

---

## 5. Pruebas de aceptación incluidas

Ejecutar localmente antes de cualquier cambio en servidor:

```bash
npm test
npm run lint
npm run build
```

Cobertura en `tests/camelot-review-acceptance.test.ts`:
1. Las 4 pruebas de regresión del parche narrativo final-only (`T42-2.9.2-final-only.patch`) + preservación de atribución de Puck, Miniyo.v2 y Mariane.
2. Apertura PTY no privilegiada (`angelito`) con grant válido y origen exacto HTTPS; rechazo de sesión no autorizada, replay de grant, origen inválido, campos destino desde navegador, huella SSH incorrecta, cuentas admin y acceso prematuro a Taller.
3. Aislamiento entre dos partidas simultáneas (sin compartir slot, credenciales ni evidencias), revocación de credencial efímera y teardown/liberación al cierre.
4. Persistencia de borrador ficticio del Despacho tras reinicio/actualización en `T42_PRIVATE_STATE_DIR` y respuesta `404` desde navegador anónimo tanto en `/expedientes/*` como en `/public/expedientes/*`.
