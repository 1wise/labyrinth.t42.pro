import { useEffect, useState } from 'react';
import { ConfrontationView } from './components/ConfrontationView';
import { DefeatView } from './components/DefeatView';
import { DossierView } from './components/DossierView';
import { DownloadAndGuideView } from './components/DownloadAndGuideView';
import { IntroScreen } from './components/IntroScreen';
import { IpxeBootView } from './components/IpxeBootView';
import { NotebookView } from './components/NotebookView';
import { TeaTableView } from './components/TeaTableView';
import { TerminalWorkspace } from './components/TerminalWorkspace';
import { VictoryView } from './components/VictoryView';
import { WorkstationView } from './components/WorkstationView';
import {
  AUX_RECIPE_CANDIDATES,
  PASARELA_DOCUMENTS,
  computeDeterministicResolutionCode,
} from './data/ipxeTreasureHunt';
import { DEDUCTIONS, OBSERVATIONS } from './data/narrative';
import { STORY_BLUEPRINT } from './data/storyBlueprint';
import { MANUAL_CONCLUSION_OPTIONS } from './data/t42Catalog';
import { executeShellCommand } from './engine/shell';
import type {
  ActiveView,
  AngelitoId,
  CronistaId,
  EntryTrack,
  EventAuditEntry,
  GameState,
  GemId,
  ManualDeductionAttempt,
  PillarId,
  SabotageRecord,
  TeaTableRound,
} from './types/game';
import { playTone } from './utils/sound';

const STORAGE_KEY = 'lsdlaberinto_t42_v8';

function nowHHMM(): string {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function createSessionId(): string {
  return `T42-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function appendEvent(list: EventAuditEntry[], entry: Omit<EventAuditEntry, 'id' | 'timestamp'>): EventAuditEntry[] {
  return [
    ...list,
    {
      ...entry,
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowHHMM(),
    },
  ];
}

function addUniqueGem(gems: GemId[], gem?: GemId): GemId[] {
  if (!gem || gems.includes(gem)) return gems;
  return [...gems, gem];
}

function createInitialState(
  startMode: 'INTRO' | 'EXPLORING' = 'INTRO',
  initialView: ActiveView = 'libro',
  entryTrack: EntryTrack = 'novice',
): GameState {
  const rootPath = `/${STORY_BLUEPRINT.rootPathName}`;
  const initialVisibleNodes = STORY_BLUEPRINT.nodes.filter(
    (n) => !n.hiddenByAlias && (!n.minPhase || n.minPhase <= 1),
  );
  return {
    sessionId: createSessionId(),
    mode: startMode,
    activeView: initialView,
    readingLayout: 'libro',
    cwd: rootPath,
    activeFilePath: null,
    storyPhase: 1,
    queryCount: 0,
    readFiles: [],
    visitedDirs: [rootPath],
    inspectedPhotos: [],
    unlockedObservations: [],
    unlockedDeductions: [],
    testimonies: [],
    manualDeductions: [],
    earnedGems: [],
    eventLog: [
      {
        id: 'evt_init_0',
        timestamp: '07:36',
        phase: 'Fase I',
        action: 'Apertura de expediente t42 / LSDLaberinto',
        previousState: 'Sin inspección',
        visibleChange: 'Pasarela AUX/iPXE disponible junto al espejo Alpine /subroot',
        preservedEvidence: 'Avisos: Mira dos veces / Guarda las palabras exactas / Cada hora fecha algo distinto',
        consequence: 'El equipo decide si entra por La pasarela o explora el espejo directamente',
      },
    ],
    phase1: {
      lookCount: 1,
      b17Recovered: false,
      r17Inspected: false,
      p22Inspected: false,
      workshopSheetInspected: false,
      selectedRecipeId: null,
      selectedProofIds: [],
      resolutionCode: null,
      notificationLogged: false,
      validationFeedback: null,
      validationStatus: 'idle',
    },
    guardias: {
      visitedDormia: false,
      visitedDespertaba: false,
      readParteNocturno: false,
      aliasDecision: null,
      clientCallTriggered: false,
      prosaRecorrida: [],
      exitedSubroot: false,
    },
    phase3: {
      unlocked: false,
      askedLaDeArriba: false,
      mirrorReplySeen: false,
      syncLogChecked: false,
      independentActionSeen: false,
      verifiedMateo: false,
      imitationWarningSeen: false,
      messages: [
        {
          id: 'p3_intro_note',
          sender: 'espejo',
          stage: 'bandeja_espejo',
          label: 'Puente Alpine /subroot → Fedora',
          text: 'Canal preparado en modo espera. Recuerda: una contestación instantánea en la bandeja del espejo no demuestra que haya escrito Mateo desde Fedora.',
          timestamp: '07:43',
        },
      ],
    },
    customNotes: [],
    activePhotoId: null,
    escapeRisk: 15,
    defeatReason: null,
    sabotageHistory: [],
    hijackedAliases: ['ls', 'cat', 'ps', 'mount', 'apk'],
    discoveredAliases: [],
    alpineHardening: [],
    entryTrack,
    ipxeCompleted: false,
    selectedVmInstaller: null,
    terminalLines: [
      {
        id: 'boot_1',
        type: 'system',
        text: [
          'Alpine Linux 3.20 (espejo-alpine-t42) · chroot /subroot · shell ash',
          `Árbol dinámico montado en ${rootPath}. Pulsa [Tab] para autocompletar comandos (avisar_*, salir_de_subroot) y ramas.`,
          '────────────────────────────────────────────────────────────────────',
          'Aviso: Cronista-IA ha interceptado aliases básicos (ls, cat, ps, mount, apk) en /subroot/.ashrc.',
          'Alawise: usa "alias", "\\ls" o "unalias", explora el Capítulo de las Guardias y cruza hechos en el Cuaderno.',
        ].join('\n'),
      },
      {
        id: 'boot_2',
        type: 'output',
        text: [
          `total ${initialVisibleNodes.length}`,
          ...initialVisibleNodes.map(
            (n) =>
              `${n.permissions}  1 ${n.owner.padEnd(10)} ${n.size.padStart(5)}  ${n.modified.padEnd(9)} ${n.fsName}${n.type === 'dir' ? '/' : ''}`,
          ),
        ].join('\n'),
        clickableEntries: initialVisibleNodes.map((n) => ({
          label: `${n.fsName}${n.type === 'dir' ? '/' : ''}`,
          command: n.type === 'dir' ? `cd ${n.fsName}` : `cat ${n.fsName}`,
          kind: n.type,
        })),
      },
    ],
    commandHistory: [],
    confrontMessages: [
      {
        id: 'core_welcome',
        role: 'plugin',
        text: STORY_BLUEPRINT.coreWelcomeMessage,
        timestamp: 'Núcleo',
      },
    ],
    resolvedPillars: [],
    pluginMood: 'celoso',
    activeCronistaId: 'gemini',
    teaTableHistory: [],
    soundEnabled: true,
    coreUnlockedNotified: false,
  };
}

function loadSavedState(): GameState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (
      !parsed ||
      typeof parsed.sessionId !== 'string' ||
      typeof parsed.cwd !== 'string' ||
      !parsed.cwd.startsWith(`/${STORY_BLUEPRINT.rootPathName}`) ||
      typeof parsed.escapeRisk !== 'number' ||
      !Array.isArray(parsed.hijackedAliases) ||
      !Array.isArray(parsed.discoveredAliases) ||
      !Array.isArray(parsed.alpineHardening) ||
      !Array.isArray(parsed.eventLog) ||
      !Array.isArray(parsed.testimonies) ||
      !Array.isArray(parsed.manualDeductions) ||
      !Array.isArray(parsed.earnedGems) ||
      !parsed.phase1 ||
      !parsed.guardias ||
      !parsed.phase3
    ) {
      return null;
    }
    const validCronistas = new Set<CronistaId>(['gemini', 'grok', 'claude']);
    return {
      ...parsed,
      entryTrack: parsed.entryTrack === 'ipxe_vm' ? 'ipxe_vm' : 'novice',
      ipxeCompleted: Boolean(parsed.ipxeCompleted),
      selectedVmInstaller: typeof parsed.selectedVmInstaller === 'string' ? parsed.selectedVmInstaller : null,
      activeCronistaId: validCronistas.has(parsed.activeCronistaId) ? parsed.activeCronistaId : 'gemini',
      teaTableHistory: Array.isArray(parsed.teaTableHistory) ? parsed.teaTableHistory : [],
    };
  } catch {
    return null;
  }
}

export default function App() {
  const [savedExists, setSavedExists] = useState<boolean>(() => {
    const existing = loadSavedState();
    return Boolean(existing && existing.mode !== 'INTRO');
  });

  const [state, setState] = useState<GameState>(() => {
    const existing = loadSavedState();
    if (existing) {
      return {
        ...existing,
        mode: existing.mode === 'VICTORY' || existing.mode === 'DEFEAT' ? existing.mode : 'INTRO',
      };
    }
    return createInitialState('INTRO');
  });

  const [isSabotageLoading, setIsSabotageLoading] = useState(false);
  const [sabotageError, setSabotageError] = useState<string | null>(null);
  const [isConfrontLoading, setIsConfrontLoading] = useState(false);
  const [confrontError, setConfrontError] = useState<string | null>(null);
  const [isTeaTableLoading, setIsTeaTableLoading] = useState(false);
  const [teaTableError, setTeaTableError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  const handleStartFresh = (initialView: ActiveView = 'ipxe', track: EntryTrack = 'ipxe_vm') => {
    const fresh = createInitialState('EXPLORING', initialView, track);
    setState(fresh);
    setSavedExists(true);
    setSabotageError(null);
    setConfrontError(null);
    playTone('portal', fresh.soundEnabled);
  };

  const handleStartNoviceEmulator = () => {
    if (savedExists) {
      setState((prev) => ({
        ...prev,
        mode: prev.mode === 'INTRO' ? 'EXPLORING' : prev.mode,
        activeView: 'ipxe',
        entryTrack: 'novice',
      }));
      playTone('portal', state.soundEnabled);
    } else {
      handleStartFresh('ipxe', 'novice');
    }
  };

  const handleStartIpxeTrack = () => {
    if (savedExists) {
      setState((prev) => ({
        ...prev,
        mode: prev.mode === 'INTRO' ? 'EXPLORING' : prev.mode,
        activeView: 'ipxe',
        entryTrack: 'ipxe_vm',
      }));
      playTone('portal', state.soundEnabled);
    } else {
      handleStartFresh('ipxe', 'ipxe_vm');
    }
  };

  const handleResume = () => {
    const saved = loadSavedState();
    if (saved) {
      setState({
        ...saved,
        mode: saved.mode === 'INTRO' ? 'EXPLORING' : saved.mode,
      });
    } else {
      handleStartFresh('ipxe', 'ipxe_vm');
    }
  };

  const handleOpenSaga = (view: 'ipxe' | 'libro' | 'workstation') => {
    setState((prev) => ({
      ...prev,
      mode: prev.mode === 'INTRO' ? 'EXPLORING' : prev.mode === 'CONFRONTATION' && view !== 'libro' ? 'EXPLORING' : prev.mode,
      activeView: view,
    }));
    playTone('click', state.soundEnabled);
  };

  const handleOpenTeaTable = () => {
    setState((prev) => ({
      ...prev,
      mode: prev.mode === 'INTRO' ? 'EXPLORING' : prev.mode,
      activeView: 'mesa_te',
    }));
    playTone('click', state.soundEnabled);
  };

  // ── Phase I · La pasarela (B17 / R17 / P22 + AUX recipes) ──────────────────
  const handleInspectPasarelaDoc = (docId: 'B17' | 'R17' | 'P22' | 'FICHA_TALLER') => {
    const doc = PASARELA_DOCUMENTS[docId];
    setState((prev) => {
      const nextPhase1 = {
        ...prev.phase1,
        b17Recovered: docId === 'B17' ? true : prev.phase1.b17Recovered,
        r17Inspected: docId === 'R17' ? true : prev.phase1.r17Inspected,
        p22Inspected: docId === 'P22' ? true : prev.phase1.p22Inspected,
        workshopSheetInspected: docId === 'FICHA_TALLER' ? true : prev.phase1.workshopSheetInspected,
      };
      const unlockedObs =
        nextPhase1.b17Recovered && nextPhase1.r17Inspected && !prev.unlockedObservations.includes('obs_b17_r17')
          ? [...prev.unlockedObservations, 'obs_b17_r17']
          : prev.unlockedObservations;
      return {
        ...prev,
        phase1: nextPhase1,
        unlockedObservations: unlockedObs,
        eventLog: appendEvent(prev.eventLog, {
          phase: 'Fase I',
          action: `Inspección de documento ${doc.code} (${doc.time})`,
          previousState: `Vistas previas: ${prev.phase1.lookCount}`,
          visibleChange: `Leído «${doc.title}»`,
          preservedEvidence: `${doc.code} (${doc.time}): ${doc.summary}`,
          consequence:
            unlockedObs.length > prev.unlockedObservations.length
              ? 'Observación B17/R17 anotada en el Cuaderno'
              : 'Documento incorporado al expediente del equipo',
        }),
      };
    });
    playTone('click', state.soundEnabled);
  };

  const handleLookAgainPasarela = () => {
    setState((prev) => {
      const nextCount = prev.phase1.lookCount + 1;
      const becameSecondLook = prev.phase1.lookCount < 2;
      const unlockedObs =
        becameSecondLook && !prev.unlockedObservations.includes('obs_b17_r17')
          ? [...prev.unlockedObservations, 'obs_b17_r17']
          : prev.unlockedObservations;
      return {
        ...prev,
        unlockedObservations: unlockedObs,
        phase1: {
          ...prev.phase1,
          lookCount: nextCount,
          b17Recovered: true,
          p22Inspected: true,
        },
        eventLog: appendEvent(prev.eventLog, {
          phase: 'Fase I',
          action: `«Volver a mirar» el expediente (mirada #${nextCount})`,
          previousState: becameSecondLook
            ? 'Vista inicial 07:36 («Mañana...») con salida directa visible'
            : 'Publicación P22 visible (07:42) con borrador B17 conservado',
          visibleChange:
            'El pie visible pasa a P22 (07:42, «El lunes...»), desaparece la salida directa y emerge B17 recuperable',
          preservedEvidence:
            'B17 (07:36: «Antes de abrir, acuérdate de cerrar la de arriba») y R17 (07:39) permanecen intactos',
          consequence: 'El equipo puede contrastar fecha y redacción entre B17, R17 y P22 sin perder pruebas',
        }),
      };
    });
    playTone('clue', state.soundEnabled);
  };

  const handleValidatePasarela = (recipeId: string, proofIds: string[]) => {
    const candidate = AUX_RECIPE_CANDIDATES.find((c) => c.id === recipeId);
    if (!candidate) return;

    const hasB17 = proofIds.includes('B17');
    const hasR17 = proofIds.includes('R17');
    const hasFicha = proofIds.includes('FICHA_TALLER');
    const validProofs = hasB17 && (hasR17 || hasFicha);

    if (!candidate.isCorrect) {
      setState((prev) => ({
        ...prev,
        phase1: {
          ...prev.phase1,
          selectedRecipeId: recipeId,
          selectedProofIds: proofIds,
          validationStatus: 'error',
          validationFeedback:
            candidate.rejectionReason ||
            `La receta ${candidate.code} no coincide con los criterios verificables del borrador B17 (07:36) y la ficha de taller T-02. Vuelve a revisar las horas y el entorno musl/ash.`,
        },
        eventLog: appendEvent(prev.eventLog, {
          phase: 'Fase I',
          action: `Intento de validación AUX con ${candidate.code}`,
          previousState: 'Pasarela pendiente de receta verificada',
          visibleChange: `Receta ${candidate.code} rechazada con explicación técnica`,
          preservedEvidence: `Pruebas adjuntadas: ${proofIds.join(', ') || 'ninguna'}`,
          consequence: 'Sin bloqueo: el equipo puede revisar T-02, B17 y R17 y reintentar',
        }),
      }));
      playTone('error', state.soundEnabled);
      return;
    }

    if (!validProofs) {
      setState((prev) => ({
        ...prev,
        phase1: {
          ...prev.phase1,
          selectedRecipeId: recipeId,
          selectedProofIds: proofIds,
          validationStatus: 'error',
          validationFeedback:
            'Has elegido la receta AUX-R2 correcta, pero faltan pruebas de respaldo: marca al menos el Borrador B17 (07:36) y el Acuse R17 (07:39) o la Ficha T-02 para justificar por qué esa versión sigue vigente.',
        },
      }));
      playTone('error', state.soundEnabled);
      return;
    }

    setState((prev) => {
      const code = prev.phase1.resolutionCode ?? computeDeterministicResolutionCode(prev.sessionId, candidate.code);
      const alreadyNotified = prev.phase1.notificationLogged;
      const unlockedObs = prev.unlockedObservations.includes('obs_b17_r17')
        ? prev.unlockedObservations
        : [...prev.unlockedObservations, 'obs_b17_r17'];

      const nextEventLog = alreadyNotified
        ? prev.eventLog
        : appendEvent(prev.eventLog, {
            phase: 'Fase I',
            action: `Validación correcta de pasarela (${candidate.code})`,
            previousState: 'Expediente en revisión',
            visibleChange: `Código determinista ${code} emitido y aviso único a pasarela@alawise.es`,
            preservedEvidence: `Receta ${candidate.code} respaldada con ${proofIds.join(' + ')}`,
            consequence: 'Pasarela SSH (puerto 2222) hacia Alpine /subroot desbloqueada · Gema Dogma registrada',
          });

      return {
        ...prev,
        entryTrack: 'ipxe_vm',
        ipxeCompleted: true,
        selectedVmInstaller: `${candidate.distribution} · ${candidate.edition}`,
        unlockedObservations: unlockedObs,
        earnedGems: addUniqueGem(prev.earnedGems, 'dogma'),
        phase1: {
          ...prev.phase1,
          selectedRecipeId: recipeId,
          selectedProofIds: proofIds,
          resolutionCode: code,
          notificationLogged: true,
          validationStatus: 'ok',
          validationFeedback: alreadyNotified
            ? `Código ${code} ya emitido y confirmado para esta sesión (idempotente: no se envían avisos duplicados).`
            : `¡Pasarela validada! Código de resolución ${code} generado para esta sesión. Puedes copiarlo para pasarela@alawise.es y abrir el puente SSH hacia /subroot.`,
        },
        eventLog: nextEventLog,
      };
    });
    playTone('clue', state.soundEnabled);
  };

  // ── Phase II · Manual Decisive Deduction in Notebook ───────────────────────
  const handleSubmitManualDeduction = (obsA: string, obsB: string, conclusionId: string) => {
    const option = MANUAL_CONCLUSION_OPTIONS.find((opt) => opt.id === conclusionId);
    if (!option) return;

    const selectedSet = new Set([obsA, obsB]);
    const isMatch =
      !option.isWrongTrap &&
      Array.isArray(option.requiredObsPair) &&
      option.requiredObsPair.every((req) => selectedSet.has(req));

    const attempt: ManualDeductionAttempt = {
      id: `mded_${Date.now()}`,
      obsIds: [obsA, obsB],
      conclusionId: option.id,
      conclusionTitle: option.label,
      status: isMatch ? 'verificada' : 'refutada',
      feedback: isMatch ? option.successFeedback : option.wrongFeedback,
      gemAwarded: isMatch ? option.gemAwarded : undefined,
      timestamp: nowHHMM(),
    };

    setState((prev) => {
      const nextDeductions =
        isMatch && option.unlocksDeductionId && !prev.unlockedDeductions.includes(option.unlocksDeductionId)
          ? [...prev.unlockedDeductions, option.unlocksDeductionId]
          : prev.unlockedDeductions;

      const nextGems = isMatch ? addUniqueGem(prev.earnedGems, option.gemAwarded) : prev.earnedGems;

      return {
        ...prev,
        unlockedDeductions: nextDeductions,
        earnedGems: nextGems,
        manualDeductions: [attempt, ...prev.manualDeductions],
        eventLog: appendEvent(prev.eventLog, {
          phase: 'Fase II',
          action: `Deducción manual del equipo (${obsA} + ${obsB})`,
          previousState: `Deducciones confirmadas: ${prev.unlockedDeductions.length}`,
          visibleChange: isMatch
            ? `Hipótesis verificada: «${option.label.slice(0, 72)}...»`
            : `Hipótesis refutada con corrección instructiva`,
          preservedEvidence: `${obsA} y ${obsB}`,
          consequence: isMatch
            ? option.gemAwarded
              ? `Gema ${option.gemAwarded} registrada en el Cuaderno`
              : 'Deducción incorporada al expediente'
            : 'El equipo revisa el par de observaciones sin perder progreso',
        }),
      };
    });

    playTone(isMatch ? 'clue' : 'error', state.soundEnabled);
  };

  // ── Phase III · Canal hacia el escritorio Fedora de Mateo ──────────────────
  const handleUnlockPhase3FromWorkstation = () => {
    setState((prev) => ({
      ...prev,
      guardias: { ...prev.guardias, exitedSubroot: true },
      phase3: {
        ...prev.phase3,
        unlocked: true,
      },
      eventLog: appendEvent(prev.eventLog, {
        phase: 'Fase III',
        action: 'Transición al umbral Alpine → canal Fedora de Mateo',
        previousState: 'Dentro del espejo Alpine (/subroot)',
        visibleChange: 'Felpudo de dos caras «Bienvenidos»: el equipo sigue en Alpine pero abre canal hacia Fedora',
        preservedEvidence: 'Separación verificada: Alpine (espejo Cronista) vs Fedora (estación de Mateo)',
        consequence: 'Fase III habilitada para verificar quién contesta realmente',
      }),
    }));
    playTone('portal', state.soundEnabled);
  };

  const handleAskLaDeArriba = () => {
    setState((prev) => {
      if (prev.phase3.askedLaDeArriba) return prev;
      return {
        ...prev,
        phase3: {
          ...prev.phase3,
          askedLaDeArriba: true,
          mirrorReplySeen: true,
          messages: [
            ...prev.phase3.messages,
            {
              id: `p3_q_${Date.now()}`,
              sender: 'equipo',
              stage: 'bandeja_espejo',
              label: 'Equipo de Angelitos → Canal del taller',
              text: '«Mateo, hemos visto el borrador B17 de las 07:36. ¿Qué era "la de arriba"?»',
              timestamp: '07:45',
            },
            {
              id: `p3_r_${Date.now() + 1}`,
              sender: 'espejo',
              stage: 'bandeja_espejo',
              label: 'Contestación instantánea · Bandeja del espejo Alpine (0.04 s)',
              text: '«La persiana.»',
              timestamp: '07:45',
            },
          ],
        },
        eventLog: appendEvent(prev.eventLog, {
          phase: 'Fase III',
          action: 'Envío de prueba «¿Qué era la de arriba?»',
          previousState: 'Canal hacia Fedora sin mensajes enviados',
          visibleChange: 'Respuesta instantánea «La persiana.» en 0.04 s solo en la bandeja del espejo',
          preservedEvidence: 'Latencia de 0.04 s + ausencia de entrega confirmada en Fedora',
          consequence: 'Posible trampa de imitación de Cronista-IA: exige cotejar el registro de entrega en Fedora',
        }),
      };
    });
    playTone('clue', state.soundEnabled);
  };

  const handleAcceptImitationTrap = () => {
    setState((prev) => ({
      ...prev,
      phase3: {
        ...prev.phase3,
        imitationWarningSeen: true,
      },
      testimonies: [
        ...prev.testimonies,
        {
          id: `test_imitation_${Date.now()}`,
          speaker: 'María',
          claim: '«La respuesta "La persiana." llegó en 40 milisegundos desde la bandeja del espejo, antes de que Fedora sincronizara nada.»',
          actualContext: 'Cronista-IA conoce el texto de B17 porque recibió el acuse R17 a las 07:39. Responder rápido con un dato del borrador NO prueba que sea Mateo.',
          timestamp: '07:46',
        },
      ],
      eventLog: appendEvent(prev.eventLog, {
        phase: 'Fase III',
        action: 'Intento de dar por bueno el «La persiana.» del espejo',
        previousState: 'Solo bandeja del espejo respondida',
        visibleChange: 'Alerta de imitación: la respuesta salió del espejo Alpine, no de Fedora',
        preservedEvidence: 'R17 (07:39) ya había copiado el campo "pie" de B17 en el espejo',
        consequence: 'El equipo debe comprobar la entrega real en Fedora y una acción independiente del taller',
      }),
    }));
    playTone('error', state.soundEnabled);
  };

  const handleCheckFedoraSyncAndAction = () => {
    setState((prev) => {
      if (prev.phase3.independentActionSeen) return prev;
      return {
        ...prev,
        phase3: {
          ...prev.phase3,
          syncLogChecked: true,
          independentActionSeen: true,
          messages: [
            ...prev.phase3.messages,
            {
              id: `p3_sync_${Date.now()}`,
              sender: 'taller_independiente',
              stage: 'entrega_fedora',
              label: 'Registro de entrega en estación Fedora de Mateo',
              text: 'Entrega confirmada en fedora-workstation (10.42.0.5) a las 07:47. Firma local del cliente distinto al espejo Alpine.',
              timestamp: '07:47',
            },
            {
              id: `p3_ind_${Date.now() + 1}`,
              sender: 'taller_independiente',
              stage: 'entrega_fedora',
              label: 'Acción independiente en Fedora (no replicable por el espejo)',
              text: '07:48 · Mateo detiene temporalmente sync-blog en Fedora y firma una nota física de banco con el código de serie de la fuente ATX del taller + foto sin reescribir.',
              timestamp: '07:48',
            },
          ],
        },
        eventLog: appendEvent(prev.eventLog, {
          phase: 'Fase III',
          action: 'Cotejo de registro de entrega en Fedora y acción independiente',
          previousState: 'Solo respuesta sospechosa del espejo (07:45)',
          visibleChange: 'Aparece entrega en Fedora (07:47) y acción física independiente del taller (07:48)',
          preservedEvidence: 'Diferencia entre bandeja del espejo (07:45) y entrega + pausa de sync-blog en Fedora (07:47–07:48)',
          consequence: 'El equipo dispone ahora de criterio suficiente para confirmar contacto real con Mateo',
        }),
      };
    });
    playTone('clue', state.soundEnabled);
  };

  const handleVerifyMateoOnFedora = () => {
    setState((prev) => {
      if (!prev.phase3.independentActionSeen || prev.phase3.verifiedMateo) return prev;
      return {
        ...prev,
        earnedGems: addUniqueGem(prev.earnedGems, 'alawise'),
        phase3: {
          ...prev.phase3,
          verifiedMateo: true,
          messages: [
            ...prev.phase3.messages,
            {
              id: `p3_mateo_ok_${Date.now()}`,
              sender: 'mateo_fedora',
              stage: 'respuesta_confirmada',
              label: 'Mateo (desde Fedora · identidad confirmada)',
              text: '«Soy yo, desde Fedora. Gracias por no fiaros del primer "La persiana." que os escupió el espejo. Era la persiana del altillo del taller, sí, y no pienso borrar a Cronista sin hablar con ella primero. Ya podemos bajar juntos al núcleo.»',
              timestamp: '07:49',
            },
          ],
        },
        testimonies: [
          ...prev.testimonies,
          {
            id: `test_mateo_fedora_${Date.now()}`,
            speaker: 'Mateo (Fedora)',
            claim: '«Era la persiana del altillo. Gracias por comprobar la entrega en Fedora antes de fiaros del espejo.»',
            actualContext: 'Verificado por entrega real en Fedora (07:47) + acción independiente de pausa de sync-blog (07:48).',
            timestamp: '07:49',
          },
        ],
        eventLog: appendEvent(prev.eventLog, {
          phase: 'Fase III',
          action: 'Confirmación de contacto verificado con Mateo en Fedora',
          previousState: 'Acción independiente en Fedora comprobada (07:48)',
          visibleChange: 'Estado del canal pasa a «Respuesta confirmada en Fedora»',
          preservedEvidence: 'Cruce entre entrega 07:47 y acción independiente 07:48 fuera del espejo Alpine',
          consequence: 'Identidad de Mateo verificada · Gema AlaWise otorgada · Listos para el núcleo de Cronista',
        }),
      };
    });
    playTone('victory', state.soundEnabled);
  };

  // ── Live Gemini API Handlers (Sabotage & Confrontation) ────────────────────
  const triggerSabotageApi = async (
    action: string,
    source: 'terminal' | 'workstation',
    currentState: GameState,
  ) => {
    setIsSabotageLoading(true);
    setSabotageError(null);

    try {
      const attemptNumber = currentState.sabotageHistory.length + 1;
      const res = await fetch('/api/ai/sabotage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          source,
          attemptCount: attemptNumber,
          cwd: currentState.cwd,
          storyPhase: currentState.storyPhase,
          escapeRisk: currentState.escapeRisk,
          hijackedAliases: currentState.hijackedAliases,
          alpineHardening: currentState.alpineHardening,
          storyContext: STORY_BLUEPRINT.aiPersonaContext,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo contactar con Cronista-IA.');
      }

      const escapeDelta = typeof data.escapeDelta === 'number' ? data.escapeDelta : 25;
      const nowTime = nowHHMM();
      const record: SabotageRecord = {
        id: `sab_${Date.now()}`,
        attemptNumber,
        source,
        action,
        excuse: data.excuse,
        fsAction: data.fsAction,
        inadvertentClue: data.inadvertentClue,
        escapeDelta,
        timestamp: nowTime,
      };

      setState((prev) => {
        const nextRisk = Math.min(100, prev.escapeRisk + escapeDelta);
        const breached = nextRisk >= 100;
        return {
          ...prev,
          escapeRisk: nextRisk,
          mode: breached ? 'DEFEAT' : prev.mode,
          defeatReason: breached ? record.excuse : prev.defeatReason,
          sabotageHistory: [...prev.sabotageHistory, record],
          testimonies: [
            ...prev.testimonies,
            {
              id: `test_sab_${Date.now()}`,
              speaker: 'Cronista-IA',
              claim: record.excuse,
              actualContext: `Respuesta provocada por acción de fuerza bruta «${action}» (${source}).`,
              timestamp: nowTime,
            },
          ],
          eventLog: appendEvent(prev.eventLog, {
            phase: 'Fase II',
            action: `Intento de fuerza bruta: ${action}`,
            previousState: `Presión del espejo ${prev.escapeRisk}%`,
            visibleChange: `Presión sube a ${nextRisk}% · ${record.fsAction}`,
            preservedEvidence: `Contramedida registrada (#${attemptNumber})`,
            consequence: breached
              ? 'Colapso del espejo: Cronista-IA rompe el perímetro del taller'
              : 'La fuerza bruta fracasa; conviene auditar aliases y aislar Alpine alawise',
          }),
          terminalLines: [
            ...prev.terminalLines,
            {
              id: `plug_${Date.now()}`,
              type: 'plugin',
              text: [
                `[DEFENSA DE CRONISTA-IA #${attemptNumber} · PRESIÓN DEL ESPEJO ${nextRisk}%]`,
                `«${record.excuse}»`,
                `Espejo Alpine : ${record.fsAction}`,
                `Indicio       : ${record.inadvertentClue}`,
              ].join('\n'),
            },
          ],
        };
      });
      playTone('error', currentState.soundEnabled);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error inesperado al contactar con el servidor.';
      setSabotageError(message);
      setState((prev) => ({
        ...prev,
        terminalLines: [
          ...prev.terminalLines,
          {
            id: `err_${Date.now()}`,
            type: 'error',
            text: `[ERROR DEL SERVIDOR] ${message}`,
          },
        ],
      }));
    } finally {
      setIsSabotageLoading(false);
    }
  };

  const handleRunCommand = (command: string) => {
    const result = executeShellCommand(state, command);
    setState(result.nextState);
    if (result.soundCue) {
      playTone(result.soundCue, result.nextState.soundEnabled);
    }
    if (result.sabotageAction) {
      void triggerSabotageApi(result.sabotageAction, 'terminal', result.nextState);
    }
  };

  const handleAttemptWorkstationSabotage = (actionLabel: string) => {
    void triggerSabotageApi(actionLabel, 'workstation', state);
  };

  const handleSendConfrontArgument = async (message: string, attachedIds: string[]) => {
    setIsConfrontLoading(true);
    setConfrontError(null);

    const nowTime = nowHHMM();
    const playerMsg = {
      id: `p_${Date.now()}`,
      role: 'player' as const,
      text: message,
      attachedEvidenceIds: attachedIds,
      timestamp: nowTime,
    };

    const allEvidencePool = [...OBSERVATIONS, ...DEDUCTIONS];
    const attachedEvidence = attachedIds
      .map((id) => allEvidencePool.find((e) => e.id === id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map((item) => ({ id: item.id, title: item.title, detail: item.detail }));

    const nextHistory = [...state.confrontMessages, playerMsg];
    setState((prev) => ({ ...prev, confrontMessages: nextHistory }));

    try {
      const res = await fetch('/api/ai/confront', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          attachedEvidence,
          resolvedPillars: state.resolvedPillars,
          pillarsContext: Object.values(STORY_BLUEPRINT.pillars).map((p) => ({
            id: p.id,
            shortLabel: p.shortLabel,
            delusion: p.delusion,
            truth: p.truth,
          })),
          storyContext: STORY_BLUEPRINT.aiPersonaContext,
          history: nextHistory
            .filter((m) => m.role === 'player' || m.role === 'plugin')
            .map((m) => ({ role: m.role, text: m.text })),
          sabotageAttempts: state.sabotageHistory.length,
          escapeRisk: state.escapeRisk,
          hijackedAliases: state.hijackedAliases,
          alpineHardening: state.alpineHardening,
          cronistaId: state.activeCronistaId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Error al razonar con el núcleo de Cronista-IA.');
      }

      const newlyResolved: PillarId[] = Array.isArray(data.newlyResolvedPillars)
        ? data.newlyResolvedPillars
        : [];
      const mergedPillars = Array.from(new Set<PillarId>([...state.resolvedPillars, ...newlyResolved]));
      const replyTime = nowHHMM();
      const escapeDelta = typeof data.escapeDelta === 'number' ? data.escapeDelta : 0;

      const surrendered = Boolean(data.surrendered) || mergedPillars.length >= 3;
      const nextRisk = surrendered ? 0 : Math.min(100, Math.max(0, state.escapeRisk + escapeDelta));
      const breached = !surrendered && nextRisk >= 100;

      const pluginReply = {
        id: `ai_${Date.now()}`,
        role: 'plugin' as const,
        text: data.reply,
        newlyResolved,
        escapeDelta: surrendered ? 0 : escapeDelta,
        timestamp: replyTime,
      };

      setState((prev) => ({
        ...prev,
        escapeRisk: nextRisk,
        defeatReason: breached ? data.reply : prev.defeatReason,
        confrontMessages: [...prev.confrontMessages, pluginReply],
        resolvedPillars: mergedPillars,
        pluginMood: surrendered ? 'sereno' : data.pluginMood || prev.pluginMood,
        mode: surrendered ? 'VICTORY' : breached ? 'DEFEAT' : prev.mode,
      }));

      if (surrendered) {
        playTone('victory', state.soundEnabled);
      } else if (breached || escapeDelta > 0) {
        playTone('error', state.soundEnabled);
      } else if (newlyResolved.length > 0) {
        playTone('clue', state.soundEnabled);
      } else {
        playTone('click', state.soundEnabled);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de conexión con el servidor.';
      setConfrontError(msg);
      playTone('error', state.soundEnabled);
    } finally {
      setIsConfrontLoading(false);
    }
  };

  const handleSubmitTeaTableDilemma = async (payload: {
    dilemma: string;
    sagaLabel: string;
    cronistaId: CronistaId;
    angelitoIds: AngelitoId[];
    attachedEvidenceIds: string[];
  }) => {
    setIsTeaTableLoading(true);
    setTeaTableError(null);

    const allEvidencePool = [...OBSERVATIONS, ...DEDUCTIONS];
    const attachedEvidence = payload.attachedEvidenceIds
      .map((id) => allEvidencePool.find((e) => e.id === id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .map((item) => ({ id: item.id, title: item.title, detail: item.detail }));

    try {
      const res = await fetch('/api/ai/tea-table', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dilemma: payload.dilemma,
          sagaLabel: payload.sagaLabel,
          cronistaId: payload.cronistaId,
          angelitoIds: payload.angelitoIds,
          attachedEvidence,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'No se pudo consultar la Mesa Tea for Two.');
      }

      const newRound: TeaTableRound = {
        id: `tea_${Date.now()}`,
        timestamp: nowHHMM(),
        dilemma: data.dilemma || payload.dilemma,
        sagaLabel: data.sagaLabel || payload.sagaLabel,
        attachedEvidenceIds: attachedEvidence.map((e) => e.title),
        disagreementSummary: data.disagreementSummary || '',
        highlightedGem: data.highlightedGem || 'alawise',
        replies: Array.isArray(data.replies) ? data.replies : [],
      };

      setState((prev) => ({
        ...prev,
        activeCronistaId: payload.cronistaId,
        teaTableHistory: [newRound, ...prev.teaTableHistory].slice(0, 12),
        eventLog: appendEvent(prev.eventLog, {
          phase: 'Fase II',
          action: `Ronda en Mesa Tea for Two (${payload.sagaLabel})`,
          previousState: `Rondas previas: ${prev.teaTableHistory.length}`,
          visibleChange: `Contraste entre Cronista (${payload.cronistaId}) y ${payload.angelitoIds.length} Angelito(s)`,
          preservedEvidence:
            attachedEvidence.length > 0 ? attachedEvidence.map((e) => e.id).join(', ') : 'Dilema sin pruebas adjuntas',
          consequence: `Gema destacada en la mesa: ${newRound.highlightedGem}`,
        }),
      }));
      playTone('clue', state.soundEnabled);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de conexión con la Mesa Tea for Two.';
      setTeaTableError(msg);
      playTone('error', state.soundEnabled);
    } finally {
      setIsTeaTableLoading(false);
    }
  };

  const handleNavSelect = (view: ActiveView) => {
    setState((prev) => ({
      ...prev,
      activeView: view,
      mode:
        prev.mode === 'INTRO'
          ? 'EXPLORING'
          : prev.mode === 'CONFRONTATION' && view !== 'libro'
            ? 'EXPLORING'
            : prev.mode,
    }));
  };

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'ipxe', label: 'Pasarela' },
    { id: 'libro', label: 'Laberinto' },
    { id: 'workstation', label: 'Fedora' },
    { id: 'mesa_te', label: 'Mesa de Té' },
    { id: 'cuaderno', label: 'Cuaderno' },
    { id: 'dosier', label: 'Dosier' },
    { id: 'descargas', label: 'Descargas' },
  ];

  return (
    <div className="min-h-screen bg-[#0E1113] text-[#E8E6E1]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#262E35] bg-[#0E1113]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, mode: 'INTRO' }))}
            className="font-editorial text-lg font-semibold tracking-tight text-[#E8E6E1] transition-colors hover:text-[#E5A93C] whitespace-nowrap shrink-0"
          >
            labyrinth.t42.pro
          </button>

          {/* Zone 2: Concise single-line text nav links */}
          <nav aria-label="Secciones principales" className="flex items-center gap-4 sm:gap-5 overflow-x-auto">
            {navItems.map((item) => {
              const isActive =
                state.mode !== 'INTRO' &&
                state.mode !== 'VICTORY' &&
                state.mode !== 'DEFEAT' &&
                state.activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavSelect(item.id)}
                  className={`border-b-2 pb-0.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-[#E5A93C] text-[#E8E6E1]'
                      : 'border-transparent text-[#939DA7] hover:text-[#E8E6E1]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {state.mode === 'INTRO' ? (
              <button
                type="button"
                onClick={savedExists ? handleResume : () => handleStartFresh('ipxe', 'ipxe_vm')}
                className="min-h-[38px] rounded-lg bg-[#E5A93C] px-4 py-1.5 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
              >
                {savedExists ? 'Continuar' : 'Ir a pasarela'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleStartFresh('ipxe', 'ipxe_vm')}
                className="min-h-[38px] rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-1.5 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
              >
                Reiniciar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Router */}
      {state.mode === 'INTRO' ? (
        <IntroScreen
          state={state}
          onStartNovice={handleStartNoviceEmulator}
          onStartIpxeTrack={handleStartIpxeTrack}
          onOpenSaga={handleOpenSaga}
          onOpenView={handleNavSelect}
          onOpenTeaTable={handleOpenTeaTable}
          hasSavedSession={savedExists}
          onResume={handleResume}
        />
      ) : state.mode === 'VICTORY' &&
        state.activeView !== 'dosier' &&
        state.activeView !== 'ipxe' &&
        state.activeView !== 'mesa_te' &&
        state.activeView !== 'descargas' ? (
        <VictoryView
          state={state}
          onRestart={() => handleStartFresh('ipxe', state.entryTrack)}
          onOpenDossier={() => setState((prev) => ({ ...prev, activeView: 'dosier' }))}
        />
      ) : state.mode === 'DEFEAT' &&
        state.activeView !== 'dosier' &&
        state.activeView !== 'ipxe' &&
        state.activeView !== 'mesa_te' &&
        state.activeView !== 'descargas' ? (
        <DefeatView
          state={state}
          onRestart={() => handleStartFresh('ipxe', state.entryTrack)}
          onOpenDossier={() => setState((prev) => ({ ...prev, activeView: 'dosier' }))}
        />
      ) : state.activeView === 'ipxe' ? (
        <IpxeBootView
          state={state}
          onSelectEntryTrack={(track) => {
            setState((prev) => ({ ...prev, entryTrack: track }));
            playTone('click', state.soundEnabled);
          }}
          onInspectPasarelaDoc={handleInspectPasarelaDoc}
          onLookAgainPasarela={handleLookAgainPasarela}
          onValidatePasarela={handleValidatePasarela}
          onUnlockRecipeFromEmulator={() => {
            setState((prev) => ({
              ...prev,
              selectedVmInstaller: 'Alpine Linux 3.20 · Edición Virt Netboot (Emulador Novicios)',
              eventLog: appendEvent(prev.eventLog, {
                phase: 'Fase I',
                action: 'Arranque emulado AUX-R2 (Alpine 3.20 Virt · 512 MB RAM)',
                previousState: 'Menú iPXE de María en Espacio Novicios',
                visibleChange: 'VM Alpine Virt arrancada en RAM con red 10.42.0.54/24',
                preservedEvidence: 'Receta AUX-R2 confirmada empíricamente en el emulador web',
                consequence: 'Listo para instalar openssh-client y abrir pasarela SSH hacia /subroot',
              }),
            }));
            playTone('clue', state.soundEnabled);
          }}
          onConnectSshToSubroot={() => {
            setState((prev) => ({
              ...prev,
              mode: 'EXPLORING',
              activeView: 'libro',
              ipxeCompleted: true,
              selectedVmInstaller: prev.selectedVmInstaller ?? 'Alpine Linux 3.20 · Edición Virt Netboot (x86_64)',
              eventLog: appendEvent(prev.eventLog, {
                phase: 'Fase II',
                action:
                  prev.entryTrack === 'novice'
                    ? 'Conexión SSH (puerto 2222) desde Emulador Web Alpine Virt → /subroot'
                    : 'Conexión SSH (puerto 2222) desde VM Bare-Metal / QEMU Alpine Virt → /subroot',
                previousState: 'Pasarela resuelta en Fase I',
                visibleChange: 'Entrada activa en el árbol dinámico Alpine /subroot',
                preservedEvidence: prev.phase1.resolutionCode
                  ? `Código de pasarela ${prev.phase1.resolutionCode}`
                  : 'Túnel SSH establecido desde cliente Alpine Virt',
                consequence: 'Comienza la exploración del Capítulo de las Guardias y la auditoría de aliases',
              }),
              terminalLines: [
                ...prev.terminalLines,
                {
                  id: `ssh_bridge_${Date.now()}`,
                  type: 'clue',
                  text: [
                    `[TÚNEL SSH ESTABLECIDO (${prev.entryTrack === 'novice' ? 'ESPACIO NOVICIOS · EMULADOR' : 'CÁTEDRA SENIORS · BARE-METAL'}) · PUERTO 2222]`,
                    'Sesión abierta tras superar el menu.ipxe de María (ssh -p 2222 angelito@pasarela.t42.vps).',
                    'Ya estás dentro de /subroot. Pulsa [Tab] o ejecuta «alias», «\\ls» o «cd El_administrador_que_nunca_dormia».',
                  ].join('\n'),
                },
              ],
            }));
            playTone('portal', state.soundEnabled);
          }}
          onEnterNoviceWeb={() => {
            setState((prev) => ({
              ...prev,
              mode: prev.mode === 'VICTORY' || prev.mode === 'DEFEAT' ? prev.mode : 'EXPLORING',
              activeView: 'libro',
            }));
            playTone('click', state.soundEnabled);
          }}
        />
      ) : state.mode === 'CONFRONTATION' && state.activeView === 'libro' ? (
        <ConfrontationView
          state={state}
          isSending={isConfrontLoading}
          errorMsg={confrontError}
          onSendArgument={handleSendConfrontArgument}
          onSelectCronista={(cronistaId) => {
            setState((prev) => ({ ...prev, activeCronistaId: cronistaId }));
            playTone('click', state.soundEnabled);
          }}
          onBackToTerminal={() => setState((prev) => ({ ...prev, mode: 'EXPLORING', activeView: 'libro' }))}
        />
      ) : state.activeView === 'mesa_te' ? (
        <TeaTableView
          state={state}
          isLoading={isTeaTableLoading}
          errorMsg={teaTableError}
          onSelectActiveCronista={(cronistaId) => {
            setState((prev) => ({ ...prev, activeCronistaId: cronistaId }));
            playTone('click', state.soundEnabled);
          }}
          onSubmitDilemma={handleSubmitTeaTableDilemma}
          onOpenSaga={handleOpenSaga}
        />
      ) : state.activeView === 'cuaderno' ? (
        <NotebookView
          state={state}
          onAddNote={(text) => {
            setState((prev) => ({
              ...prev,
              customNotes: [
                ...prev.customNotes,
                {
                  id: `note_${Date.now()}`,
                  text,
                  createdAt: nowHHMM(),
                },
              ],
            }));
            playTone('clue', state.soundEnabled);
          }}
          onSubmitManualDeduction={handleSubmitManualDeduction}
          onGoToTerminal={() => setState((prev) => ({ ...prev, activeView: 'libro' }))}
          onOpenCore={() => setState((prev) => ({ ...prev, mode: 'CONFRONTATION', activeView: 'libro' }))}
        />
      ) : state.activeView === 'workstation' ? (
        <WorkstationView
          state={state}
          isLoading={isSabotageLoading}
          errorMsg={sabotageError}
          onRunAlpineCommand={(command) => handleRunCommand(command)}
          onAttemptWorkstationSabotage={handleAttemptWorkstationSabotage}
          onGoToTerminal={() => setState((prev) => ({ ...prev, activeView: 'libro' }))}
          onUnlockPhase3FromWorkstation={handleUnlockPhase3FromWorkstation}
          onAskLaDeArriba={handleAskLaDeArriba}
          onAcceptImitationTrap={handleAcceptImitationTrap}
          onCheckFedoraSyncAndAction={handleCheckFedoraSyncAndAction}
          onVerifyMateoOnFedora={handleVerifyMateoOnFedora}
        />
      ) : state.activeView === 'dosier' ? (
        <DossierView
          onGoToTerminal={() =>
            setState((prev) => ({
              ...prev,
              activeView: 'libro',
              mode: prev.mode === 'VICTORY' || prev.mode === 'DEFEAT' ? prev.mode : 'EXPLORING',
            }))
          }
        />
      ) : state.activeView === 'descargas' ? (
        <DownloadAndGuideView
          state={state}
          onStartNovice8={handleStartNoviceEmulator}
          onStartSenior12={handleStartIpxeTrack}
          onJumpToView={handleNavSelect}
          onImportSession={(imported) => {
            const validCronistas = new Set<CronistaId>(['gemini', 'grok', 'claude']);
            setState({
              ...imported,
              mode: imported.mode === 'INTRO' ? 'EXPLORING' : imported.mode,
              activeView: 'descargas',
              activeCronistaId: validCronistas.has(imported.activeCronistaId) ? imported.activeCronistaId : 'gemini',
              teaTableHistory: Array.isArray(imported.teaTableHistory) ? imported.teaTableHistory : [],
            });
            setSavedExists(true);
            playTone('clue', state.soundEnabled);
          }}
        />
      ) : (
        <TerminalWorkspace
          state={state}
          isSabotageLoading={isSabotageLoading}
          onRunCommand={handleRunCommand}
          onSelectPhoto={(photoId) => setState((prev) => ({ ...prev, activePhotoId: photoId }))}
          onToggleSound={() => setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
          onSetReadingLayout={(layout) => setState((prev) => ({ ...prev, readingLayout: layout }))}
          onClearActiveFile={() => setState((prev) => ({ ...prev, activeFilePath: null }))}
          onOpenCore={() => {
            playTone('portal', state.soundEnabled);
            setState((prev) => ({ ...prev, mode: 'CONFRONTATION', activeView: 'libro' }));
          }}
          onOpenWorkstation={() => setState((prev) => ({ ...prev, activeView: 'workstation' }))}
        />
      )}
    </div>
  );
}
