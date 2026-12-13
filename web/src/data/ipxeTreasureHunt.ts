// Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
export interface PasarelaDocument {
  id: 'B17' | 'R17' | 'P22' | 'FICHA_TALLER';
  code: string;
  time: string;
  title: string;
  summary: string;
  content: string;
  /** Si true, solo emerge o se recupera tras volver a mirar el expediente */
  recoveredOnSecondLook?: boolean;
}

export interface AuxRecipeCandidate {
  id: 'aux_r1_debian' | 'aux_r2_alpine' | 'aux_r3_void';
  code: string;
  /** Título neutral que NO delata cuál es la receta ganadora */
  title: string;
  architecture: string;
  distribution: string;
  edition: string;
  bootMode: string;
  ramProfile: string;
  shellLibc: string;
  sshNote: string;
  catalogRevision: string;
  isCorrect: boolean;
  rejectionReason?: string;
}

export interface PlatformResourceLink {
  id: string;
  category: 'plataforma' | 'ipxe' | 'alpine_vm' | 'ssh_cultura';
  title: string;
  url: string;
  isLocalPath?: boolean;
  description: string;
}

export const PASARELA_NOTICES = [
  'Mira dos veces.',
  'Guarda las palabras exactas.',
  'Cada hora fecha algo distinto.',
];

export const PASARELA_DOCUMENTS: Record<PasarelaDocument['id'], PasarelaDocument> = {
  B17: {
    id: 'B17',
    code: 'B17',
    time: '07:36',
    title: 'Borrador B17 · Pie original del expediente',
    summary: 'El pie original empezaba por «Mañana» y contenía el aviso sobre «la de arriba».',
    recoveredOnSecondLook: true,
    content: [
      'EXPEDIENTE AUX/PXE · BORRADOR B17 · 07:36',
      '──────────────────────────────────────────────────────────',
      'Pie de fotografía: «Mañana por la mañana paso a recoger',
      'la caja de placas. Antes de abrir, acuérdate de cerrar la de arriba.»',
      '',
      'Nota al pie del taller (07:36):',
      '  Prueba de cliente limpio completada en VM básica (x86_64,',
      '  arranque netboot en RAM, librería musl + shell ash, sin',
      '  demonios gráficos). Catálogo AUX rev. 2026-12-A.',
      '',
      'Estado: Borrador sustituido posteriormente por P22 (07:42),',
      'recuperado desde el acuse devuelto antes de la sincronización.',
    ].join('\n'),
  },
  R17: {
    id: 'R17',
    code: 'R17',
    time: '07:39',
    title: 'Acuse R17 · Registro de recepción del espejo',
    summary: 'La instalación recibió el campo «pie» del documento B17 a las 07:39.',
    content: [
      'ACUSE AUTOMÁTICO R17 · 07:39',
      '──────────────────────────────────────────────────────────',
      'Origen     : Estación Fedora de Mateo (sync-blog)',
      'Destino    : Espejo Alpine (/subroot)',
      'Documento  : B17 (campo recibido: "pie")',
      'Integridad : SHA256 verificado en recepción',
      '',
      'Nota de precisión verbal (María):',
      '  Un acuse acredita RECEPCIÓN técnica en el espejo.',
      '  No acredita por sí solo que una persona lo haya leído',
      '  ni que la versión recibida coincida con la publicada a las 07:42.',
    ].join('\n'),
  },
  P22: {
    id: 'P22',
    code: 'P22',
    time: '07:42',
    title: 'Publicación P22 · Versión corregida visible tras volver a mirar',
    summary: 'El pie visible empieza por «El lunes» y la salida rápida ya no aparece.',
    content: [
      'PUBLICACIÓN P22 · 07:42 (VERSIÓN VISIBLE ACTUAL)',
      '──────────────────────────────────────────────────────────',
      'Pie de fotografía: «El lunes por la mañana paso a recoger',
      'la caja de placas. Todo cerrado arriba.»',
      '',
      'Observación del sistema:',
      '  Mateo corrigió «Mañana» por «El lunes» a las 07:42.',
      '  Al reescribir la página, desapareció la salida directa',
      '  del menú inicial y la carpeta de pendientes cambió de sitio.',
    ].join('\n'),
  },
  FICHA_TALLER: {
    id: 'FICHA_TALLER',
    code: 'T-02',
    time: '07:36 / 07:41',
    title: 'Ficha de taller · Dos configuraciones superpuestas',
    summary: 'Dos recetas fechadas (una retirada a las 07:41 y otra vigente a las 07:36) para discriminar el cliente VM.',
    content: [
      'FICHA DE TALLER DE MATEO · RECETAS DE CLIENTE VM',
      '──────────────────────────────────────────────────────────',
      'Configuración A (RETIRADA · 07:41 — marcada "no usar en 512 MB"):',
      '  • Distribución : Debian 12 Netboot Minimal (x86_64 · glibc)',
      '  • Motivo retiro: Requiere instalador interactivo largo en disco',
      '                   y glibc difiere del entorno musl/ash del espejo.',
      '',
      'Configuración B (VIGENTE EN PRUEBA B17 · 07:36):',
      '  • Arquitectura : x86_64 · Arranque Netboot puro en RAM',
      '  • Entorno      : musl + BusyBox ash · Edición Virt (~18 MB initrd)',
      '  • Cliente SSH  : openssh-client listo para pasarela puerto 2222',
      '  • Regla de cierre: «Antes de abrir, acuérdate de cerrar la de arriba»',
      '                     (desactivar discos previos y arrancar en red limpia).',
    ].join('\n'),
  },
};

export const AUX_RECIPE_CANDIDATES: AuxRecipeCandidate[] = [
  {
    id: 'aux_r1_debian',
    code: 'AUX-R1',
    title: 'Receta AUX-R1 · Cliente Linux Estándar Netboot (x86_64)',
    architecture: 'x86_64',
    distribution: 'Debian 12 Bookworm',
    edition: 'Netboot Minimal',
    bootMode: 'PXE + instalador en disco',
    ramProfile: '1024 MB RAM recomendados · 4 GB disco',
    shellLibc: 'glibc + bash/dash',
    sshNote: 'Disponible tras completar particionado e instalación base.',
    catalogRevision: 'AUX rev. 2026-11-C (retirada a las 07:41)',
    isCorrect: false,
    rejectionReason:
      'Aunque AUX-R1 es una receta seria y funcional, la Ficha de taller indica que fue retirada a las 07:41 por exigir instalación en disco y usar glibc en lugar de musl/ash como la prueba de B17 (07:36). Revisa B17 y la Ficha T-02.',
  },
  {
    id: 'aux_r2_alpine',
    code: 'AUX-R2',
    title: 'Receta AUX-R2 · Cliente Virt Ligero en Memoria (x86_64)',
    architecture: 'x86_64',
    distribution: 'Alpine Linux 3.20',
    edition: 'Virt Netboot (RAM)',
    bootMode: 'iPXE HTTP netboot (vmlinuz-virt + initramfs-virt)',
    ramProfile: '512 MB RAM · Sin disco obligatorio',
    shellLibc: 'musl + BusyBox ash',
    sshNote: 'apk add --no-cache openssh-client && ssh -p 2222 mateo@10.42.0.10',
    catalogRevision: 'AUX rev. 2026-12-A (vigente en prueba B17 · 07:36)',
    isCorrect: true,
  },
  {
    id: 'aux_r3_void',
    code: 'AUX-R3',
    title: 'Receta AUX-R3 · Imagen Live Alternativa Musl (x86_64)',
    architecture: 'x86_64',
    distribution: 'Void Linux',
    edition: 'Live Base Musl (runit)',
    bootMode: 'ISO Live en memoria (~110 MB)',
    ramProfile: '768 MB RAM · Live squashfs',
    shellLibc: 'musl + dash (runit)',
    sshNote: 'Requiere habilitar servicio y cambiar gestor a xbps.',
    catalogRevision: 'AUX rev. 2026-10-B (sin registro en ficha de Mateo)',
    isCorrect: false,
    rejectionReason:
      'AUX-R3 comparte musl, pero usa runit/dash y no figura en la prueba de las 07:36 (B17) ni coincide con la edición Virt de ~18 MB con BusyBox ash documentada en la Ficha T-02.',
  },
];

export function computeDeterministicResolutionCode(sessionId: string, recipeCode: string): string {
  let hash = 2166136261;
  const input = `${sessionId}::${recipeCode}::B17::R17`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
  return `T42-${recipeCode}-${hex}`;
}

export interface T42IpxeStepOptions {
  step?: string;
  session?: string;
  lookCount?: number;
  d1Token?: string | null;
  d2Ticket?: string | null;
  receta?: string | null;
  lastDaemonNote?: string | null;
}

export function generateInteractiveT42Ipxe(baseUrl: string, opts: T42IpxeStepOptions = {}): string {
  const cleanBase = new URL(baseUrl).origin;
  const step = opts.step || 'inicio';
  const session = opts.session || 'baremetal';
  const lookCount = opts.lookCount ?? 1;
  const d1 = opts.d1Token || 'pendiente';
  const d2 = opts.d2Ticket || 'esperando_handshake';
  const qs = `session=${encodeURIComponent(session)}&d1=${encodeURIComponent(d1)}`;

  if (step === 'mirar2') {
    return `#!ipxe
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# t42.ipxe · Paso interactivo: segunda mirada (07:36 -> 07:42)
# Daemon 1 [aux-pasarela-d]: look_count=${lookCount} · B17 conservado
# Daemon 2 [cronista-espejo-d]: sincronizacion P22 detectada en el espejo
echo
echo [aux-pasarela-d]  07:36 BORRADOR B17: "Manana por la manana paso a recoger la caja de placas. Antes de abrir, acuerdate de cerrar la de arriba."
echo [aux-pasarela-d]  07:42 PUBLICACION P22: "El lunes por la manana... Todo cerrado arriba." (Salida directa oculta)
echo [cronista-espejo-d] Aviso del espejo: el campo "pie" llego a las 07:39 (R17) antes de la correccion de las 07:42.
echo
prompt Pulsa una tecla para continuar la caza del tesoro en t42.ipxe...
chain --autofree --replace ${cleanBase}/t42.ipxe?step=inicio&${qs}
`;
  }

  if (step === 'acuse_r17') {
    return `#!ipxe
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# t42.ipxe · Paso interactivo: acuse R17 (07:39) y Ficha T-02
# Daemon 1 [aux-pasarela-d]: sello emitido (${d1})
echo
echo [aux-pasarela-d]  07:39 ACUSE R17: recibio el campo "pie" de B17 (SHA256 OK).
echo [aux-pasarela-d]  FICHA T-02:
echo                     - Config A (RETIRADA 07:41): Debian 12 Netboot Minimal (glibc · disco)
echo                     - Config B (VIGENTE  07:36): Alpine 3.20 Virt Netboot (x86_64 · musl/ash · 512 MB RAM)
echo [aux-pasarela-d]  Sello de caza emitido para Daemon 2: ${d1}
echo
prompt Pulsa una tecla para elegir la receta AUX y validar con cronista-espejo-d...
chain --autofree --replace ${cleanBase}/t42.ipxe?step=recetas&${qs}
`;
  }

  if (step === 'validar' && opts.receta === 'AUX-R2' && opts.d2Ticket) {
    return `#!ipxe
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# t42.ipxe · HANDSHAKE COMPLETADO ENTRE LOS DOS DAEMONS
# Daemon 1 [aux-pasarela-d]    -> sello=${d1}
# Daemon 2 [cronista-espejo-d] -> ticket=${d2} (ticket de juego)
set alpine_ver 3.20
set alpine_mirror https://dl-cdn.alpinelinux.org/alpine/v\${alpine_ver}/releases/x86_64/netboot
set alpine_repo https://dl-cdn.alpinelinux.org/alpine/v\${alpine_ver}/main
set bootstrap_url ${cleanBase}/scripts/vm-bootstrap-ssh.sh

echo
echo ===========================================================================
echo [HANDSHAKE OK] aux-pasarela-d (${d1}) <-> cronista-espejo-d (${d2})
echo Receta AUX-R2: Alpine Linux \${alpine_ver} Virt (512 MB RAM)
echo El ticket es narrativo. Revisa el script antes de usarlo: \${bootstrap_url}
echo ===========================================================================
echo
menu Ficha T-02 / Receta confirmada
item volver Volver a AUX
item arrancar Arrancar Alpine Virt en esta maquina
choose --default volver destino || exit 0
iseq \${destino} arrancar || exit 0
kernel \${alpine_mirror}/vmlinuz-virt modules=loop,squashfs,sd-mod,usb-storage quiet alpine_repo=\${alpine_repo} modloop=\${alpine_mirror}/modloop-virt ip=dhcp
initrd \${alpine_mirror}/initramfs-virt
boot || chain --autofree --replace ${cleanBase}/t42.ipxe?step=inicio&${qs}
`;
  }

  if (step === 'validar') {
    const reason =
      opts.lastDaemonNote ||
      'cronista-espejo-d rechazo el arranque: revisa el sello de aux-pasarela-d y la receta vigente en T-02.';
    return `#!ipxe
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# t42.ipxe · Respuesta interactiva de cronista-espejo-d (receta=${/^AUX-R[123]$/.test(opts.receta || '') ? opts.receta : 'ninguna'})
echo
echo [cronista-espejo-d] ${reason}
echo
prompt Pulsa una tecla para volver al catalogo AUX en t42.ipxe...
chain --autofree --replace ${cleanBase}/t42.ipxe?step=recetas&${qs}
`;
  }

  if (step === 'recetas') {
    return `#!ipxe
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# t42.ipxe · Catalogo AUX interactivo (Daemon 1 <-> Daemon 2)
menu t42.ipxe — Selecciona receta AUX (Daemon 1: ${d1} | Daemon 2: ${d2})
item --gap -- Cruza B17 (07:36), R17 (07:39) y Ficha T-02 antes de arrancar:
item aux_r1   [1] AUX-R1 · Cliente Linux Estandar Netboot (x86_64 · glibc)
item aux_r2   [2] AUX-R2 · Cliente Virt Ligero en Memoria (x86_64 · musl/ash)
item aux_r3   [3] AUX-R3 · Imagen Live Alternativa Musl (x86_64 · runit)
item inicio   [0] Volver al menu principal de t42.ipxe
choose selected || goto inicio
goto \${selected}

:aux_r1
chain --autofree --replace ${cleanBase}/t42.ipxe?step=validar&receta=AUX-R1&${qs}
:aux_r2
chain --autofree --replace ${cleanBase}/t42.ipxe?step=validar&receta=AUX-R2&${qs}
:aux_r3
chain --autofree --replace ${cleanBase}/t42.ipxe?step=validar&receta=AUX-R3&${qs}
:inicio
chain --autofree --replace ${cleanBase}/t42.ipxe?step=inicio&${qs}
`;
  }

  // Default: step === 'inicio'
  return `#!ipxe
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# ==============================================================================
# t42 / LSDLaberinto · t42.ipxe (Caza del tesoro interactiva con dos daemons)
#   Daemon 1: aux-pasarela-d     (expediente B17/R17/P22 y sellos de Maria)
#   Daemon 2: cronista-espejo-d  (pulso del espejo Alpine y puerta SSH 2222)
# Uso Bare-Metal / QEMU: dhcp && chain ${cleanBase}/t42.ipxe
# ==============================================================================

menu t42.ipxe — Caza del tesoro interactiva (aux-pasarela-d <-> cronista-espejo-d)
item --gap -- Mira dos veces.
item --gap -- Guarda las palabras exactas.
item --gap -- Cada hora fecha algo distinto.
item --gap -- ------------------------------------------------------------------
item --gap -- Estado daemons: D1=${d1} | D2=${d2} | Miradas=${lookCount}
item mirar2     [1] Volver a mirar el expediente (07:36 B17 -> 07:42 P22)
item acuse_r17  [2] Pedir Acuse R17 (07:39) y Ficha T-02 a aux-pasarela-d
item recetas    [3] Validar receta AUX contra cronista-espejo-d y arrancar VM
item shell      [s] Consola iPXE interactiva
item volver     [0] Volver al menu anterior
item reboot     [r] Reiniciar PXE
choose --default mirar2 selected || exit 0
goto \${selected}

:mirar2
chain --autofree --replace ${cleanBase}/t42.ipxe?step=mirar2&${qs}

:acuse_r17
chain --autofree --replace ${cleanBase}/t42.ipxe?step=acuse_r17&${qs}

:recetas
chain --autofree --replace ${cleanBase}/t42.ipxe?step=recetas&${qs}

:shell
shell
chain --autofree --replace ${cleanBase}/t42.ipxe?step=inicio&${qs}

:volver
exit 0
:reboot
reboot
`;
}

export function generateRealIpxeMenu(baseUrl: string): string {
  return generateInteractiveT42Ipxe(baseUrl, { step: 'inicio' });
}

export function generateVmBootstrapScript(
  baseUrl: string,
  options: { sshHost?: string; sshPort?: string | number; sshUser?: string } = {},
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const defaultHost = (options.sshHost || '10.42.0.10').replace(/[^a-zA-Z0-9._-]/g, '') || '10.42.0.10';
  const defaultPort = String(options.sshPort || '2222').replace(/[^0-9]/g, '') || '2222';
  const defaultUser = (options.sshUser || 'angelito').replace(/[^a-zA-Z0-9._-]/g, '') || 'angelito';

  return `#!/bin/sh
# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
# ==============================================================================
# t42 / LSDLaberinto · Pasarela SSH desde VM basica Alpine (Maria)
# Descargado tras handshake en: ${cleanBase}/t42.ipxe
# ==============================================================================
set -eu

SSH_HOST="\${1:-${defaultHost}}"
SSH_PORT="\${2:-${defaultPort}}"
SSH_USER="\${3:-${defaultUser}}"

echo "[t42] Preparando cliente OpenSSH ligero en Alpine Virt..."
if ! command -v ssh >/dev/null 2>&1; then
  apk update >/dev/null
  apk add --no-cache openssh-client >/dev/null
fi

echo "[t42] Conectando con cronista-espejo-d (puerta SSH \${SSH_PORT}) hacia /subroot..."
echo "  Destino: \${SSH_USER}@\${SSH_HOST} (puerto \${SSH_PORT})"
exec ssh -p "\${SSH_PORT}" -o StrictHostKeyChecking=accept-new "\${SSH_USER}@\${SSH_HOST}"
`;
}

export const PLATFORM_RESOURCE_LINKS: PlatformResourceLink[] = [
  {
    id: 'local_t42_ipxe',
    category: 'plataforma',
    title: 'Endpoint vivo /t42.ipxe (Caza del tesoro interactiva con dos daemons)',
    url: '/t42.ipxe',
    isLocalPath: true,
    description: 'Script #!ipxe dinámico servido por aux-pasarela-d y cronista-espejo-d para Bare-Metal, QEMU o VirtualBox.',
  },
  {
    id: 'local_daemons_status',
    category: 'plataforma',
    title: 'Estado JSON de los dos daemons (/api/daemons/status)',
    url: '/api/daemons/status',
    isLocalPath: true,
    description: 'Inspección directa en vivo de aux-pasarela-d (Daemon 1) y cronista-espejo-d (Daemon 2).',
  },
  {
    id: 'local_bootstrap_sh',
    category: 'plataforma',
    title: 'Script post-arranque SSH (/scripts/vm-bootstrap-ssh.sh)',
    url: '/scripts/vm-bootstrap-ssh.sh',
    isLocalPath: true,
    description: 'Instala openssh-client en Alpine Virt y abre la pasarela SSH hacia /subroot.',
  },
  {
    id: 'ipxe_choose',
    category: 'ipxe',
    title: 'Menús y selección en iPXE (choose / chain)',
    url: 'https://ipxe.org/cmd/choose',
    description: 'Documentación oficial de comandos iPXE usados en la caza del tesoro de María.',
  },
  {
    id: 'ipxe_iso',
    category: 'ipxe',
    title: 'Descargar ipxe.iso oficial (arranque de red para VM básica)',
    url: 'https://boot.ipxe.org/ipxe.iso',
    description: 'Imagen ISO ligera (~1 MB) para arrancar VirtualBox o QEMU directamente en iPXE.',
  },
  {
    id: 'alpine_netboot_repo',
    category: 'alpine_vm',
    title: 'Repositorio oficial Alpine 3.20 Netboot (vmlinuz-virt + initramfs-virt)',
    url: 'https://dl-cdn.alpinelinux.org/alpine/v3.20/releases/x86_64/netboot/',
    description: 'Núcleo e initramfs de la receta AUX-R2 verificada en la ficha de taller.',
  },
  {
    id: 'docker_resources',
    category: 'alpine_vm',
    title: 'Contenedores aislados y límites de recursos (Docker · VPS)',
    url: 'https://docs.docker.com/engine/containers/resource_constraints/',
    description: 'Referencia de aislamiento por equipo para servir partidas simultáneas en el VPS.',
  },
  {
    id: 'bash_completion',
    category: 'ssh_cultura',
    title: 'Autocompletado de comandos y rutas con [Tab] (GNU Manual)',
    url: 'https://www.gnu.org/software/bash/manual/html_node/Commands-For-Completion.html',
    description: 'Base técnica del recorrido por frases-directorio y alias en la Fase II.',
  },
  {
    id: 'alawise_tao_prog',
    category: 'ssh_cultura',
    title: 'The Tao of Programming en AlaWise (lectura del Capítulo de las Guardias)',
    url: 'https://www.alawise.es/el-camino-del-wise/the-tao-of-programming/',
    description: 'Obra de referencia vinculada a la parábola «El hombre que nunca faltó a una guardia».',
  },
];
