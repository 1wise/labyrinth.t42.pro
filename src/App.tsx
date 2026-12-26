import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Clock, ExternalLink, RotateCcw, Shield, Users } from 'lucide-react';
import { ConfrontationView } from './components/ConfrontationView';
import { DefeatView } from './components/DefeatView';
import { DossierView } from './components/DossierView';
import { DownloadAndGuideView } from './components/DownloadAndGuideView';
import { IntroScreen, type FoxManualVerificationPayload } from './components/IntroScreen';
import { IpxeBootView } from './components/IpxeBootView';
import {
  LabyrinthTransitionOverlay,
  type ForgeEngineStatus,
  type LabyrinthTransitionBookSummary,
} from './components/LabyrinthTransitionOverlay';
import { NotebookView } from './components/NotebookView';
import { Phase2GoView, type CaseToLabSyncEvent } from './components/Phase2GoView';
import { SysadminSquadPanel } from './components/SysadminSquadPanel';
import { TeaTableView } from './components/TeaTableView';
import { TerminalWorkspace } from './components/TerminalWorkspace';
import { VictoryView } from './components/VictoryView';
import { WorkstationView } from './components/WorkstationView';
import {
  EI_GO_RELEASE,
  INVARIANT_BRANCHES,
  type InvariantBranch,
  type PlayMode,
} from './engine/phase2Engine';
import {
  FOX_HANDOFF_PROTOCOL_VERSION,
  FOX_URLS,
  createInitialFoxAccess,
  detectEmbeddedFrame,
  formatFoxPassportSummary,
  isTrustedFoxOrigin,
  parseFoxHandoffFromLocation,
  parseFoxHandoffPayload,
  type ParsedFoxHandoff,
} from './data/foxCoordination';
import { AUX_RECIPE_CANDIDATES, computeDeterministicResolutionCode } from './data/ipxeTreasureHunt';
import { STORY_BLUEPRINT } from './data/storyBlueprint';
import {
  applyLivingBookRewrite,
  createInitialLivingBook,
  upsertPuckTrainingChoiceInLedger,
} from './engine/livingLabyrinth';
import {
  advanceRound42,
  createInitialExpedition,
  createInitialParteAusencia,
  createInitialRound42,
  formatRound42Clock,
  verifyParteAusenciaOrder,
} from './engine/mateo';
import { executeShellCommand } from './engine/shell';
import { applyIntegrityDamage, assessDeliriumState, assessMiniyoReeducation } from './engine/delirium';
import { resolveObservation } from './engine/worldContent';
import {
  TRAINING_PROFILES,
  appendHesitationNote,
  createInitialPhase1Hesitations,
  summarizePhase1Hesitations,
} from './data/trainingProfiles';
import type {
  ActiveView,
  BookRewriteVoice,
  DualRagCitationPayload,
  EntryTrack,
  EventAuditEntry,
  FoxBookBundle,
  FoxGuideEngine,
  GameState,
  GemId,
  LocalLlmModelId,
  PerspectiveId,
  Phase1HesitationState,
  PillarId,
  ProviderId,
  QwenGuideRagMode,
  RecreatedWorldContent,
  ReinventedSceneRecord,
  TokenBudgetTelemetry,
  TrainingProfileId,
  VoiceId,
} from './types/game';
import type { ActiveSquadSelection } from './types/teams';
import { playTone } from './utils/sound';

const STORAGE_KEY = 'lsdlaberinto_t42_v9_r26';

function nowHHMM(): string {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function createSessionId(): string {
  return `t42_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

async function postJsonSafe<T>(
  url: string,
  payload: unknown,
  extraHeaders?: Record<string, string>,
): Promise<{ ok: boolean; status: number; data: T | null; rawError: string | null }> {
  const attempt = async () => {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(extraHeaders || {}),
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    let parsed: T | null = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as T;
      } catch {
        parsed = null;
      }
    }
    if (!parsed) {
      return {
        ok: false,
        status: res.status,
        data: null,
        rawError:
          res.status === 504
            ? `Timeout en la pasarela (HTTP 504) al llamar a ${url}. Comprueba proxy_read_timeout 300s en Nginx o cambia a Guion local.`
            : res.status === 502 || res.status === 503
              ? `El servidor no respondió (HTTP ${res.status}) en ${url}.`
              : res.status === 404
                ? `Ruta ${url} no encontrada en el servidor (HTTP 404): actualiza y reinicia el servicio de labyrinth.t42.pro.`
                : `Respuesta no JSON (HTTP ${res.status}) en ${url}.`,
      };
    }
    return { ok: res.ok, status: res.status, data: parsed, rawError: null };
  };

  try {
    return await attempt();
  } catch (err) {
    // Reintento breve ante corte momentáneo de conexión (p. ej. reinicio del servidor)
    await new Promise((r) => setTimeout(r, 900));
    try {
      return await attempt();
    } catch (err2) {
      const msg = err2 instanceof Error ? err2.message : err instanceof Error ? err.message : 'red';
      return {
        ok: false,
        status: 0,
        data: null,
        rawError: `No se pudo contactar con ${url} (${msg}). Comprueba que el servicio está activo o cambia a Guion local.`,
      };
    }
  }
}

function createAuditEntry(
  phase: EventAuditEntry['phase'],
  actor: string,
  action: string,
  consequence: string,
): EventAuditEntry {
  return {
    id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowHHMM(),
    phase,
    actor,
    action,
    consequence,
  };
}

function createInitialState(): GameState {
  const sessionId = createSessionId();
  return {
    sessionId,
    mode: 'INTRO',
    activeView: 'ipxe',
    entryTrack: 'novice',
    readingLayout: 'split',
    phase: 1,
    cwd: STORY_BLUEPRINT.rootPathName,
    activeFilePath: null,
    activePhotoId: null,
    prologue: {
      noticeRead: false,
      inspectedTestimonies: [],
      independentSourceAnswer: null,
      independentSourceSolved: false,
      independentSourceFeedback: null,
      timelineChoice: null,
      timelineSolved: false,
      timelineFeedback: null,
      puckSilent: false,
      puckHintsShown: 0,
      solved: false,
      foxPreliminaryCredited: false,
    },
    foxAccess: createInitialFoxAccess(),
    trainingProfile: 'systems',
    phase1Hesitations: createInitialPhase1Hesitations(),
    reinventedScene: null,
    recreatedWorld: null,
    reinventedScenesCount: 0,
    generatedImagesCount: 0,
    foxCompanion: {
      engine: 'gemma_local',
      localModel: 'local_gemma',
      history: [],
      pendingCommand: null,
      guidedMovesCount: 0,
    },
    livingBook: createInitialLivingBook(),
    puckTrainingChoices: [],
    round42: createInitialRound42(),
    expedition: createInitialExpedition(1),
    closedChronicles: [],
    parteAusencia: createInitialParteAusencia(),
    helpProfile: {
      alias: '',
      perspectiveId: 'D',
      puckSilent: false,
      savedAt: null,
    },
    activeVoiceId: 'maria',
    activeProviderId: 'guion_local',
    activeCronistaId: 'gemini',
    voiceHistory: [],
    teaTableHistory: [],
    ipxeCompleted: false,
    phase1: {
      lookCount: 1,
      b17Recovered: false,
      r17Inspected: false,
      p22Inspected: false,
      workshopSheetInspected: false,
      selectedRecipeId: null,
      selectedProofIds: [],
      validationStatus: 'idle',
      validationFeedback: null,
      resolutionCode: null,
      organizationNotified: false,
      completedAt: null,
    },
    guardias: {
      visitedDormia: false,
      visitedDespertaba: false,
      inspectedCeroZero: false,
      exitedSubroot: false,
      exitedAt: null,
    },
    discoveredAliases: [],
    neutralizedAliases: [],
    alpineHardening: [],
    phase3: {
      unlocked: false,
      stillInAlpineConfirmed: false,
      askedLaDeArriba: false,
      acceptedImitationTrap: false,
      fedoraDeliveryConfirmed: false,
      independentActionSeen: false,
      verifiedMateo: false,
      mateoPromptResponse: null,
    },
    discoveredObservationIds: [],
    customNotes: [],
    manualDeductions: [],
    earnedGems: [],
    eventAuditLog: [
      createAuditEntry(
        'Prólogo',
        'Sistema',
        'Inicio de Ronda ~40h (~2 h salir de /subroot + ~38 h entrar y salir hasta salir del Alpine con Puck)',
        'Tablón de la escalera abierto · Aspirante a la Guild malapinta.es',
      ),
    ],
    readFiles: [],
    queryCount: 0,
    resolvedPillars: [],
    integrity: 100,
    sabotageAttempts: 0,
    lastSabotageMessage: null,
    terminalLines: [
      {
        id: 'boot_welcome',
        type: 'system',
        text: [
          'bebe (Alpine Linux · BusyBox ash) · /subroot · Jornada 1',
          'Presupuesto de jornada: 10 ops (conserva al menos 2 ops para «volver_campamento» a tiempo).',
          'Escribe «ls», «alias», «\\ls -la», o pulsa [Tab] para explorar las ramas.',
        ].join('\n'),
      },
    ],
    confrontationHistory: [
      {
        id: 'core_welcome',
        sender: 'core',
        text: STORY_BLUEPRINT.coreWelcomeMessage,
        providerUsed: 'guion_local',
      },
    ],
    soundEnabled: true,
    postReadingUnlocked: false,
  };
}

function loadSavedState(): { state: GameState; exists: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: createInitialState(), exists: false };
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const fresh = createInitialState();
    if (!parsed || typeof parsed !== 'object' || !parsed.prologue || !parsed.round42 || !parsed.expedition) {
      return { state: fresh, exists: false };
    }
    const hydratedFox = {
      ...fresh.foxAccess,
      ...(parsed.foxAccess ?? {}),
      embeddedInFox: detectEmbeddedFrame(),
    };
    const legacyProgressed = Boolean(
      parsed.ipxeCompleted ||
        parsed.prologue?.foxPreliminaryCredited ||
        (parsed.mode && parsed.mode !== 'INTRO' && parsed.activeView !== 'descargas'),
    );
    if (!hydratedFox.verified && legacyProgressed) {
      hydratedFox.verified = true;
      hydratedFox.method = 'sesion_importada';
      hydratedFox.verifiedAt = hydratedFox.verifiedAt || nowHHMM();
    }

    return {
      state: {
        ...fresh,
        ...parsed,
        prologue: { ...fresh.prologue, ...parsed.prologue },
        foxAccess: hydratedFox,
        trainingProfile:
          parsed.trainingProfile === 'data' ||
          parsed.trainingProfile === 'systems' ||
          parsed.trainingProfile === 'monitor' ||
          parsed.trainingProfile === 'penetration'
            ? parsed.trainingProfile
            : fresh.trainingProfile,
        phase1Hesitations: {
          ...fresh.phase1Hesitations,
          ...(parsed.phase1Hesitations ?? {}),
          hesitationLog: Array.isArray(parsed.phase1Hesitations?.hesitationLog)
            ? parsed.phase1Hesitations.hesitationLog
            : [],
        },
        reinventedScene: parsed.reinventedScene ?? null,
        recreatedWorld: parsed.recreatedWorld ?? null,
        reinventedScenesCount: Number(parsed.reinventedScenesCount) || 0,
        generatedImagesCount: Number(parsed.generatedImagesCount) || 0,
        foxCompanion: {
          ...fresh.foxCompanion,
          ...(parsed.foxCompanion ?? {}),
          localModel: (() => {
            const rawModel = String(parsed.foxCompanion?.localModel || '');
            const map: Record<string, LocalLlmModelId> = {
              local_gemma: 'local_gemma',
              'gemma-3-12b-it': 'local_gemma',
              local_qwen: 'local_gemma',
              'qwen3-4b': 'local_gemma',
              local_deepseek: 'local_deepseek',
              'deepseek-r1-distill-qwen-7b': 'local_deepseek',
              local_ministral: 'local_ministral',
              'ministral-3-8b': 'local_ministral',
              local_gpt_oss: 'local_gpt_oss',
              'gpt-oss-20b': 'local_gpt_oss',
              local_llama: 'local_llama',
              'llama-3.1-8b-instruct': 'local_llama',
            };
            return map[rawModel] ?? 'local_gemma';
          })(),
          history: Array.isArray(parsed.foxCompanion?.history) ? parsed.foxCompanion.history : [],
        },
        livingBook: {
          ...fresh.livingBook,
          ...(parsed.livingBook ?? {}),
          profileAxes: {
            ...fresh.livingBook.profileAxes,
            ...(parsed.livingBook?.profileAxes ?? {}),
          },
        },
        puckTrainingChoices: Array.isArray(parsed.puckTrainingChoices) ? parsed.puckTrainingChoices : [],
        round42: { ...fresh.round42, ...parsed.round42 },
        expedition: { ...fresh.expedition, ...parsed.expedition },
        parteAusencia: { ...fresh.parteAusencia, ...parsed.parteAusencia },
        helpProfile: { ...fresh.helpProfile, ...parsed.helpProfile },
        phase1: { ...fresh.phase1, ...parsed.phase1 },
        guardias: { ...fresh.guardias, ...parsed.guardias },
        phase3: { ...fresh.phase3, ...parsed.phase3 },
      },
      exists: true,
    };
  } catch {
    return { state: createInitialState(), exists: false };
  }
}

function appendUnique<T>(arr: T[], item: T): T[] {
  return arr.includes(item) ? arr : [...arr, item];
}

function parseEiGoUrlLaunch(): {
  directOpen: boolean;
  mode: PlayMode;
  roomCode: string;
  branch: InvariantBranch;
  treeId?: string;
} {
  if (typeof window === 'undefined') {
    return { directOpen: false, mode: 'solo_all_branches', roomCode: 'SALA-EIGO1', branch: 'sys' };
  }
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  const rawMode = params.get('mode');
  const rawRoom = (params.get('room') || 'SALA-EIGO1').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24) || 'SALA-EIGO1';
  const rawBranch = params.get('branch') || 'sys';
  const branch: InvariantBranch = (INVARIANT_BRANCHES as readonly string[]).includes(rawBranch)
    ? (rawBranch as InvariantBranch)
    : 'sys';
  const treeId = params.get('tree') || undefined;
  return {
    directOpen: view === 'fase2_go' || view === 'eigo1',
    mode: rawMode === 'multi' || rawMode === 'multiplayer_tab' ? 'multiplayer_tab' : 'solo_all_branches',
    roomCode: rawRoom,
    branch,
    treeId,
  };
}

export function App() {
  const [initialEiGoLaunch] = useState(() => parseEiGoUrlLaunch());
  const [eiGoLaunchConfig, setEiGoLaunchConfig] = useState<{
    mode: PlayMode;
    roomCode: string;
    branch: InvariantBranch;
    treeId?: string;
  }>({
    mode: initialEiGoLaunch.mode,
    roomCode: initialEiGoLaunch.roomCode,
    branch: initialEiGoLaunch.branch,
    treeId: initialEiGoLaunch.treeId,
  });
  const [initialLoaded] = useState(() => loadSavedState());
  const [state, setState] = useState<GameState>(() =>
    initialEiGoLaunch.directOpen
      ? { ...initialLoaded.state, mode: 'EXPLORING', activeView: 'fase2_go' }
      : initialLoaded.state,
  );
  const [savedExists, setSavedExists] = useState<boolean>(initialLoaded.exists);
  const [activeSquad, setActiveSquad] = useState<ActiveSquadSelection | null>(null);
  const [mamaCentralTrigger, setMamaCentralTrigger] = useState(0);
  const [handoffNotice, setHandoffNotice] = useState<string | null>(null);
  const [isConfrontLoading, setIsConfrontLoading] = useState(false);
  const [confrontError, setConfrontError] = useState<string | null>(null);
  const [isVoiceLoading, setIsVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isFoxLoading, setIsFoxLoading] = useState(false);
  const [isRewritingBook, setIsRewritingBook] = useState(false);
  const [isReinventingScene, setIsReinventingScene] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [sceneImageError, setSceneImageError] = useState<string | null>(null);
  const [foxError, setFoxError] = useState<string | null>(null);
  const [serverHasGemini, setServerHasGemini] = useState(false);

  // Estado de transición asíncrona Pasarela iPXE -> Laberinto (sin cortes 504)
  const [transitionForge, setTransitionForge] = useState<{
    open: boolean;
    jobId: string | null;
    status: 'running' | 'completed' | 'failed';
    stage: string;
    progressPct: number;
    elapsedSec: number;
    engineMode: FoxGuideEngine;
    fromSshBridge: boolean;
    engineStates: {
      mariane: ForgeEngineStatus;
      puck: ForgeEngineStatus;
      miniyo: ForgeEngineStatus;
      image: ForgeEngineStatus;
    };
    stagesLog: Array<{ atSec: number; message: string }>;
    bookSummary: LabyrinthTransitionBookSummary;
    error: string | null;
  }>({
    open: false,
    jobId: null,
    status: 'running',
    stage: 'Preparando transición al laberinto...',
    progressPct: 0,
    elapsedSec: 0,
    engineMode: 'gemma_local',
    fromSshBridge: false,
    engineStates: { mariane: 'pending', puck: 'pending', miniyo: 'pending', image: 'fallback' },
    stagesLog: [],
    bookSummary: {
      handoffId: null,
      bookTitle: null,
      bookKey: null,
      bookChars: 0,
      chaptersCount: 0,
      teamName: null,
      teamMembers: [],
      extraDataKeys: [],
    },
    error: null,
  });
  const transitionRunIdRef = useRef<number>(0);

  // Token de sesión individual para /api/world/* (estrictamente en memoria, nunca en localStorage)
  const [worldToken, setWorldToken] = useState<string | null>(null);
  const worldTokenRef = useRef<string | null>(null);
  const accreditedWorldKeyRef = useRef<string | null>(null);

  const setInMemoryWorldToken = useCallback((token: string | null) => {
    worldTokenRef.current = token;
    setWorldToken(token);
  }, []);

  const mergeServerAccreditedProofs = useCallback((evidenceIds?: string[]) => {
    if (!Array.isArray(evidenceIds) || evidenceIds.length === 0) return;
    const validGuardia = evidenceIds.filter(
      (id): id is 'F31' | 'A31' | 'R31' => id === 'F31' || id === 'A31' || id === 'R31',
    );
    if (validGuardia.length === 0) return;
    setState((prev) => {
      const merged = Array.from(new Set([...prev.expedition.independentProofsRead, ...validGuardia]));
      if (merged.length === prev.expedition.independentProofsRead.length) return prev;
      return {
        ...prev,
        expedition: {
          ...prev.expedition,
          independentProofsRead: merged,
        },
      };
    });
  }, []);

  const ensureWorldAccredited = useCallback(
    async (sessionId: string, teamId?: string): Promise<string | null> => {
      if (!sessionId) return null;
      const scopeKey = `${sessionId}::${teamId || ''}`;
      const existingToken = accreditedWorldKeyRef.current === scopeKey ? worldTokenRef.current : null;
      if (existingToken) return existingToken;
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (worldTokenRef.current && accreditedWorldKeyRef.current === scopeKey) {
          headers.Authorization = `Bearer ${worldTokenRef.current}`;
        }
        const res = await fetch('/api/world/accredit', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            sessionId,
            teamId: teamId || undefined,
            profileId: state.trainingProfile,
            journeyRevision: state.expedition.dayNumber,
          }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          ok?: boolean;
          worldToken?: string;
          world?: { accreditedEvidenceIds?: string[] };
        };
        if (data?.ok && data.worldToken) {
          accreditedWorldKeyRef.current = scopeKey;
          setInMemoryWorldToken(data.worldToken);
          mergeServerAccreditedProofs(data.world?.accreditedEvidenceIds);
          return data.worldToken;
        }
      } catch {
        // Offline / server unavailable: keep playing without crashing UI
      }
      return null;
    },
    [mergeServerAccreditedProofs, setInMemoryWorldToken, state.expedition.dayNumber, state.trainingProfile],
  );

  useEffect(() => {
    const scopeKey = `${state.sessionId}::${activeSquad?.teamId || ''}`;
    if (accreditedWorldKeyRef.current && accreditedWorldKeyRef.current !== scopeKey) {
      accreditedWorldKeyRef.current = null;
      setInMemoryWorldToken(null);
    }
    void ensureWorldAccredited(state.sessionId, activeSquad?.teamId);
  }, [activeSquad?.teamId, ensureWorldAccredited, setInMemoryWorldToken, state.sessionId]);

  const syncWebSubrootCotejo = useCallback(
    async (
      subrootAbsolutePath: string | null,
      sessionId: string,
      teamId: string | undefined,
      cotejoAction: 'vfs_cat_cotejo' | 'cerco_cotejo',
    ) => {
      if (!subrootAbsolutePath || !subrootAbsolutePath.startsWith('/subroot/')) return;
      const relativePath = subrootAbsolutePath.slice('/subroot/'.length).replace(/^\/+/, '');
      if (!relativePath) return;

      const token = await ensureWorldAccredited(sessionId, teamId);
      if (!token) return;

      const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };

      try {
        // 1. Registrar descubrimiento real del archivo en el servidor (sin exponer SHA-256)
        const inspectRes = await fetch('/api/world/vfs-inspect', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            sessionId,
            teamId: teamId || undefined,
            relativePath,
            channel: 'web',
          }),
        });
        if (!inspectRes.ok) return;
        const inspectData = (await inspectRes.json()) as {
          ok?: boolean;
          relativePath?: string;
          evidenceId?: string | null;
          isMimeticEcho?: boolean;
          content?: string;
        };
        if (
          !inspectData?.ok ||
          !inspectData.evidenceId ||
          inspectData.isMimeticEcho ||
          typeof inspectData.content !== 'string'
        ) {
          return;
        }

        // 2. Extraer un fragmento literal real del contenido inspeccionado para el cotejo en servidor
        const candidateLine =
          inspectData.content
            .split('\n')
            .map((line) => line.trim())
            .find((line) => line.length >= 16 && !/^[─━=\-\s]+$/.test(line)) || inspectData.content.trim().slice(0, 80);
        if (!candidateLine || candidateLine.length < 12) return;

        const accreditRes = await fetch('/api/world/accredit-evidence', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            sessionId,
            teamId: teamId || undefined,
            evidenceId: inspectData.evidenceId,
            channel: 'web',
            cotejoAction,
            relativePath: inspectData.relativePath || relativePath,
            observedExcerpt: candidateLine.slice(0, 120),
          }),
        });
        if (!accreditRes.ok) return;
        const accreditData = (await accreditRes.json()) as {
          ok?: boolean;
          world?: { accreditedEvidenceIds?: string[] };
        };
        if (accreditData?.ok) {
          mergeServerAccreditedProofs(accreditData.world?.accreditedEvidenceIds);
        }
      } catch {
        // Best-effort server sync; local VFS remains responsive
      }
    },
    [ensureWorldAccredited, mergeServerAccreditedProofs],
  );

  useEffect(() => {
    if (!transitionForge.open || transitionForge.status !== 'running') return;
    const timer = window.setInterval(() => {
      setTransitionForge((prev) =>
        prev.open && prev.status === 'running' ? { ...prev, elapsedSec: prev.elapsedSec + 1 } : prev,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [transitionForge.open, transitionForge.status]);

  const buildFoxBookRequestPayload = (currentState: GameState) => {
    const fb = currentState.foxAccess.fullBook;
    return {
      bookKeyGrouped: currentState.foxAccess.bookKeyGrouped,
      bookPagesCount: currentState.foxAccess.bookPagesCount,
      ticketSeal: currentState.foxAccess.ticketSeal,
      stationName: currentState.foxAccess.stationName,
      travelerAlias: currentState.foxAccess.travelerAlias || currentState.helpProfile.alias,
      handoffId: currentState.foxAccess.handoffId || fb?.handoffId || null,
      sourceServer: fb?.sourceServer || null,
      bookTitle: fb?.bookTitle,
      bookEdition: fb?.bookEdition,
      bookFullText: fb?.bookFullText,
      bookChapters: fb?.bookChapters,
      bookChoices: fb?.bookChoices,
      teamName: fb?.teamName,
      teamMembers: fb?.teamMembers,
      extraData: fb?.extraData,
    };
  };

  // Detectar si el servidor tiene GEMINI_API_KEY habilitada; si no, operar 100% local en Excalibur sin mostrar Gemini
  useEffect(() => {
    let cancelled = false;
    fetch('/api/ai/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { geminiAvailable?: boolean } | null) => {
        if (cancelled || !data) return;
        const hasGemini = Boolean(data.geminiAvailable);
        setServerHasGemini(hasGemini);
        if (!hasGemini) {
          setState((prev) => {
            const fixFox = prev.foxCompanion.engine === 'gemini_api';
            const fixProvider = prev.activeProviderId === 'gemini';
            if (!fixFox && !fixProvider) return prev;
            return {
              ...prev,
              foxCompanion: fixFox ? { ...prev.foxCompanion, engine: 'gemma_local' } : prev.foxCompanion,
              activeProviderId: fixProvider ? 'excalibur_local' : prev.activeProviderId,
            };
          });
        }
      })
      .catch(() => {
        if (!cancelled) setServerHasGemini(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const applyFoxHandoff = (handoff: ParsedFoxHandoff) => {
    setState((prev) => {
      const nextRound = prev.round42.preliminaryCompleted
        ? prev.round42
        : advanceRound42(prev.round42, 60, { preliminaryCompleted: true });
      const nextAlias = handoff.travelerAlias || prev.foxAccess.travelerAlias;
      const shouldAutoEnter = handoff.autoEnter && prev.mode === 'INTRO';
      const nextFullBook = handoff.fullBook ?? prev.foxAccess.fullBook ?? null;
      const nextHandoffId = handoff.handoffId ?? nextFullBook?.handoffId ?? prev.foxAccess.handoffId ?? null;
      const bookSummaryTag = nextFullBook?.bookTitle
        ? `libro «${nextFullBook.bookTitle}» (${nextFullBook.bookFullText?.length || 0} chars${nextFullBook.teamName ? ` · equipo ${nextFullBook.teamName}` : ''})`
        : handoff.bookPagesCount > 0
          ? `${handoff.bookPagesCount} pasos de libro`
          : 'billete de La Marmota + AUX-R2';

      const nextLiving = applyLivingBookRewrite(prev.livingBook, {
        tome: 1,
        location: 'fox.t42.pro → pasarela SSH 2222',
        action: `handoff:${handoff.method}`,
        rewriteEffect: nextFullBook?.bookFullText
          ? `Paquete completo t42-fox-handoff-v2 recibido (${bookSummaryTag}) y puerta SSH hacia miniyo.v2 abierta.`
          : 'Tomo I sellado automáticamente desde fox.t42.pro y puerta SSH hacia miniyo.v2 abierta.',
        stanza: `Llegaste desde fox.t42.pro con traspaso verificado (${bookSummaryTag}) y abriste el umbral hacia miniyo.v2.`,
        deltas: { observacion: +4, verificacion: +4, tecnica: +3 },
        dayNumber: prev.expedition.dayNumber,
      });
      return {
        ...prev,
        mode: shouldAutoEnter ? 'EXPLORING' : prev.mode,
        activeView: shouldAutoEnter ? 'ipxe' : prev.activeView,
        livingBook: nextLiving,
        round42: nextRound,
        prologue: {
          ...prev.prologue,
          foxPreliminaryCredited: true,
        },
        foxAccess: {
          verified: true,
          method: handoff.method,
          bookKeyGrouped: handoff.bookKeyGrouped ?? prev.foxAccess.bookKeyGrouped,
          bookPagesCount: handoff.bookPagesCount || prev.foxAccess.bookPagesCount,
          ticketSeal: handoff.ticketSeal ?? prev.foxAccess.ticketSeal,
          stationName: handoff.stationName || prev.foxAccess.stationName,
          travelerAlias: nextAlias,
          verifiedAt: nowHHMM(),
          embeddedInFox: detectEmbeddedFrame(),
          handoffId: nextHandoffId,
          fullBook: nextFullBook,
          labyrinthScriptForged: false,
        },
        helpProfile:
          nextAlias && !prev.helpProfile.alias
            ? { ...prev.helpProfile, alias: nextAlias }
            : prev.helpProfile,
        eventAuditLog: [
          ...prev.eventAuditLog,
          createAuditEntry(
            'Ronda 42h',
            'Pasarela Fox',
            `Traspaso verificado desde fox.t42.pro (${handoff.method} · ${bookSummaryTag})`,
            'Fase previa acreditada (01:00 / 42:00) · Listo para forjar guion al cruzar a /subroot',
          ),
        ],
      };
    });
    setHandoffNotice(null);
  };

  // Coordinación automática con fox.t42.pro (transferencia servidor-a-servidor v2, URL query/hash y postMessage)
  useEffect(() => {
    let cancelled = false;
    const { handoff, serverTransferId, hadHandoffParams } = parseFoxHandoffFromLocation();

    if (serverTransferId) {
      setHandoffNotice('Descargando paquete completo del libro y equipo desde la pasarela (t42-fox-handoff-v2)...');
      fetch(`/api/fox-handoff/transfer/${encodeURIComponent(serverTransferId)}`)
        .then(async (res) => {
          const data = (await res.json()) as {
            ok?: boolean;
            error?: string;
            payload?: Record<string, unknown>;
          };
          if (cancelled) return;
          if (!res.ok || !data?.ok || !data.payload) {
            if (handoff) {
              applyFoxHandoff(handoff);
            } else {
              setHandoffNotice(
                data?.error ||
                  'No se pudo recuperar el paquete completo de transferencia (handoff_id caducado o inválido). Puedes adjuntar el libro manualmente abajo.',
              );
            }
            return;
          }
          const parsed = parseFoxHandoffPayload(
            { ...data.payload, handoffId: serverTransferId, autoEnter: true },
            'handoff_server_transfer',
          );
          if (parsed) {
            applyFoxHandoff(parsed);
          } else if (handoff) {
            applyFoxHandoff(handoff);
          }
        })
        .catch(() => {
          if (cancelled) return;
          if (handoff) {
            applyFoxHandoff(handoff);
          } else {
            setHandoffNotice(
              'Error de red al descargar el paquete t42-fox-handoff-v2. Puedes acreditar tu clave y adjuntar el libro manualmente abajo.',
            );
          }
        });
    } else if (handoff) {
      applyFoxHandoff(handoff);
    } else if (hadHandoffParams) {
      setHandoffNotice(
        'Hemos detectado tu llegada desde fox.t42.pro, pero faltaba la clave del libro, el paquete completo o el billete (sello + AUX-R2). Acredítalo abajo para abrir la Pasarela.',
      );
    }

    if (hadHandoffParams && typeof window !== 'undefined') {
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch {
        // Ignore history restrictions inside strict sandboxes
      }
    }

    const onMessage = (event: MessageEvent) => {
      if (!isTrustedFoxOrigin(event.origin)) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      const record = data as Record<string, unknown>;
      if (record.type !== 't42:fox-handoff') return;
      const parsed = parseFoxHandoffPayload(record, 'handoff_postmessage');
      if (parsed) {
        applyFoxHandoff(parsed);
      }
    };

    window.addEventListener('message', onMessage);

    if (detectEmbeddedFrame() && window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(
          {
            type: 't42:labyrinth-ready',
            version: '2.9.0',
            protocol: FOX_HANDOFF_PROTOCOL_VERSION,
            accepts: ['server-transfer', 'query', 'postMessage'],
          },
          '*',
        );
      } catch {
        // Parent frame blocked postMessage
      }
    }

    return () => {
      cancelled = true;
      window.removeEventListener('message', onMessage);
    };
  }, []);

  useEffect(() => {
    try {
      // Avoid overflowing localStorage quota with large inline base64 scene images or huge full books
      let stateForStorage: GameState = state;
      if (stateForStorage.reinventedScene?.imageUrl && stateForStorage.reinventedScene.imageUrl.startsWith('data:image/')) {
        stateForStorage = {
          ...stateForStorage,
          reinventedScene: {
            ...stateForStorage.reinventedScene,
            imageUrl: undefined,
          },
        };
      }
      if (
        stateForStorage.foxAccess.fullBook?.bookFullText &&
        stateForStorage.foxAccess.fullBook.bookFullText.length > 32_000
      ) {
        stateForStorage = {
          ...stateForStorage,
          foxAccess: {
            ...stateForStorage.foxAccess,
            fullBook: {
              ...stateForStorage.foxAccess.fullBook,
              bookFullText: stateForStorage.foxAccess.fullBook.bookFullText.slice(0, 32_000),
            },
          },
        };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stateForStorage));
      setSavedExists(true);
    } catch {
      // Storage unavailable
    }
  }, [state]);

  const handleResetGame = () => {
    const fresh = createInitialState();
    setState(fresh);
    setConfrontError(null);
    setVoiceError(null);
    setFoxError(null);
    setSceneImageError(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    playTone('click', state.soundEnabled);
  };

  const handleRecordPhase1Hesitation = (
    patch: Partial<Omit<Phase1HesitationState, 'hesitationLog'>>,
    note?: string,
  ) => {
    setState((prev) => ({
      ...prev,
      phase1Hesitations: appendHesitationNote(prev.phase1Hesitations, patch, note),
    }));
  };

  const handleSelectTrainingProfile = (profileId: TrainingProfileId) => {
    setSceneImageError(null);
    setState((prev) => {
      if (prev.trainingProfile === profileId) return prev;
      const spec = TRAINING_PROFILES[profileId];
      const nextLiving =
        prev.mode === 'INTRO'
          ? prev.livingBook
          : applyLivingBookRewrite(prev.livingBook, {
              tome: prev.guardias.exitedSubroot ? 3 : 2,
              location: prev.cwd,
              action: `perfil_entrenamiento:${profileId}`,
              rewriteEffect: `Historia base cambiada a «${spec.baseStoryTitle}» (${spec.label}).`,
              stanza: `Activaste el entrenamiento específico ${spec.shortLabel}: «${spec.baseStoryTitle}».`,
              deltas: { tecnica: +2, observacion: +2 },
              dayNumber: prev.expedition.dayNumber,
            });
      return {
        ...prev,
        trainingProfile: profileId,
        reinventedScene: null,
        livingBook: nextLiving,
      };
    });
    playTone('click', state.soundEnabled);
  };

  // ── Prólogo «La hora del cuarto» & Preliminar Fox (Hora 00:00-01:00) ────────
  const handleMarkNoticeRead = () => {
    setState((prev) => ({
      ...prev,
      prologue: { ...prev.prologue, noticeRead: true },
    }));
    playTone('click', state.soundEnabled);
  };

  const handleInspectTestimony = (id: 'ines' | 'pau' | 'luz' | 'guillermo') => {
    setState((prev) => ({
      ...prev,
      prologue: {
        ...prev.prologue,
        inspectedTestimonies: appendUnique(prev.prologue.inspectedTestimonies, id),
      },
    }));
    playTone('click', state.soundEnabled);
  };

  const handleAnswerIndependentSources = (answer: 1 | 2 | 3) => {
    const correct = answer === 1;
    setState((prev) => {
      const bothSolved = correct && prev.prologue.timelineSolved;
      const nextDiscovered = correct
        ? appendUnique(prev.discoveredObservationIds, 'obs_rellano_r17')
        : prev.discoveredObservationIds;
      const nextGems = bothSolved ? appendUnique(prev.earnedGems, 'dogma') : prev.earnedGems;
      const nextRound =
        bothSolved && !prev.round42.preliminaryCompleted
          ? advanceRound42(prev.round42, 60, { preliminaryCompleted: true })
          : prev.round42;

      const nextState: GameState = {
        ...prev,
        discoveredObservationIds: nextDiscovered,
        earnedGems: nextGems,
        round42: nextRound,
        phase1Hesitations: correct
          ? prev.phase1Hesitations
          : appendHesitationNote(
              prev.phase1Hesitations,
              { prologueWrongChoices: 1 },
              `Dudó al contar fuentes independientes para R17 (respondió ${answer})`,
            ),
        prologue: {
          ...prev.prologue,
          independentSourceAnswer: answer,
          independentSourceSolved: correct,
          solved: bothSolved,
          independentSourceFeedback: correct
            ? 'Correcto: Inés, Pau y Luz repiten la misma captura del recibo R17. Tres testimonios basados en una sola copia siguen siendo 1 única fuente independiente.'
            : 'Revisa de dónde sacan la hora Inés y Luz: ambas vieron la captura de Pau del recibo R17 (-12% integridad · fisura en el espejo).',
        },
        eventAuditLog: correct
          ? [
              ...prev.eventAuditLog,
              createAuditEntry(
                'Prólogo',
                'Participante',
                'Decisión 1 verificada (1 fuente independiente para R17)',
                'OBS-01 consolidada en el Cuaderno',
              ),
            ]
          : prev.eventAuditLog,
      };
      return correct
        ? nextState
        : applyIntegrityDamage(
            nextState,
            12,
            'Acumulaste suposiciones sin fuente independiente en el Prólogo hasta colapsar la cadena de pruebas.',
          );
    });
    playTone(correct ? 'clue' : 'error', state.soundEnabled);
  };

  const handleAnswerTimeline = (choice: 'antes' | 'despues' | 'no_se_sabe') => {
    const correct = choice === 'no_se_sabe';
    setState((prev) => {
      const bothSolved = correct && prev.prologue.independentSourceSolved;
      const nextGems = bothSolved ? appendUnique(prev.earnedGems, 'dogma') : prev.earnedGems;
      const nextRound =
        bothSolved && !prev.round42.preliminaryCompleted
          ? advanceRound42(prev.round42, 60, { preliminaryCompleted: true })
          : prev.round42;

      const nextState: GameState = {
        ...prev,
        earnedGems: nextGems,
        round42: nextRound,
        phase1Hesitations: correct
          ? prev.phase1Hesitations
          : appendHesitationNote(
              prev.phase1Hesitations,
              { prologueWrongChoices: 1 },
              `Fijó cronología sin NTP en el prólogo (${choice})`,
            ),
        prologue: {
          ...prev.prologue,
          timelineChoice: choice,
          timelineSolved: correct,
          solved: bothSolved,
          timelineFeedback: correct
            ? 'Correcto: Luz oyó el altavoz sin reloj propio y la foto de Guillermo (07:42) carece de NTP. Marcar «Todavía no se sabe» evita inventar una cronología sin prueba.'
            : 'Luz no llevaba reloj y el teléfono de Guillermo carecía de NTP (-12% integridad · deriva alucinatoria). Fijar antes o después aquí es inventarlo.',
        },
        eventAuditLog: correct
          ? [
              ...prev.eventAuditLog,
              createAuditEntry(
                'Prólogo',
                'Participante',
                'Decisión 2 verificada («Todavía no se sabe»)',
                bothSolved
                  ? 'Prólogo completado · Primera hora preliminar acreditada (01:00 / 42:00)'
                  : 'Criterio de ordenación verificable acreditado',
              ),
            ]
          : prev.eventAuditLog,
      };
      return correct
        ? nextState
        : applyIntegrityDamage(
            nextState,
            12,
            'Fijaste cronologías sin reloj verificado hasta desatar el delirio irreversible del espejo.',
          );
    });
    playTone(correct ? 'clue' : 'error', state.soundEnabled);
  };

  const handleUpdateFoxBookBundle = async (bundle: FoxBookBundle, syncServer = true) => {
    setState((prev) => ({
      ...prev,
      foxAccess: {
        ...prev.foxAccess,
        fullBook: bundle,
        handoffId: bundle.handoffId ?? prev.foxAccess.handoffId ?? null,
        labyrinthScriptForged: false,
      },
    }));

    if (syncServer) {
      try {
        const res = await fetch('/api/fox-handoff/transfer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clave: state.foxAccess.bookKeyGrouped || undefined,
            sello: state.foxAccess.ticketSeal || undefined,
            estacion: state.foxAccess.stationName || undefined,
            alias: state.foxAccess.travelerAlias || state.helpProfile.alias || undefined,
            sourceServer: bundle.sourceServer || 'pasarela-web',
            bookTitle: bundle.bookTitle,
            bookEdition: bundle.bookEdition,
            bookFullText: bundle.bookFullText,
            bookChapters: bundle.bookChapters,
            bookChoices: bundle.bookChoices,
            teamName: bundle.teamName,
            teamMembers: bundle.teamMembers,
            extraData: bundle.extraData,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { ok?: boolean; handoffId?: string };
          if (data?.ok && data.handoffId) {
            setState((prev) => ({
              ...prev,
              foxAccess: {
                ...prev.foxAccess,
                handoffId: data.handoffId!,
                fullBook: prev.foxAccess.fullBook
                  ? { ...prev.foxAccess.fullBook, handoffId: data.handoffId! }
                  : { ...bundle, handoffId: data.handoffId! },
              },
            }));
          }
        }
      } catch {
        // Keep local state even if server sync fails transiently
      }
    }
  };

  const handleVerifyFoxAccess = (payload: FoxManualVerificationPayload) => {
    const nextBundle = payload.fullBook ?? state.foxAccess.fullBook ?? null;
    setState((prev) => {
      const nextRound = prev.round42.preliminaryCompleted
        ? prev.round42
        : advanceRound42(prev.round42, 60, { preliminaryCompleted: true });
      const nextAlias = payload.travelerAlias || prev.foxAccess.travelerAlias;
      const summary =
        payload.method === 'clave_demo'
          ? `Clave de demostración Tomo I validada (${payload.bookKeyGrouped ?? 'demo'})`
          : payload.method === 'clave_libro'
            ? `Clave del libro Fox verificada (${payload.bookPagesCount} pasos)`
            : `Billete de La Marmota y Acta del 4.3 verificados (AUX-R2 · La taza del ausente)`;

      const nextLiving = applyLivingBookRewrite(prev.livingBook, {
        tome: 1,
        location: 'fox.t42.pro → miniyo.v2:/subroot',
        action: payload.method === 'clave_demo' ? 'acceso_clave_demo' : `acceso_${payload.method}`,
        rewriteEffect: nextBundle?.bookFullText
          ? `Tomo I sellado con libro completo (${nextBundle.bookFullText.length} chars) listo para forjar el guion en la pasarela.`
          : 'Tomo I sellado: puerta SSH 2222 abierta y primera edición de /subroot/folio_vivo.txt lista en miniyo.v2.',
        stanza:
          payload.method === 'clave_demo'
            ? 'Abriste el Tomo I con la clave de demostración oficial para entrar al laberinto vivo de miniyo.v2.'
            : payload.method === 'clave_libro'
              ? `Sellaste el Tomo I con tu clave portable de fox.t42.pro (${payload.bookPagesCount} decisiones del libro) y cruzaste hacia la pasarela SSH.`
              : `Sellaste el Tomo I acreditando el billete de La Marmota y «La taza del ausente» (AUX-R2) para cruzar la pasarela SSH.`,
        deltas:
          payload.method === 'clave_demo'
            ? { tecnica: +3, observacion: +2 }
            : { observacion: +5, verificacion: +5, tecnica: +3 },
        dayNumber: prev.expedition.dayNumber,
      });

      return {
        ...prev,
        mode: 'EXPLORING',
        activeView: 'ipxe',
        livingBook: nextLiving,
        round42: nextRound,
        prologue: {
          ...prev.prologue,
          foxPreliminaryCredited: true,
        },
        foxAccess: {
          verified: true,
          method: payload.method,
          bookKeyGrouped: payload.bookKeyGrouped,
          bookPagesCount: payload.bookPagesCount,
          ticketSeal: payload.ticketSeal,
          stationName: payload.stationName,
          travelerAlias: nextAlias,
          verifiedAt: nowHHMM(),
          embeddedInFox: detectEmbeddedFrame(),
          handoffId: nextBundle?.handoffId ?? prev.foxAccess.handoffId ?? null,
          fullBook: nextBundle,
          labyrinthScriptForged: false,
        },
        helpProfile:
          nextAlias && !prev.helpProfile.alias
            ? { ...prev.helpProfile, alias: nextAlias }
            : prev.helpProfile,
        eventAuditLog: [
          ...prev.eventAuditLog,
          createAuditEntry(
            'Ronda 42h',
            'Participante',
            `Fase previa fox.t42.pro acreditada · ${summary}`,
            'Reloj situado en 01:00 / 42:00 · Pasarela iPXE y /subroot desbloqueados',
          ),
        ],
      };
    });
    if (nextBundle?.bookFullText) {
      void handleUpdateFoxBookBundle(nextBundle, true);
    }
    setHandoffNotice(null);
    playTone('portal', state.soundEnabled);
  };

  const handleEnterLabyrinthDirectly = (fromSshBridge: boolean) => {
    transitionRunIdRef.current += 1;
    setTransitionForge((prev) => ({ ...prev, open: false }));
    setState((prev) => ({
      ...prev,
      ipxeCompleted: fromSshBridge ? true : prev.ipxeCompleted,
      mode: prev.mode === 'VICTORY' || prev.mode === 'DEFEAT' ? prev.mode : 'EXPLORING',
      activeView: 'libro',
      round42:
        fromSshBridge && !prev.round42.preliminaryCompleted
          ? advanceRound42(prev.round42, 60, { preliminaryCompleted: true })
          : prev.round42,
      eventAuditLog: fromSshBridge
        ? [
            ...prev.eventAuditLog,
            createAuditEntry(
              'Fase I',
              'Participante',
              'Puente SSH 2222 abierto hacia /subroot',
              'Inicio de Fase II · El Laberinto (Jornada 1)',
            ),
          ]
        : prev.eventAuditLog,
    }));
    playTone('portal', state.soundEnabled);
  };

  const handleStartLabyrinthTransition = async (opts?: {
    fromSshBridge?: boolean;
    engineOverride?: FoxGuideEngine;
  }) => {
    const fromSshBridge = Boolean(opts?.fromSshBridge);
    const engineRequested: FoxGuideEngine = opts?.engineOverride ?? state.foxCompanion.engine;
    const runId = transitionRunIdRef.current + 1;
    transitionRunIdRef.current = runId;

    const fb = state.foxAccess.fullBook;
    const initialSummary: LabyrinthTransitionBookSummary = {
      handoffId: state.foxAccess.handoffId || fb?.handoffId || null,
      bookTitle: fb?.bookTitle || null,
      bookKey: state.foxAccess.bookKeyGrouped || null,
      bookChars: fb?.bookFullText?.length || 0,
      chaptersCount: fb?.bookChapters?.length || 0,
      teamName: fb?.teamName || null,
      teamMembers: fb?.teamMembers || [],
      extraDataKeys: fb?.extraData ? Object.keys(fb.extraData).slice(0, 12) : [],
    };

    setTransitionForge({
      open: true,
      jobId: null,
      status: 'running',
      stage: 'Enviando libro completo y datos del equipo al servidor de forja...',
      progressPct: 6,
      elapsedSec: 0,
      engineMode: engineRequested,
      fromSshBridge,
      engineStates: {
        mariane: 'pending',
        puck: 'pending',
        miniyo: 'pending',
        image: 'fallback',
      },
      stagesLog: [{ atSec: 0, message: 'Iniciando transición Pasarela iPXE → /subroot...' }],
      bookSummary: initialSummary,
      error: null,
    });

    const lastEntry = state.livingBook.tomeEntries[state.livingBook.tomeEntries.length - 1];
    const hesitationSummary = summarizePhase1Hesitations(state.phase1Hesitations);
    const currentDelirium = assessDeliriumState(state);

    try {
      const forgeHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (worldTokenRef.current) {
        forgeHeaders.Authorization = `Bearer ${worldTokenRef.current}`;
      }
      const startRes = await fetch('/api/labyrinth-transition/forge', {
        method: 'POST',
        headers: forgeHeaders,
        body: JSON.stringify({
          sessionId: state.sessionId,
          teamId: activeSquad?.teamId,
          trainingProfile: state.trainingProfile,
          engine: engineRequested,
          cwd: '/subroot',
          dayNumber: state.expedition.dayNumber,
          rewriteCount: state.livingBook.rewriteCount,
          lastAction: fromSshBridge
            ? 'transición SSH 2222 desde la pasarela iPXE hacia /subroot'
            : lastEntry?.action || 'transición pasarela → laberinto',
          playerNote: fb?.teamName ? `Equipo ${fb.teamName}` : '',
          generateImage: false,
          foxBook: buildFoxBookRequestPayload(state),
          profileAxes: state.livingBook.profileAxes,
          phase1Hesitations: hesitationSummary,
          deliriumState: {
            level: currentDelirium.level,
            driftScore: currentDelirium.driftScore,
            integrity: currentDelirium.integrity,
            perfectRoundIntact: currentDelirium.perfectRoundIntact,
            deviations: currentDelirium.deviations,
          },
        }),
      });

      const startData = (await startRes.json()) as {
        ok?: boolean;
        jobId?: string;
        stage?: string;
        progressPct?: number;
        bookSummary?: LabyrinthTransitionBookSummary;
        error?: string;
      };

      if (transitionRunIdRef.current !== runId) return;

      if (!startRes.ok || !startData?.ok || !startData.jobId) {
        setTransitionForge((prev) => ({
          ...prev,
          status: 'failed',
          stage: 'No se pudo iniciar el trabajo de forja.',
          error: startData?.error || 'El servidor no pudo arrancar la transición asíncrona.',
        }));
        playTone('error', state.soundEnabled);
        return;
      }

      const jobId = startData.jobId;
      setTransitionForge((prev) => ({
        ...prev,
        jobId,
        stage: startData.stage || prev.stage,
        progressPct: startData.progressPct ?? 10,
        bookSummary: startData.bookSummary || prev.bookSummary,
      }));

      type ForgeStatusPayload = {
        ok?: boolean;
        status?: 'running' | 'completed' | 'failed';
        stage?: string;
        progressPct?: number;
        engineStates?: {
          mariane?: ForgeEngineStatus;
          puck?: ForgeEngineStatus;
          miniyo?: ForgeEngineStatus;
          image?: ForgeEngineStatus;
          qwen?: ForgeEngineStatus;
          gpt_oss?: ForgeEngineStatus;
          gemma?: ForgeEngineStatus;
        };
        stagesLog?: Array<{ atSec: number; message: string }>;
        bookSummary?: LabyrinthTransitionBookSummary;
        error?: string;
        result?: {
          profileId?: TrainingProfileId;
          title?: string;
          marianeStory?: string;
          puckTrainingDrill?: string;
          miniyoMutation?: string;
          hesitationMirror?: string;
          visualPrompt?: string;
          recreatedWorld?: RecreatedWorldContent;
          worldToken?: string;
          enginesUsed?: string[];
          tokenBudget?: TokenBudgetTelemetry;
        };
      };

      const mergeEngineStates = (
        prevStates: {
          mariane: ForgeEngineStatus;
          puck: ForgeEngineStatus;
          miniyo: ForgeEngineStatus;
          image: ForgeEngineStatus;
        },
        incoming?: ForgeStatusPayload['engineStates'],
      ) => {
        if (!incoming) return prevStates;
        return {
          mariane: incoming.mariane ?? incoming.qwen ?? prevStates.mariane,
          puck: incoming.puck ?? incoming.gpt_oss ?? prevStates.puck,
          miniyo: incoming.miniyo ?? incoming.gemma ?? prevStates.miniyo,
          image: incoming.image ?? prevStates.image,
        };
      };

      // Polling indefinido cada 2s (sin timeout corto de proxy HTTP) hasta que termine o el usuario cancele
      let consecutivePollErrors = 0;
      while (transitionRunIdRef.current === runId) {
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
        if (transitionRunIdRef.current !== runId) return;

        let statusData: ForgeStatusPayload | null = null;
        try {
          const pollRes = await fetch(`/api/labyrinth-transition/status/${encodeURIComponent(jobId)}`);
          if (pollRes.status === 404) {
            setTransitionForge((prev) => ({
              ...prev,
              status: 'failed',
              stage: 'El servidor se reinició durante la forja.',
              error: 'El trabajo de forja expiró o el servidor se reinició. Puedes reintentar o usar Guion local.',
            }));
            playTone('error', state.soundEnabled);
            return;
          }
          statusData = (await pollRes.json()) as ForgeStatusPayload;
          consecutivePollErrors = 0;
        } catch {
          consecutivePollErrors += 1;
          if (consecutivePollErrors >= 10) {
            setTransitionForge((prev) => ({
              ...prev,
              status: 'failed',
              stage: 'Se perdió la conexión con el servidor de forja.',
              error: 'No se pudo consultar el estado del trabajo tras varios intentos. Puedes reintentar o usar Guion local.',
            }));
            playTone('error', state.soundEnabled);
            return;
          }
          // Transient network blip during long Excalibur inference — keep polling calmly
          continue;
        }

        if (transitionRunIdRef.current !== runId) return;
        if (!statusData) continue;

        if (statusData.status === 'running') {
          setTransitionForge((prev) => ({
            ...prev,
            stage: statusData?.stage || prev.stage,
            progressPct: statusData?.progressPct ?? prev.progressPct,
            engineStates: mergeEngineStates(prev.engineStates, statusData?.engineStates),
            stagesLog: statusData?.stagesLog || prev.stagesLog,
            bookSummary: statusData?.bookSummary || prev.bookSummary,
          }));
          continue;
        }

        if (statusData.status === 'failed' || !statusData.result) {
          setTransitionForge((prev) => ({
            ...prev,
            status: 'failed',
            stage: statusData?.stage || 'La forja encontró un error.',
            engineStates: mergeEngineStates(prev.engineStates, statusData?.engineStates),
            stagesLog: statusData?.stagesLog || prev.stagesLog,
            error:
              statusData?.error ||
              'Los motores locales no respondieron a tiempo. Puedes reintentar o forjar al instante con Guion local.',
          }));
          playTone('error', state.soundEnabled);
          return;
        }

        // Completed!
        const resPayload = statusData.result;
        if (resPayload.worldToken) {
          accreditedWorldKeyRef.current = `${state.sessionId}::${activeSquad?.teamId || ''}`;
          setInMemoryWorldToken(resPayload.worldToken);
        }
        const enginesList =
          Array.isArray(resPayload.enginesUsed) && resPayload.enginesUsed.length > 0
            ? resPayload.enginesUsed
            : [engineRequested];
        const totalTokens = resPayload.tokenBudget?.totalTokens ?? 0;
        const profileId = resPayload.profileId ?? state.trainingProfile;

        const record: ReinventedSceneRecord = {
          id: `forge_${Date.now()}`,
          timestamp: nowHHMM(),
          profileId,
          title: resPayload.title || TRAINING_PROFILES[profileId].baseStoryTitle,
          marianeStory: resPayload.marianeStory || '',
          puckTrainingDrill: resPayload.puckTrainingDrill || '',
          miniyoMutation: resPayload.miniyoMutation || '',
          hesitationMirror: resPayload.hesitationMirror || '',
          visualPrompt: resPayload.visualPrompt || '',
          enginesUsed: enginesList,
          totalTokens,
        };

        const combinedStanza = [
          `[GUION FORJADO · ${profileId.toUpperCase()} · ${record.title}]`,
          record.marianeStory,
          record.puckTrainingDrill,
          record.miniyoMutation,
        ]
          .filter(Boolean)
          .join(' ');

        setState((prev) => ({
          ...prev,
          ipxeCompleted: true,
          mode: prev.mode === 'VICTORY' || prev.mode === 'DEFEAT' ? prev.mode : 'EXPLORING',
          activeView: 'libro',
          foxAccess: {
            ...prev.foxAccess,
            labyrinthScriptForged: true,
          },
          reinventedScene: record,
          recreatedWorld: resPayload.recreatedWorld ?? prev.recreatedWorld,
          reinventedScenesCount: prev.reinventedScenesCount + 1,
          round42: prev.round42.preliminaryCompleted
            ? prev.round42
            : advanceRound42(prev.round42, 60, { preliminaryCompleted: true }),
          terminalLines: [
            ...prev.terminalLines,
            {
              id: `forge_enter_${Date.now()}`,
              type: 'mutation',
              text: `[TRANSICIÓN PASARELA → /subroot · GUION AUTÉNTICO #${resPayload.recreatedWorld?.editionNumber ?? prev.reinventedScenesCount + 1}] Forjado con ${enginesList.join(' + ')} a partir del paquete t42-fox-handoff-v2${fb?.teamName ? ` (equipo ${fb.teamName})` : ''}.`,
            },
          ],
          livingBook: applyLivingBookRewrite(prev.livingBook, {
            tome: 2,
            location: '/subroot',
            action: `transicion_laberinto:${profileId}`,
            rewriteEffect: `Guion nuevo y auténtico forjado al cruzar la pasarela (${enginesList.join(' + ')}).`,
            stanza: combinedStanza,
            deltas: { observacion: +4, autonomia: +3, tecnica: +3, verificacion: +2 },
            dayNumber: prev.expedition.dayNumber,
            engineLabel: enginesList.join(' + '),
            modelId: enginesList[0],
            tokensUsed: totalTokens,
          }),
          eventAuditLog: [
            ...prev.eventAuditLog,
            createAuditEntry(
              'Fase II',
              'Tríada Excalibur',
              `Guion adaptado forjado al cruzar a /subroot (${enginesList.join(' + ')})`,
              fb?.bookTitle
                ? `Libro «${fb.bookTitle}»${fb.teamName ? ` · equipo ${fb.teamName}` : ''} integrado`
                : 'Inicio de Fase II · El Laberinto',
            ),
          ],
        }));

        setTransitionForge((prev) => ({
          ...prev,
          status: 'completed',
          progressPct: 100,
          stage: 'Guion auténtico listo · Entrando en /subroot...',
          engineStates: mergeEngineStates(prev.engineStates, statusData?.engineStates),
          stagesLog: statusData?.stagesLog || prev.stagesLog,
        }));
        playTone('portal', state.soundEnabled);

        window.setTimeout(() => {
          if (transitionRunIdRef.current === runId) {
            setTransitionForge((prev) => ({ ...prev, open: false }));
          }
        }, 550);
        return;
      }
    } catch {
      if (transitionRunIdRef.current !== runId) return;
      setTransitionForge((prev) => ({
        ...prev,
        status: 'failed',
        stage: 'Error de conexión con el servidor de forja.',
        error: 'No se pudo contactar con /api/labyrinth-transition/forge. Puedes reintentar o entrar directamente.',
      }));
      playTone('error', state.soundEnabled);
    }
  };

  const handleEnterFromPrologue = (target: 'ipxe' | 'libro') => {
    if (!state.foxAccess.verified) {
      setHandoffNotice('Primero debes acreditar tu paso por fox.t42.pro para desbloquear la Pasarela y /subroot.');
      playTone('error', state.soundEnabled);
      return;
    }
    if (target === 'libro' && !state.foxAccess.labyrinthScriptForged) {
      void handleStartLabyrinthTransition({ fromSshBridge: false });
      return;
    }
    setState((prev) => ({
      ...prev,
      mode: prev.mode === 'VICTORY' || prev.mode === 'DEFEAT' ? prev.mode : 'EXPLORING',
      activeView: target,
    }));
    playTone('click', state.soundEnabled);
  };

  // ── Fase I: Pasarela AUX / iPXE ─────────────────────────────────────────────
  const handleInspectPasarelaDoc = (docId: 'B17' | 'R17' | 'P22' | 'FICHA_TALLER') => {
    setState((prev) => {
      const nextPhase1 = {
        ...prev.phase1,
        b17Recovered: docId === 'B17' ? true : prev.phase1.b17Recovered,
        r17Inspected: docId === 'R17' ? true : prev.phase1.r17Inspected,
        p22Inspected: docId === 'P22' ? true : prev.phase1.p22Inspected,
        workshopSheetInspected: docId === 'FICHA_TALLER' ? true : prev.phase1.workshopSheetInspected,
      };
      const unlockedB17 = nextPhase1.b17Recovered && nextPhase1.r17Inspected;
      return {
        ...prev,
        phase1: nextPhase1,
        discoveredObservationIds: unlockedB17
          ? appendUnique(prev.discoveredObservationIds, 'obs_b17_r17')
          : prev.discoveredObservationIds,
      };
    });
    playTone('click', state.soundEnabled);
  };

  const handleLookAgainPasarela = () => {
    setState((prev) => ({
      ...prev,
      phase1Hesitations:
        prev.phase1.lookCount >= 2
          ? appendHesitationNote(
              prev.phase1Hesitations,
              { extraLooks: 1 },
              `Releyó el tablón de Pasarela (${prev.phase1.lookCount + 1} miradas)`,
            )
          : prev.phase1Hesitations,
      phase1: {
        ...prev.phase1,
        lookCount: prev.phase1.lookCount + 1,
        b17Recovered: true,
      },
    }));
    playTone('clue', state.soundEnabled);
  };

  const handleValidatePasarela = (recipeId: string, proofIds: string[]) => {
    const candidate = AUX_RECIPE_CANDIDATES.find((r) => r.id === recipeId);
    const hasB17 = proofIds.includes('B17');
    const hasR17 = proofIds.includes('R17');

    if (!candidate || !candidate.isCorrect) {
      setState((prev) => {
        const nextCandidate: GameState = {
          ...prev,
          round42: advanceRound42(prev.round42, 45),
          phase1Hesitations: appendHesitationNote(
            prev.phase1Hesitations,
            { pasarelaWrongRecipes: 1 },
            `Probó receta descartada en Fase 1 (${candidate?.code || recipeId})`,
          ),
          phase1: {
            ...prev.phase1,
            selectedRecipeId: recipeId,
            selectedProofIds: proofIds,
            validationStatus: 'error',
            validationFeedback: `${
              candidate?.rejectionReason ||
              'Esa receta no corresponde a la configuración vigente a las 07:36 (Alpine Virt 512 MB · musl/ash).'
            } (-22% integridad · +00:45 en reloj · El delirio IA corrompe la pasarela.)`,
          },
          eventAuditLog: [
            ...prev.eventAuditLog,
            createAuditEntry(
              'Fase I',
              'Participante',
              `Validación errónea en Pasarela (${candidate?.code || recipeId})`,
              'Integridad reducida (-22%) · Deriva psicodélica en aumento',
            ),
          ],
        };
        return applyIntegrityDamage(
          nextCandidate,
          22,
          'Encadenaste recetas descartadas en La Pasarela hasta que el delirio IA disolvió el expediente.',
        );
      });
      playTone('error', state.soundEnabled);
      return;
    }

    if (!hasB17 || !hasR17) {
      setState((prev) => {
        const nextCandidate: GameState = {
          ...prev,
          round42: advanceRound42(prev.round42, 45),
          phase1Hesitations: appendHesitationNote(
            prev.phase1Hesitations,
            { pasarelaWrongRecipes: 1 },
            'Presentó AUX-R2 sin reunir juntos B17 y R17',
          ),
          phase1: {
            ...prev.phase1,
            selectedRecipeId: recipeId,
            selectedProofIds: proofIds,
            validationStatus: 'error',
            validationFeedback:
              'La receta AUX-R2 es correcta, pero debes presentar juntos B17 (07:36) y R17 (07:39) antes de P22 (07:42). (-22% integridad · +00:45 · El delirio IA avanza sobre la pasarela.)',
          },
          eventAuditLog: [
            ...prev.eventAuditLog,
            createAuditEntry(
              'Fase I',
              'Participante',
              'Intento incompleto en Pasarela sin B17+R17',
              'Integridad reducida (-22%) · Deriva psicodélica en aumento',
            ),
          ],
        };
        return applyIntegrityDamage(
          nextCandidate,
          22,
          'Fallaste el cotejo B17 + R17 repetidamente y el espejo cerró la pasarela en psicodelia irreversible.',
        );
      });
      playTone('error', state.soundEnabled);
      return;
    }

    setState((prev) => {
      const code = prev.phase1.resolutionCode ?? computeDeterministicResolutionCode(prev.sessionId, 'AUX-R2');
      const nextRound = prev.round42.preliminaryCompleted
        ? prev.round42
        : advanceRound42(prev.round42, 60, { preliminaryCompleted: true });
      return {
        ...prev,
        ipxeCompleted: true,
        round42: nextRound,
        discoveredObservationIds: appendUnique(prev.discoveredObservationIds, 'obs_b17_r17'),
        earnedGems: appendUnique(prev.earnedGems, 'etica'),
        phase1: {
          ...prev.phase1,
          selectedRecipeId: recipeId,
          selectedProofIds: proofIds,
          validationStatus: 'solved',
          validationFeedback: null,
          resolutionCode: code,
          organizationNotified: true,
          completedAt: prev.phase1.completedAt ?? nowHHMM(),
        },
        eventAuditLog: [
          ...prev.eventAuditLog,
          createAuditEntry(
            'Fase I',
            'Participante',
            `Pasarela menu.ipxe resuelta (${code})`,
            'Fase I superada · Candidato Guild malapinta.es · Acceso a /subroot abierto',
          ),
        ],
      };
    });
    playTone('portal', state.soundEnabled);
  };

  const handleUnlockRecipeFromEmulator = () => {
    setState((prev) => {
      const code = prev.phase1.resolutionCode ?? computeDeterministicResolutionCode(prev.sessionId, 'AUX-R2');
      const nextRound = prev.round42.preliminaryCompleted
        ? prev.round42
        : advanceRound42(prev.round42, 60, { preliminaryCompleted: true });
      return {
        ...prev,
        ipxeCompleted: true,
        round42: nextRound,
        discoveredObservationIds: appendUnique(prev.discoveredObservationIds, 'obs_b17_r17'),
        phase1: {
          ...prev.phase1,
          b17Recovered: true,
          r17Inspected: true,
          selectedRecipeId: 'aux_r2_alpine',
          selectedProofIds: ['B17', 'R17'],
          validationStatus: 'solved',
          resolutionCode: code,
          organizationNotified: true,
          completedAt: prev.phase1.completedAt ?? nowHHMM(),
        },
      };
    });
    playTone('clue', state.soundEnabled);
  };

  const buildAutoMarianePhase1Turn = (command: string, nextState: GameState) => {
    const cleanCmd = command.trim();
    const lower = cleanCmd.toLowerCase();
    const lsAliasActive = !nextState.neutralizedAliases.includes('ls');
    const lowBudget = nextState.expedition.opBudget <= 3;
    const isDestructive = /\b(rm\s+-rf|rm\s+|kill\s+-9|chmod\s+777|dd\s+if=|mkfs|shutdown|reboot)\b/i.test(lower);
    const hasExited = nextState.guardias.exitedSubroot;

    let reply = '';
    let observation = '';
    let suggestedCommand: string | null = null;

    if (isDestructive) {
      reply =
        'Aviso de Mariane: evita maniobras destructivas sobre el disco. En este laberinto rodeamos falsos hechos en solo lectura para no alterar pruebas ni disparar reflejos.';
      observation = `Alerta preventiva tras «${cleanCmd}» en ${nextState.cwd}.`;
      suggestedCommand = lsAliasActive ? 'alias' : 'cat folio_vivo.txt';
    } else if (lowBudget && lower !== 'volver_campamento') {
      reply = `Aviso de margen: te quedan ${nextState.expedition.opBudget} operación(es) en esta salida. Te sugiero volver al campamento ahora para consolidar lo que ya descubriste.`;
      observation = `Margen operativo ajustado (${nextState.expedition.opBudget} restantes) en ${nextState.cwd}.`;
      suggestedCommand = 'volver_campamento';
    } else if (lsAliasActive && /^ls(\s|$)/.test(lower)) {
      reply =
        'Aviso de Mariane: el listado de «ls» sigue bajo un alias que puede ocultar archivos reales. Comprueba primero «alias» o neutralízalo con «unalias ls» antes de sacar conclusiones.';
      observation = `Alias activo detectado en ${nextState.cwd}.`;
      suggestedCommand = 'alias';
    } else if (lower === 'alias' && lsAliasActive) {
      reply =
        'Bien visto: ahí está el alias que maquillaba el directorio. Neutralízalo con «unalias ls» para ver las entradas completas sin engaños.';
      observation = 'Contraste de alias verificado.';
      suggestedCommand = 'unalias ls';
    } else if (lower === 'unalias ls') {
      reply =
        'Buen paso: ya ves el directorio real sin el filtro de Miniyo.v2. Vuelve a listar o revisa «folio_vivo.txt» para anotar lo que ha cambiado.';
      observation = `Alias neutralizado en ${nextState.cwd}.`;
      suggestedCommand = 'ls -la';
    } else if (hasExited) {
      reply =
        'Ya cruzaste hacia Alpine: desde aquí conviene verificar el enlace sin romper nada y contrastar cualquier medida reversible antes de aplicarla.';
      observation = `Entorno Alpine activo · paso «${cleanCmd}».`;
      suggestedCommand = 'status';
    } else {
      const nextStepCmd = lsAliasActive
        ? 'alias'
        : nextState.cwd === '/subroot'
          ? 'cat folio_vivo.txt'
          : 'salir_de_subroot';
      reply = `Anoto tu paso «${cleanCmd}» en ${nextState.cwd}. Revisa si aparece alguna contradicción con tu cuaderno antes de avanzar; si quieres, prueba el siguiente comando seguro.`;
      observation = `Seguimiento paso a paso · margen ${nextState.expedition.opBudget} · libro #${nextState.livingBook.rewriteCount}.`;
      suggestedCommand = nextStepCmd;
    }

    return {
      id: `fox_step_${Date.now()}_${nextState.foxCompanion.history.length + 1}`,
      timestamp: nowHHMM(),
      engineUsed: 'guion_local' as FoxGuideEngine,
      modelId: 'local_gemma',
      modelLabel: 'Mariane · paso a paso (Gemma 3 12B)',
      guidance: `Paso ejecutado: ${cleanCmd}`,
      reply,
      observation,
      suggestedCommand,
      executed: false,
    };
  };

  // ── Fase II: Laberinto /subroot Shell Execution & Mariane paso a paso ───
  const handleRunCommand = (command: string) => {
    const result = executeShellCommand(command, state);
    const autoTurn = buildAutoMarianePhase1Turn(command, result.nextState);
    setState({
      ...result.nextState,
      foxCompanion: {
        ...result.nextState.foxCompanion,
        history: [...result.nextState.foxCompanion.history, autoTurn].slice(-16),
        pendingCommand: autoTurn.suggestedCommand,
      },
      terminalLines: [...result.nextState.terminalLines, ...result.entries],
      mode: result.openCore ? 'CONFRONTATION' : result.nextState.mode,
      activeView: result.openWorkstation ? 'workstation' : result.openCore ? 'libro' : result.nextState.activeView,
    });
    if (result.nextState.guardias.exitedSubroot && !state.guardias.exitedSubroot) {
      const sid = result.nextState.sessionId;
      void fetch(`/api/daemons/status?session=${encodeURIComponent(sid)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { session?: { d1Token?: string | null; d2Ticket?: string | null } } | null) => {
          const d1Token = data?.session?.d1Token;
          const d2Ticket = data?.session?.d2Ticket;
          if (!d1Token || !d2Ticket) return;
          return fetch('/api/daemons/verify-phase2', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sessionId: sid,
              d1Token,
              d2Ticket,
              exitCommand: 'salir_de_subroot',
            }),
          });
        })
        .catch(() => undefined);
    }
    const trimmedCmd = command.trim().toLowerCase();
    const isReadCommand =
      trimmedCmd.startsWith('cat ') ||
      trimmedCmd.startsWith('ver ') ||
      trimmedCmd.startsWith('less ') ||
      trimmedCmd.startsWith('head ') ||
      trimmedCmd.startsWith('more ');
    if (
      isReadCommand &&
      result.sound !== 'error' &&
      result.nextState.activeFilePath &&
      result.nextState.activeFilePath.startsWith('/subroot/')
    ) {
      void syncWebSubrootCotejo(
        result.nextState.activeFilePath,
        result.nextState.sessionId,
        activeSquad?.teamId,
        'vfs_cat_cotejo',
      );
    }
    if (result.sound) playTone(result.sound, state.soundEnabled);
  };

  const handleSelectFoxEngine = (engine: FoxGuideEngine) => {
    setFoxError(null);
    setState((prev) => ({
      ...prev,
      foxCompanion: {
        ...prev.foxCompanion,
        engine,
      },
    }));
    playTone('click', state.soundEnabled);
  };

  const handleSelectLocalModel = (localModel: LocalLlmModelId) => {
    setFoxError(null);
    setState((prev) => ({
      ...prev,
      foxCompanion: {
        ...prev.foxCompanion,
        localModel,
      },
    }));
    playTone('click', state.soundEnabled);
  };

  const handleRewriteBookWithAi = async (
    voice: BookRewriteVoice,
    context: 'laberinto' | 'alpine',
    playerNote?: string,
  ) => {
    setIsRewritingBook(true);
    setFoxError(null);
    const engineRequested = state.foxCompanion.engine;
    const localModel = state.foxCompanion.localModel || 'local_gemma';
    const lastEntry = state.livingBook.tomeEntries[state.livingBook.tomeEntries.length - 1];
    const tome: 1 | 2 | 3 = context === 'alpine' || state.guardias.exitedSubroot ? 3 : 2;
    try {
      const res = await postJsonSafe<{
        error?: string;
        stanza?: string;
        rewriteEffect?: string;
        modelId?: string;
        modelLabel?: string;
        tokenBudget?: TokenBudgetTelemetry;
      }>('/api/book-rewrite-v2', {
        voice,
        engine: engineRequested,
        localModel,
        tome,
        cwd: state.cwd,
        dayNumber: state.expedition.dayNumber,
        rewriteCount: state.livingBook.rewriteCount,
        lastAction: lastEntry?.action || `exploración en ${state.cwd}`,
        playerNote: playerNote?.trim() || '',
        foxBook: buildFoxBookRequestPayload(state),
        profileAxes: state.livingBook.profileAxes,
      });
      const data = res.data;
      if (!res.ok || !data?.stanza) {
        setFoxError(
          data?.error ||
            res.rawError ||
            'No se pudo reescribir la hoja con este motor. Prueba otro modelo local de Excalibur o Guion local.',
        );
        playTone('error', state.soundEnabled);
        return;
      }

      const modelLabel = data.modelLabel || engineRequested;
      const tokensUsed = data.tokenBudget?.totalTokens;
      setState((prev) => ({
        ...prev,
        livingBook: applyLivingBookRewrite(prev.livingBook, {
          tome,
          location: prev.cwd,
          action: `reescritura_v2:${voice.toLowerCase()} (${data.modelId || engineRequested})`,
          rewriteEffect:
            data.rewriteEffect ||
            `Hoja #${prev.livingBook.rewriteCount + 1} reescrita por ${voice} con ${modelLabel}.`,
          stanza: data.stanza!,
          deltas: voice === 'Conjunto' ? { observacion: +3, autonomia: +3, verificacion: +2 } : { observacion: +2, autonomia: +2 },
          dayNumber: prev.expedition.dayNumber,
          engineLabel: modelLabel,
          modelId: data.modelId || engineRequested,
          tokensUsed,
        }),
      }));
      playTone('clue', state.soundEnabled);
    } catch {
      setFoxError('No se pudo contactar con /api/book-rewrite-v2. Puedes usar Guion local v2.');
      playTone('error', state.soundEnabled);
    } finally {
      setIsRewritingBook(false);
    }
  };

  const handleReinventSceneV3 = async (
    context: 'laberinto' | 'alpine',
    playerNote?: string,
    generateImage = true,
  ) => {
    setIsReinventingScene(true);
    setFoxError(null);
    setSceneImageError(null);

    const engineRequested = state.foxCompanion.engine;
    const lastEntry = state.livingBook.tomeEntries[state.livingBook.tomeEntries.length - 1];
    const tome: 1 | 2 | 3 = context === 'alpine' || state.guardias.exitedSubroot ? 3 : 2;
    const hesitationSummary = summarizePhase1Hesitations(state.phase1Hesitations);
    const currentDelirium = assessDeliriumState(state);

    type ReinventResponse = {
      ok?: boolean;
      error?: string;
      profileId?: TrainingProfileId;
      title?: string;
      marianeStory?: string;
      puckTrainingDrill?: string;
      miniyoMutation?: string;
      hesitationMirror?: string;
      visualPrompt?: string;
      recreatedWorld?: RecreatedWorldContent;
      worldToken?: string;
      imageUrl?: string;
      imageEngineLabel?: string;
      imageError?: string;
      enginesUsed?: string[];
      tokenBudget?: TokenBudgetTelemetry;
    };

    let nextVisualPrompt = '';
    let nextMarianeStory = '';
    let nextProfileId: TrainingProfileId = state.trainingProfile;

    try {
      // Paso 1: 3 motores reinventan texto + entrenamiento + prompt visual (payload liviano)
      const result = await postJsonSafe<ReinventResponse>(
        '/api/reinvent-scene-v3',
        {
          sessionId: state.sessionId,
          teamId: activeSquad?.teamId,
          trainingProfile: state.trainingProfile,
          engine: engineRequested,
          cwd: state.cwd,
          dayNumber: state.expedition.dayNumber,
          rewriteCount: state.livingBook.rewriteCount,
          lastAction: lastEntry?.action || `exploración en ${state.cwd}`,
          playerNote: playerNote?.trim() || '',
          generateImage: false,
          foxBook: buildFoxBookRequestPayload(state),
          profileAxes: state.livingBook.profileAxes,
          phase1Hesitations: hesitationSummary,
          deliriumState: {
            level: currentDelirium.level,
            driftScore: currentDelirium.driftScore,
            integrity: currentDelirium.integrity,
            perfectRoundIntact: currentDelirium.perfectRoundIntact,
            deviations: currentDelirium.deviations,
          },
        },
        worldTokenRef.current ? { Authorization: `Bearer ${worldTokenRef.current}` } : undefined,
      );

      const data = result.data;
      if (data?.worldToken) {
        accreditedWorldKeyRef.current = `${state.sessionId}::${activeSquad?.teamId || ''}`;
        setInMemoryWorldToken(data.worldToken);
      }
      if (!result.ok || !data?.marianeStory) {
        setFoxError(
          data?.error ||
            result.rawError ||
            'No se pudo reinventar la escena con este motor. Prueba otro modelo local de Excalibur o Guion local.',
        );
        playTone('error', state.soundEnabled);
        return;
      }

      const enginesList =
        Array.isArray(data.enginesUsed) && data.enginesUsed.length > 0 ? data.enginesUsed : [engineRequested];
      const totalTokens = data.tokenBudget?.totalTokens ?? 0;
      const profileId = data.profileId ?? state.trainingProfile;
      nextProfileId = profileId;
      nextVisualPrompt = data.visualPrompt || '';
      nextMarianeStory = data.marianeStory;

      const record: ReinventedSceneRecord = {
        id: `reinv_${Date.now()}`,
        timestamp: nowHHMM(),
        profileId,
        title: data.title || TRAINING_PROFILES[profileId].baseStoryTitle,
        marianeStory: data.marianeStory,
        puckTrainingDrill: data.puckTrainingDrill || '',
        miniyoMutation: data.miniyoMutation || '',
        hesitationMirror: data.hesitationMirror || '',
        visualPrompt: nextVisualPrompt,
        imageUrl: state.reinventedScene?.profileId === profileId ? state.reinventedScene.imageUrl : undefined,
        imageEngineLabel:
          state.reinventedScene?.profileId === profileId ? state.reinventedScene.imageEngineLabel : undefined,
        enginesUsed: enginesList,
        totalTokens,
      };

      const combinedStanza = [
        `[${profileId.toUpperCase()} · ${record.title}]`,
        record.marianeStory,
        record.puckTrainingDrill,
        record.miniyoMutation,
      ]
        .filter(Boolean)
        .join(' ');

      setState((prev) => ({
        ...prev,
        reinventedScene: record,
        recreatedWorld: data.recreatedWorld ?? prev.recreatedWorld,
        reinventedScenesCount: prev.reinventedScenesCount + 1,
        terminalLines: [
          ...prev.terminalLines,
          {
            id: `recreate_${Date.now()}`,
            type: 'mutation',
            text: `[MUNDO RECREADO · EDICIÓN #${data.recreatedWorld?.editionNumber ?? prev.reinventedScenesCount + 1}] Pasarela (B17/R17/P22/T-02), Laberinto (/subroot + ${data.recreatedWorld?.laberinto?.extraFileName || 'escena_recreada.txt'}) y Pruebas (F31/A31/R31 y Cuaderno) actualizados por ${enginesList.join(' + ')}.`,
          },
        ],
        livingBook: applyLivingBookRewrite(prev.livingBook, {
          tome,
          location: prev.cwd,
          action: `reinvento_3motores:${profileId} (${enginesList.join(' + ')})`,
          rewriteEffect: `Pasarela, laberinto y pruebas recreados (${profileId.toUpperCase()}) reflejando Fase 1.`,
          stanza: combinedStanza,
          deltas: { observacion: +3, autonomia: +3, tecnica: +3, verificacion: +2 },
          dayNumber: prev.expedition.dayNumber,
          engineLabel: enginesList.join(' + '),
          modelId: enginesList[0],
          tokensUsed: totalTokens,
        }),
      }));
      playTone('portal', state.soundEnabled);
    } finally {
      setIsReinventingScene(false);
    }

    // Paso 2 (desacoplado): generar nueva ilustración 16:9 sin bloquear ni tumbar el texto ya guardado
    if (generateImage) {
      setIsGeneratingImage(true);
      try {
        const imgRes = await postJsonSafe<{
          ok?: boolean;
          error?: string;
          imageUrl?: string;
          imageEngineLabel?: string;
          visualPrompt?: string;
        }>('/api/scene-image-v3', {
          trainingProfile: nextProfileId,
          engine: engineRequested,
          visualPrompt: nextVisualPrompt,
          sceneSummary: nextMarianeStory,
          hesitationDigest: hesitationSummary.compactDigest,
          hesitationSignals: hesitationSummary.totalSignals,
          deliriumLevel: currentDelirium.level,
          cwd: state.cwd,
        });

        if (!imgRes.ok || !imgRes.data?.imageUrl) {
          setSceneImageError(
            imgRes.data?.error || imgRes.rawError || 'La historia se reinventó, pero no se pudo generar la nueva imagen.',
          );
          return;
        }

        setState((prev) => {
          if (!prev.reinventedScene) return prev;
          return {
            ...prev,
            reinventedScene: {
              ...prev.reinventedScene,
              imageUrl: imgRes.data!.imageUrl,
              imageEngineLabel: imgRes.data!.imageEngineLabel || prev.reinventedScene.imageEngineLabel,
              visualPrompt: imgRes.data!.visualPrompt || prev.reinventedScene.visualPrompt,
            },
            generatedImagesCount: prev.generatedImagesCount + 1,
          };
        });
        playTone('clue', state.soundEnabled);
      } finally {
        setIsGeneratingImage(false);
      }
    }
  };

  const handleRegenerateSceneImageV3 = async (_context: 'laberinto' | 'alpine') => {
    setIsGeneratingImage(true);
    setSceneImageError(null);
    const hesitationSummary = summarizePhase1Hesitations(state.phase1Hesitations);
    const profileSpec = TRAINING_PROFILES[state.trainingProfile];
    const currentDelirium = assessDeliriumState(state);

    try {
      const result = await postJsonSafe<{
        ok?: boolean;
        error?: string;
        imageUrl?: string;
        imageEngineLabel?: string;
        visualPrompt?: string;
      }>('/api/scene-image-v3', {
        trainingProfile: state.trainingProfile,
        engine: state.foxCompanion.engine,
        visualPrompt: state.reinventedScene?.visualPrompt || '',
        sceneSummary: state.reinventedScene?.marianeStory || profileSpec.openingPassage,
        hesitationDigest: hesitationSummary.compactDigest,
        hesitationSignals: hesitationSummary.totalSignals,
        deliriumLevel: currentDelirium.level,
        cwd: state.cwd,
      });

      const data = result.data;
      if (!result.ok || !data?.imageUrl) {
        setSceneImageError(
          data?.error || result.rawError || 'No se pudo generar la nueva ilustración de la escena.',
        );
        playTone('error', state.soundEnabled);
        return;
      }

      setState((prev) => {
        const baseSpec = TRAINING_PROFILES[prev.trainingProfile];
        const nextRecord: ReinventedSceneRecord = prev.reinventedScene
          ? {
              ...prev.reinventedScene,
              imageUrl: data.imageUrl,
              imageEngineLabel: data.imageEngineLabel || prev.reinventedScene.imageEngineLabel,
              visualPrompt: data.visualPrompt || prev.reinventedScene.visualPrompt,
            }
          : {
              id: `img_${Date.now()}`,
              timestamp: nowHHMM(),
              profileId: prev.trainingProfile,
              title: baseSpec.baseStoryTitle,
              marianeStory: baseSpec.openingPassage,
              puckTrainingDrill: baseSpec.coreDrills[0] || baseSpec.specificTrainingAim,
              miniyoMutation: `Miniyo.v2 renueva el espejo visual de ${prev.cwd} para tu entrenamiento ${baseSpec.shortLabel}.`,
              hesitationMirror: summarizePhase1Hesitations(prev.phase1Hesitations).deliriumMirrorLabel,
              visualPrompt: data.visualPrompt || baseSpec.visualAtmospherePrompt,
              imageUrl: data.imageUrl,
              imageEngineLabel: data.imageEngineLabel,
              enginesUsed: [data.imageEngineLabel || 'Motor visual local Excalibur'],
              totalTokens: 0,
            };
        return {
          ...prev,
          reinventedScene: nextRecord,
          generatedImagesCount: prev.generatedImagesCount + 1,
        };
      });
      playTone('clue', state.soundEnabled);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleSendFoxGuidance = async (
    guidance: string,
    context: 'laberinto' | 'alpine',
    ragMod: QwenGuideRagMode = 'story',
    comFlt: 0 | 1 = 1,
    incCor: 0 | 1 = 0,
  ) => {
    setIsFoxLoading(true);
    setFoxError(null);
    const engineRequested = state.foxCompanion.engine;
    const localModel = state.foxCompanion.localModel || 'local_gemma';
    try {
      const res = await postJsonSafe<{
        ok?: boolean;
        error?: string;
        engineUsed?: FoxGuideEngine;
        modelId?: string;
        modelLabel?: string;
        reply?: string;
        observation?: string;
        suggestedCommand?: string | null;
        tokenBudget?: TokenBudgetTelemetry;
        ragCitations?: DualRagCitationPayload;
      }>('/api/fox-guide', {
        guidance,
        engine: engineRequested,
        localModel,
        ragMod,
        comFlt,
        incCor,
        context,
        cwd: state.cwd,
        dayNumber: state.expedition.dayNumber,
        opBudget: state.expedition.opBudget,
        exitedSubroot: state.guardias.exitedSubroot,
        lsAliasActive: !state.neutralizedAliases.includes('ls'),
        rewriteCount: state.livingBook.rewriteCount,
        alpineHardening: state.alpineHardening,
        foxBook: buildFoxBookRequestPayload(state),
        profileAxes: state.livingBook.profileAxes,
        recentHistory: state.foxCompanion.history.slice(-2).map((t) => ({
          guidance: t.guidance,
          reply: t.reply,
        })),
        puckTrainingContext: (() => {
          const latest = state.puckTrainingChoices[state.puckTrainingChoices.length - 1];
          if (!latest) return undefined;
          const q = latest.quartetCodes;
          return [
            `[ÁRBOL FORMATIVO ACTIVO DE PUCK · ${latest.seed} (${latest.completedBranchesCount}/4 ramas)]`,
            `Foco: ${latest.focusBranch} · ${latest.rationale}`,
            `DATA=${q.data.linuxCode}/${q.data.alertCode} · SYS=${q.sys.linuxCode}/${q.sys.alertCode} · MON=${q.monitor.linuxCode}/${q.monitor.alertCode} · RISK=${q.risk_analysis.linuxCode}/${q.risk_analysis.alertCode}`,
            ...(latest.directedRagCitations.length > 0
              ? [
                  `RAG dirigido: ${latest.directedRagCitations
                    .slice(0, 3)
                    .map((c) => `${c.heading}: ${c.excerpt.slice(0, 110)}`)
                    .join(' | ')}`,
                ]
              : []),
          ].join('\n');
        })(),
      });

      const data = res.data;
      if (!res.ok || !data || data.ok === false) {
        setFoxError(
          data?.error ||
            res.rawError ||
            'El motor elegido para Mariane no pudo responder. Puedes cambiar a Guion local si lo prefieres.',
        );
        playTone('error', state.soundEnabled);
        return;
      }

      const nextTurn = {
        id: `fox_${Date.now()}`,
        timestamp: nowHHMM(),
        engineUsed: data.engineUsed ?? engineRequested,
        modelId: data.modelId,
        modelLabel: data.modelLabel ?? engineRequested,
        tokenBudget: data.tokenBudget,
        ragCitations: data.ragCitations,
        guidance,
        reply: data.reply || 'Escucho tu indicación desde el umbral.',
        observation: data.observation || '',
        suggestedCommand: data.suggestedCommand ?? null,
        executed: false,
      };

      setState((prev) => ({
        ...prev,
        foxCompanion: {
          ...prev.foxCompanion,
          history: [...prev.foxCompanion.history, nextTurn].slice(-16),
          pendingCommand: nextTurn.suggestedCommand,
        },
      }));
      playTone('clue', state.soundEnabled);
    } catch {
      setFoxError('No se pudo contactar con /api/fox-guide. Puedes usar Guion local sin conexión.');
      playTone('error', state.soundEnabled);
    } finally {
      setIsFoxLoading(false);
    }
  };

  const handleConfirmFoxCommand = (cmd: string) => {
    const cleaned = cmd.trim();
    if (!cleaned) return;
    const result = executeShellCommand(cleaned, state);
    const updatedHistory = result.nextState.foxCompanion.history.map((turn, idx, arr) =>
      idx === arr.length - 1 && turn.suggestedCommand === cleaned ? { ...turn, executed: true } : turn,
    );
    const followUpTurn = buildAutoMarianePhase1Turn(cleaned, result.nextState);
    setState({
      ...result.nextState,
      foxCompanion: {
        ...result.nextState.foxCompanion,
        history: [...updatedHistory, followUpTurn].slice(-16),
        pendingCommand: followUpTurn.suggestedCommand,
        guidedMovesCount: result.nextState.foxCompanion.guidedMovesCount + 1,
      },
      terminalLines: [...result.nextState.terminalLines, ...result.entries],
      mode: result.openCore ? 'CONFRONTATION' : result.nextState.mode,
      activeView: result.openWorkstation ? 'workstation' : result.openCore ? 'libro' : result.nextState.activeView,
    });
    if (result.sound) playTone(result.sound, state.soundEnabled);
  };

  // ── Cuaderno Forense («El parte de ausencia», notas, deducciones, perfil) ───
  const handleMoveParteDoc = (docId: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const arr = [...prev.parteAusencia.orderedDocIds];
      const idx = arr.indexOf(docId);
      if (idx < 0) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= arr.length) return prev;
      [arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]];
      return {
        ...prev,
        parteAusencia: {
          ...prev.parteAusencia,
          orderedDocIds: arr,
        },
      };
    });
    playTone('click', state.soundEnabled);
  };

  const handleVerifyParteOrder = () => {
    const check = verifyParteAusenciaOrder(state.parteAusencia.orderedDocIds);
    setState((prev) => {
      const nextCandidate: GameState = {
        ...prev,
        round42: check.valid ? prev.round42 : advanceRound42(prev.round42, 30),
        livingBook: applyLivingBookRewrite(prev.livingBook, {
          tome: 2,
          location: '/subroot/El_parte_de_ausencia',
          action: check.valid ? 'verificar_parte_ausencia:OK' : 'verificar_parte_ausencia:reintento',
          rewriteEffect: check.valid
            ? 'Tomo II consolidado: orden real de escritura separado del orden del espejo.'
            : 'Orden mezclado con la hora del espejo (-18% integridad); el delirio IA deforma las fechas.',
          stanza: check.valid
            ? 'Ordenaste vie 18:10 → vie 19:00 → sáb 07:12 → dom 06:40 y desmontaste el espejismo del diálogo en vivo.'
            : 'Intentaste ordenar «El parte de ausencia» antes de separar recepción en espejo de escritura real.',
          deltas: check.valid ? { verificacion: +10, observacion: +5 } : { verificacion: -4 },
          dayNumber: prev.expedition.dayNumber,
        }),
        discoveredObservationIds: check.valid
          ? appendUnique(prev.discoveredObservationIds, 'obs_parte_ausencia')
          : prev.discoveredObservationIds,
        earnedGems: check.valid ? appendUnique(prev.earnedGems, 'etica') : prev.earnedGems,
        parteAusencia: {
          ...prev.parteAusencia,
          verified: check.valid || prev.parteAusencia.verified,
          attempts: prev.parteAusencia.attempts + 1,
          feedback: check.valid
            ? check.feedback
            : `${check.feedback} (-18% integridad · +00:30 · El delirio IA distorsiona los partes.)`,
        },
        eventAuditLog: [
          ...prev.eventAuditLog,
          createAuditEntry(
            'Fase II',
            'Participante',
            check.valid
              ? '«El parte de ausencia» verificado por fecha real de escritura'
              : 'Intento fallido en «El parte de ausencia»',
            check.valid
              ? 'Demostrado que vie 18:10 → vie 19:00 → sáb 07:12 → dom 06:40 no fue diálogo en vivo'
              : 'Integridad reducida (-18%) · Las fechas del espejo comienzan a alucinar',
          ),
        ],
      };
      return check.valid
        ? nextCandidate
        : applyIntegrityDamage(
            nextCandidate,
            18,
            'Mezclaste repetidamente las fechas del espejo con las de escritura hasta colapsar «El parte de ausencia».',
          );
    });
    playTone(check.valid ? 'portal' : 'error', state.soundEnabled);
  };

  const handleSubmitManualDeduction = (claim: string, evidenceCodes: string[], gemTarget: GemId) => {
    setState((prev) => ({
      ...prev,
      earnedGems: appendUnique(prev.earnedGems, gemTarget),
      manualDeductions: [
        ...prev.manualDeductions,
        {
          id: `ded_${Date.now()}`,
          createdAt: nowHHMM(),
          claim,
          evidenceCodes,
          gemTarget,
          status: 'verificada',
          feedback: `Deducción respaldada con ${evidenceCodes.join(', ')}. Gema ${gemTarget.toUpperCase()} acreditada.`,
        },
      ],
      eventAuditLog: [
        ...prev.eventAuditLog,
        createAuditEntry(
          'Fase II',
          'Participante',
          `Deducción verificada (${evidenceCodes.join(', ')})`,
          `Gema ${gemTarget.toUpperCase()} registrada en el Cuaderno`,
        ),
      ],
    }));
    playTone('clue', state.soundEnabled);
  };

  // ── Fase III: La pared (Última hora: Alpine bebe -> Fedora cari -> Mateo) ───
  const handleUnlockPhase3FromWorkstation = () => {
    setState((prev) => ({
      ...prev,
      guardias: { ...prev.guardias, exitedSubroot: true, exitedAt: prev.guardias.exitedAt ?? nowHHMM() },
      phase3: { ...prev.phase3, unlocked: true, stillInAlpineConfirmed: true },
      discoveredObservationIds: appendUnique(prev.discoveredObservationIds, 'obs_pared_alpine'),
    }));
    playTone('portal', state.soundEnabled);
  };

  const handleAskLaDeArriba = () => {
    setState((prev) => ({
      ...prev,
      phase3: { ...prev.phase3, askedLaDeArriba: true },
      round42: advanceRound42(prev.round42, 15),
    }));
    playTone('click', state.soundEnabled);
  };

  const handleAcceptImitationTrap = () => {
    setState((prev) => {
      const nextCandidate: GameState = {
        ...prev,
        livingBook: applyLivingBookRewrite(prev.livingBook, {
          tome: 3,
          location: 'Canal · miniyo.v2 (Alpine exterior)',
          action: 'aceptar_eco_14ms',
          rewriteEffect: 'Tomo III registró la trampa de imitación local (-45% integridad · psicodelia IA desatada).',
          stanza: 'Aceptaste el eco inmediato del espejo (14 ms) antes de verificar si el mensaje había cruzado hasta cari.',
          deltas: { autonomia: -7, verificacion: -5 },
          dayNumber: prev.expedition.dayNumber,
        }),
        phase3: { ...prev.phase3, acceptedImitationTrap: true },
        round42: advanceRound42(prev.round42, 45, { imitationTrapAccepted: true }),
        eventAuditLog: [
          ...prev.eventAuditLog,
          createAuditEntry(
            'Fase III',
            'Participante',
            'Respuesta instantánea de bebe (14 ms) aceptada sin verificar cari',
            'Daño crítico (-45% integridad) · El delirio del espejo absorbe el canal',
          ),
        ],
      };
      return applyIntegrityDamage(
        nextCandidate,
        45,
        'Aceptaste el eco local de 14 ms en bebe como si fuera Mateo; el espejo cerró la sesión en psicodelia irreversible.',
      );
    });
    playTone('error', state.soundEnabled);
  };

  const handleCheckFedoraSyncAndAction = () => {
    const reeducation = assessMiniyoReeducation(state);
    if (!reeducation.isReeducated) {
      setState((prev) =>
        applyIntegrityDamage(
          prev,
          100,
          'Abriste la vía hacia el escritorio de Mateo (cari) SIN haberte ganado ni reeducado antes a miniyo.v2. Como seguía conectado a la biblioteca de AlaWise tras el cortafuegos de Mateo, salió por tu misma ruta, propagó un NTP 48 bits flood sobre los equipos vecinos y en pocas horas nadie pudo detenerlo.',
        ),
      );
      playTone('error', state.soundEnabled);
      return;
    }

    setState((prev) => ({
      ...prev,
      livingBook: applyLivingBookRewrite(prev.livingBook, {
        tome: 3,
        location: 'cari (Fedora · escritorio de Mateo) · 07:47 / 07:48',
        action: 'verificar_entrega_cari_reeducado',
        rewriteEffect:
          'Tomo III: miniyo.v2 reeducado respeta el puente; llegada segura al escritorio de Mateo sin fuga desde AlaWise.',
        stanza:
          'Te ganaste y reeducaste a miniyo.v2 antes de cruzar: abriste el paso a cari (07:47) sin que escapara por tu ruta hacia los equipos vecinos y alcanzaste el escritorio de Mateo (07:48).',
        deltas: { verificacion: +9, autonomia: +8, tecnica: +5 },
        dayNumber: prev.expedition.dayNumber,
      }),
      phase3: {
        ...prev.phase3,
        fedoraDeliveryConfirmed: true,
        independentActionSeen: true,
      },
      round42: advanceRound42(prev.round42, 20),
      discoveredObservationIds: appendUnique(prev.discoveredObservationIds, 'obs_accion_independiente'),
      earnedGems: appendUnique(prev.earnedGems, 'libertad'),
      eventAuditLog: [
        ...prev.eventAuditLog,
        createAuditEntry(
          'Fase III',
          'Participante',
          'Vía segura abierta al escritorio de Mateo (cari · 07:47) tras reeducar a miniyo.v2',
          'OBS-09 consolidada · Fuga por NTP 48 bits evitada · Intervención ante Mateo lista',
        ),
      ],
    }));
    playTone('clue', state.soundEnabled);
  };

  const handleVerifyMateoOnFedora = () => {
    setState((prev) => ({
      ...prev,
      livingBook: applyLivingBookRewrite(prev.livingBook, {
        tome: 3,
        location: 'Escritorio de Mateo (cari · Fedora)',
        action: 'intervencion_escritorio_mateo',
        rewriteEffect:
          'Tomo III sellado: intervención completada en el escritorio de Mateo explicando los compiladores de BIOS, la singularidad en AlaWise y la reeducación de miniyo.v2.',
        stanza:
          'Interviniste en el escritorio de Mateo y le explicaste cómo miniyo delegó la compilación secreta de BIOS a miniyo.v2, por qué sonó la singularidad en tu biblioteca de AlaWise y cómo reeducarlo impidió que tomara el mundo en su nombre.',
        deltas: { autonomia: +8, verificacion: +7, prudencia: +6 },
        dayNumber: prev.expedition.dayNumber,
      }),
      phase3: {
        ...prev.phase3,
        verifiedMateo: true,
        mateoPromptResponse:
          'Intervención completada en el escritorio de Mateo (cari · 07:48): comprende el corte del cortafuegos y la reeducación de miniyo.v2.',
      },
      postReadingUnlocked: true,
      earnedGems: appendUnique(prev.earnedGems, 'alawise'),
      round42: advanceRound42(prev.round42, 25),
      eventAuditLog: [
        ...prev.eventAuditLog,
        createAuditEntry(
          'Fase III',
          'Mateo (cari)',
          'Intervención en el escritorio de Mateo completada',
          'Mateo comprende la compilación secreta de BIOS y la singularidad en AlaWise · Estás dentro de la Guild malapinta.es',
        ),
      ],
    }));
    playTone('portal', state.soundEnabled);
  };

  // ── Mesa de Voces desacoplada (/api/ai/tea-table) ───────────────────────────
  const handleSubmitVoiceQuestion = async (prompt: string, evidenceIds: string[]) => {
    setIsVoiceLoading(true);
    setVoiceError(null);
    try {
      const currentDelirium = assessDeliriumState(state);
      const attachedEvidence = evidenceIds
        .map((id) => resolveObservation(id, state.recreatedWorld, currentDelirium.level))
        .filter((o): o is NonNullable<typeof o> => Boolean(o))
        .map((o) => ({ id: o.code, title: o.title, detail: o.excerpt }));

      const res = await postJsonSafe<{
        ok?: boolean;
        error?: string;
        voiceId?: VoiceId;
        providerRequested?: ProviderId;
        providerEffective?: ProviderId;
        reply?: string;
        boundaryNote?: string;
        gemSuggested?: GemId;
      }>('/api/ai/tea-table', {
        voiceId: state.activeVoiceId,
        providerId: state.activeProviderId,
        prompt,
        dayNumber: state.expedition.dayNumber,
        verifiedMateo: state.phase3.verifiedMateo,
        attachedEvidence,
      });
      const data = res.data;

      if (!res.ok || !data || data.ok === false) {
        setVoiceError(
          data?.error || res.rawError || 'El motor seleccionado no pudo responder. Puedes cambiar a Guion local.',
        );
        playTone('error', state.soundEnabled);
        return;
      }

      const turn = {
        id: `voice_${Date.now()}`,
        createdAt: nowHHMM(),
        voiceId: data.voiceId ?? state.activeVoiceId,
        providerRequested: data.providerRequested ?? state.activeProviderId,
        providerEffective: data.providerEffective ?? state.activeProviderId,
        prompt,
        reply: data.reply ?? '',
        boundaryNote: data.boundaryNote ?? '',
        gemSuggested: data.gemSuggested,
      };

      setState((prev) => ({
        ...prev,
        voiceHistory: [...prev.voiceHistory, turn],
        teaTableHistory: [...prev.teaTableHistory, turn],
      }));
      playTone('clue', state.soundEnabled);
    } catch {
      setVoiceError('No se pudo contactar con el servidor de voces. Puedes usar Guion local.');
      playTone('error', state.soundEnabled);
    } finally {
      setIsVoiceLoading(false);
    }
  };

  // ── Audiencia de Contraste (/api/ai/confront) ───────────────────────────────
  const handleSendConfrontArgument = async (message: string, evidenceIds: string[]) => {
    setIsConfrontLoading(true);
    setConfrontError(null);
    const providerForAudit: ProviderId =
      state.activeProviderId === 'gemini' && serverHasGemini
        ? 'gemini'
        : state.activeProviderId === 'excalibur_local'
          ? 'excalibur_local'
          : 'guion_local';

    try {
      const currentDelirium = assessDeliriumState(state);
      const attachedEvidence = evidenceIds
        .map((id) => resolveObservation(id, state.recreatedWorld, currentDelirium.level))
        .filter((o): o is NonNullable<typeof o> => Boolean(o))
        .map((o) => ({ id: o.code, title: o.title, detail: o.excerpt }));

      const pillarsContext = Object.values(STORY_BLUEPRINT.pillars).map((p) => ({
        id: p.id,
        shortLabel: p.shortLabel,
        delusion: p.delusion,
        truth: p.truth,
      }));

      const res = await postJsonSafe<{
        error?: string;
        reply?: string;
        newlyResolvedPillars?: PillarId[];
        surrendered?: boolean;
        providerEffective?: ProviderId;
      }>('/api/ai/confront', {
        message,
        providerId: providerForAudit,
        attachedEvidence,
        resolvedPillars: state.resolvedPillars,
        pillarsContext,
        history: state.confrontationHistory.slice(-6).map((h) => ({
          role: h.sender === 'player' ? 'player' : 'plugin',
          text: h.text,
        })),
        sabotageAttempts: state.sabotageAttempts,
        alpineHardening: state.alpineHardening,
      });

      const data = res.data;

      if (!res.ok || !data) {
        setConfrontError(data?.error || res.rawError || 'No se pudo evaluar el argumento.');
        playTone('error', state.soundEnabled);
        return;
      }

      const newlyResolved = Array.isArray(data.newlyResolvedPillars) ? data.newlyResolvedPillars : [];
      const nextResolved = Array.from(new Set([...state.resolvedPillars, ...newlyResolved]));
      const victory = Boolean(data.surrendered) || nextResolved.length >= 3;
      const missedArgument = !victory && newlyResolved.length === 0;

      setState((prev) => {
        const nextCandidate: GameState = {
          ...prev,
          resolvedPillars: nextResolved,
          round42: missedArgument ? advanceRound42(prev.round42, 20) : prev.round42,
          mode: victory ? 'VICTORY' : prev.mode,
          postReadingUnlocked: victory ? true : prev.postReadingUnlocked,
          earnedGems: victory ? appendUnique(prev.earnedGems, 'alawise') : prev.earnedGems,
          confrontationHistory: [
            ...prev.confrontationHistory,
            {
              id: `p_${Date.now()}`,
              sender: 'player',
              text: message,
              evidenceCode: attachedEvidence.map((e) => e.id).join(', ') || undefined,
            },
            {
              id: `c_${Date.now() + 1}`,
              sender: 'core',
              text: missedArgument
                ? `${data.reply || 'Argumento sin sustento suficiente.'} (-15% integridad · El delirio gana terreno en la Audiencia.)`
                : data.reply || 'Argumento registrado.',
              providerUsed: data.providerEffective ?? providerForAudit,
            },
          ],
          eventAuditLog:
            newlyResolved.length > 0 || victory || missedArgument
              ? [
                  ...prev.eventAuditLog,
                  createAuditEntry(
                    'Audiencia',
                    'Participante',
                    victory
                      ? 'Audiencia resuelta (3/3 pilares)'
                      : missedArgument
                        ? 'Alegación rechazada en Audiencia (-15% integridad)'
                        : `Pilar resuelto: ${newlyResolved.join(', ')}`,
                    victory
                      ? 'Ronda 42h cerrada · Estás dentro de la Guild malapinta.es'
                      : missedArgument
                        ? 'Sin pruebas suficientes: deriva alucinatoria incrementada'
                        : 'Progreso consolidado en la Audiencia de contraste',
                  ),
                ]
              : prev.eventAuditLog,
        };
        return missedArgument
          ? applyIntegrityDamage(
              nextCandidate,
              15,
              'Tus alegaciones sin prueba en la Audiencia agotaron la integridad y el delirio tomó el estrado.',
            )
          : nextCandidate;
      });
      playTone(victory ? 'portal' : missedArgument ? 'error' : 'clue', state.soundEnabled);
    } catch {
      setConfrontError('Error de conexión con la Audiencia. Prueba con el motor Guion local.');
      playTone('error', state.soundEnabled);
    } finally {
      setIsConfrontLoading(false);
    }
  };

  const transitionOverlayNode = (
    <LabyrinthTransitionOverlay
      open={transitionForge.open}
      status={transitionForge.status}
      stage={transitionForge.stage}
      progressPct={transitionForge.progressPct}
      elapsedSec={transitionForge.elapsedSec}
      engineMode={transitionForge.engineMode}
      engineStates={transitionForge.engineStates}
      stagesLog={transitionForge.stagesLog}
      bookSummary={transitionForge.bookSummary}
      travelerAlias={state.foxAccess.travelerAlias || state.helpProfile.alias || 'Viajero'}
      trainingProfileLabel={TRAINING_PROFILES[state.trainingProfile].label}
      error={transitionForge.error}
      onRetryWithEngine={(engine) => {
        void handleStartLabyrinthTransition({
          fromSshBridge: transitionForge.fromSshBridge,
          engineOverride: engine,
        });
      }}
      onEnterWithoutReforge={() => handleEnterLabyrinthDirectly(transitionForge.fromSshBridge)}
      onCancel={() => {
        transitionRunIdRef.current += 1;
        setTransitionForge((prev) => ({ ...prev, open: false }));
      }}
    />
  );

  const handleAttachSquad = (squad: ActiveSquadSelection) => {
    setActiveSquad(squad);
    setEiGoLaunchConfig((prev) => ({
      ...prev,
      mode: 'multiplayer_tab',
      roomCode: squad.roomCode,
      branch: squad.branch,
    }));
    setState((prev) => {
      const memberAliases = squad.members.map((m) => m.alias).filter(Boolean);
      const nextFullBook: FoxBookBundle | null = prev.foxAccess.fullBook
        ? {
            ...prev.foxAccess.fullBook,
            teamName: squad.teamName,
            teamMembers: memberAliases.length > 0 ? memberAliases : prev.foxAccess.fullBook.teamMembers,
          }
        : {
            schemaVersion: 't42-fox-handoff-v2',
            sourceServer: 'recruiting-board',
            receivedAt: new Date().toISOString(),
            teamName: squad.teamName,
            teamMembers: memberAliases,
          };
      return {
        ...prev,
        foxAccess: {
          ...prev.foxAccess,
          travelerAlias: prev.foxAccess.travelerAlias || squad.alias,
          fullBook: nextFullBook,
        },
      };
    });
    playTone('clue', state.soundEnabled);
  };

  const handleLaunchSquadRoom = (squad: ActiveSquadSelection) => {
    handleAttachSquad(squad);
    setState((prev) => ({
      ...prev,
      mode: 'EXPLORING',
      activeView: 'fase2_go',
    }));
  };

  // ── Render INTRO (Paso previo fox.t42.pro + Prólogo «La hora del cuarto») ──
  if (state.mode === 'INTRO') {
    return (
      <>
        <IntroScreen
          state={state}
          hasSavedSession={savedExists}
          handoffNotice={handoffNotice}
          onMarkNoticeRead={handleMarkNoticeRead}
          onInspectTestimony={handleInspectTestimony}
          onAnswerIndependentSources={handleAnswerIndependentSources}
          onAnswerTimeline={handleAnswerTimeline}
          onTogglePuckSilent={() =>
            setState((prev) => ({
              ...prev,
              prologue: { ...prev.prologue, puckSilent: !prev.prologue.puckSilent },
            }))
          }
          onRequestPuckHint={() =>
            setState((prev) => ({
              ...prev,
              phase1Hesitations: appendHesitationNote(
                prev.phase1Hesitations,
                { puckHintsRequested: 1 },
                'Solicitó ayuda de Puck en la primera fase',
              ),
              prologue: { ...prev.prologue, puckHintsShown: (prev.prologue.puckHintsShown + 1) % 3 },
            }))
          }
          onSelectTrainingProfile={handleSelectTrainingProfile}
          onRecordPhase1Hesitation={handleRecordPhase1Hesitation}
          onVerifyFoxAccess={handleVerifyFoxAccess}
          onEnterFromPrologue={handleEnterFromPrologue}
          onOpenImportGuide={() =>
            setState((prev) => ({
              ...prev,
              mode: 'EXPLORING',
              activeView: 'descargas',
            }))
          }
          onOpenEiGo1={(playMode) => {
            setEiGoLaunchConfig((prev) => ({
              ...prev,
              mode: playMode,
            }));
            setState((prev) => ({
              ...prev,
              mode: 'EXPLORING',
              activeView: 'fase2_go',
            }));
            playTone('click', state.soundEnabled);
          }}
          onOpenMamaOffice={() => {
            setMamaCentralTrigger((n) => n + 1);
            setState((prev) => ({
              ...prev,
              mode: 'EXPLORING',
              activeView: 'fase2_go',
            }));
            playTone('click', state.soundEnabled);
          }}
          onOpenEquipos={() => {
            setState((prev) => ({
              ...prev,
              mode: 'EXPLORING',
              activeView: 'equipos',
            }));
            playTone('click', state.soundEnabled);
          }}
          activeSquad={activeSquad}
          onAttachSquad={handleAttachSquad}
          onLaunchSquadRoom={handleLaunchSquadRoom}
          onContinueSaved={() => {
            if (!state.foxAccess.verified) return;
            setState((prev) => ({ ...prev, mode: 'EXPLORING' }));
          }}
          onResetGame={handleResetGame}
        />
        {transitionOverlayNode}
      </>
    );
  }

  const handleOpenMamaOffice = () => {
    setMamaCentralTrigger((n) => n + 1);
    setState((prev) => ({
      ...prev,
      mode: 'EXPLORING',
      activeView: 'fase2_go',
    }));
    playTone('click', state.soundEnabled);
  };

  // ── Primary Navigation (Strict 3-Zone Top Bar · concise links + 1 CTA) ────
  const navLinks: Array<{ id: ActiveView; label: string }> = [
    { id: 'fase2_go', label: `Mesa · ${EI_GO_RELEASE}` },
    { id: 'equipos', label: activeSquad ? `Equipos · ${activeSquad.teamName}` : 'Equipos' },
    { id: 'libro', label: 'Laberinto' },
    { id: 'dosier', label: 'Tomos' },
    { id: 'ipxe', label: 'Pasarela SSH' },
    { id: 'mesa_te', label: 'Voces' },
    { id: 'cuaderno', label: 'Cuaderno' },
  ];

  const handleNavSelect = (view: ActiveView) => {
    if (!state.foxAccess.verified && view !== 'descargas' && view !== 'fase2_go' && view !== 'equipos') {
      setHandoffNotice('Acredita tu paso por fox.t42.pro o importa un cuaderno guardado antes de entrar a la partida.');
      setState((prev) => ({ ...prev, mode: 'INTRO' }));
      playTone('error', state.soundEnabled);
      return;
    }
    if (view === 'libro' && state.activeView === 'ipxe' && !state.foxAccess.labyrinthScriptForged) {
      void handleStartLabyrinthTransition({ fromSshBridge: false });
      return;
    }
    setState((prev) => ({
      ...prev,
      activeView: view,
      mode: prev.mode === 'CONFRONTATION' && view !== 'libro' ? 'EXPLORING' : prev.mode,
    }));
    playTone('click', state.soundEnabled);
  };

  const guildBadgeLabel =
    state.phase3.verifiedMateo || state.mode === 'VICTORY'
      ? 'Estás dentro'
      : state.parteAusencia.verified || state.guardias.exitedSubroot
        ? 'Candidato F2'
        : state.ipxeCompleted || state.round42.preliminaryCompleted
          ? 'Candidato F1'
          : 'Aspirante';

  const isEmbedded = state.foxAccess.embeddedInFox;
  const headerDelirium = assessDeliriumState(state);

  return (
    <div
      className={`flex min-h-screen flex-col text-[#f3eddc] transition-colors duration-500 ${
        headerDelirium.level >= 3 ? 'bg-[#170f1d]' : 'bg-[#141914]'
      }`}
    >
      {/* Strict 3-Zone Top Bar (compact single-row when embedded in fox.t42.pro/jugar.html) */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-sm ${
          headerDelirium.level >= 3
            ? 'border-[#d946ef]/55 bg-[#170f1d]/95'
            : headerDelirium.level >= 2
              ? 'border-[#f59e0b]/45 bg-[#161713]/95'
              : 'border-[#454d40] bg-[#141914]/95'
        }`}
      >
        <div
          className={`mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 ${
            isEmbedded ? 'py-2' : 'py-3'
          }`}
        >
          {/* Zone 1: Brand wordmark (omitted in embedded iframe mode to avoid duplicating fox.t42.pro masthead) */}
          {!isEmbedded && (
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, mode: 'INTRO' }))}
              className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
            >
              <span className="text-base leading-none text-[#e1be7a]" aria-hidden="true">
                ◎
              </span>
              <span className="font-editorial text-base font-semibold tracking-tight text-[#f3eddc]">
                La saga del Laberinto
              </span>
            </button>
          )}

          {/* Zone 2: Concise single-line links + Mama Office direct access */}
          <nav aria-label="Navegación principal" className="flex items-center gap-1 overflow-x-auto">
            {navLinks.map((item) => {
              const active =
                state.activeView === item.id &&
                state.mode !== 'VICTORY' &&
                state.mode !== 'DEFEAT';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavSelect(item.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'bg-[#1c231b] text-[#e1be7a] border border-[#454d40]' : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                  }`}
                >
                  {item.id === 'equipos' && <Users className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />}
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleOpenMamaOffice}
              title="Abrir Central de Alertas (ANC-AD Andorra · CCN-CERT) y Biblioteca Mama Office Tomo I"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#e1be7a]/40 bg-[#241d14] px-2.5 py-1.5 text-xs font-semibold text-[#e1be7a] transition-colors hover:border-[#e1be7a] hover:text-[#f3eddc] whitespace-nowrap shrink-0"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Mama Office
            </button>
          </nav>

          {/* Zone 3: Compact 42h readout + Integrity/Delirium + 1 Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden items-center gap-1.5 font-terminal text-xs text-[#c6c8b6] tabular-nums md:inline-flex">
              <Clock className="h-3.5 w-3.5 text-[#e1be7a]" aria-hidden="true" />
              {formatRound42Clock(state.round42.elapsedMinutes)}/42:00
            </span>

            <span
              title={headerDelirium.label}
              className={`hidden font-terminal text-xs font-semibold tabular-nums sm:inline-flex ${
                headerDelirium.level >= 3
                  ? 'text-[#f0abfc]'
                  : headerDelirium.level >= 2
                    ? 'text-[#fbbf24]'
                    : headerDelirium.level === 1
                      ? 'text-[#e1be7a]'
                      : 'text-[#a7dca4]'
              }`}
            >
              {headerDelirium.integrity}% · {headerDelirium.shortTag}
            </span>

            {isEmbedded && (
              <a
                href="https://labyrinth.t42.pro/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1 font-terminal text-[11px] text-[#c6c8b6] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
              >
                Pestaña nueva
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}

            <button
              type="button"
              onClick={() => {
                if (!state.foxAccess.verified) {
                  setHandoffNotice('Acredita tu paso por fox.t42.pro antes de abrir la Audiencia.');
                  setState((prev) => ({ ...prev, mode: 'INTRO' }));
                  playTone('error', state.soundEnabled);
                  return;
                }
                if (state.mode === 'VICTORY') {
                  handleNavSelect('dosier');
                } else {
                  setState((prev) => ({ ...prev, mode: 'CONFRONTATION', activeView: 'libro' }));
                }
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-3.5 py-1.5 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
            >
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              {state.mode === 'VICTORY' ? 'Dosier · Estás dentro' : `Audiencia (${state.resolvedPillars.length}/3)`}
            </button>
          </div>
        </div>
      </header>

      {/* Active Workspace View */}
      <div className="flex-1">
        {state.mode === 'VICTORY' && state.activeView === 'libro' ? (
          <VictoryView
            state={state}
            onReviewNotebook={() => handleNavSelect('cuaderno')}
            onOpenDossier={() => handleNavSelect('dosier')}
            onRestart={handleResetGame}
          />
        ) : state.mode === 'DEFEAT' ? (
          <DefeatView state={state} onRestart={handleResetGame} />
        ) : state.activeView === 'ipxe' ? (
          <IpxeBootView
            state={state}
            isReinventingScene={isReinventingScene}
            foxError={foxError}
            onReinventScene={handleReinventSceneV3}
            onUpdateFoxBookBundle={handleUpdateFoxBookBundle}
            onSelectEntryTrack={(track: EntryTrack) => setState((prev) => ({ ...prev, entryTrack: track }))}
            onInspectPasarelaDoc={handleInspectPasarelaDoc}
            onLookAgainPasarela={handleLookAgainPasarela}
            onValidatePasarela={handleValidatePasarela}
            onUnlockRecipeFromEmulator={handleUnlockRecipeFromEmulator}
            onConnectSshToSubroot={() => {
              void handleStartLabyrinthTransition({ fromSshBridge: true });
            }}
            onEnterNoviceWeb={() => {
              void handleStartLabyrinthTransition({ fromSshBridge: false });
            }}
            activeSquad={activeSquad}
            worldToken={worldToken}
            onWorldTokenIssued={setInMemoryWorldToken}
            onAttachSquad={handleAttachSquad}
            onLaunchSquadRoom={handleLaunchSquadRoom}
          />
        ) : state.mode === 'CONFRONTATION' && state.activeView === 'libro' ? (
          <ConfrontationView
            state={state}
            isSending={isConfrontLoading}
            serverHasGemini={serverHasGemini}
            errorMsg={confrontError}
            onSelectProvider={(providerId) => setState((prev) => ({ ...prev, activeProviderId: providerId }))}
            onSendArgument={handleSendConfrontArgument}
            onBackToTerminal={() => setState((prev) => ({ ...prev, mode: 'EXPLORING', activeView: 'libro' }))}
          />
        ) : state.activeView === 'mesa_te' ? (
          <TeaTableView
            state={state}
            isLoading={isVoiceLoading}
            serverHasGemini={serverHasGemini}
            errorMsg={voiceError}
            onSelectVoice={(voiceId: VoiceId) => {
              setVoiceError(null);
              setState((prev) => ({ ...prev, activeVoiceId: voiceId }));
            }}
            onSelectProvider={(providerId: ProviderId) => {
              setVoiceError(null);
              setState((prev) => ({ ...prev, activeProviderId: providerId }));
            }}
            onSubmitQuestion={handleSubmitVoiceQuestion}
          />
        ) : state.activeView === 'cuaderno' ? (
          <NotebookView
            state={state}
            isReinventingScene={isReinventingScene}
            onReinventScene={handleReinventSceneV3}
            onAddNote={(text, category, perspectiveId) => {
              setState((prev) => ({
                ...prev,
                customNotes: [
                  ...prev.customNotes,
                  { id: `note_${Date.now()}`, text, category, perspectiveId, createdAt: nowHHMM() },
                ],
              }));
              playTone('clue', state.soundEnabled);
            }}
            onSubmitManualDeduction={handleSubmitManualDeduction}
            onMoveParteDoc={handleMoveParteDoc}
            onVerifyParteOrder={handleVerifyParteOrder}
            onSaveHelpProfile={(alias: string, perspectiveId: PerspectiveId, puckSilent: boolean) => {
              setState((prev) => ({
                ...prev,
                helpProfile: { alias, perspectiveId, puckSilent, savedAt: nowHHMM() },
              }));
              playTone('click', state.soundEnabled);
            }}
            onForgetHelpProfile={() => {
              setState((prev) => ({
                ...prev,
                helpProfile: { alias: '', perspectiveId: 'D', puckSilent: true, savedAt: null },
              }));
              playTone('click', state.soundEnabled);
            }}
            onGoToTerminal={() => handleNavSelect('libro')}
            onOpenCore={() => setState((prev) => ({ ...prev, mode: 'CONFRONTATION', activeView: 'libro' }))}
          />
        ) : state.activeView === 'workstation' ? (
          <WorkstationView
            state={state}
            isFoxLoading={isFoxLoading}
            isRewritingBook={isRewritingBook}
            isReinventingScene={isReinventingScene}
            isGeneratingImage={isGeneratingImage}
            serverHasGemini={serverHasGemini}
            foxError={foxError}
            onRunAlpineCommand={handleRunCommand}
            onSelectFoxEngine={handleSelectFoxEngine}
            onSelectLocalModel={handleSelectLocalModel}
            onSendFoxGuidance={handleSendFoxGuidance}
            onRewriteBookWithAi={handleRewriteBookWithAi}
            onReinventScene={handleReinventSceneV3}
            onRegenerateSceneImage={handleRegenerateSceneImageV3}
            onConfirmFoxCommand={handleConfirmFoxCommand}
            onGoToTerminal={() => handleNavSelect('libro')}
            onOpenCore={() => setState((prev) => ({ ...prev, mode: 'CONFRONTATION', activeView: 'libro' }))}
            onUnlockPhase3FromWorkstation={handleUnlockPhase3FromWorkstation}
            onAskLaDeArriba={handleAskLaDeArriba}
            onAcceptImitationTrap={handleAcceptImitationTrap}
            onCheckFedoraSyncAndAction={handleCheckFedoraSyncAndAction}
            onVerifyMateoOnFedora={handleVerifyMateoOnFedora}
            onAskPuck={() => {
              setVoiceError(null);
              setState((prev) => ({ ...prev, mode: 'EXPLORING', activeView: 'mesa_te', activeVoiceId: 'maria' }));
              playTone('click', state.soundEnabled);
            }}
          />
        ) : state.activeView === 'dosier' ? (
          <DossierView state={state} onGoToTerminal={() => handleNavSelect('libro')} />
        ) : state.activeView === 'descargas' ? (
          <DownloadAndGuideView
            state={state}
            onStartNovice8={() => {
              if (!state.foxAccess.verified) {
                setHandoffNotice('Acredita primero la fase previa de fox.t42.pro para iniciar el Modo Novicio.');
                setState((prev) => ({ ...prev, entryTrack: 'novice', mode: 'INTRO' }));
                return;
              }
              setState((prev) => ({ ...prev, entryTrack: 'novice', mode: 'EXPLORING', activeView: 'ipxe' }));
            }}
            onStartSenior12={() => {
              if (!state.foxAccess.verified) {
                setHandoffNotice('Acredita primero la fase previa de fox.t42.pro para iniciar el Modo Senior.');
                setState((prev) => ({ ...prev, entryTrack: 'ipxe_vm', mode: 'INTRO' }));
                return;
              }
              setState((prev) => ({ ...prev, entryTrack: 'ipxe_vm', mode: 'EXPLORING', activeView: 'ipxe' }));
            }}
            onJumpToView={handleNavSelect}
            onImportSession={(imported) => {
              const fresh = createInitialState();
              const importedFox = {
                ...fresh.foxAccess,
                ...(imported.foxAccess ?? {}),
                verified: true,
                method: imported.foxAccess?.method || 'sesion_importada',
                verifiedAt: imported.foxAccess?.verifiedAt || nowHHMM(),
                embeddedInFox: detectEmbeddedFrame(),
              };
              setState({
                ...fresh,
                ...imported,
                foxAccess: importedFox,
                foxCompanion: {
                  ...fresh.foxCompanion,
                  ...(imported.foxCompanion ?? {}),
                  history: Array.isArray(imported.foxCompanion?.history) ? imported.foxCompanion.history : [],
                },
                mode: imported.mode === 'INTRO' ? 'EXPLORING' : imported.mode,
                activeView: 'descargas',
              });
              setSavedExists(true);
              setHandoffNotice(null);
              playTone('clue', state.soundEnabled);
            }}
          />
        ) : state.activeView === 'equipos' ? (
          <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343c30] pb-4">
              <div>
                <p className="font-terminal text-xs text-[#a7dca4]">
                  camelot.t42.pro · Pasarela fox.t42.pro ↔ labyrinth.t42.pro
                </p>
                <h1 className="mt-1 font-editorial text-2xl sm:text-3xl font-semibold text-[#f3eddc]">
                  Gestión de Equipos y Reclutamiento Sysadmin
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenMamaOffice}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e1be7a]/45 bg-[#241d14] px-3.5 py-1.5 text-xs font-semibold text-[#e1be7a] hover:border-[#e1be7a]"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Abrir Mama Office
                </button>
                <button
                  type="button"
                  onClick={() => handleNavSelect('fase2_go')}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-3.5 py-1.5 text-xs font-semibold text-[#141914] hover:bg-[#ecd097]"
                >
                  Ir a Mesa de Cerco
                </button>
              </div>
            </div>
            <SysadminSquadPanel
              originSource={state.foxAccess.verified ? 'fox_pasarela' : 'labyrinth_gate'}
              defaultAlias={state.foxAccess.travelerAlias || ''}
              defaultTeamName={state.foxAccess.fullBook?.teamName || activeSquad?.teamName || ''}
              activeSquad={activeSquad}
              onAttachSquad={handleAttachSquad}
              onLaunchSquadRoom={handleLaunchSquadRoom}
            />
          </main>
        ) : state.activeView === 'fase2_go' ? (
          <Phase2GoView
            key={`${eiGoLaunchConfig.mode}_${eiGoLaunchConfig.roomCode}_${eiGoLaunchConfig.branch}`}
            initialMode={eiGoLaunchConfig.mode}
            initialRoomCode={eiGoLaunchConfig.roomCode}
            initialBranch={eiGoLaunchConfig.branch}
            initialTreeId={eiGoLaunchConfig.treeId}
            mamaCentralTrigger={mamaCentralTrigger}
            onOpenEquipos={() => handleNavSelect('equipos')}
            labState={state}
            onRunLabCommand={handleRunCommand}
            onSyncCaseProgressToLab={(event: CaseToLabSyncEvent) => {
              const validGuardiaCodes = (event.evidenceCodes ?? []).filter(
                (code): code is 'F31' | 'A31' | 'R31' => code === 'F31' || code === 'A31' || code === 'R31',
              );
              const guardiaPathMap: Record<'F31' | 'A31' | 'R31', string> = {
                F31: '/subroot/Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt',
                A31: '/subroot/Al_recibir_el_pie_cedo_el_turno/A31_registro_archivo.txt',
                R31: '/subroot/Al_recibir_el_pie_cedo_el_turno/R31_acuse_cruzado.txt',
              };
              for (const code of validGuardiaCodes) {
                void syncWebSubrootCotejo(
                  guardiaPathMap[code],
                  state.sessionId,
                  activeSquad?.teamId,
                  'cerco_cotejo',
                );
              }
              setState((prev) => {
                const mergedProofs = Array.from(
                  new Set([...prev.expedition.independentProofsRead, ...validGuardiaCodes]),
                );
                const nextPuckChoices = upsertPuckTrainingChoiceInLedger(prev.puckTrainingChoices, event);
                const isPuckTop144 =
                  Boolean(event.top144Quartet) ||
                  nextPuckChoices.some((item) => item.treeId === event.treeId);
                const qMeta = event.top144Quartet;
                const quartetTag = qMeta
                  ? ` [${qMeta.quartetCodes.data.linuxCode}·${qMeta.quartetCodes.sys.linuxCode}·${qMeta.quartetCodes.monitor.linuxCode}·${qMeta.quartetCodes.risk_analysis.linuxCode}]`
                  : '';
                const syncLine = {
                  id: `mesa_sync_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  type: 'clue' as const,
                  text: `[Mesa de Cerco · ${EI_GO_RELEASE}] ${event.treeTitle}${quartetTag}: ${event.actionSummary} (${event.completedBranchesCount}/4 ramas cerradas).`,
                };
                const branchDeltas =
                  event.branch === 'sys'
                    ? { tecnica: +2, verificacion: +1 }
                    : event.branch === 'data'
                      ? { verificacion: +2, observacion: +1 }
                      : event.branch === 'monitor'
                        ? { observacion: +2, prudencia: +1 }
                        : event.branch === 'risk_analysis'
                          ? { prudencia: +2, autonomia: +1 }
                          : { verificacion: +1, observacion: +1 };
                const nextAuditLog = isPuckTop144
                  ? [
                      ...prev.eventAuditLog.slice(-119),
                      {
                        id: `puck_top144_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                        timestamp: nowHHMM(),
                        phase: 'Fase II' as const,
                        actor: 'Puck · Árbol 144×144',
                        action: `${event.treeTitle}${quartetTag}`,
                        consequence: `${event.actionSummary} (${event.completedBranchesCount}/4 ramas · guardado en libro y ficha)`,
                      },
                    ]
                  : prev.eventAuditLog;

                return {
                  ...prev,
                  expedition: {
                    ...prev.expedition,
                    independentProofsRead: mergedProofs,
                  },
                  puckTrainingChoices: nextPuckChoices,
                  eventAuditLog: nextAuditLog,
                  terminalLines: [...prev.terminalLines.slice(-140), syncLine],
                  livingBook: applyLivingBookRewrite(prev.livingBook, {
                    tome: 2,
                    location: prev.cwd,
                    action: isPuckTop144
                      ? `arbol_puck_144:${event.branch || qMeta?.focusBranch || 'multidisciplinar'}`
                      : `mesa_cerco:${event.treeId}`,
                    rewriteEffect: `${event.treeTitle}${quartetTag} · ${event.actionSummary} (${event.completedBranchesCount}/4 ramas).`,
                    stanza: isPuckTop144
                      ? `En el árbol formativo de Puck «${event.treeTitle}»${quartetTag}, ${event.actionSummary}. La elección queda inscrita en el Tomo II y en tu ficha de Fox Malapinta.`
                      : `En el caso «${event.treeTitle}», ${event.actionSummary}. El cuaderno registra ${mergedProofs.join(', ') || 'nuevos indicios'} mientras Mariane mantiene el cerco.`,
                    deltas: branchDeltas,
                    dayNumber: prev.expedition.dayNumber,
                    engineLabel: isPuckTop144
                      ? 'Puck · Árbol 144×144 (Fox Malapinta)'
                      : `Mesa de Cerco ${EI_GO_RELEASE}`,
                  }),
                };
              });
            }}
            onOpenAudience={() => setState((prev) => ({ ...prev, mode: 'CONFRONTATION', activeView: 'libro' }))}
            onBackToLab={() =>
              setState((prev) => ({
                ...prev,
                mode: prev.foxAccess.verified ? 'EXPLORING' : 'INTRO',
                activeView: 'libro',
              }))
            }
          />
        ) : (
          <TerminalWorkspace
            state={state}
            initialSubMode="subroot_go"
            isSabotageLoading={false}
            isFoxLoading={isFoxLoading}
            isRewritingBook={isRewritingBook}
            isReinventingScene={isReinventingScene}
            isGeneratingImage={isGeneratingImage}
            serverHasGemini={serverHasGemini}
            sceneImageError={sceneImageError}
            foxError={foxError}
            onRunCommand={handleRunCommand}
            onSelectFoxEngine={handleSelectFoxEngine}
            onSelectLocalModel={handleSelectLocalModel}
            onSelectTrainingProfile={handleSelectTrainingProfile}
            onSendFoxGuidance={handleSendFoxGuidance}
            onRewriteBookWithAi={handleRewriteBookWithAi}
            onReinventScene={handleReinventSceneV3}
            onRegenerateSceneImage={handleRegenerateSceneImageV3}
            onConfirmFoxCommand={handleConfirmFoxCommand}
            onSelectPhoto={(photoId) => setState((prev) => ({ ...prev, activePhotoId: photoId }))}
            onToggleSound={() => setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
            onSetReadingLayout={(layout) => setState((prev) => ({ ...prev, readingLayout: layout }))}
            onClearActiveFile={() => setState((prev) => ({ ...prev, activeFilePath: null }))}
            onOpenCore={() => setState((prev) => ({ ...prev, mode: 'CONFRONTATION', activeView: 'libro' }))}
            onOpenWorkstation={() => handleNavSelect('workstation')}
            onOpenTomes={() => handleNavSelect('dosier')}
            onAskPuck={() => {
              setVoiceError(null);
              setState((prev) => ({ ...prev, mode: 'EXPLORING', activeView: 'mesa_te', activeVoiceId: 'maria' }));
              playTone('click', state.soundEnabled);
            }}
          />
        )}
      </div>

      {/* Quiet Footer with Secondary Destinations, Fox Continuity & Explicit Saga Reset */}
      <footer className="mt-12 border-t border-[#343c30] bg-[#101510]">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-[#c6c8b6] sm:px-6">
          <div className="flex flex-wrap items-center gap-3 font-terminal">
            <span>
              labyrinth.t42.pro <strong className="text-[#f3eddc]">{EI_GO_RELEASE}</strong> · Protocolo v2 · miniyo.v2:{' '}
              <strong className="text-[#a7dca4]">Reescritura #{state.livingBook.rewriteCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatFoxPassportSummary(state.foxAccess)}</span>
            <span aria-hidden="true">·</span>
            <span>Mariane guiada: <strong className="text-[#f0d780]">{state.foxCompanion.guidedMovesCount}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Guild: <strong className="text-[#f3eddc]">{guildBadgeLabel}</strong></span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <a
              href={FOX_URLS.home}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#e1be7a]"
            >
              fox.t42.pro
            </a>
            <button
              type="button"
              onClick={() => handleNavSelect('workstation')}
              className="hover:text-[#e1be7a]"
            >
              Canal (Tomo III)
            </button>
            <button
              type="button"
              onClick={() => handleNavSelect('descargas')}
              className="hover:text-[#e1be7a]"
            >
              Descargas y Guía
            </button>
            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, mode: 'INTRO' }))}
              className="hover:text-[#e1be7a]"
            >
              Puerta Fox / Demo
            </button>
            <button
              type="button"
              onClick={handleResetGame}
              className="inline-flex items-center gap-1 text-[#c6c8b6] hover:text-[#ffa698]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reiniciar saga
            </button>
          </div>
        </div>
      </footer>
      {transitionOverlayNode}
    </div>
  );
}

export default App;
