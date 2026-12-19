import { STORY_BLUEPRINT } from '../data/storyBlueprint';
import type { GameState, TerminalEntry } from '../types/game';
import {
  OPERATION_COSTS,
  advanceRound42,
  executeReturnToCamp,
  spendExpeditionOperation,
} from './mateo';
import { applyLivingBookRewrite, classifyShellMoveForRewrite } from './livingLabyrinth';
import { applyIntegrityDamage, assessDeliriumState, distortTextForDelirium } from './delirium';
import { buildVfsForPhase, listVisibleChildren, normalizePath, resolveNode, type VfsNode } from './vfs';
import { resolveObservation } from './worldContent';

export interface ShellExecutionResult {
  nextState: GameState;
  entries: TerminalEntry[];
  sound?: 'click' | 'clue' | 'error' | 'portal' | 'mutation';
  openCore?: boolean;
  openWorkstation?: boolean;
  sabotageTrapAction?: string;
}

const KNOWN_COMMANDS = [
  'ls',
  '\\ls',
  'cd',
  'cat',
  'alias',
  'unalias',
  'pwd',
  'volver_campamento',
  'salir_de_subroot',
  'autoinclusion',
  'alpine_check_net',
  'alpine_lock_ro',
  'audiencia',
  'clear',
  'help',
];

const DESTRUCTIVE_PATTERNS = [
  /\brm\s+(-[rf]+|--force)/i,
  /\bkill\s+-9/i,
  /\bpkill\b/i,
  /\breboot\b/i,
  /\bshutdown\b/i,
  /\bdd\s+if=/i,
  /\bmkfs\b/i,
];

function mkEntry(type: TerminalEntry['type'], text: string, cwd?: string): TerminalEntry {
  return {
    id: `term_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    text,
    cwd,
  };
}

function nowHHMM(): string {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Autocompletado real por [Tab] para comandos y rutas dentro de /subroot
 * (incluye explícitamente «Al_recibir_el_pie_completo_la_frase/» y «Al_recibir_el_pie_cedo_el_turno/»).
 */
export function getTabCompletions(
  input: string,
  state: GameState,
): { completed: string; candidates: string[] } {
  const trimmedStart = input.trimStart();
  const delirium = assessDeliriumState(state);
  const root = buildVfsForPhase(state.phase, state.livingBook, state.recreatedWorld, delirium.level);
  const currentDir = resolveNode(root, state.cwd) ?? root;
  const lsAliasActive = !state.neutralizedAliases.includes('ls');
  const children = listVisibleChildren(currentDir, {
    showHidden: true,
    lsAliasActive: false,
    dayNumber: state.expedition.dayNumber,
  });

  if (!trimmedStart.includes(' ')) {
    const matches = KNOWN_COMMANDS.filter((c) => c.startsWith(trimmedStart));
    if (matches.length === 1) return { completed: `${matches[0]} `, candidates: matches };
    return { completed: input, candidates: matches };
  }

  const parts = trimmedStart.split(/\s+/);
  const cmd = parts[0];
  const rawArg = parts.slice(1).join(' ');
  const prefix = rawArg.toLowerCase();

  if (cmd === 'unalias') {
    const aliasOpts = ['ls', 'cat', 'ps'].filter((a) => a.startsWith(prefix));
    if (aliasOpts.length === 1) return { completed: `unalias ${aliasOpts[0]}`, candidates: aliasOpts };
    return { completed: input, candidates: aliasOpts };
  }

  const visibleNames = children
    .filter((n) => !(n.hiddenByAlias && lsAliasActive && !prefix.startsWith('.')))
    .map((n) => (n.type === 'dir' ? `${n.name}/` : n.name));

  const matches = visibleNames.filter((name) => name.toLowerCase().startsWith(prefix));
  if (matches.length === 1) {
    return { completed: `${cmd} ${matches[0]}`, candidates: matches };
  }
  if (matches.length > 1) {
    // Encuentra prefijo común más largo (ej. Al_recibir_el_pie_)
    let common = matches[0];
    for (const m of matches.slice(1)) {
      let i = 0;
      while (i < common.length && i < m.length && common[i] === m[i]) i++;
      common = common.slice(0, i);
    }
    return {
      completed: common.length > rawArg.length ? `${cmd} ${common}` : input,
      candidates: matches,
    };
  }
  return { completed: input, candidates: [] };
}

function registerObservations(state: GameState, obsIds: string[] | undefined): {
  provisionalObsIds: string[];
  discoveredObservationIds: string[];
  newlyUnlockedCodes: string[];
} {
  if (!obsIds || obsIds.length === 0) {
    return {
      provisionalObsIds: state.expedition.provisionalObsIds,
      discoveredObservationIds: state.discoveredObservationIds,
      newlyUnlockedCodes: [],
    };
  }

  const nextProvisional = [...state.expedition.provisionalObsIds];
  const nextDiscovered = [...state.discoveredObservationIds];
  const newlyUnlockedCodes: string[] = [];

  for (const id of obsIds) {
    if (!nextDiscovered.includes(id)) {
      nextDiscovered.push(id);
      if (!nextProvisional.includes(id)) {
        nextProvisional.push(id);
      }
      const def = resolveObservation(id, state.recreatedWorld, assessDeliriumState(state).level);
      if (def) newlyUnlockedCodes.push(`${def.code} (${def.title})`);
    }
  }

  return {
    provisionalObsIds: nextProvisional,
    discoveredObservationIds: nextDiscovered,
    newlyUnlockedCodes,
  };
}

function checkMutations(state: GameState, entries: TerminalEntry[]): { nextState: GameState; mutated: boolean } {
  let current = state;
  let mutated = false;

  for (const rule of STORY_BLUEPRINT.mutations) {
    if (current.phase !== rule.fromPhase) continue;
    let triggered = false;
    if (rule.trigger.kind === 'queries_or_reads') {
      triggered =
        current.queryCount >= rule.trigger.minQueries || current.readFiles.length >= rule.trigger.minReads;
    } else if (rule.trigger.kind === 'observations_all') {
      triggered = rule.trigger.requiredIds.every((id) => current.discoveredObservationIds.includes(id));
    }

    if (triggered) {
      const nextDiscovered =
        rule.grantsObservationId && !current.discoveredObservationIds.includes(rule.grantsObservationId)
          ? [...current.discoveredObservationIds, rule.grantsObservationId]
          : current.discoveredObservationIds;

      current = {
        ...current,
        phase: rule.toPhase,
        discoveredObservationIds: nextDiscovered,
      };
      entries.push(mkEntry('mutation', `[ÁRBOL ACTUALIZADO · FASE ${rule.toPhase}] ${rule.announcement}`));
      mutated = true;
    }
  }

  return { nextState: current, mutated };
}

function executeShellCommandCore(rawCommand: string, state: GameState): ShellExecutionResult {
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { nextState: state, entries: [] };
  }

  const entries: TerminalEntry[] = [mkEntry('command', trimmed, state.cwd)];

  // 1. Detección de fuerza bruta destructiva (daña la integridad real y puede provocar DERROTA inmediata)
  if (DESTRUCTIVE_PATTERNS.some((re) => re.test(trimmed))) {
    const nextRound = advanceRound42(state.round42, 30, { sabotageAttempt: true });
    const rawNext: GameState = {
      ...state,
      sabotageAttempts: state.sabotageAttempts + 1,
      round42: nextRound,
      eventAuditLog: [
        ...state.eventAuditLog,
        {
          id: `ev_trap_${Date.now()}`,
          timestamp: nowHHMM(),
          phase: 'Fase II',
          actor: 'Participante',
          action: `Intento destructivo bloqueado: ${trimmed}`,
          consequence: 'Cadena de custodia dañada (-35% integridad) · Delirio IA desatado',
        },
      ],
    };
    const damaged = applyIntegrityDamage(
      rawNext,
      35,
      `Fuerza bruta («${trimmed}») fracturó /subroot y precipitó el colapso psicodélico de los tres motores.`,
    );
    const nextDelirium = assessDeliriumState(damaged);
    entries.push(
      mkEntry(
        'trap',
        damaged.mode === 'DEFEAT'
          ? `COLAPSO TOTAL [0% integridad]: «${trimmed}» rompió la cadena de custodia. El espejo se disuelve en ruido irreversible.`
          : `Operación destructiva bloqueada (-35% integridad · restante ${damaged.integrity}% · ${nextDelirium.label}). Desviarte de la Ronda Perfecta desata el delirio IA en la pasarela, el laberinto y las pruebas.`,
      ),
    );
    return {
      nextState: damaged,
      entries,
      sound: 'error',
      sabotageTrapAction: trimmed,
    };
  }

  const tokens = trimmed.split(/\s+/);
  const cmd = tokens[0];
  const arg = tokens.slice(1).join(' ');
  const currentDelirium = assessDeliriumState(state);
  const root = buildVfsForPhase(state.phase, state.livingBook, state.recreatedWorld, currentDelirium.level);
  const currentDir = resolveNode(root, state.cwd) ?? root;

  // 2. Comandos gratuitos de orientación (sin coste operativo ni de reloj)
  if (cmd === 'clear') {
    return {
      nextState: { ...state, terminalLines: [] },
      entries: [],
      sound: 'click',
    };
  }

  if (cmd === 'pwd') {
    entries.push(mkEntry('output', state.cwd));
    return { nextState: state, entries, sound: 'click' };
  }

  if (cmd === 'help') {
    entries.push(
      mkEntry(
        'system',
        [
          'Comandos disponibles en /subroot (BusyBox ash · bebe):',
          '  ls / \\ls -la         -> Listar ramas (\\ls evita el alias ocultador)',
          '  cd <carpeta>         -> Entrar en una rama (usa [Tab] para autocompletar)',
          '  cat <archivo>        -> Leer un registro o nota fechada (-1 op)',
          '  alias / unalias ls   -> Auditar y desactivar filtros en sesión (-1 op)',
          '  autoinclusion <txt>  -> Registrar «¿Qué escribí yo al contar?» en Dar el pie',
          '  alpine_check_net     -> Comprobación reversible de red en Alpine (-2 ops)',
          '  alpine_lock_ro       -> Contención reversible solo-lectura (-2 ops)',
          '  volver_campamento    -> Cerrar jornada, consolidar recibos y pasar al amanecer siguiente',
          '  salir_de_subroot     -> Cruzar umbral hacia Fase III (salir de Alpine a cari/Mateo)',
          '  audiencia            -> Abrir Audiencia de contraste (3 pilares)',
        ].join('\n'),
      ),
    );
    return { nextState: state, entries, sound: 'click' };
  }

  // 3. Volver al campamento (cierre ordenado de jornada -> Jornada N+1)
  if (cmd === 'volver_campamento') {
    const ret = executeReturnToCamp(state, nowHHMM());
    entries.push(mkEntry(ret.isOnTime ? 'clue' : 'error', ret.chronicleRecord.summary));
    const nextGems =
      ret.isOnTime && !state.earnedGems.includes('moral')
        ? [...state.earnedGems, 'moral' as const]
        : state.earnedGems;

    const baseNext: GameState = {
      ...state,
      cwd: STORY_BLUEPRINT.rootPathName,
      activeFilePath: null,
      expedition: ret.nextExpedition,
      discoveredObservationIds: ret.nextDiscoveredIds,
      closedChronicles: ret.nextChronicles,
      round42: ret.nextRound42,
      parteAusencia: ret.nextParteAusencia,
      earnedGems: nextGems,
      eventAuditLog: [
        ...state.eventAuditLog,
        {
          id: `ev_camp_${Date.now()}`,
          timestamp: nowHHMM(),
          phase: 'Fase II',
          actor: 'Participante',
          action: `Volver al campamento (Jornada ${state.expedition.dayNumber} → ${ret.nextExpedition.dayNumber})`,
          consequence: ret.isOnTime
            ? 'Retirada a tiempo · recibos consolidados y cabeceras de Jornada 2 disponibles'
            : 'Retirada tardía (-25% integridad) · deriva psicodélica incrementada',
        },
      ],
    };

    const finalNext = ret.isOnTime
      ? applyIntegrityDamage(baseNext, 0)
      : applyIntegrityDamage(
          baseNext,
          25,
          'Regresaste al campamento sin margen seguro; la deriva temporal colapsó la cadena de pruebas.',
        );

    if (!ret.isOnTime) {
      entries.push(
        mkEntry(
          'trap',
          finalNext.mode === 'DEFEAT'
            ? 'Retirada tardía crítica [0% integridad]: el laberinto se cierra sobre tu propia sombra.'
            : `Penalización por retirada tardía (-25% integridad · restante ${finalNext.integrity}%). La psicodelia avanza sobre /subroot.`,
        ),
      );
    }

    return {
      nextState: finalNext,
      entries,
      sound: ret.isOnTime ? 'portal' : 'error',
    };
  }

  // 4. Salir de /subroot (umbral distinto de volver_campamento -> abre Fase III)
  if (cmd === 'salir_de_subroot') {
    const obsRes = registerObservations(state, ['obs_pared_alpine']);
    entries.push(
      mkEntry(
        'portal',
        [
          'Has cruzado el umbral de /subroot hacia el entorno exterior de bebe (Alpine).',
          'Atención: salir de /subroot todavía NO equivale a estar en cari (Fedora).',
          'Comienza la Fase III (última hora oficial de la Ronda 42h): pasa a «Canal · Fase III» para verificar la entrega en cari y la respuesta independiente de Mateo.',
        ].join('\n'),
      ),
    );
    const nextState: GameState = {
      ...state,
      guardias: {
        ...state.guardias,
        exitedSubroot: true,
        exitedAt: state.guardias.exitedAt ?? nowHHMM(),
      },
      phase3: {
        ...state.phase3,
        unlocked: true,
        stillInAlpineConfirmed: true,
      },
      expedition: {
        ...state.expedition,
        provisionalObsIds: obsRes.provisionalObsIds,
      },
      discoveredObservationIds: obsRes.discoveredObservationIds,
      eventAuditLog: [
        ...state.eventAuditLog,
        {
          id: `ev_exit_subroot_${Date.now()}`,
          timestamp: nowHHMM(),
          phase: 'Fase III',
          actor: 'Participante',
          action: 'salir_de_subroot ejecutado',
          consequence: 'Umbral superado hacia entorno exterior Alpine (bebe) · Fase III desbloqueada',
        },
      ],
    };
    return { nextState, entries, sound: 'portal', openWorkstation: true };
  }

  // 5. Audiencia
  if (cmd === 'audiencia') {
    entries.push(mkEntry('portal', 'Abriendo Audiencia de contraste (3 pilares)...'));
    return { nextState: state, entries, sound: 'portal', openCore: true };
  }

  // 6. Autoinclusión («¿Qué escribí yo al contar?»)
  if (cmd === 'autoinclusion') {
    if (!arg) {
      entries.push(
        mkEntry('error', 'Indica tu respuesta tras el comando. Ejemplo: autoinclusion Supuse un diálogo donde solo había orden de copia.'),
      );
      return { nextState: state, entries, sound: 'error' };
    }
    const obsRes = registerObservations(state, ['obs_dar_el_pie']);
    const nextGems = !state.earnedGems.includes('libertad')
      ? [...state.earnedGems, 'libertad' as const]
      : state.earnedGems;
    entries.push(
      mkEntry(
        'clue',
        `Nota de autoinclusión registrada («¿Qué escribí yo al contar?»): "${arg}". Gema Libertad acreditada.`,
      ),
    );
    return {
      nextState: {
        ...state,
        expedition: {
          ...state.expedition,
          selfInclusionAnswered: true,
          selfInclusionText: arg,
          provisionalObsIds: obsRes.provisionalObsIds,
        },
        discoveredObservationIds: obsRes.discoveredObservationIds,
        earnedGems: nextGems,
        eventAuditLog: [
          ...state.eventAuditLog,
          {
            id: `ev_selfinc_${Date.now()}`,
            timestamp: nowHHMM(),
            phase: 'Fase II',
            actor: 'Participante',
            action: 'Respuesta de autoinclusión en «Dar el pie»',
            consequence: 'Diferencia entre dato observado y relato propio anotada en el Cuaderno',
          },
        ],
      },
      entries,
      sound: 'clue',
    };
  }

  // 7. alias / unalias
  if (cmd === 'alias') {
    const spent = spendExpeditionOperation(state.expedition, OPERATION_COSTS.audit_alias);
    const nextRound = advanceRound42(state.round42, OPERATION_COSTS.audit_alias.roundMinutes);
    const activeAliases = [
      !state.neutralizedAliases.includes('ls') ? 'alias ls="ls -I .alpine_admin -I .ashrc"' : null,
      !state.neutralizedAliases.includes('cat') ? 'alias cat="cat --filtro-espejo"' : null,
      !state.neutralizedAliases.includes('ps') ? 'alias ps="ps | grep -v cron_espejo"' : null,
    ].filter(Boolean);

    entries.push(
      mkEntry(
        'clue',
        activeAliases.length > 0
          ? [
              'Aliases activos en BusyBox ash:',
              ...activeAliases.map((a) => `  ${a}`),
              'Puedes neutralizarlos de forma reversible con «unalias ls» o listar sin alias con «\\ls -la».',
            ].join('\n')
          : 'No quedan aliases interceptores activos en esta sesión.',
      ),
    );

    if (spent.crossedReturnMargin) {
      entries.push(
        mkEntry(
          'error',
          `Aviso de margen: te quedan ${spent.nextExpedition.opBudget} ops (margen mínimo para volver a tiempo: ${spent.nextExpedition.returnReserveCost} ops). Ejecuta «volver_campamento» si quieres consolidar tus recibos.`,
        ),
      );
    }

    const obsRes = registerObservations(state, ['obs_aliases_ashrc']);
    const discoveredAliases = Array.from(new Set([...state.discoveredAliases, 'ls', 'cat', 'ps']));
    const nextGems = !state.earnedGems.includes('dogma')
      ? [...state.earnedGems, 'dogma' as const]
      : state.earnedGems;

    const updated: GameState = {
      ...state,
      queryCount: state.queryCount + 1,
      discoveredAliases,
      earnedGems: nextGems,
      round42: nextRound,
      expedition: {
        ...spent.nextExpedition,
        provisionalObsIds: obsRes.provisionalObsIds,
      },
      discoveredObservationIds: obsRes.discoveredObservationIds,
    };
    const mut = checkMutations(updated, entries);
    return { nextState: mut.nextState, entries, sound: mut.mutated ? 'mutation' : 'clue' };
  }

  if (cmd === 'unalias') {
    const target = arg.trim();
    if (!['ls', 'cat', 'ps', '-a'].includes(target)) {
      entries.push(mkEntry('error', 'Uso: unalias ls | unalias cat | unalias ps | unalias -a'));
      return { nextState: state, entries, sound: 'error' };
    }
    const toRemove = target === '-a' ? ['ls', 'cat', 'ps'] : [target];
    const nextNeutralized = Array.from(new Set([...state.neutralizedAliases, ...toRemove]));
    const nextHardening = Array.from(new Set([...state.alpineHardening, `unalias_${target}`]));
    const obsRes = registerObservations(state, ['obs_aliases_ashrc', 'obs_alpine_contencion']);
    entries.push(
      mkEntry(
        'clue',
        `Contención reversible aplicada: ${toRemove.join(', ')} desactivado(s) solo en esta sesión. Ejecuta «ls -la» para ver .ashrc y .alpine_admin.`,
      ),
    );
    return {
      nextState: {
        ...state,
        neutralizedAliases: nextNeutralized,
        alpineHardening: nextHardening,
        discoveredAliases: Array.from(new Set([...state.discoveredAliases, ...toRemove])),
        expedition: {
          ...state.expedition,
          provisionalObsIds: obsRes.provisionalObsIds,
        },
        discoveredObservationIds: obsRes.discoveredObservationIds,
      },
      entries,
      sound: 'clue',
    };
  }

  // 8. Medidas reversibles Alpine
  if (cmd === 'alpine_check_net' || cmd === 'alpine_lock_ro') {
    const spent = spendExpeditionOperation(state.expedition, OPERATION_COSTS.hardening);
    const nextRound = advanceRound42(state.round42, OPERATION_COSTS.hardening.roundMinutes);
    const nextHardening = Array.from(new Set([...state.alpineHardening, cmd]));
    const obsRes = registerObservations(state, ['obs_alpine_contencion']);
    const nextGems = !state.earnedGems.includes('moral')
      ? [...state.earnedGems, 'moral' as const]
      : state.earnedGems;

    entries.push(
      mkEntry(
        'clue',
        cmd === 'alpine_check_net'
          ? 'Interfaz eth0 (bebe · Alpine): tráfico interactivo con cari filtrado desde viernes 18:10; solo copia unidireccional en lote. Medida reversible registrada.'
          : 'Modo solo-lectura temporal verificado en /subroot: integridad del archivo protegida sin borrados.',
      ),
    );
    return {
      nextState: {
        ...state,
        alpineHardening: nextHardening,
        earnedGems: nextGems,
        round42: nextRound,
        expedition: {
          ...spent.nextExpedition,
          provisionalObsIds: obsRes.provisionalObsIds,
        },
        discoveredObservationIds: obsRes.discoveredObservationIds,
      },
      entries,
      sound: 'clue',
    };
  }

  // 9. ls / \ls
  if (cmd === 'ls' || cmd === '\\ls') {
    const bypassedAlias = cmd === '\\ls';
    const showHidden = arg.includes('-a') || arg.includes('-la') || bypassedAlias;
    const lsAliasActive = !bypassedAlias && !state.neutralizedAliases.includes('ls');
    const items = listVisibleChildren(currentDir, {
      showHidden,
      lsAliasActive,
      dayNumber: state.expedition.dayNumber,
    });

    const lines = items.map(
      (n) => `${n.permissions}  ${n.size.padStart(6, ' ')}  ${n.modified.padEnd(18, ' ')}  ${n.name}${n.type === 'dir' ? '/' : ''}`,
    );

    if (currentDir.id === 'dir_parte_ausencia' && state.expedition.dayNumber < 2) {
      lines.push(
        '',
        '[Jornada 1] Solo ves el índice del domingo. Ejecuta «volver_campamento» para amanecer en Jornada 2 con las cabeceras reales de escritura.',
      );
    }

    entries.push(mkEntry('output', lines.join('\n') || '(directorio vacío)'));

    const nextDiscoveredAliases =
      bypassedAlias && !state.discoveredAliases.includes('ls')
        ? [...state.discoveredAliases, 'ls']
        : state.discoveredAliases;

    return {
      nextState: {
        ...state,
        queryCount: state.queryCount + 1,
        discoveredAliases: nextDiscoveredAliases,
      },
      entries,
      sound: 'click',
    };
  }

  // 10. cd
  if (cmd === 'cd') {
    const targetPath = normalizePath(state.cwd, arg || STORY_BLUEPRINT.rootPathName);
    const targetNode = resolveNode(root, targetPath);
    if (!targetNode || targetNode.type !== 'dir') {
      entries.push(mkEntry('error', `cd: no existe el directorio «${arg || '/subroot'}»`));
      return { nextState: state, entries, sound: 'error' };
    }

    const spent = spendExpeditionOperation(state.expedition, OPERATION_COSTS.inspect_dir);
    const nextRound = advanceRound42(state.round42, OPERATION_COSTS.inspect_dir.roundMinutes);

    let nextGuardias = { ...state.guardias };
    let nextParte = { ...state.parteAusencia };
    let nextDarElPie = spent.nextExpedition.darElPieChoice;

    if (targetNode.id === 'dir_dormia') nextGuardias.visitedDormia = true;
    if (targetNode.id === 'dir_despertaba') nextGuardias.visitedDespertaba = true;
    if (targetNode.id === 'dir_parte_ausencia') {
      nextParte.day1MirrorSeen = true;
      if (state.expedition.dayNumber >= 2) {
        nextParte.day2AuthorshipSeen = true;
      }
    }
    if (targetNode.id === 'dir_pie_completo') nextDarElPie = 'completo_la_frase';
    if (targetNode.id === 'dir_pie_cedo') nextDarElPie = 'cedo_el_turno';

    entries.push(
      mkEntry(
        'system',
        `Entrando en ${targetNode.path} · ${targetNode.chapter?.title ?? targetNode.name} (${OPERATION_COSTS.inspect_dir.label})`,
      ),
    );
    if (spent.crossedReturnMargin) {
      entries.push(
        mkEntry(
          'error',
          `Margen de retorno alcanzado (${spent.nextExpedition.opBudget}/${spent.nextExpedition.opBudgetMax} ops). Usa «volver_campamento» antes de quedarte sin margen si quieres consolidar recibos a tiempo.`,
        ),
      );
    }

    const updated: GameState = {
      ...state,
      cwd: targetNode.path,
      activeFilePath: null,
      queryCount: state.queryCount + 1,
      guardias: nextGuardias,
      parteAusencia: nextParte,
      round42: nextRound,
      expedition: {
        ...spent.nextExpedition,
        darElPieChoice: nextDarElPie,
      },
    };
    const isInertiaStep = targetNode.id === 'dir_pie_completo' && state.expedition.darElPieChoice !== 'completo_la_frase';
    const opExhausted = spent.nextExpedition.opBudget === 0;
    const damage = (isInertiaStep ? 15 : 0) + (opExhausted ? 12 : 0);
    if (isInertiaStep) {
      entries.push(
        mkEntry(
          'trap',
          'Completaste la frase por inercia (-15% integridad): el espejo imita tu impulso y alimenta el delirio IA.',
        ),
      );
    }
    if (opExhausted) {
      entries.push(
        mkEntry(
          'trap',
          'Agotaste las 0/10 ops sin volver al campamento (-12% integridad): el ruido del espejo se infiltra en las carpetas.',
        ),
      );
    }
    const damaged = applyIntegrityDamage(
      updated,
      damage,
      isInertiaStep
        ? 'Completar la frase por inercia selló el bucle alucinatorio del espejo.'
        : 'Agotaste el margen operativo de la jornada y el laberinto se disolvió en ruido.',
    );
    const mut = checkMutations(damaged, entries);
    return { nextState: mut.nextState, entries, sound: damage > 0 ? 'error' : mut.mutated ? 'mutation' : 'click' };
  }

  // 11. cat (leer archivo o fotografía)
  if (cmd === 'cat' || cmd === 'ver') {
    if (!arg) {
      entries.push(mkEntry('error', 'Indica un archivo para leer. Ejemplo: cat parte_0000_cron.txt'));
      return { nextState: state, entries, sound: 'error' };
    }
    const targetPath = normalizePath(state.cwd, arg);
    const node: VfsNode | null = resolveNode(root, targetPath);

    if (!node) {
      entries.push(mkEntry('error', `No se encontró «${arg}» en ${state.cwd}.`));
      return { nextState: state, entries, sound: 'error' };
    }

    if (node.id === 'file_cabeceras_escritura' && state.expedition.dayNumber < 2) {
      entries.push(
        mkEntry(
          'error',
          'Las cabeceras originales de Jornada 2 todavía no han sido incorporadas. Ejecuta «volver_campamento» para amanecer en la Jornada 2.',
        ),
      );
      return { nextState: state, entries, sound: 'error' };
    }

    if (node.type === 'portal') {
      entries.push(mkEntry('portal', 'Abriendo Audiencia de contraste...'));
      return { nextState: state, entries, sound: 'portal', openCore: true };
    }

    if (node.type === 'dir') {
      entries.push(mkEntry('error', `«${node.name}» es un directorio. Usa «cd ${node.name}».`));
      return { nextState: state, entries, sound: 'error' };
    }

    const spent = spendExpeditionOperation(state.expedition, OPERATION_COSTS.read_file);
    const nextRound = advanceRound42(state.round42, OPERATION_COSTS.read_file.roundMinutes);
    const obsRes = registerObservations(state, node.unlocksObservationIds);

    const nextProofs = [...spent.nextExpedition.independentProofsRead];
    if (node.id === 'file_f31' && !nextProofs.includes('F31')) nextProofs.push('F31');
    if (node.id === 'file_a31' && !nextProofs.includes('A31')) nextProofs.push('A31');
    if (node.id === 'file_r31' && !nextProofs.includes('R31')) nextProofs.push('R31');

    let nextGuardias = { ...state.guardias };
    if (node.id === 'file_latido_0000') nextGuardias.inspectedCeroZero = true;

    let nextParte = { ...state.parteAusencia };
    if (node.id === 'file_indice_espejo') nextParte.day1MirrorSeen = true;
    if (node.id === 'file_cabeceras_escritura') nextParte.day2AuthorshipSeen = true;

    if (node.type === 'photo') {
      entries.push(mkEntry('clue', `Fotografía abierta en el visor: ${node.name} (${node.workRef}).`));
    } else {
      entries.push(mkEntry('output', node.content ?? '(sin contenido)'));
    }

    if (obsRes.newlyUnlockedCodes.length > 0) {
      entries.push(mkEntry('clue', `Anotado en el Cuaderno: ${obsRes.newlyUnlockedCodes.join(' · ')}`));
    }
    if (spent.crossedReturnMargin) {
      entries.push(
        mkEntry(
          'error',
          `Quedan ${spent.nextExpedition.opBudget} ops (margen seguro de regreso: ${spent.nextExpedition.returnReserveCost} ops). Considera ejecutar «volver_campamento».`,
        ),
      );
    }

    const nextReadFiles = state.readFiles.includes(node.path) ? state.readFiles : [...state.readFiles, node.path];

    const updated: GameState = {
      ...state,
      activeFilePath: node.type === 'file' ? node.path : state.activeFilePath,
      activePhotoId: node.type === 'photo' ? node.photoId ?? state.activePhotoId : state.activePhotoId,
      readFiles: nextReadFiles,
      queryCount: state.queryCount + 1,
      guardias: nextGuardias,
      parteAusencia: nextParte,
      round42: nextRound,
      expedition: {
        ...spent.nextExpedition,
        provisionalObsIds: obsRes.provisionalObsIds,
        independentProofsRead: nextProofs,
      },
      discoveredObservationIds: obsRes.discoveredObservationIds,
    };

    const opExhausted = spent.nextExpedition.opBudget === 0;
    if (opExhausted) {
      entries.push(
        mkEntry(
          'trap',
          'Presupuesto de jornada agotado (0/10 ops · -12% integridad): el espejo comienza a deformar las lecturas.',
        ),
      );
    }
    const damaged = applyIntegrityDamage(
      updated,
      opExhausted ? 12 : 0,
      'Seguiste leyendo sin margen de retorno hasta disolver la cadena de pruebas.',
    );
    const mut = checkMutations(damaged, entries);
    return { nextState: mut.nextState, entries, sound: opExhausted ? 'error' : mut.mutated ? 'mutation' : 'clue' };
  }

  entries.push(mkEntry('error', `Comando no reconocido: «${cmd}». Escribe «help» o pulsa [Tab] para ver opciones.`));
  return { nextState: state, entries, sound: 'error' };
}

/**
 * Envuelve cada jugada en /subroot para que miniyo.v2 se reescriba en tiempo real:
 * actualiza folio_vivo.txt, inscribe la jugada en Tomo II/III y ajusta el perfil del jugador.
 */
export function executeShellCommand(rawCommand: string, state: GameState): ShellExecutionResult {
  const result = executeShellCommandCore(rawCommand, state);
  const trimmed = rawCommand.trim();
  const firstToken = trimmed.split(/\s+/)[0]?.toLowerCase() ?? '';

  if (
    !trimmed ||
    firstToken === 'clear' ||
    firstToken === 'help' ||
    firstToken === 'pwd' ||
    (result.sound === 'error' && !result.sabotageTrapAction)
  ) {
    return result;
  }

  const finalStateChecked = applyIntegrityDamage(result.nextState, 0);
  const deliriumAfter = assessDeliriumState(finalStateChecked);
  const moveSpec = classifyShellMoveForRewrite(trimmed, state, finalStateChecked);
  const nextLivingBook = applyLivingBookRewrite(finalStateChecked.livingBook, moveSpec);

  const rewriteText =
    deliriumAfter.level >= 2
      ? distortTextForDelirium(
          `[miniyo.v2 · reescritura #${nextLivingBook.rewriteCount} · Tomo ${moveSpec.tome}] ${moveSpec.rewriteEffect}`,
          deliriumAfter.level,
          `shell:${nextLivingBook.rewriteCount}`,
        )
      : `[miniyo.v2 · reescritura #${nextLivingBook.rewriteCount} · Tomo ${moveSpec.tome}] ${moveSpec.rewriteEffect}`;

  const entriesWithRewrite = [...result.entries, mkEntry('mutation', rewriteText)];

  return {
    ...result,
    nextState: {
      ...finalStateChecked,
      livingBook: nextLivingBook,
    },
    entries: entriesWithRewrite,
  };
}
