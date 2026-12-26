# Notas de integración — Camelot · Revisión WebSocket SSH (correcciones finales sobre `c5f0eec`)

> **Estado**: Rama candidata corregida con cambios de aplicación y pruebas de integración para validación conjunta de **María, Ei y Enki**.
> **Regla operativa**: **NO desplegar automáticamente ni modificar producción** (Nginx, firewall, WireGuard, SELinux, redes libvirt ni `t42-labyrinth.service`) hasta completar la validación conjunta.

---

## 1. Correcciones finales incorporadas sobre `c5f0eec`

### 1.1 Regresión narrativa (`/api/reinvent-scene-v3` y prefijos de razonamiento)
- `POST /api/reinvent-scene-v3` devuelve **siempre HTTP 200 con una escena jugable respaldada por Guion local** (`ok: true`, `usedLocalFallback: true`, `fallbackReasons`, `fallbackNotice`, `recreatedWorld` completo) incluso cuando los tres motores locales (`Mariane/Gemma`, `Puck/GPT-OSS` y `Miniyo.v2/DeepSeek`) devuelven respuestas inválidas (razonamiento sin respuesta final, texto no estructurado, HTTP 5xx) o agotan el tiempo (`timeout`). Ya no devuelve HTTP 503/504 en esa condición.
- `src/server/narrativeFinalOnly.ts` rechaza también los prefijos de razonamiento `assistantanalysis`, `assistant analysis`, `reasoning:`, `analysis:`, `thought:` y `chain-of-thought` cuando no existe una respuesta final identificable (`assistantfinal`, `<|channel|>final<|message|>`, `final:`, `respuesta final:` o un objeto JSON válido delimitado). Nunca deja escapar prosa interna al jugador.
- Se conserva intacta la atribución de roles: **Puck** crea y guía; **Miniyo.v2** controla; **Mariane** coteja.

### 1.2 Progresión del Taller validada por el servidor
- `POST /api/camelot/ssh-grant` **ignora por completo** cualquier booleano enviado desde el navegador (`tallerUnlocked`, `phase2Completed` o equivalentes). `CamelotWsTerminal.tsx` deja de enviar esos campos.
- Para autorizar la VM `taller`, el servidor exige que la sesión (`sessionId`) haya superado y acreditado en el propio servidor el flujo real de Fase I y Fase II:
  1. Acuse de R17 en servidor (`d1Token` emitido en `POST /api/daemons/step` con `step: "acuse_r17"`).
  2. Validación de receta `AUX-R2` en servidor (`d2Ticket` emitido en `POST /api/daemons/step` con `step: "validar", receta: "AUX-R2"`).
  3. Verificación del cruce `salir_de_subroot` en `POST /api/daemons/verify-phase2` (que exige ambos testigos previos y marca `tallerAuthorized = true` en `daemonSessions`).
- Sin ese estado acreditado en servidor, cualquier solicitud de grant para `taller` se rechaza con HTTP `403` (`server_progression_required`).
- `psicodelica` sigue usando el usuario no administrador `angelito`; `taller` rechaza cuentas administrativas (`root`, `admin`, `t42admin`, `wheel`, `sudo`, `enki`, `sshd`); la fase **Gentoo** continúa separada y pendiente.

### 1.3 Autoridad única de ciclo de vida de VMs, revocación efectiva en la VM y restauración limpia
- Se elimina el coordinador de slots duplicado en `server.ts`. La **autoridad única** (`CamelotVmLifecycleAuthority`, en `src/server/camelotVmLifecycle.ts`) reside en el servicio dedicado `t42-camelot-ws-gateway.service`.
- `server.ts` consulta disponibilidad, reserva y libera reservas únicamente a través del endpoint interno de loopback `127.0.0.1` (`/internal/lifecycle/{status,reserve,release}`), autenticado mediante firma HMAC-SHA256 con timestamp (`X-T42-Internal-Ts`, ventana ±30s) y `nonce` anti-replay (`X-T42-Internal-Nonce`).
- Cada sesión SSH recorre un ciclo de vida completo gestionado por el driver de la autoridad única (`CamelotVmLifecycleDriver`):
  1. `available → reserved`: reserva exclusiva vinculada a `(sessionId, grantId)` en la autoridad única.
  2. `reserved → provisioning`: creación/preparación de la instancia descartable (`provisionDisposableVm`) + generación en memoria de un par de claves **Ed25519 efímero** por sesión (sin leer ni tocar `/root` ni `/home`) + instalación efectiva de la clave pública dentro de la VM (`installEphemeralKeyOnVm`).
  3. `provisioning → active`: conexión SSH con verificación estricta de huella `SHA-256` del host (`hostVerifier`) y usuario no privilegiado.
  4. `active → restoring`: al cierre, error o timeout, borrado en memoria de la clave privada local, **revocación efectiva de la clave dentro de la VM** (`revokeCredentialOnVm`) y **restauración limpia de la VM** (`restoreVmToCleanState`) **antes** de devolver el slot a `available`.
  5. **Fail-closed / cuarentena**: borrar una clave local NO equivale a revocarla en la VM. Si no existe helper configurado (`createFailClosedLifecycleDriver`), o si falla `revokeCredentialOnVm` o `restoreVmToCleanState`, el slot pasa a `quarantined` y **nunca** se recicla automáticamente para otra partida.

---

## 2. Compatibilidad con la infraestructura instalada en Camelot

- **No modificar** Nginx, WireGuard, firewall, SELinux (`Enforcing`), redes libvirt, almacenamiento HDD ni `t42-labyrinth.service` en producción.
- **No ejecutar** los scripts antiguos de provisionamiento (`provision-camelot.sh`, `camelot-firewalld-selinux.sh`, `camelot-kvm-ssd.sh`).
- **No abrir** puertos 2222 ni 2223 públicamente; el SSH administrativo permanece exclusivamente en la VPN privada.
- **Fox Malapinta Guild** y los borradores privados del Despacho en `T42_PRIVATE_STATE_DIR` permanecen aislados e intactos.

---

## 3. Procedimiento de prueba contra una única VM descartable de Psicodélica (bajo HTTPS autenticado)

> Ejecutar solo durante la ventana de pruebas acordada por María, Ei y Enki, manteniendo la autenticación HTTPS de beta en `camelot.t42.pro`.

1. **Verificación automática previa (en la rama candidata)**:
   ```bash
   npm test
   npm run lint
   npm run build
   ```
2. **Preparar el helper local de ciclo de vida (`/usr/local/libexec/t42-vm-lifecycle-helper`)** en Camelot para una sola instancia descartable de `psicodelica` (sin habilitar `taller` todavía):
   - Debe aceptar únicamente subcomandos `provision`, `install-key`, `revoke-key`, `restore-clean` con `--slot`, `--vm`, `--user`, `--grant`, `--session`, `--host` (clave pública vía `stdin` en `install-key`) y salir con código `0` solo cuando la acción real sobre la VM/snapshot se haya completado.
3. **Configurar entorno local de prueba** (sin subir a Git) a partir de `deploy/camelot/camelot.env.example`:
   - `t42-camelot-ws-gateway.service` (usuario sin privilegios `t42-ssh-gw`, loopback `127.0.0.1:<PUERTO_LOCAL_WS_GATEWAY>`, sin acceso a WireGuard ni modelos):
     - `CAMELOT_WS_ALLOWED_ORIGINS="https://camelot.t42.pro"`
     - `CAMELOT_SSH_GRANT_SECRET="<SECRETO_HMAC>"`
     - `CAMELOT_VM_PSICODELICA_HOST`, `CAMELOT_VM_PSICODELICA_USER="angelito"`, `CAMELOT_VM_PSICODELICA_HOST_KEY_SHA256="<SHA256_REAL>"`
     - `CAMELOT_VM_LIFECYCLE_HELPER_BIN="/usr/local/libexec/t42-vm-lifecycle-helper"`
   - En la instancia de prueba de `t42-labyrinth`:
     - `CAMELOT_WS_SSH_ENABLED="1"`
     - `CAMELOT_WS_GW_INTERNAL_URL="http://127.0.0.1:<PUERTO_LOCAL_WS_GATEWAY>"`
     - `CAMELOT_SSH_GRANT_SECRET="<MISMO_SECRETO_HMAC>"`
4. **Checklist de prueba controlada con 1 VM descartable de Psicodélica**:
   - Confirmar `/healthz` en la pasarela (`lifecycleDriverReady: true`, `available: 1`, `quarantined: 0`).
   - Confirmar que una petición `POST /api/camelot/ssh-grant` con `{ vmId: "taller", tallerUnlocked: true, phase2Completed: true }` devuelve `403`.
   - Abrir sesión autorizada en `psicodelica` (`angelito`) bajo HTTPS autenticado, ejecutar `id` / `whoami`, crear un fichero de prueba en `/tmp/prueba-descartable`, cerrar sesión.
   - Comprobar en la VM que la clave efímera ha sido revocada en `authorized_keys` y que `/tmp/prueba-descartable` desapareció tras `restore-clean` antes de que el slot vuelva a `available`.
   - Confirmar que una segunda partida simultánea es rechazada mientras la primera ocupa el slot, y que un fallo simulado de `restore-clean` envía el slot a `quarantined`.

---

## 4. Pruebas automáticas cubiertas (`tests/camelot-review-acceptance.test.ts`)

1. Las **9 pruebas de aceptación originales** conservadas intactas (parche narrativo final-only, roles Puck/Miniyo.v2/Mariane, PTY Psicodélica, rechazos de origen/replay/campos destino/huella SSH/cuentas admin, aislamiento entre partidas, persistencia de borradores privados y 404 anónimo en `/expedientes` y `/public/expedientes`).
2. **Rechazo de prefijos `assistantanalysis` y `reasoning:`** sin respuesta final identificable.
3. **Integración HTTP real de `POST /api/reinvent-scene-v3`**:
   - Los 3 motores mock devuelven respuestas inválidas (`assistantanalysis`, `reasoning:`, texto libre no estructurado) → HTTP `200`, `ok: true`, `usedLocalFallback: true`, `recreatedWorld` jugable y cero fugas de razonamiento.
   - Los 3 motores mock agotan el tiempo (`timeout`) → HTTP `200`, `ok: true`, `usedLocalFallback: true`, `fallbackReasons` con `timeout` y escena jugable en Guion local.
4. **Integración HTTP real de progresión de Taller (`POST /api/camelot/ssh-grant`)**:
   - Booleanos falsificados desde el navegador (`tallerUnlocked: true, phase2Completed: true`) → HTTP `403`.
   - Progresión verificada en servidor (`acuse_r17` → `validar AUX-R2` → `POST /api/daemons/verify-phase2`) → HTTP `201` con grant válido para `tallerista`.
5. **Integración real de autoridad única de ciclo de vida** (`server.ts` → loopback HMAC → `camelotWsGateway` → `CamelotVmLifecycleAuthority` + driver mock):
   - Verifica el orden estricto `reserve → provision → install-key → active PTY → close → revoke-key (verificando eliminación real en la VM) → restore-clean → available`.
   - Verifica modo fail-closed / `quarantined` si falla la revocación o la restauración (el slot no vuelve a `available` ni acepta nuevas reservas).

---

## 5. Unificación de partida, mundo y VM — Contrato `t42-subroot-v1`

### 5.1 Principio de autoridad única del mundo e identidades separadas
- Una partida individual o equipo posee **un único mundo persistente** (`UnifiedWorldStore` en `src/server/unifiedWorldStore.ts`), identificado por un **`worldId` común** (`team:<teamId>` o `solo:<ownerSessionId>`), separado de la **sesión individual** (`sessionId`) y del **token de pertenencia** individual (`worldToken` firmado con HMAC-SHA256, enviado por `Authorization: Bearer` o `X-T42-World-Token`, nunca almacenado en `localStorage`).
- **Validación obligatoria de pertenencia en `/api/world/*`**:
  - `POST /api/world/accredit` acredita al participante (o une a un compañero de equipo mediante `teamJoinToken`) y emite su `worldToken` individual.
  - Todas las demás rutas (`/api/world/state`, `/api/world/access-mode`, `/api/world/vfs-inspect`, `/api/world/accredit-evidence`, `/api/world/advance-journey`, `/api/world/native-ssh-handoff`) exigen `worldToken` válido que acredite pertenencia a esa partida/equipo (HTTP `403` en caso contrario).
- **Web (`web`) y WebSocket SSH (`ws_ssh`)** comparten el mismo expediente, revisión de jornada y registro común de pruebas acreditadas; **SSH nativo (`native_ssh`) permanece pendiente** (solo ofrece un handoff descriptivo en `POST /api/world/native-ssh-handoff` con `implemented: false`, `nativeSshReady: false`, `handoffOnly: true`, y NO se marca como realizado ni permite acreditar pruebas hasta probarlo contra una VM aislada real).
- **Acreditación verificada por el servidor (nunca por hash suelto ni por texto de consola)**:
  - `GET /api/world/state` devuelve únicamente el resumen público del mundo (`worldId`, `memberSessionIds`, `discoveredPaths`, `accreditedEvidenceIds`, `manifestSummary`) sin filtrar los SHA-256 ni el contenido de los ficheros.
  - La interfaz web está conectada al registro común: al inspeccionar ficheros en `/subroot` (`cat`/`ver`) o cotejar en la Mesa de Cerco, registra primero el descubrimiento en `POST /api/world/vfs-inspect` y envía después la acción real de cotejo (`cotejoAction`: `vfs_cat_cotejo`, `cerco_cotejo` o `vm_read_cotejo`) junto con un fragmento literal observado (`observedExcerpt`) a `POST /api/world/accredit-evidence`.
  - El servidor rechaza cualquier intento de acreditar una prueba solo por presentar un hash (`403 discovery_or_cotejo_required`), por texto impreso en consola (`consoleTextOnly`), por eco mimético (`isMimeticEcho`), por fragmento que no pertenezca al fichero sellado (`400 cotejo_excerpt_mismatch`) o por canal `native_ssh` (`403 native_ssh_not_implemented`), y deduplica estrictamente por `originId`.
- **Evolución por jornadas sin mutar discos en vivo**:
  - `POST /api/world/advance-journey` y `POST /api/reinvent-scene-v3` actualizan el mismo mundo incrementando `journeyRevision`, pero **nunca mutan el disco de una VM en ejecución**: si la VM está activa, el manifiesto nuevo queda diferido en `pendingManifest` (`deferredUntilVmRestart: true`) y solo se promueve tras cerrar, revocar credenciales y restaurar la instancia.

### 5.2 Esquema versionado `t42-subroot-v1` (agnóstico al hipervisor · libvirt hoy, KubeVirt mañana)
- Definido y validado en `src/server/subrootManifest.ts`:
  - `schemaVersion`: `"t42-subroot-v1"`
  - `sessionId`, `teamId?`, `journeyRevision`, `editionNumber`, `expedienteId`, `branch`, `profileId`, `rootPath: "/subroot"`
  - `directories`: rutas relativas válidas bajo `/subroot`
  - `files`: entradas con `relativePath`, `visible`, `evidenceId`, `originId`, `isMimeticEcho`, `contentType: "text/plain"`, `mode: "0444"`, `sha256`, `bytes`, `content`
  - `manifestSha256` (huella canónica global) y `serverSealHmac` (sello HMAC del servidor)
- **Restricciones de seguridad estrictas**:
  - Solo texto ficticio plano (`text/plain`, modo `0444`).
  - Rechazo duro de rutas absolutas, `..`, barras invertidas, enlaces simbólicos, extensiones ejecutables (`.sh`, `.py`, `.elf`, etc.), bytes NUL y cabeceras `#!` (shebang).
  - Límite de tamaño por archivo (16 KiB) y por manifiesto total (256 KiB).

### 5.3 Claves Ed25519 en formato OpenSSH y recibo verificado de `materialize-subroot`
- **Claves efímeras en formato OpenSSH**: `generateEphemeralEd25519Keypair` utiliza `ssh2.utils.generateKeyPairSync('ed25519')` y genera siempre clave privada en formato OpenSSH (`-----BEGIN OPENSSH PRIVATE KEY-----`) y clave pública `ssh-ed25519 ...` (nunca PKCS#8).
- **Subcomando `materialize-subroot` con recibo obligatorio en `stdout`**:
  ```
  /usr/local/libexec/t42-vm-lifecycle-helper materialize-subroot <slotId> <instanceId> <user> <grantId> <manifestSha256>
  ```
- El manifiesto JSON `t42-subroot-v1` validado se envía exclusivamente por `stdin` (sin pasar contenido en argumentos ni variables de entorno).
- El helper debe crear `/subroot` con archivos de solo lectura (`0444`), volver a leer y calcular el SHA-256 real de cada archivo escrito y emitir en `stdout` un recibo JSON verificable:
  ```json
  {
    "ok": true,
    "manifestSha256": "<sha256_del_manifiesto>",
    "writtenFiles": 12,
    "verifiedFiles": 12,
    "filesSha256": {
      "EXPEDIENTE.txt": "<sha256_real_en_vm>"
    }
  }
  ```
- **Comprobación obligatoria en la autoridad y en la pasarela**: ni `CamelotVmLifecycleAuthority` ni `camelotWsGateway` dan por supuesta la materialización. Ambos verifican `verifySubrootMaterializationReceipt(manifest, receipt)` (coincidencia exacta de `manifestSha256`, número de archivos escritos/verificados y cada `SHA-256` archivo por archivo) **antes** de instalar la clave o abrir la PTY. Si el recibo falta, llega vacío o difiere en un solo archivo, el slot pasa a `quarantined` y la conexión se rechaza (`materialization_receipt_unverified`).
- **Orden estricto garantizado**: `reserve → provision → materialize-subroot (recibo verificado) → install-key (OpenSSH Ed25519) → active PTY → close → revoke-key → restore-clean → available`.
- **Exclusión de estado privado**: `data/private-state/` está excluido en `.gitignore` y las pruebas automáticas utilizan directorios temporales aislados (`privateStateDirOverride`) que se limpian al terminar.


