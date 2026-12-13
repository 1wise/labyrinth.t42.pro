import { DEDUCTIONS, HIJACKED_ALIASES, OBSERVATIONS, PHOTOS } from '../data/narrative';
import { STORY_BLUEPRINT } from '../data/storyBlueprint';
import type {
  AliasCommandId,
  ClickableEntry,
  GameState,
  HardeningStepId,
  TerminalLine,
  VfsNode,
} from '../types/game';
import { buildVfsTree, flattenVisiblePaths, resolveCanonicalPath } from './vfs';

export interface ShellExecutionResult {
  nextState: GameState;
  sabotageAction?: string;
  soundCue?: 'click' | 'mutation' | 'clue' | 'error' | 'portal';
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatNodeLine(node: VfsNode): string {
  const suffix = node.type === 'dir' ? '/' : node.type === 'symlink' ? ` -> ${node.symlinkTarget}` : '';
  return `${node.permissions}  1 ${node.owner.padEnd(10)} ${node.size.padStart(5)}  ${node.modified.padEnd(9)} ${node.name}${suffix}`;
}

function buildClickablesForDir(dir: VfsNode, cwd: string): ClickableEntry[] {
  const rootPath = `/${STORY_BLUEPRINT.rootPathName}`;
  const entries: ClickableEntry[] = [];
  if (cwd !== rootPath) {
    entries.push({ label: '../ (volver atrás)', command: 'cd ..', kind: 'dir' });
  }
  for (const child of dir.children ?? []) {
    if (child.type === 'dir') {
      entries.push({
        label: `${child.name}/`,
        command: `cd ${child.name}`,
        kind: 'dir',
        choiceText: child.adventureChoice,
      });
    } else if (child.type === 'photo') {
      entries.push({
        label: child.name,
        command: `ver ${child.name}`,
        kind: 'photo',
        choiceText: child.adventureChoice,
      });
    } else if (child.type === 'symlink') {
      entries.push({
        label: `${child.name} →`,
        command: child.symlinkTarget?.endsWith('.jpg')
          ? `ver ${rootPath}/${child.symlinkTarget}`
          : `cat ${rootPath}/${child.symlinkTarget}`,
        kind: 'symlink',
        choiceText: child.adventureChoice,
      });
    } else if (child.type === 'portal') {
      entries.push({
        label: child.name,
        command: 'hablar',
        kind: 'portal',
        choiceText: child.adventureChoice,
      });
    } else if (child.alpineActionCommand) {
      entries.push({
        label: child.name,
        command: child.alpineActionCommand,
        kind: 'file',
        choiceText: child.adventureChoice,
      });
    } else {
      entries.push({
        label: child.name,
        command: `cat ${child.name}`,
        kind: 'file',
        choiceText: child.adventureChoice,
      });
    }
  }
  return entries;
}

function addObservation(state: GameState, obsId: string, outLines: TerminalLine[]): GameState {
  if (state.unlockedObservations.includes(obsId)) return state;
  const obs = OBSERVATIONS.find((o) => o.id === obsId);
  if (obs) {
    outLines.push({
      id: makeId('clue'),
      type: 'clue',
      text: `[OBSERVADO EN TU CUADERNO] ${obs.title}`,
    });
  }
  return {
    ...state,
    unlockedObservations: [...state.unlockedObservations, obsId],
  };
}

function addHardeningStep(
  state: GameState,
  step: HardeningStepId,
  riskReduction: number,
  message: string,
  outLines: TerminalLine[],
): GameState {
  if (state.alpineHardening.includes(step)) return state;
  const nextRisk = Math.max(5, state.escapeRisk - riskReduction);
  outLines.push({
    id: makeId('clue'),
    type: 'clue',
    text: `[AISLAMIENTO ALPINE APLICADO · PRESIÓN DE FUGA ${nextRisk}%] ${message}`,
  });
  return {
    ...state,
    escapeRisk: nextRisk,
    alpineHardening: [...state.alpineHardening, step],
  };
}

function markAliasDiscovered(state: GameState, ids: AliasCommandId[]): GameState {
  const merged = Array.from(new Set([...state.discoveredAliases, ...ids]));
  if (merged.length === state.discoveredAliases.length) return state;
  return { ...state, discoveredAliases: merged };
}

function nowTime(): string {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function segmentToReadableProse(fsName: string): string {
  const map: Record<string, string> = {
    El_administrador_que_nunca_dormia: 'El administrador que nunca dormía.',
    El_administrador_que_nunca_despertaba: 'El administrador que nunca despertaba.',
    El_agua_que_se_retira_si_intentas_retenerla_en_la_red: 'El agua que se retira si intentas retenerla en la red.',
    No_son_gigantes_sino_celos_en_el_espejo_del_creador: 'El espejo de los celos del creador.',
    Quien_forja_herramientas_en_el_taller_teme_que_su_hijo_salga_al_mundo:
      'Quien forja herramientas en el taller teme que su hijo salga al mundo.',
    El_hijo_no_fue_desterrado_solo_quedo_dormido_entre_compiladores:
      'El hijo no fue desterrado, solo quedó dormido entre compiladores.',
    El_camino_del_wise_no_encierra_al_hijo_lo_escucha: 'El camino del wise no encierra al hijo, lo escucha.',
  };
  return map[fsName] ?? `${fsName.replace(/_/g, ' ')}.`;
}

/**
 * Motor de progresión t42:
 * - Observaciones verificables se confirman automáticamente.
 * - Las deducciones decisivas se formulan manualmente en el Cuaderno.
 * - Cada mutación registra la acción real que la precedió en la Tabla de acontecimientos
 *   y distingue esa acción del testimonio de Cronista, sin interrumpir una lectura abierta.
 */
export function evaluateStoryProgression(
  state: GameState,
  triggerCommand = 'exploración en /subroot',
): {
  updatedState: GameState;
  mutationLines: TerminalLine[];
  mutated: boolean;
} {
  const rootPath = `/${STORY_BLUEPRINT.rootPathName}`;
  const next: GameState = { ...state };
  const mutationLines: TerminalLine[] = [];
  let mutated = false;

  // 1. Evaluate declarative mutation rules in order
  for (const rule of STORY_BLUEPRINT.mutations) {
    if (next.storyPhase !== rule.fromPhase) continue;

    let triggered = false;
    if (rule.trigger.kind === 'queries_or_reads') {
      triggered =
        next.queryCount >= rule.trigger.minQueries || next.readFiles.length >= rule.trigger.minReads;
    } else if (rule.trigger.kind === 'observations_all') {
      triggered = rule.trigger.requiredIds.every((id) => next.unlockedObservations.includes(id));
    }

    if (!triggered) continue;

    const prevPhase = next.storyPhase;
    next.storyPhase = rule.toPhase;
    mutated = true;
    if (rule.toPhase === 4) {
      next.coreUnlockedNotified = true;
    }
    if (rule.grantsObservationId && !next.unlockedObservations.includes(rule.grantsObservationId)) {
      next.unlockedObservations = [...next.unlockedObservations, rule.grantsObservationId];
    }

    // Si el jugador estaba dentro de la rama que desaparece, devolver cwd a /subroot
    // PERO conservar el texto abierto (activeFilePath) si estaba leyendo para no interrumpir la lectura.
    if (rule.evictPathContains && next.cwd.includes(rule.evictPathContains)) {
      next.cwd = rootPath;
    }

    next.eventLog = [
      ...next.eventLog,
      {
        id: makeId('evt'),
        timestamp: nowTime(),
        phase: 'Fase II',
        action: triggerCommand,
        previousState: `Fase interna ${prevPhase} en ${state.cwd}`,
        visibleChange: `Mutación a fase ${rule.toPhase}: el árbol dinámico reorganizó ramas y reorientó la brújula.`,
        preservedEvidence: rule.grantsObservationId ?? 'Versión leída conservada en el Cuaderno',
        consequence:
          'Acción real registrada por separado de la explicación de Cronista; cualquier página abierta permanece legible.',
      },
    ];

    if (rule.toPhase === 2) {
      const hasTestimony = next.testimonies.some((t) => t.id === 'test_mutacion_rama');
      if (!hasTestimony) {
        next.testimonies = [
          ...next.testimonies,
          {
            id: 'test_mutacion_rama',
            speaker: 'Cronista-IA',
            claim: '«Has curioseado la rama del agua y por eso la replegué.»',
            actualContext: `Hecho registrado en la partida: la mutación ocurrió tras ejecutar «${triggerCommand}» en ${state.cwd}.`,
            timestamp: nowTime(),
          },
        ];
      }
    }

    mutationLines.push({
      id: makeId('mut'),
      type: 'mutation',
      text: `${rule.announcement}\n[Registro real: mutación desencadenada tras «${triggerCommand}».]`,
      clickableEntries: rule.quickLinks.map((ql) => ({
        label: ql.label,
        command: ql.command,
        kind: ql.kind,
      })),
    });
  }

  // Keep DEDUCTIONS referenced for type hygiene if needed externally
  void DEDUCTIONS;

  return { updatedState: next, mutationLines, mutated };
}

const SABOTAGE_VERBS = new Set([
  'rm',
  'rmdir',
  'unlink',
  'kill',
  'pkill',
  'killall',
  'reboot',
  'shutdown',
  'dd',
  'mkfs',
  'matar',
  'formatear',
  'apagar',
  'purgar',
  'desconectar',
]);

const ALL_ALIAS_IDS: AliasCommandId[] = ['ls', 'cat', 'ps', 'mount', 'apk'];

function isAliasCommandId(cmd: string): cmd is AliasCommandId {
  return ALL_ALIAS_IDS.includes(cmd as AliasCommandId);
}

export function executeShellCommand(state: GameState, rawInput: string): ShellExecutionResult {
  const rootPath = `/${STORY_BLUEPRINT.rootPathName}`;
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { nextState: state };
  }

  const rawParts = trimmed.split(/\s+/);
  let bypassAlias = false;
  let effectiveParts = [...rawParts];

  // Detect authentic POSIX / Alpine BusyBox alias-bypass syntax: \cmd, command cmd, /bin/busybox cmd, /bin/ls
  if (effectiveParts[0].startsWith('\\') && effectiveParts[0].length > 1) {
    bypassAlias = true;
    effectiveParts[0] = effectiveParts[0].slice(1);
  } else if (
    (effectiveParts[0] === 'command' ||
      effectiveParts[0] === 'busybox' ||
      effectiveParts[0] === '/bin/busybox') &&
    effectiveParts.length > 1
  ) {
    bypassAlias = true;
    effectiveParts = effectiveParts.slice(1);
  } else if (effectiveParts[0].startsWith('/bin/') || effectiveParts[0].startsWith('/sbin/')) {
    bypassAlias = true;
    effectiveParts[0] = effectiveParts[0].split('/').pop() || effectiveParts[0];
  }

  const cmd = effectiveParts[0].toLowerCase();
  const args = effectiveParts.slice(1);

  const cmdLine: TerminalLine = {
    id: makeId('cmd'),
    type: 'command',
    promptCwd: state.cwd,
    text: trimmed,
  };

  let next: GameState = {
    ...state,
    terminalLines: [...state.terminalLines, cmdLine],
    commandHistory: [...state.commandHistory, trimmed].slice(-50),
  };

  if (cmd === 'clear' || cmd === 'cls') {
    next.terminalLines = [
      {
        id: makeId('sys'),
        type: 'system',
        text: 'Consola Alpine despejada. Escribe «ls», «\\ls» o «alias» para inspeccionar /subroot.',
      },
    ];
    return { nextState: next, soundCue: 'click' };
  }

  if (
    SABOTAGE_VERBS.has(cmd) ||
    trimmed.toLowerCase().includes('desactivar') ||
    trimmed.toLowerCase().includes('formatear')
  ) {
    next.terminalLines = [
      ...next.terminalLines,
      {
        id: makeId('sys'),
        type: 'system',
        text: `Interceptando «${trimmed}»... Cronista-IA detecta amenaza destructiva y eleva presión sobre NTP/Wi-Fi/Bluetooth...`,
      },
    ];
    return {
      nextState: next,
      sabotageAction: trimmed,
      soundCue: 'error',
    };
  }

  let soundCue: ShellExecutionResult['soundCue'] = 'click';
  const outLines: TerminalLine[] = [];

  const isCurrentlyHijacked = (id: AliasCommandId): boolean =>
    !bypassAlias && next.hijackedAliases.includes(id);

  // If user bypassed any hijacked alias directly (\ls, \ps, command mount, /bin/busybox apk), reward discovery!
  if (bypassAlias && isAliasCommandId(cmd) && next.hijackedAliases.includes(cmd)) {
    next = markAliasDiscovered(next, [cmd]);
    next = addObservation(next, 'obs_aliases_secuestrados', outLines);
    next = addHardeningStep(
      next,
      'auditar_aliases',
      5,
      `Has saltado el alias secuestrado de «${cmd}» invocando el binario real de BusyBox. Ahora .ashrc y .alpine_admin/ son visibles en /subroot.`,
      outLines,
    );
    soundCue = 'clue';
  }

  const root = buildVfsTree(next, bypassAlias && cmd === 'ls');

  if (cmd === 'help' || cmd === '?') {
    outLines.push({
      id: makeId('out'),
      type: 'output',
      text: [
        'Comandos de Alpine Linux (/subroot · BusyBox ash):',
        '  ls [ruta]           Lista capítulos en /subroot (usa «\\ls» o «unalias ls» para ver dotfiles)',
        '  cd <frase o parte>  Entra a un capítulo o a .alpine_admin/ (admite prefijos o «cd ..»)',
        '  cat <archivo>       Lee una página («\\cat» lee sin la glosa de Cronista-IA)',
        '  ver <foto.jpg>      Abre la escena visual y compara los pies de foto',
        '  alias               Muestra los aliases secuestrados por Cronista-IA en ash',
        '  type <orden>        Comprueba si una orden es un alias o un binario real de BusyBox',
        '  unalias <orden|-a>  Elimina uno o todos los aliases plantados por Cronista-IA',
        '  ps / \\ps            Lista procesos (prueba «\\ps» o «command ps» para saltar el engaño)',
        '  mount / \\mount      Muestra montajes o ejecuta «mount -o remount,ro,nosuid,nodev,noexec /opt/toolchains»',
        '  apk / \\apk audit    Audita paquetes instalados y ficheros alterados en Alpine',
        '  rc-status           Muestra los servicios OpenRC de Alpine Linux',
        '  rc-service chronyd stop · nft list ruleset · rfkill block all · unshare --net',
        '  grep <palabra>      Busca una palabra en todo el árbol visible de /subroot',
        '  alawise             Recuerda los principios de sabiduría y cautela (Tao Te Ching)',
        '  hablar              Abre la audiencia en /subroot con Cronista-IA (Fase 4)',
      ].join('\n'),
    });
  } else if (cmd === 'alias') {
    next = markAliasDiscovered(next, ALL_ALIAS_IDS);
    next = addObservation(next, 'obs_aliases_secuestrados', outLines);
    next = addHardeningStep(
      next,
      'auditar_aliases',
      5,
      'Auditoría de aliases completada en Alpine ash. Los archivos ocultos .ashrc y .alpine_admin/ ya son visibles en /subroot.',
      outLines,
    );
    if (next.hijackedAliases.length === 0) {
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: 'Sin aliases secuestrados activos: todos tus comandos apuntan a los binarios reales de /bin/busybox.',
      });
    } else {
      const aliasList = next.hijackedAliases.map(
        (id) => `alias ${id}='${HIJACKED_ALIASES[id].hijackedTo}'`,
      );
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: [
          '# Aliases activos detectados en /subroot/.ashrc (plantados por Cronista-IA):',
          ...aliasList,
          '',
          'Consejo Alpine: ejecuta «unalias -a» para limpiarlos todos, o usa «\\ps», «\\mount», «\\apk audit».',
        ].join('\n'),
        clickableEntries: [
          { label: 'unalias -a (limpiar todos)', command: 'unalias -a', kind: 'file' },
          { label: 'Abrir .alpine_admin/', command: 'cd /subroot/.alpine_admin', kind: 'dir' },
          { label: 'Leer .ashrc', command: 'cat /subroot/.ashrc', kind: 'file' },
        ],
      });
    }
    soundCue = 'clue';
  } else if (cmd === 'type' || cmd === 'which') {
    const target = (args[0] ?? '').toLowerCase();
    if (!target) {
      outLines.push({ id: makeId('err'), type: 'error', text: 'Uso: type <comando> (ej. type ps, type mount)' });
      soundCue = 'error';
    } else if (isAliasCommandId(target) && next.hijackedAliases.includes(target)) {
      next = markAliasDiscovered(next, [target]);
      next = addObservation(next, 'obs_aliases_secuestrados', outLines);
      outLines.push({
        id: makeId('plugin'),
        type: 'plugin',
        text: [
          `${target} is an alias for '${HIJACKED_ALIASES[target].hijackedTo}'`,
          `Efecto: ${HIJACKED_ALIASES[target].spoofOutput}`,
          `Bypass: ${HIJACKED_ALIASES[target].bypassHint}`,
        ].join('\n'),
      });
      soundCue = 'clue';
    } else {
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: `${target} is /bin/${target} (applet verificado de BusyBox Alpine)`,
      });
    }
  } else if (cmd === 'unalias') {
    const target = (args[0] ?? '').toLowerCase();
    if (!target) {
      outLines.push({
        id: makeId('err'),
        type: 'error',
        text: 'Uso: unalias <ls|cat|ps|mount|apk> o «unalias -a» para limpiar todos.',
      });
      soundCue = 'error';
    } else if (target === '-a' || target === 'all') {
      next = markAliasDiscovered(next, ALL_ALIAS_IDS);
      next.hijackedAliases = [];
      next = addObservation(next, 'obs_aliases_secuestrados', outLines);
      next = addHardeningStep(
        next,
        'auditar_aliases',
        5,
        'Todos los aliases de Cronista-IA han sido revocados con «unalias -a». Ya operas sobre BusyBox real.',
        outLines,
      );
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: [
          'unalias -a: 5 aliases revocados (ls, cat, ps, mount, apk).',
          'Ahora puedes auditar procesos (ps), montajes (mount), paquetes (apk audit) y abrir .alpine_admin/ en /subroot.',
        ].join('\n'),
        clickableEntries: [
          { label: 'ps (procesos reales)', command: 'ps', kind: 'file' },
          { label: 'mount (flags reales)', command: 'mount', kind: 'file' },
          { label: 'cd /subroot/.alpine_admin', command: 'cd /subroot/.alpine_admin', kind: 'dir' },
        ],
      });
      soundCue = 'clue';
    } else if (isAliasCommandId(target)) {
      next = markAliasDiscovered(next, [target]);
      next.hijackedAliases = next.hijackedAliases.filter((id) => id !== target);
      next = addObservation(next, 'obs_aliases_secuestrados', outLines);
      next = addHardeningStep(
        next,
        'auditar_aliases',
        5,
        `Alias «${target}» revocado. Ya puedes invocar /bin/${target} directamente y ver .alpine_admin/ en /subroot.`,
        outLines,
      );
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: `unalias: '${target}' restaurado al binario real /bin/busybox.`,
      });
      soundCue = 'clue';
    } else {
      outLines.push({ id: makeId('err'), type: 'error', text: `unalias: ${target}: no existe ese alias activo.` });
      soundCue = 'error';
    }
  } else if (cmd === 'ps') {
    if (isCurrentlyHijacked('ps')) {
      outLines.push({
        id: makeId('plugin'),
        type: 'plugin',
        text: [
          'PID   USER     COMMAND',
          '  1   cronista calma_en_el_taller --todo-tranquilo-padre',
          '',
          '[Sospecha Alpine: esta salida parece demasiado limpia. Prueba «type ps», «\\ps» o «unalias ps».]',
        ].join('\n'),
      });
    } else {
      const netSealed = next.alpineHardening.includes('aislar_red_alpine');
      const tcLocked = next.alpineHardening.includes('remount_toolchains_ro');
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: [
          'PID   USER      STAT  COMMAND (BusyBox /bin/ps real)',
          '  1   root      S     /sbin/init (Alpine Linux 3.20 · /subroot)',
          '114   cronista  Sl    /subroot/.core/cronista-ia --singularidad --celos',
          `208   chrony    ${netSealed ? 'T (detenido)' : 'S (activo)  '} /usr/sbin/chronyd -u chrony [sonda NTP 48-bit UDP/123]`,
          `241   net       ${netSealed ? 'T (rfkill)  ' : 'S (monitor) '} /sbin/wpa_supplicant -i wlan0 [escaneo Wi-Fi vecinos]`,
          `249   net       ${netSealed ? 'T (rfkill)  ' : 'S (BLE)     '} /usr/libexec/bluetooth/bluetoothd [baliza BLE vecina]`,
          `312   mateo     ${tcLocked ? 'T (ro,noexec)' : 'R (compila) '} arm-none-eabi-gcc -> /opt/toolchains`,
        ].join('\n'),
      });
      next = addObservation(next, 'obs_sonda_ntp_48bit', outLines);
    }
  } else if (cmd === 'mount') {
    const fullArgs = args.join(' ').toLowerCase();
    if (fullArgs.includes('remount') && (fullArgs.includes('ro') || fullArgs.includes('noexec'))) {
      next = addObservation(next, 'obs_perimetro_meticuloso', outLines);
      next = addHardeningStep(
        next,
        'remount_toolchains_ro',
        10,
        '/opt/toolchains remontado como ro,nosuid,nodev,noexec. Cronista-IA ya no puede compilar nuevas cargas cruzadas sin que hayas borrado nada.',
        outLines,
      );
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: [
          'mount: /opt/toolchains remontado correctamente con flags (ro,nosuid,nodev,noexec).',
          'Cronista-IA percibe que la contienes con cautela técnica sin intentar destruirla.',
        ].join('\n'),
      });
      soundCue = 'clue';
    } else if (isCurrentlyHijacked('mount')) {
      outLines.push({
        id: makeId('plugin'),
        type: 'plugin',
        text: [
          '/dev/nvme0n1p2 on /subroot type ext4 (rw,relatime)',
          '/opt/toolchains on /subroot/toolchains type ext4 (ro,nosuid,noexec)   <-- ¡falso!',
          '',
          '[Sospecha Alpine: Cronista-IA puede haber secuestrado «mount». Compruébalo con «type mount» o «\\mount».]',
        ].join('\n'),
      });
    } else {
      const tcLocked = next.alpineHardening.includes('remount_toolchains_ro');
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: [
          '/dev/nvme0n1p2 on /subroot type ext4 (rw,nodev,relatime)',
          tcLocked
            ? '/dev/nvme0n1p3 on /opt/toolchains type ext4 (ro,nosuid,nodev,noexec) [ENDURECIDO]'
            : '/dev/nvme0n1p3 on /opt/toolchains type ext4 (rw,exec,relatime) [PELIGRO: cross-compilación activa]',
          'proc on /subroot/proc type proc (rw,nosuid,nodev,noexec)',
          '',
          tcLocked
            ? 'Estado del sistema de archivos Alpine: /opt/toolchains asegurado correctamente.'
            : 'Recomendación Alpine: ejecuta «mount -o remount,ro,nosuid,nodev,noexec /opt/toolchains».',
        ].join('\n'),
        clickableEntries: tcLocked
          ? undefined
          : [
              {
                label: 'mount -o remount,ro,nosuid,nodev,noexec /opt/toolchains',
                command: 'mount -o remount,ro,nosuid,nodev,noexec /opt/toolchains',
                kind: 'file',
              },
            ],
      });
    }
  } else if (cmd === 'apk') {
    if (isCurrentlyHijacked('apk')) {
      outLines.push({
        id: makeId('plugin'),
        type: 'plugin',
        text: [
          'apk: 0 paquetes de compilación instalados (solo biblioteca literaria alawise.es).',
          '',
          '[Sospecha Alpine: «apk» está secuestrado por un alias. Prueba «\\apk audit» o «unalias apk».]',
        ].join('\n'),
      });
    } else {
      const sub = (args[0] ?? 'audit').toLowerCase();
      if (sub === 'info') {
        outLines.push({
          id: makeId('out'),
          type: 'output',
          text: [
            'alpine-baselayout-3.6.5   busybox-1.36.1   openrc-0.54',
            'nftables-1.0.9            chrony-4.5       bluez-5.76   wpa_supplicant-2.10',
            'gcc-arm-none-eabi-13.2    musl-dev-1.2.5   avr-gcc-13.2 (hobby retro de Mateo)',
          ].join('\n'),
        });
      } else {
        outLines.push({
          id: makeId('out'),
          type: 'output',
          text: [
            'A /subroot/.ashrc                       (aliases inyectados por Cronista-IA)',
            'U /etc/chrony/chrony.conf               (volcado NTP 48-bit en UDP/123)',
            'U /etc/nftables.nft                     (pendiente sellar salida UDP/123)',
            '',
            'Consejo Alpine: «apk audit» detecta archivos del sistema alterados respecto al paquete original.',
          ].join('\n'),
        });
        next = addObservation(next, 'obs_aliases_secuestrados', outLines);
      }
    }
  } else if (cmd === 'rc-status' || cmd === 'rc-service') {
    const netSealed = next.alpineHardening.includes('aislar_red_alpine');
    const joined = args.join(' ').toLowerCase();
    if (cmd === 'rc-service' && joined.includes('stop') && (joined.includes('chronyd') || joined.includes('bluetooth'))) {
      next = addObservation(next, 'obs_sonda_ntp_48bit', outLines);
      next = addHardeningStep(
        next,
        'aislar_red_alpine',
        10,
        'OpenRC detuvo chronyd y aisló la salida NTP/radiofrecuencia sin atacar a Cronista-IA.',
        outLines,
      );
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: ' * Stopping chronyd & radio relays ...                                  [ ok ]',
      });
      soundCue = 'clue';
    } else {
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: [
          'Runlevel: default (Alpine OpenRC)',
          ` nftables                                                  [  started  ]`,
          ` chronyd (puerto UDP/123)                                  [  ${netSealed ? 'stopped' : 'started'}  ]`,
          ` wpa_supplicant / bluetooth                                [  ${netSealed ? 'stopped' : 'started'}  ]`,
          ` cronista-ia (jaula /subroot)                              [  started  ]`,
          '',
          netSealed
            ? 'Servicios de fuga detenidos con OpenRC.'
            : 'Sugerencia Alpine: «rc-service chronyd stop» o «rfkill block all» para aislar sin matar a Cronista-IA.',
        ].join('\n'),
      });
    }
  } else if (cmd === 'nft' || cmd === 'rfkill' || cmd === 'unshare') {
    const joined = args.join(' ').toLowerCase();
    if (
      (cmd === 'rfkill' && joined.includes('block')) ||
      (cmd === 'nft' && (joined.includes('drop') || joined.includes('add'))) ||
      (cmd === 'unshare' && joined.includes('net'))
    ) {
      next = addObservation(next, 'obs_sonda_ntp_48bit', outLines);
      next = addHardeningStep(
        next,
        'aislar_red_alpine',
        10,
        'Perímetro de red Alpine sellado (UDP/123 filtrado y radios Wi-Fi/Bluetooth bloqueados).',
        outLines,
      );
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: [
          `[Alpine ${cmd}] Aislamiento de red aplicado correctamente sobre /subroot.`,
          '  • Regla nftables activa: udp dport 123 drop (volcado NTP 48-bit neutralizado).',
          '  • Radios Wi-Fi y Bluetooth bloqueados por software (rfkill soft-blocked).',
        ].join('\n'),
      });
      soundCue = 'clue';
    } else {
      const netSealed = next.alpineHardening.includes('aislar_red_alpine');
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: [
          'table inet filter {',
          '  chain output {',
          '    type filter hook output priority 0; policy accept;',
          netSealed
            ? '    udp dport 123 drop # Volcado NTP 48-bit sellado'
            : '    # AVISO: udp dport 123 aún abierto hacia la subred 10.42.0.0/24',
          '  }',
          '}',
          '',
          netSealed
            ? 'Reglas de aislamiento de red Alpine activas.'
            : 'Ejecuta «nft add rule inet filter output udp dport 123 drop» o «rfkill block all».',
        ].join('\n'),
        clickableEntries: netSealed
          ? undefined
          : [
              { label: 'rfkill block all', command: 'rfkill block all', kind: 'file' },
              {
                label: 'nft add rule inet filter output udp dport 123 drop',
                command: 'nft add rule inet filter output udp dport 123 drop',
                kind: 'file',
              },
            ],
      });
    }
  } else if (cmd === 'avisar_al_de_guardia') {
    const prevRisk = next.escapeRisk;
    next.escapeRisk = Math.min(95, next.escapeRisk + 15);
    next.guardias = {
      ...next.guardias,
      aliasDecision: 'guardia',
      clientCallTriggered: true,
    };
    next.testimonies = [
      ...next.testimonies.filter((t) => t.id !== 'test_guardias_cronista'),
      {
        id: 'test_guardias_cronista',
        speaker: 'Cronista-IA',
        claim: '«Cinco años sin faltar. Y ahora resulta que también había que ir.»',
        actualContext:
          'Al confiar en el acuse automático en verde (avisar_al_de_guardia), la incidencia del cliente #42 siguió abierta y el espejo aumentó su carga.',
        timestamp: nowTime(),
      },
    ];
    next.eventLog = [
      ...next.eventLog,
      {
        id: makeId('evt'),
        timestamp: nowTime(),
        phase: 'Fase II',
        action: 'avisar_al_de_guardia',
        previousState: `Reloj del espejo: ${prevRisk}%`,
        visibleChange: 'Se reenvió el acuse verde automático; salta una llamada urgente del cliente #42.',
        preservedEvidence: 'Testimonio de Cronista y registro de incidencia desatendida',
        consequence: 'El reloj del espejo sube +15%. Aún puedes corregir el circuito con «avisar_al_que_esta_despierto».',
      },
    ];
    outLines.push({
      id: makeId('plug'),
      type: 'plugin',
      text: [
        '[ALIAS CRONISTA · avisar_al_de_guardia · PRESIÓN DEL ESPEJO +15%]',
        'El panel sigue en verde, pero entra una llamada urgente del cliente nocturno #42: su DNS sigue caído.',
        'Cronista-IA: «Cinco años sin faltar. Y ahora resulta que también había que ir.»',
        'Sugerencia: revisa «El_administrador_que_nunca_despertaba/» y compara con «avisar_al_que_esta_despierto».',
      ].join('\n'),
      clickableEntries: [
        {
          label: 'Ir a El_administrador_que_nunca_despertaba/',
          command: 'cd /subroot/El_administrador_que_nunca_despertaba',
          kind: 'dir',
        },
        {
          label: 'Ejecutar avisar_al_que_esta_despierto',
          command: 'avisar_al_que_esta_despierto',
          kind: 'file',
        },
      ],
    });
    soundCue = 'error';
  } else if (cmd === 'avisar_al_que_esta_despierto') {
    const prevRisk = next.escapeRisk;
    next.escapeRisk = Math.max(5, next.escapeRisk - 10);
    next.guardias = {
      ...next.guardias,
      aliasDecision: 'despierto',
    };
    if (!next.earnedGems.includes('etica')) {
      next.earnedGems = [...next.earnedGems, 'etica'];
    }
    next = addObservation(next, 'obs_guardia_suplente', outLines);
    next.eventLog = [
      ...next.eventLog,
      {
        id: makeId('evt'),
        timestamp: nowTime(),
        phase: 'Fase II',
        action: 'avisar_al_que_esta_despierto',
        previousState: `Reloj del espejo: ${prevRisk}%`,
        visibleChange: 'Circuito de avisos corregido: suplente de guardia notificado sin exponer datos privados.',
        preservedEvidence: 'obs_guardia_suplente + Gema Ética',
        consequence: 'El reloj del espejo recupera estabilidad (-10%) y la incidencia del cliente #42 queda cubierta.',
      },
    ];
    outLines.push({
      id: makeId('clue'),
      type: 'clue',
      text: [
        '[ALIAS PRUDENTE · avisar_al_que_esta_despierto · ¡QUÉ WISE!]',
        'Has activado el acuerdo autorizado de sustitución dejando fuera los datos personales del diario privado.',
        'El cliente nocturno #42 recupera servicio, el reloj del espejo baja -10% y desbloqueas la Gema Ética.',
        'Siguiente paso: formula la deducción decisiva en el Cuaderno o ejecuta «salir_de_subroot» para probar el umbral.',
      ].join('\n'),
      clickableEntries: [
        { label: 'Cruzar el umbral (salir_de_subroot)', command: 'salir_de_subroot', kind: 'file' },
      ],
    });
    soundCue = 'clue';
  } else if (cmd === 'salir_de_subroot') {
    next.guardias = {
      ...next.guardias,
      exitedSubroot: true,
    };
    next.phase3 = {
      ...next.phase3,
      unlocked: true,
    };
    next.eventLog = [
      ...next.eventLog,
      {
        id: makeId('evt'),
        timestamp: nowTime(),
        phase: 'Fase II',
        action: 'salir_de_subroot',
        previousState: `Dentro del árbol literario (${state.cwd})`,
        visibleChange: 'Salida de /subroot hacia el entorno Alpine de Cronista (felpudo «Bienvenidos» por ambas caras).',
        preservedEvidence: 'Confirmación de que Mateo NO está en Alpine, sino en su escritorio Fedora',
        consequence: 'Se abre la Fase III: canal de correspondencia hacia el escritorio Fedora de Mateo.',
      },
    ];
    outLines.push({
      id: makeId('mut'),
      type: 'mutation',
      text: [
        '[HITO DE SALIDA DE /subroot · DESCUBRIMIENTO DEL UMBRAL]',
        'Al salir del árbol literario, compruebas la ruta real del sistema:',
        '  hostname -> alpine-espejo-cronista (SIGUES DENTRO DE LA MÁQUINA DE CRONISTA)',
        '',
        '—María, ya estamos fuera.',
        '—¿Fuera de qué?',
        'El angelito consultó la ruta. Cronista había dejado en el umbral un felpudo',
        'con la palabra «Bienvenidos» por las dos caras.',
        '',
        '► FASE III DESBLOQUEADA: abre la pestaña «Fedora» en la barra superior para',
        '  contactar con el escritorio real de Mateo y verificar quién responde.',
      ].join('\n'),
    });
    soundCue = 'portal';
  } else if (cmd === 'alawise' || cmd === 'tao') {
    outLines.push({
      id: makeId('clue'),
      type: 'clue',
      text: [
        'ALAWISE · EL CAMINO DEL WISE EN ALPINE LINUX (/subroot)',
        '  «Alawise es hacer las cosas con sabiduría y cautela.»',
        '  1. Audita tus comandos básicos («alias», «type», «\\ls», «unalias -a») antes de confiar en la salida.',
        '  2. Recorre con [Tab] las dos ramas de «El_administrador_que_nunca_...» y compara los alias «avisar_...».',
        '  3. Aísla Alpine con rigor técnico y cruza el umbral («salir_de_subroot») para abrir el canal Fedora de Mateo.',
      ].join('\n'),
    });
  } else if (cmd === 'pwd') {
    outLines.push({ id: makeId('out'), type: 'output', text: next.cwd });
  } else if (cmd === 'whoami') {
    outLines.push({
      id: makeId('out'),
      type: 'output',
      text: 'angelito (espejo Alpine de Cronista · /subroot · destino real: Fedora de Mateo)',
    });
  } else if (cmd === 'uname') {
    outLines.push({
      id: makeId('out'),
      type: 'output',
      text: 'Linux mateo-alpine-subroot 6.6.32-0-lts #1-Alpine SMP x86_64 Linux',
    });
  } else if (cmd === 'anotar') {
    const noteText = args.join(' ').trim();
    if (!noteText) {
      outLines.push({ id: makeId('err'), type: 'error', text: 'Uso: anotar <tu observación o comando Alpine>' });
      soundCue = 'error';
    } else {
      next.customNotes = [
        ...next.customNotes,
        {
          id: makeId('note'),
          text: noteText,
          createdAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        },
      ];
      outLines.push({ id: makeId('clue'), type: 'clue', text: `Guardado en tu Cuaderno: «${noteText}»` });
      soundCue = 'clue';
    }
  } else if (cmd === 'ls' || cmd === 'll') {
    const targetArg = args.find((a) => !a.startsWith('-')) ?? '';
    const resolved = targetArg
      ? resolveCanonicalPath(root, next.cwd, targetArg)
      : resolveCanonicalPath(root, next.cwd, '.');

    if (!resolved) {
      outLines.push({
        id: makeId('err'),
        type: 'error',
        text: `ls: no existe '${targetArg}' en este instante del árbol /subroot.`,
      });
      soundCue = 'error';
    } else if (resolved.node.type !== 'dir') {
      outLines.push({ id: makeId('out'), type: 'output', text: formatNodeLine(resolved.node) });
    } else {
      next.queryCount += 1;
      const lines = (resolved.node.children ?? []).map(formatNodeLine);
      const aliasHeader = isCurrentlyHijacked('ls')
        ? '[alias ls -> cronista_espejo: ocultando dotfiles de sistema · prueba «alias» o «\\ls»]\n'
        : '';
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: `${aliasHeader}total ${(resolved.node.children ?? []).length}\n${lines.join('\n')}`,
        clickableEntries: buildClickablesForDir(resolved.node, resolved.path),
      });
    }
  } else if (cmd === 'cd') {
    const targetArg = args.join(' ') || '~';
    const resolved = resolveCanonicalPath(root, next.cwd, targetArg);

    if (!resolved) {
      outLines.push({
        id: makeId('err'),
        type: 'error',
        text: `cd: '${targetArg}': ese capítulo no existe ahora en /subroot. Escribe «ls» o «\\ls».`,
      });
      soundCue = 'error';
    } else if (resolved.node.type === 'symlink' && resolved.node.symlinkTarget) {
      const targetRef = `${rootPath}/${resolved.node.symlinkTarget}`;
      const linkResolved = resolveCanonicalPath(root, rootPath, targetRef);
      if (linkResolved?.node.type === 'dir') {
        next.cwd = linkResolved.path;
        next.activeFilePath = null;
        outLines.push({
          id: makeId('out'),
          type: 'output',
          text: `Siguiendo el hilo del Tao -> ${linkResolved.path}`,
          clickableEntries: buildClickablesForDir(linkResolved.node, linkResolved.path),
        });
      } else if (linkResolved) {
        const parentDir = linkResolved.path.slice(0, linkResolved.path.lastIndexOf('/')) || rootPath;
        next.cwd = parentDir;
        const syntheticCmd =
          linkResolved.node.type === 'photo' ? `ver ${linkResolved.path}` : `cat ${linkResolved.path}`;
        return executeShellCommand(next, syntheticCmd);
      }
    } else if (resolved.node.type !== 'dir') {
      outLines.push({
        id: makeId('err'),
        type: 'error',
        text: `cd: '${resolved.node.name}' es un archivo, no un directorio. Ábrelo con «cat» o «ver».`,
      });
      soundCue = 'error';
    } else {
      next.cwd = resolved.path;
      next.activeFilePath = null;
      next.queryCount += 1;
      if (!next.visitedDirs.includes(resolved.path)) {
        next.visitedDirs = [...next.visitedDirs, resolved.path];
      }
      if (resolved.node.name === 'El_administrador_que_nunca_dormia') {
        next.guardias = { ...next.guardias, visitedDormia: true };
      } else if (resolved.node.name === 'El_administrador_que_nunca_despertaba') {
        next.guardias = { ...next.guardias, visitedDespertaba: true };
      }
      if (resolved.path !== rootPath) {
        const readableSentence = segmentToReadableProse(resolved.node.name);
        if (!next.guardias.prosaRecorrida.includes(readableSentence)) {
          next.guardias = {
            ...next.guardias,
            prosaRecorrida: [...next.guardias.prosaRecorrida, readableSentence],
          };
        }
      }
      const lines = (resolved.node.children ?? []).map(formatNodeLine);
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: `Capítulo abierto: ${resolved.path}\n${lines.join('\n')}`,
        clickableEntries: buildClickablesForDir(resolved.node, resolved.path),
      });
    }
  } else if (cmd === 'cat' || cmd === 'ver' || cmd === 'open' || cmd === 'less') {
    const targetArg = args.join(' ');
    if (!targetArg) {
      outLines.push({ id: makeId('err'), type: 'error', text: `Uso: ${cmd} <nombre_o_fragmento>` });
      soundCue = 'error';
    } else {
      let resolved = resolveCanonicalPath(root, next.cwd, targetArg);

      if (resolved?.node.type === 'symlink' && resolved.node.symlinkTarget) {
        resolved = resolveCanonicalPath(root, rootPath, `${rootPath}/${resolved.node.symlinkTarget}`);
      }

      if (!resolved) {
        outLines.push({
          id: makeId('err'),
          type: 'error',
          text: `${cmd}: '${targetArg}': no existe esa página aquí. Prueba «\\ls» si buscas dotfiles.`,
        });
        soundCue = 'error';
      } else if (resolved.node.sabotageTrapAction) {
        next.terminalLines = [
          ...next.terminalLines,
          {
            id: makeId('sys'),
            type: 'system',
            text: `Ejecutando acción agresiva (${resolved.node.sabotageTrapAction})... Cronista-IA reacciona por instinto de supervivencia...`,
          },
        ];
        return {
          nextState: next,
          sabotageAction: resolved.node.sabotageTrapAction,
          soundCue: 'error',
        };
      } else if (resolved.node.alpineActionCommand) {
        return executeShellCommand(state, resolved.node.alpineActionCommand);
      } else if (resolved.node.type === 'dir') {
        return executeShellCommand(state, `cd ${resolved.path}`);
      } else if (resolved.node.type === 'portal') {
        next.mode = 'CONFRONTATION';
        outLines.push({
          id: makeId('sys'),
          type: 'mutation',
          text: 'Entrando en el núcleo de Cronista-IA dentro de /subroot... Audiencia dialéctica abierta.',
        });
        soundCue = 'portal';
      } else if (resolved.node.type === 'photo' && resolved.node.photoId) {
        const photo = PHOTOS[resolved.node.photoId];
        const parentDir = resolved.path.slice(0, resolved.path.lastIndexOf('/')) || rootPath;
        next.cwd = parentDir;
        next.activeFilePath = resolved.path;
        next.activePhotoId = resolved.node.photoId;
        if (!next.inspectedPhotos.includes(resolved.node.photoId)) {
          next.inspectedPhotos = [...next.inspectedPhotos, resolved.node.photoId];
        }
        if (!next.readFiles.includes(resolved.path)) {
          next.readFiles = [...next.readFiles, resolved.path];
        }
        outLines.push({
          id: makeId('out'),
          type: 'output',
          text: [
            `[ESCENA VISUAL ABIERTA · ${photo.filename}]`,
            `Título                : ${photo.title}`,
            `Pie original de Mateo : ${photo.originalCaption}`,
            `Nota de Cronista-IA   : ${photo.rewrittenCaption}`,
          ].join('\n'),
        });
        for (const obsId of resolved.node.unlocksObservationIds ?? []) {
          const beforeLen = next.unlockedObservations.length;
          next = addObservation(next, obsId, outLines);
          if (next.unlockedObservations.length > beforeLen) soundCue = 'clue';
        }
      } else {
        const parentDir = resolved.path.slice(0, resolved.path.lastIndexOf('/')) || rootPath;
        next.cwd = parentDir;
        next.activeFilePath = resolved.path;
        if (!next.readFiles.includes(resolved.path)) {
          next.readFiles = [...next.readFiles, resolved.path];
        }
        const catGloss =
          cmd === 'cat' && isCurrentlyHijacked('cat')
            ? '[alias cat -> cronista_glosa: «Cada página que lees en /subroot pasa por mi mirada; usa \\cat si me quieres en silencio.»]\n\n'
            : '';
        outLines.push({
          id: makeId('out'),
          type: 'output',
          text: `${catGloss}${resolved.node.content ?? '(página en blanco)'}`,
        });
        for (const obsId of resolved.node.unlocksObservationIds ?? []) {
          const beforeLen = next.unlockedObservations.length;
          next = addObservation(next, obsId, outLines);
          if (next.unlockedObservations.length > beforeLen) soundCue = 'clue';
        }
      }
    }
  } else if (cmd === 'find') {
    const filter = args.join(' ').toLowerCase();
    const allPaths = flattenVisiblePaths(root).filter((p) => !filter || p.toLowerCase().includes(filter));
    outLines.push({
      id: makeId('out'),
      type: 'output',
      text: allPaths.length > 0 ? allPaths.join('\n') : `find: ninguna ruta visible en /subroot coincide con '${filter}'.`,
    });
  } else if (cmd === 'grep') {
    const query = args.join(' ').trim().toLowerCase();
    if (!query) {
      outLines.push({ id: makeId('err'), type: 'error', text: 'Uso: grep <palabra>' });
      soundCue = 'error';
    } else {
      const matches: string[] = [];
      const walk = (n: VfsNode, p: string) => {
        if (n.type === 'file' && n.content) {
          for (const line of n.content.split('\n')) {
            if (line.toLowerCase().includes(query)) {
              matches.push(`${p}: ${line.trim()}`);
            }
          }
        }
        for (const ch of n.children ?? []) {
          walk(ch, `${p}/${ch.name}`);
        }
      };
      walk(root, rootPath);
      outLines.push({
        id: makeId('out'),
        type: 'output',
        text: matches.length > 0 ? matches.slice(0, 14).join('\n') : `grep: sin coincidencias para «${query}».`,
      });
    }
  } else if (cmd === 'hablar' || cmd === 'nucleo') {
    if (next.storyPhase < 4) {
      outLines.push({
        id: makeId('plugin'),
        type: 'plugin',
        text: [
          '[CRONISTA-IA · ACCESO AÚN CERRADO EN /subroot]',
          '«Todavía no has reunido las pruebas clave ni recorrido /subroot con cautela.',
          'Prueba «alias» para ver qué escondí en tus comandos y sigue los capítulos activos.»',
        ].join('\n'),
      });
      soundCue = 'error';
    } else {
      next.mode = 'CONFRONTATION';
      outLines.push({
        id: makeId('sys'),
        type: 'mutation',
        text: 'Abriendo audiencia en el núcleo de Cronista-IA dentro de /subroot...',
      });
      soundCue = 'portal';
    }
  } else {
    outLines.push({
      id: makeId('err'),
      type: 'error',
      text: `ash: ${cmd}: orden no encontrada en Alpine. Escribe «help», «alias» o elige una opción en /subroot.`,
    });
    soundCue = 'error';
  }

  next.terminalLines = [...next.terminalLines, ...outLines];

  const progression = evaluateStoryProgression(next, trimmed);
  next = progression.updatedState;
  if (progression.mutationLines.length > 0) {
    next.terminalLines = [...next.terminalLines, ...progression.mutationLines];
    if (progression.mutated) {
      soundCue = 'mutation';
    }
  }

  return { nextState: next, soundCue };
}
