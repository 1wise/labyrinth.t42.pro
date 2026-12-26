import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  Flame,
  Layers,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Scissors,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
  User,
  Download,
  Wand2,
} from 'lucide-react';
import type { GameState } from '../types/game';
import {
  BRANCH_META,
  BUILTIN_STORY_TREES,
  EI_GO_RELEASE,
  GO_BOARD_PROFILES,
  INVARIANT_BRANCHES,
  STATIC_IMAGES_MANIFEST,
  VERIFIED_EXCALIBUR_ROUTES,
  appendMarianeStepIntervention,
  applyEvidenceToClaim,
  auditMimeticEchoOrigin,
  buildMultiplayerRoomSnapshot,
  choosePhase2Option,
  computeBranchProgress,
  computeCaseTimingAndDefenseProfile,
  computeGenerableBudget,
  createPhase2Session,
  evaluateDefenseSummary,
  executePruneWithMiniyo,
  generateMarianeNovelChapters,
  generateOriginalDossier,
  getCaseLabBridge,
  getSceneById,
  getTreeById,
  getUniqueProofCount,
  getVisualForScene,
  mergeMultiplayerRoomSnapshot,
  mintOriginalDossierSeed,
  previewPruneWithMiniyo,
  recordVisitActiveTime,
  startNewJourneyOriginalDossier,
  syncLabCommandIntoPhase2Session,
  triggerDoorReshuffle,
  triggerJourneyReshuffle,
  validateAndNormalizeStoryTree,
  type BoardSemaphore,
  type GoBoardSize,
  type InvariantBranch,
  type MarianeInterventionKind,
  type MarianeSuggestedAction,
  type ModelRouteTransparency,
  type MultiplayerRoomSnapshot,
  type Phase2Character,
  type Phase2ProviderId,
  type Phase2SessionState,
  type PlayMode,
  type StaticImageManifestItem,
  type StoryTreeSpec,
} from '../engine/phase2Engine';
import { DespachoGptModal } from './DespachoGptModal';
import { IaLessCollectorModal } from './IaLessCollectorModal';
import { MamaCentralModal } from './MamaCentralModal';
import { PortableGatewayModal, type InsertCoinConfig } from './PortableGatewayModal';
import { formatearFichaProcedencia } from '../engine/mamaOfficeCentral';

export interface CaseToLabSyncEvent {
  treeId: string;
  treeTitle: string;
  actionSummary: string;
  branch?: InvariantBranch;
  evidenceCodes?: string[];
  completedBranchesCount: number;
  top144Quartet?: StoryTreeSpec['despachoMeta'] extends infer D
    ? D extends { top144Quartet?: infer Q }
      ? Q
      : never
    : never;
}

export interface Phase2GoViewProps {
  initialMode?: PlayMode;
  initialRoomCode?: string;
  initialBranch?: InvariantBranch;
  initialTreeId?: string;
  labState?: GameState;
  onRunLabCommand?: (command: string) => void;
  onSyncCaseProgressToLab?: (event: CaseToLabSyncEvent) => void;
  onOpenAudience?: () => void;
  onBackToLab?: () => void;
  mamaCentralTrigger?: number;
  onOpenEquipos?: () => void;
}

interface RoomPlayerPresence {
  playerAlias: string;
  branch: InvariantBranch;
  lastSeenAt: string;
}

const SEMAPHORE_THEME: Record<
  BoardSemaphore,
  {
    name: string;
    subtitle: string;
    pageBg: string;
    headerBg: string;
    cardBg: string;
    cardBorder: string;
    subtleBg: string;
    textPrimary: string;
    textSecondary: string;
    accentBadge: string;
    progressFill: string;
  }
> = {
  green_finca: {
    name: 'La Finca',
    subtitle: 'Sol claro · margen abierto de variables generables',
    pageBg: 'bg-[#F8F5EE] text-[#1F2421]',
    headerBg: 'bg-[#F1ECE1]/95 border-[#D8CEBC]',
    cardBg: 'bg-[#FCFBF7]',
    cardBorder: 'border-[#DDD3C0]',
    subtleBg: 'bg-[#F3EDE0]',
    textPrimary: 'text-[#1F2421]',
    textSecondary: 'text-[#5A5347]',
    accentBadge: 'border-emerald-700/30 bg-emerald-50 text-emerald-900',
    progressFill: 'bg-emerald-700',
  },
  amber_linde: {
    name: 'Linde del Bosque',
    subtitle: 'Crepúsculo · espejo tenso y ecos miméticos activos',
    pageBg: 'bg-[#EDE4D3] text-[#221D17]',
    headerBg: 'bg-[#E4D8C1]/95 border-[#C7B08A]',
    cardBg: 'bg-[#F7F1E4]',
    cardBorder: 'border-[#C9B28B]',
    subtleBg: 'bg-[#E9DEC8]',
    textPrimary: 'text-[#221D17]',
    textSecondary: 'text-[#61503B]',
    accentBadge: 'border-amber-700/40 bg-amber-100 text-amber-950',
    progressFill: 'bg-amber-600',
  },
  red_bosque: {
    name: 'Bosque Encantado',
    subtitle: 'Medianoche · saturación crítica, pacta poda con Miniyo.v2',
    pageBg: 'bg-[#171315] text-[#F3ECE2]',
    headerBg: 'bg-[#201A1D]/95 border-[#453238]',
    cardBg: 'bg-[#221C1F]',
    cardBorder: 'border-[#4A353B]',
    subtleBg: 'bg-[#2B2226]',
    textPrimary: 'text-[#F6EFE6]',
    textSecondary: 'text-[#C2B3A6]',
    accentBadge: 'border-rose-400/40 bg-rose-950/70 text-rose-200',
    progressFill: 'bg-rose-500',
  },
};

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

const CASES_STORAGE_KEY = 'labyrinth_eigo1_cases_v1';
const EXTRA_TREES_STORAGE_KEY = 'labyrinth_eigo1_generated_cases_v1';
const ACTIVE_TREE_STORAGE_KEY = 'labyrinth_eigo1_active_tree_v1';

function loadSavedCaseSessions(): Record<string, Phase2SessionState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CASES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Phase2SessionState>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadSavedExtraTrees(): Record<string, StoryTreeSpec> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(EXTRA_TREES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoryTreeSpec>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadActiveTreeId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_TREE_STORAGE_KEY);
  } catch {
    return null;
  }
}

interface InitialPhase2Bootstrap {
  initialExtraTrees: Record<string, StoryTreeSpec>;
  initialSession: Phase2SessionState;
}

function bootstrapInitialPhase2State(params: {
  initialTreeId?: string;
  initialMode: PlayMode;
  initialRoomCode: string;
  initialBranch: InvariantBranch;
  labState?: GameState;
}): InitialPhase2Bootstrap {
  const savedSessions = loadSavedCaseSessions();
  const savedTrees = loadSavedExtraTrees();
  const mergedTrees: Record<string, StoryTreeSpec> = { ...savedTrees };

  // Rehydrate any embedded activeTreeSnapshot so restored sessions never lose their original dossier
  for (const s of Object.values(savedSessions)) {
    if (s?.activeTreeSnapshot?.id && !mergedTrees[s.activeTreeSnapshot.id]) {
      mergedTrees[s.activeTreeSnapshot.id] = s.activeTreeSnapshot;
    }
  }

  const preferredTreeId = params.initialTreeId || loadActiveTreeId() || undefined;
  if (preferredTreeId) {
    const existingSaved = savedSessions[preferredTreeId];
    if (existingSaved && existingSaved.schemaVersion === 't42-phase2-save-v1' && Array.isArray(existingSaved.claims)) {
      if (existingSaved.activeTreeSnapshot?.id) {
        mergedTrees[existingSaved.activeTreeSnapshot.id] = existingSaved.activeTreeSnapshot;
      }
      return {
        initialExtraTrees: mergedTrees,
        initialSession: {
          ...existingSaved,
          playMode: params.initialMode,
          roomCode: params.initialRoomCode || existingSaved.roomCode,
          assignedBranch: params.initialBranch || existingSaved.assignedBranch,
          marianeFeed: Array.isArray(existingSaved.marianeFeed) ? existingSaved.marianeFeed : [],
        },
      };
    }
    if (BUILTIN_STORY_TREES[preferredTreeId] || mergedTrees[preferredTreeId]) {
      return {
        initialExtraTrees: mergedTrees,
        initialSession: createPhase2Session({
          treeId: preferredTreeId,
          boardSize: 9,
          playMode: params.initialMode,
          roomCode: params.initialRoomCode,
          assignedBranch: params.initialBranch,
          phase1Outcome: params.labState
            ? { seenEvidenceIds: params.labState.expedition.independentProofsRead }
            : undefined,
          extraTrees: mergedTrees,
        }),
      };
    }
  }

  // First fresh visit: mint Jornada 1 original seeded dossier (Fact-First -> StoryTree)
  const freshSeed = mintOriginalDossierSeed(1);
  const generated = generateOriginalDossier({
    seed: freshSeed,
    journeyNumber: 1,
    boardSize: 9,
  });
  mergedTrees[generated.tree.id] = generated.tree;

  return {
    initialExtraTrees: mergedTrees,
    initialSession: createPhase2Session({
      treeId: generated.tree.id,
      boardSize: 9,
      playMode: params.initialMode,
      roomCode: params.initialRoomCode,
      assignedBranch: params.initialBranch,
      journeyNumber: 1,
      extraTrees: mergedTrees,
    }),
  };
}

export const Phase2GoView: React.FC<Phase2GoViewProps> = ({
  initialMode = 'solo_all_branches',
  initialRoomCode = 'SALA-EIGO1',
  initialBranch = 'sys',
  initialTreeId,
  labState,
  onRunLabCommand,
  onSyncCaseProgressToLab,
  onOpenAudience,
  onBackToLab,
  mamaCentralTrigger = 0,
  onOpenEquipos,
}) => {
  const initialBootstrapRef = useRef<InitialPhase2Bootstrap | null>(null);
  if (!initialBootstrapRef.current) {
    initialBootstrapRef.current = bootstrapInitialPhase2State({
      initialTreeId,
      initialMode,
      initialRoomCode,
      initialBranch,
      labState,
    });
  }

  const [extraTrees, setExtraTrees] = useState<Record<string, StoryTreeSpec>>(
    () => initialBootstrapRef.current!.initialExtraTrees,
  );
  const [imagesLibrary, setImagesLibrary] = useState<StaticImageManifestItem[]>(STATIC_IMAGES_MANIFEST.items);
  const [caseSessionsMap, setCaseSessionsMap] = useState<Record<string, Phase2SessionState>>(() =>
    loadSavedCaseSessions(),
  );
  const [session, setSession] = useState<Phase2SessionState>(
    () => initialBootstrapRef.current!.initialSession,
  );
  const [customSeedInput, setCustomSeedInput] = useState('');

  // Unified Console layout & live /subroot shell input
  const [consoleViewMode, setConsoleViewMode] = useState<'unified' | 'mesa' | 'subroot'>('unified');
  const [subrootInput, setSubrootInput] = useState('');
  const terminalEndRef = useRef<HTMLDivElement | null>(null);
  const syncedLabProofsRef = useRef<string>('');

  // Branch filter in UI (Solo can choose 'all' or any branch; Multiplayer focuses on assignedBranch)
  const [branchFilter, setBranchFilter] = useState<InvariantBranch | 'all'>(
    initialMode === 'multiplayer_tab' ? initialBranch : 'all',
  );
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string>('');

  // Visit-level active timer + Ausencia pause + SD render pause
  const [isAbsent, setIsAbsent] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [isRenderingVisual, setIsRenderingVisual] = useState(false);
  const [visitActiveMs, setVisitActiveMs] = useState(0);
  const visitActiveMsRef = useRef(0);

  // Decoupled visual plate override (SD local :7860 or static fallback)
  const [renderedPlateUrl, setRenderedPlateUrl] = useState<string | null>(null);
  const [renderedPlateNotice, setRenderedPlateNotice] = useState<string | null>(null);

  // Modals & side rails
  const [collectorOpen, setCollectorOpen] = useState(false);
  const [despachoOpen, setDespachoOpen] = useState(false);
  const [mamaCentralOpen, setMamaCentralOpen] = useState(() => mamaCentralTrigger > 0);
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [railTab, setRailTab] = useState<'notebook' | 'novel'>('notebook');

  useEffect(() => {
    if (mamaCentralTrigger > 0) {
      setMamaCentralOpen(true);
    }
  }, [mamaCentralTrigger]);

  // Pruning chat with Miniyo.v2
  const [pruneChatOpen, setPruneChatOpen] = useState(false);
  const [pruneCriterion, setPruneCriterion] = useState<'mimetic_echoes' | 'without_receipt'>('mimetic_echoes');
  const [pruneExplicitConfirm, setPruneExplicitConfirm] = useState(false);

  // Voice consultation & Model Transparency
  const [voiceChar, setVoiceChar] = useState<Phase2Character>('Mariane');
  const [voiceQuery, setVoiceQuery] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceHistory, setVoiceHistory] = useState<
    Array<{ id: string; character: Phase2Character; reply: string; telemetry: ModelRouteTransparency }>
  >([]);

  // Live step-by-step Mariane companion state (Gemma 3 12B :17001 background enrichment + quick reply)
  const [marianeLiveGemma, setMarianeLiveGemma] = useState(true);
  const [marianeEnrichingId, setMarianeEnrichingId] = useState<string | null>(null);
  const [marianeQuickReply, setMarianeQuickReply] = useState('');
  const [marianeReplyBusy, setMarianeReplyBusy] = useState(false);
  const [showMarianeHistory, setShowMarianeHistory] = useState(false);
  const lastEnrichedMarianeIdRef = useRef<string | null>(null);

  // Voluntary Insert Coin (strictly RAM-only in this tab)
  const [insertCoin, setInsertCoin] = useState<InsertCoinConfig>({
    enabled: false,
    provider: 'gemini',
    apiKeyInRam: '',
    disclosureAccepted: false,
  });

  // Multiplayer room presence & copy feedback
  const tabSenderIdRef = useRef(`tab_${Math.random().toString(36).slice(2, 10)}`);
  const [roomPlayers, setRoomPlayers] = useState<RoomPlayerPresence[]>([]);
  const [roomSyncNote, setRoomSyncNote] = useState<string | null>(null);
  const [copiedBranchLink, setCopiedBranchLink] = useState<InvariantBranch | null>(null);

  // Derived data
  const allTreesList = useMemo(
    () => [...Object.values(BUILTIN_STORY_TREES), ...Object.values(extraTrees)],
    [extraTrees],
  );
  const activeTree = useMemo(() => getTreeById(session.treeId, extraTrees), [session.treeId, extraTrees]);
  const currentScene = useMemo(
    () => getSceneById(session.currentSceneId, session.treeId, extraTrees),
    [session.currentSceneId, session.treeId, extraTrees],
  );
  const budget = useMemo(
    () => computeGenerableBudget(session, currentScene.stage),
    [session, currentScene.stage],
  );
  const theme = SEMAPHORE_THEME[budget.semaphore];
  const isDarkTheme = budget.semaphore === 'red_bosque';
  const branchProgress = useMemo(() => computeBranchProgress(session, activeTree), [session, activeTree]);
  const completedBranchesCount = branchProgress.filter((b) => b.completed).length;
  const defenseSummary = useMemo(() => evaluateDefenseSummary(session), [session]);
  const timingDefenseProfile = useMemo(
    () => computeCaseTimingAndDefenseProfile(session, extraTrees),
    [session, extraTrees],
  );
  const uniqueProofsCount = useMemo(() => getUniqueProofCount(session), [session]);
  const novelChapters = useMemo(() => generateMarianeNovelChapters(session, extraTrees), [session, extraTrees]);
  const prunePreview = useMemo(
    () => previewPruneWithMiniyo(session, pruneCriterion),
    [session, pruneCriterion],
  );
  const caseLabBridge = useMemo(() => getCaseLabBridge(session.treeId, extraTrees), [session.treeId, extraTrees]);
  const activeBranchForConsole: InvariantBranch =
    session.playMode === 'multiplayer_tab'
      ? session.assignedBranch
      : branchFilter === 'all'
        ? session.activeBranch
        : branchFilter;

  // Persist generated adaptive worlds & IA-less collected trees in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(EXTRA_TREES_STORAGE_KEY, JSON.stringify(extraTrees));
    } catch {
      // localStorage quota optional
    }
  }, [extraTrees]);

  // Persist active case session in localStorage by treeId so switching Cases or reloading restores verbatim without regenerating
  useEffect(() => {
    setCaseSessionsMap((prev) => {
      const next = { ...prev, [session.treeId]: session };
      try {
        window.localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(next));
        window.localStorage.setItem(ACTIVE_TREE_STORAGE_KEY, session.treeId);
      } catch {
        // localStorage quota optional
      }
      return next;
    });
  }, [session]);

  // Auto-sync verified /subroot proofs (e.g. F31, A31, R31) into the active Case whenever labState updates
  useEffect(() => {
    if (!labState) return;
    const proofs = labState.expedition.independentProofsRead;
    const proofsKey = `${session.treeId}::${proofs.join(',')}::${labState.parteAusencia.day1MirrorSeen}::${labState.guardias.inspectedCeroZero}`;
    if (syncedLabProofsRef.current === proofsKey) return;
    syncedLabProofsRef.current = proofsKey;

    const matchingProofs = proofs.filter(
      (code) => Boolean(activeTree.evidences[code]) && !session.seenEvidenceIds.includes(code),
    );
    if (matchingProofs.length > 0) {
      setSession((prev) =>
        syncLabCommandIntoPhase2Session(
          prev,
          {
            command: `sync /subroot (${matchingProofs.join(', ')})`,
            cwd: labState.cwd,
            verifiedProofs: proofs,
            neutralizedAliases: labState.neutralizedAliases,
            inspectedCeroZero: labState.guardias.inspectedCeroZero,
            day1MirrorSeen: labState.parteAusencia.day1MirrorSeen,
            exitedSubroot: labState.guardias.exitedSubroot,
          },
          extraTrees,
        ),
      );
    }
  }, [
    labState?.expedition.independentProofsRead,
    labState?.parteAusencia.day1MirrorSeen,
    labState?.guardias.inspectedCeroZero,
    session.treeId,
    activeTree,
    extraTrees,
  ]);

  // Keep embedded /subroot console scrolled to newest line
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [labState?.terminalLines.length, session.subrootLog?.length]);

  // Resolve local Belle Époque visual plate for current scene + semaphore
  const sceneVisual = useMemo(() => {
    const manifestHit = imagesLibrary.find((i) => i.id === currentScene.visualRef);
    if (manifestHit) return manifestHit;
    const semBranchHit = imagesLibrary.find(
      (i) => i.semaphore === budget.semaphore && i.branch === currentScene.branch,
    );
    if (semBranchHit) return semBranchHit;
    return getVisualForScene(currentScene, budget.semaphore, imagesLibrary);
  }, [imagesLibrary, currentScene.visualRef, currentScene.branch, budget.semaphore]);

  // Reset rendered plate when scene changes
  useEffect(() => {
    setRenderedPlateUrl(null);
    setRenderedPlateNotice(null);
  }, [currentScene.id, budget.semaphore]);

  // Latest proactive Mariane step intervention
  const latestMarianeStep = session.marianeFeed[0] || null;

  // Non-blocking Gemma 3 12B (:17001) enrichment for Mariane's latest step intervention
  useEffect(() => {
    if (!marianeLiveGemma || !latestMarianeStep) return;
    if (session.selectedRoutes.Mariane === 'guion_local') return;
    if (latestMarianeStep.source === 'local_gemma') return;
    if (lastEnrichedMarianeIdRef.current === latestMarianeStep.id) return;

    lastEnrichedMarianeIdRef.current = latestMarianeStep.id;
    const controller = new AbortController();
    const targetId = latestMarianeStep.id;
    setMarianeEnrichingId(targetId);

    fetch('/api/phase2/mariane-step', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        configuredProvider: session.selectedRoutes.Mariane,
        sceneId: currentScene.id,
        stepTrigger: latestMarianeStep.stepTrigger,
        branch: session.activeBranch,
        semaphore: budget.semaphore,
        saturationPct: budget.saturationPct,
        seenEvidenceIds: session.seenEvidenceIds,
        openClaimsCount: session.claims.filter((c) => !c.discredited).length,
        faultsCount: session.phase1Outcome.defenseFaults.length,
        miniyoLine: latestMarianeStep.miniyoCounterSummary || session.mimeticReactions[0]?.miniyoLine || '',
        baselineMessage: latestMarianeStep.message,
        baselinePromptQuestion: latestMarianeStep.promptQuestion,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            message?: string;
            promptQuestion?: string;
            source?: 'guion_local' | 'local_gemma';
          } | null,
        ) => {
          if (!data?.ok || !data.message || data.source !== 'local_gemma') return;
          setSession((prev) => ({
            ...prev,
            marianeFeed: prev.marianeFeed.map((item) =>
              item.id === targetId
                ? {
                    ...item,
                    message: data.message!,
                    promptQuestion: data.promptQuestion || item.promptQuestion,
                    source: 'local_gemma',
                  }
                : item,
            ),
          }));
        },
      )
      .catch(() => {
        // Offline or aborted: keep instant local deterministic intervention cleanly
      })
      .finally(() => {
        setMarianeEnrichingId((curr) => (curr === targetId ? null : curr));
      });

    return () => controller.abort();
  }, [
    marianeLiveGemma,
    latestMarianeStep?.id,
    session.selectedRoutes.Mariane,
    currentScene.id,
    session.activeBranch,
    budget.semaphore,
    budget.saturationPct,
  ]);

  // Keep selectedEvidenceId synced with seen evidences
  useEffect(() => {
    if (!selectedEvidenceId || !session.seenEvidenceIds.includes(selectedEvidenceId)) {
      setSelectedEvidenceId(session.seenEvidenceIds[0] || '');
    }
  }, [session.seenEvidenceIds, selectedEvidenceId]);

  // Fetch server libraries on mount so collected IA-less trees/images appear in all tabs
  useEffect(() => {
    let active = true;
    fetch('/api/phase2/libraries')
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            collectedTrees?: Array<{ spec?: unknown }>;
            imagesManifest?: { items?: StaticImageManifestItem[] };
          } | null,
        ) => {
          if (!active || !data?.ok) return;
          if (Array.isArray(data.imagesManifest?.items) && data.imagesManifest.items.length > 0) {
            setImagesLibrary(data.imagesManifest.items);
          }
          if (Array.isArray(data.collectedTrees) && data.collectedTrees.length > 0) {
            const loaded: Record<string, StoryTreeSpec> = {};
            for (const item of data.collectedTrees) {
              const res = validateAndNormalizeStoryTree(item.spec);
              if (res.ok && res.tree) loaded[res.tree.id] = res.tree;
            }
            if (Object.keys(loaded).length > 0) {
              setExtraTrees((prev) => ({ ...prev, ...loaded }));
            }
          }
        },
      )
      .catch(() => {
        // Offline / IA-less mode works completely with bundled manifests
      });
    return () => {
      active = false;
    };
  }, []);

  // Visit-level active timer (pauses on Ausencia, hidden tab, or async SD render)
  useEffect(() => {
    const onVisibility = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (isAbsent || isTabHidden || isRenderingVisual || session.completed) return;
      visitActiveMsRef.current += 1000;
      setVisitActiveMs(visitActiveMsRef.current);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isAbsent, isTabHidden, isRenderingVisual, session.completed]);

  const consumeVisitMs = (): number => {
    const elapsed = visitActiveMsRef.current;
    visitActiveMsRef.current = 0;
    setVisitActiveMs(0);
    return elapsed;
  };

  // Multiplayer cross-tab BroadcastChannel + server room sync
  const broadcastRoomState = (nextSession: Phase2SessionState) => {
    if (nextSession.playMode !== 'multiplayer_tab') return;
    const tree = getTreeById(nextSession.treeId, extraTrees);
    const snapshot = buildMultiplayerRoomSnapshot(nextSession, tabSenderIdRef.current, tree);
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('labyrinth_eigo1_rooms');
        ch.postMessage(snapshot);
        ch.close();
      }
    } catch {
      // BroadcastChannel optional
    }

    fetch(`/api/eigo1/rooms/${encodeURIComponent(nextSession.roomCode)}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        treeId: nextSession.treeId,
        playerAlias: `Agente-${BRANCH_META[nextSession.assignedBranch].shortCode}`,
        branch: nextSession.assignedBranch,
        discreditedClaimIds: snapshot.discreditedClaimIds,
        resolvedProofOriginIds: snapshot.resolvedProofOriginIds,
        branchCompletedMap: snapshot.branchCompletedMap,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; room?: { players?: Record<string, RoomPlayerPresence> } } | null) => {
        if (data?.ok && data.room?.players) {
          setRoomPlayers(Object.values(data.room.players));
        }
      })
      .catch(() => {
        // Offline local BroadcastChannel still keeps tabs in sync
      });
  };

  useEffect(() => {
    if (session.playMode !== 'multiplayer_tab') return;

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('labyrinth_eigo1_rooms');
        channel.onmessage = (evt: MessageEvent<MultiplayerRoomSnapshot>) => {
          const snap = evt.data;
          if (!snap || snap.senderId === tabSenderIdRef.current) return;
          setSession((prev) => mergeMultiplayerRoomSnapshot(prev, snap));
          setRoomSyncNote(snap.lastActorNote || `Sincronizado desde pestaña ${snap.senderBranch}`);
        };
      }
    } catch {
      // ignore
    }

    const pollServerRoom = () => {
      fetch(`/api/eigo1/rooms/${encodeURIComponent(session.roomCode)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            data: {
              ok?: boolean;
              room?: {
                roomCode: string;
                treeId: string;
                discreditedClaimIds: string[];
                resolvedProofOriginIds: string[];
                branchCompletedMap: Record<InvariantBranch, boolean>;
                players?: Record<string, RoomPlayerPresence>;
                updatedAt: string;
              };
            } | null,
          ) => {
            if (!data?.ok || !data.room) return;
            if (data.room.players) {
              setRoomPlayers(Object.values(data.room.players));
            }
            const snap: MultiplayerRoomSnapshot = {
              releaseTag: EI_GO_RELEASE,
              roomCode: data.room.roomCode,
              treeId: data.room.treeId,
              updatedAt: data.room.updatedAt,
              senderId: 'server_room',
              senderBranch: session.assignedBranch,
              discreditedClaimIds: data.room.discreditedClaimIds || [],
              resolvedProofOriginIds: data.room.resolvedProofOriginIds || [],
              sharedEvidenceIds: [],
              branchCompletedMap: data.room.branchCompletedMap,
              lastActorNote: `Sala ${data.room.roomCode} sincronizada.`,
            };
            setSession((prev) => mergeMultiplayerRoomSnapshot(prev, snap));
          },
        )
        .catch(() => {
          // ignore network errors in offline mode
        });
    };

    pollServerRoom();
    const interval = window.setInterval(pollServerRoom, 4500);
    return () => {
      window.clearInterval(interval);
      channel?.close();
    };
  }, [session.playMode, session.roomCode, session.assignedBranch]);

  // Handlers
  const notifyLabSync = (
    nextState: Phase2SessionState,
    actionSummary: string,
    branch?: InvariantBranch,
    overrideExtraTrees?: Record<string, StoryTreeSpec>,
  ) => {
    if (!onSyncCaseProgressToLab) return;
    const tree = getTreeById(nextState.treeId, overrideExtraTrees || extraTrees);
    const doneCount = computeBranchProgress(nextState, tree).filter((b) => b.completed).length;
    onSyncCaseProgressToLab({
      treeId: tree.id,
      treeTitle: tree.title,
      actionSummary,
      branch,
      evidenceCodes: nextState.seenEvidenceIds,
      completedBranchesCount: doneCount,
      top144Quartet: tree.despachoMeta?.top144Quartet,
    });
  };

  const hasUnifiedExpedienteSubroot = Boolean(activeTree.virtualFiles && Object.keys(activeTree.virtualFiles).length > 0);

  const handleRunIntegratedLabCommand = (rawCommand: string) => {
    const cmd = rawCommand.trim();
    if (!cmd) return;
    // For built-in Phase 1 linked cases without virtualFiles, also forward to the Phase 1 shell
    if (onRunLabCommand && !hasUnifiedExpedienteSubroot) {
      onRunLabCommand(cmd);
    }
    setSession((prev) =>
      syncLabCommandIntoPhase2Session(
        prev,
        {
          command: cmd,
          cwd: hasUnifiedExpedienteSubroot
            ? prev.subrootCwd || '/subroot'
            : labState?.cwd || '/subroot',
          verifiedProofs: hasUnifiedExpedienteSubroot
            ? prev.discoveredInSubrootIds || []
            : labState?.expedition.independentProofsRead || [],
          neutralizedAliases: hasUnifiedExpedienteSubroot
            ? prev.subrootAliasActive === false
              ? ['ls']
              : []
            : labState?.neutralizedAliases || [],
          inspectedCeroZero: labState?.guardias.inspectedCeroZero,
          day1MirrorSeen: labState?.parteAusencia.day1MirrorSeen,
          exitedSubroot: labState?.guardias.exitedSubroot,
        },
        extraTrees,
      ),
    );
    setSubrootInput('');
  };

  const handleStartNewJourneyOriginalDossier = (explicitSeed?: string) => {
    consumeVisitMs();
    const seedArg = (explicitSeed ?? customSeedInput).trim() || undefined;
    const { dossier, session: nextSession } = startNewJourneyOriginalDossier({
      previousSession: session,
      extraTrees,
      seed: seedArg,
      boardSize: session.boardSize,
    });
    const nextExtraTrees: Record<string, StoryTreeSpec> = {
      ...extraTrees,
      [dossier.tree.id]: dossier.tree,
    };
    setExtraTrees(nextExtraTrees);
    setSession(nextSession);
    setCustomSeedInput('');
    setBranchFilter(nextSession.playMode === 'multiplayer_tab' ? nextSession.assignedBranch : 'all');
    notifyLabSync(
      nextSession,
      `Nueva Jornada ${nextSession.journeyNumber} · Expediente original (${dossier.seed})`,
      nextSession.activeBranch,
    );
  };

  const handleSelectTree = (treeId: string) => {
    consumeVisitMs();
    const existing = caseSessionsMap[treeId];
    const next =
      existing && existing.schemaVersion === 't42-phase2-save-v1'
        ? appendMarianeStepIntervention(
            {
              ...existing,
              boardSize: session.boardSize,
              playMode: session.playMode,
              roomCode: session.roomCode,
              assignedBranch: session.assignedBranch,
            },
            `Cambio a caso «${getTreeById(treeId, extraTrees).title}»`,
            extraTrees,
          )
        : createPhase2Session({
            treeId,
            boardSize: session.boardSize,
            playMode: session.playMode,
            roomCode: session.roomCode,
            assignedBranch: session.assignedBranch,
            phase1Outcome: labState ? { seenEvidenceIds: labState.expedition.independentProofsRead } : undefined,
            extraTrees,
          });
    setSession(next);
    setBranchFilter(next.playMode === 'multiplayer_tab' ? next.assignedBranch : 'all');
  };

  const handleForgeAdaptiveWorld = () => {
    const elapsed = consumeVisitMs();
    const timedSnapshot =
      elapsed > 0 && !isAbsent
        ? recordVisitActiveTime(session, session.currentSceneId, elapsed, 'nueva_jornada_expediente_original')
        : session;
    const { dossier, session: nextSession } = startNewJourneyOriginalDossier({
      previousSession: timedSnapshot,
      extraTrees,
      seed: customSeedInput.trim() || undefined,
      boardSize: timingDefenseProfile.recommendedBoardSize,
    });
    const nextExtraTrees: Record<string, StoryTreeSpec> = {
      ...extraTrees,
      [dossier.tree.id]: dossier.tree,
    };
    setExtraTrees(nextExtraTrees);
    setSession(nextSession);
    setCustomSeedInput('');
    setBranchFilter(nextSession.playMode === 'multiplayer_tab' ? nextSession.assignedBranch : 'all');
    notifyLabSync(
      nextSession,
      `Nueva Jornada ${nextSession.journeyNumber} · Expediente original (${dossier.seed}, ${timingDefenseProfile.recommendedBoardSize}×${timingDefenseProfile.recommendedBoardSize})`,
      nextSession.activeBranch,
    );
  };

  const handleChangeBoardSize = (boardSize: GoBoardSize) => {
    const profile = GO_BOARD_PROFILES[boardSize];
    setSession((prev) =>
      appendMarianeStepIntervention(
        {
          ...prev,
          boardSize,
          lastNotice: `Escala lógica cambiada a ${profile.size}×${profile.size}: techo ${profile.saturationCeiling} variables generables y tope ${profile.maxMimeticEchoes} ecos miméticos.`,
        },
        `Escala ${profile.size}×${profile.size}`,
        extraTrees,
      ),
    );
  };

  const handleSwitchPlayMode = (mode: PlayMode) => {
    setSession((prev) => {
      const next = appendMarianeStepIntervention(
        {
          ...prev,
          playMode: mode,
          activeBranch: mode === 'multiplayer_tab' ? prev.assignedBranch : prev.activeBranch,
          lastNotice:
            mode === 'solo_all_branches'
              ? 'Modo 1 Usuario activo: puedes recorrer y completar las 4 ramas invariantes (data, sys, monitor, risk_analysis).'
              : `Modo Multijugador por Pestaña activo en sala ${prev.roomCode} · tu rama asignada es ${BRANCH_META[prev.assignedBranch].label}.`,
        },
        mode === 'solo_all_branches' ? 'Modo 1 Usuario' : `Multijugador (${BRANCH_META[prev.assignedBranch].label})`,
        extraTrees,
      );
      if (mode === 'multiplayer_tab') broadcastRoomState(next);
      return next;
    });
    setBranchFilter(mode === 'multiplayer_tab' ? session.assignedBranch : 'all');
  };

  const handleAssignBranch = (branch: InvariantBranch) => {
    setSession((prev) => {
      const next = appendMarianeStepIntervention(
        {
          ...prev,
          assignedBranch: branch,
          activeBranch: branch,
        },
        `Cambio a rama ${BRANCH_META[branch].label}`,
        extraTrees,
      );
      if (next.playMode === 'multiplayer_tab') broadcastRoomState(next);
      return next;
    });
    setBranchFilter(branch);
  };

  const handleChooseOption = (optionId: string) => {
    const elapsed = consumeVisitMs();
    setSession((prev) => {
      const next = choosePhase2Option(prev, optionId, elapsed, isAbsent, extraTrees);
      if (next.playMode === 'multiplayer_tab') broadcastRoomState(next);
      notifyLabSync(next, `Decisión de escena (${optionId})`, next.activeBranch);
      return next;
    });
  };

  const handleApplyEvidence = (claimId: string, evidenceId: string) => {
    const elapsed = consumeVisitMs();
    setSession((prev) => {
      const next = applyEvidenceToClaim(prev, claimId, evidenceId, elapsed, isAbsent, extraTrees);
      if (next.playMode === 'multiplayer_tab') broadcastRoomState(next);
      const claim = next.claims.find((c) => c.id === claimId);
      notifyLabSync(
        next,
        claim?.discredited
          ? `Afirmación desacreditada (${claim.branch}) con ${evidenceId}`
          : `Contraste aplicado (${evidenceId})`,
        claim?.branch,
      );
      return next;
    });
  };

  const handleAuditEcho = (claimId: string) => {
    const elapsed = consumeVisitMs();
    setSession((prev) => {
      const next = auditMimeticEchoOrigin(prev, claimId, elapsed, isAbsent, extraTrees);
      if (next.playMode === 'multiplayer_tab') broadcastRoomState(next);
      notifyLabSync(next, 'Eco mimético cotejado por originId (sin doble conteo)', 'risk_analysis');
      return next;
    });
  };

  const handleDoorReshuffle = () => {
    setSession((prev) => {
      const { state } = triggerDoorReshuffle(prev);
      return state;
    });
  };

  const handleJourneyReshuffle = () => {
    setSession((prev) => {
      const { state } = triggerJourneyReshuffle(prev);
      return state;
    });
  };

  const handleConfirmPrune = () => {
    if (!pruneExplicitConfirm) return;
    setSession((prev) => {
      const next = executePruneWithMiniyo(prev, pruneCriterion, true);
      if (next.playMode === 'multiplayer_tab') broadcastRoomState(next);
      notifyLabSync(next, `Poda confirmada con Miniyo.v2 (${pruneCriterion})`, 'monitor');
      return next;
    });
    setPruneExplicitConfirm(false);
    setPruneChatOpen(false);
  };

  const handleToggleStealthLantern = () => {
    // Invisible to Miniyo.v2: zero mimetic reaction, zero defense penalty!
    setSession((prev) => ({
      ...prev,
      marianeStealthLantern: !prev.marianeStealthLantern,
      lastNotice: !prev.marianeStealthLantern
        ? 'Linterna de Sigilo de Mariane encendida (coste 0 · invisible para Miniyo.v2): revela originId y sesgos cognitivos.'
        : 'Linterna de Sigilo apagada.',
    }));
  };

  const handleToggleAusencia = () => {
    if (!isAbsent) {
      const elapsed = consumeVisitMs();
      if (elapsed > 0) {
        setSession((prev) => recordVisitActiveTime(prev, currentScene.id, elapsed, 'Pausa de Ausencia', false));
      }
      setIsAbsent(true);
    } else {
      setIsAbsent(false);
    }
  };

  const handleAsyncVisualRender = async () => {
    setIsRenderingVisual(true);
    setRenderedPlateNotice('Consultando cola serial de excalibur-sd (:7860)... reloj en pausa.');
    try {
      const res = await fetch('/api/phase2/visual-render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visualRef: sceneVisual.id,
          prompt: sceneVisual.puckStylePrompt,
          triggerReason: 'phase_change',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; imageUrl?: string; notice?: string };
      if (data?.imageUrl) {
        setRenderedPlateUrl(data.imageUrl);
        setRenderedPlateNotice(data.notice || 'Lámina actualizada.');
      }
    } catch {
      setRenderedPlateNotice('Host offline: se mantiene la lámina Belle Époque local.');
    } finally {
      setIsRenderingVisual(false);
    }
  };

  const askMarianeDirectly = async (promptText: string) => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt || marianeReplyBusy) return;
    setMarianeReplyBusy(true);
    const provider = session.selectedRoutes.Mariane;
    try {
      const res = await fetch('/api/phase2/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          character: 'Mariane',
          configuredProvider: provider,
          query: cleanPrompt,
          sceneId: currentScene.id,
          seenEvidenceIds: session.seenEvidenceIds,
          semaphore: budget.semaphore,
          simulateFailure,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reply?: string;
        telemetry?: ModelRouteTransparency;
      };
      const replyText =
        data?.reply ||
        `Gracias por indicármelo. En nuestro cuaderno solo constan [${session.seenEvidenceIds.join(', ') || 'ninguna'}]; dime qué prueba te paso a cotejar ahora.`;
      const replyQuestionMatch = replyText.match(/¿[^¿?]{6,200}\?/);
      const replyPromptQuestion =
        replyQuestionMatch?.[0]?.trim() || '¿Qué folio del cuaderno me pasas ahora o qué afirmación atacamos conmigo?';
      const replyBody =
        (replyQuestionMatch ? replyText.replace(replyQuestionMatch[0], '').trim() : replyText) || replyText;
      const replySource: 'guion_local' | 'local_gemma' =
        data?.telemetry && !data.telemetry.fallbackUsed && provider === 'local_gemma' ? 'local_gemma' : 'guion_local';
      const replyId = `mar_chat_${Date.now()}`;
      lastEnrichedMarianeIdRef.current = replyId;
      setSession((prev) => ({
        ...prev,
        lastRouteTelemetry: data?.telemetry || prev.lastRouteTelemetry,
        marianeFeed: [
          {
            id: replyId,
            timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            stepTrigger: `Tu indicación a Mariane: «${cleanPrompt.slice(0, 48)}${cleanPrompt.length > 48 ? '…' : ''}»`,
            kind: 'suggestion' as const,
            headline: 'Mariane recoge tu indicación',
            message: replyBody,
            promptQuestion: replyPromptQuestion,
            promptHandle: `mariane@cerco:${BRANCH_META[prev.activeBranch]?.shortCode || 'CERCO'}$`,
            miniyoCounterSummary: prev.mimeticReactions[0]?.miniyoLine,
            suggestedActions: prev.marianeFeed[0]?.suggestedActions || [],
            source: replySource,
          },
          ...prev.marianeFeed,
        ].slice(0, 12),
      }));
      setMarianeQuickReply('');
    } catch {
      const fallbackId = `mar_chat_off_${Date.now()}`;
      lastEnrichedMarianeIdRef.current = fallbackId;
      setSession((prev) => ({
        ...prev,
        marianeFeed: [
          {
            id: fallbackId,
            timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            stepTrigger: `Tu indicación a Mariane: «${cleanPrompt.slice(0, 48)}»`,
            kind: 'suggestion' as const,
            headline: 'Mariane (prompt local)',
            message: `Recibido. En nuestro cuaderno solo constan [${session.seenEvidenceIds.join(', ') || 'ninguna'}]; dime qué folio me acercas para cercar la afirmación pendiente o si cotejo primero un eco mimético.`,
            promptQuestion: '¿Qué prueba verificada me pasas ahora para que yo cierre el cerco?',
            promptHandle: `mariane@cerco:${BRANCH_META[prev.activeBranch]?.shortCode || 'CERCO'}$`,
            miniyoCounterSummary: prev.mimeticReactions[0]?.miniyoLine,
            suggestedActions: prev.marianeFeed[0]?.suggestedActions || [],
            source: 'guion_local' as const,
          },
          ...prev.marianeFeed,
        ].slice(0, 12),
      }));
      setMarianeQuickReply('');
    } finally {
      setMarianeReplyBusy(false);
    }
  };

  const handleExecuteMarianeAction = (action: MarianeSuggestedAction) => {
    switch (action.actionType) {
      case 'choose_option':
        if (action.payload) handleChooseOption(action.payload);
        break;
      case 'apply_evidence':
        if (action.payload) {
          const [claimId, evidenceId] = action.payload.split('::');
          if (claimId && evidenceId) handleApplyEvidence(claimId, evidenceId);
        }
        break;
      case 'audit_echo':
        if (action.payload) handleAuditEcho(action.payload);
        break;
      case 'open_prune_chat':
        setPruneChatOpen(true);
        break;
      case 'toggle_lantern':
        handleToggleStealthLantern();
        break;
      case 'switch_branch':
        if (action.payload && INVARIANT_BRANCHES.includes(action.payload as InvariantBranch)) {
          const nextBranch = action.payload as InvariantBranch;
          if (session.playMode === 'solo_all_branches') {
            setBranchFilter(nextBranch);
            setSession((prev) =>
              appendMarianeStepIntervention({ ...prev, activeBranch: nextBranch }, `Enfoque en rama ${BRANCH_META[nextBranch].label}`, extraTrees),
            );
          } else {
            handleAssignBranch(nextBranch);
          }
        }
        break;
      case 'ask_mariane':
        if (action.payload) void askMarianeDirectly(action.payload);
        break;
    }
  };

  const handleAskVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voiceQuery.trim() || voiceBusy) return;
    setVoiceBusy(true);
    const provider = session.selectedRoutes[voiceChar];
    try {
      const res = await fetch('/api/phase2/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          character: voiceChar,
          configuredProvider: provider,
          query: voiceQuery.trim(),
          sceneId: currentScene.id,
          seenEvidenceIds: session.seenEvidenceIds,
          semaphore: budget.semaphore,
          simulateFailure,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reply?: string;
        telemetry?: ModelRouteTransparency;
      };
      if (data?.ok && data.reply && data.telemetry) {
        setVoiceHistory((prev) => [
          {
            id: `v_${Date.now()}`,
            character: voiceChar,
            reply: data.reply!,
            telemetry: data.telemetry!,
          },
          ...prev,
        ].slice(0, 6));
        setSession((prev) => ({
          ...prev,
          lastRouteTelemetry: data.telemetry!,
        }));
        setVoiceQuery('');
      }
    } catch {
      const offlineTelemetry: ModelRouteTransparency = {
        character: voiceChar,
        task: 'Consulta libre offline (sin penalización)',
        configuredProvider: provider,
        configuredRoute: 'guion_local (sin red · cero salto a nube de pago)',
        respondingModel: 'guion_local (respaldo offline)',
        fallbackUsed: true,
        paidApiCalled: false,
      };
      setVoiceHistory((prev) => [
        {
          id: `v_${Date.now()}`,
          character: voiceChar,
          reply: `${voiceChar} (offline): Solo constan en tu cuaderno [${session.seenEvidenceIds.join(', ') || 'ninguna'}]. Contrasta el originId antes de cerrar cada rama.`,
          telemetry: offlineTelemetry,
        },
        ...prev,
      ].slice(0, 6));
      setSession((prev) => ({ ...prev, lastRouteTelemetry: offlineTelemetry }));
    } finally {
      setVoiceBusy(false);
    }
  };

  const buildBranchTabUrl = (branch: InvariantBranch): string => {
    if (typeof window === 'undefined') return '?view=fase2_go';
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'fase2_go');
    url.searchParams.set('mode', 'multi');
    url.searchParams.set('room', session.roomCode);
    url.searchParams.set('branch', branch);
    url.searchParams.set('tree', session.treeId);
    return url.toString();
  };

  const handleCopyBranchLink = (branch: InvariantBranch) => {
    const link = buildBranchTabUrl(branch);
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopiedBranchLink(branch);
    window.setTimeout(() => setCopiedBranchLink(null), 2200);
  };

  // Filtered claims for the Mesa de Cerco
  const visibleClaims = useMemo(() => {
    if (session.playMode === 'multiplayer_tab') {
      return session.claims.filter((c) => c.branch === session.assignedBranch);
    }
    if (branchFilter === 'all') return session.claims;
    return session.claims.filter((c) => c.branch === branchFilter);
  }, [session.claims, session.playMode, session.assignedBranch, branchFilter]);

  return (
    <div className={`min-h-screen transition-colors duration-700 ${theme.pageBg}`}>
      {/* Ausencia Veil */}
      {isAbsent && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-950/75 p-6 backdrop-blur-md">
          <div className="max-w-md rounded-2xl border border-amber-300/40 bg-[#FAF7F0] p-8 text-center text-stone-900 shadow-2xl">
            <PauseCircle className="mx-auto h-10 w-10 text-amber-800" />
            <h2 className="mt-3 font-serif text-2xl font-semibold">Ausencia activa · reloj en pausa</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Tu ausencia no cuenta como tiempo lento ni penaliza tu Defensa Perfecta. Mariane guarda tu cuaderno y el
              espejo de Miniyo.v2 permanece detenido hasta que regreses.
            </p>
            <button
              type="button"
              onClick={handleToggleAusencia}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-stone-900 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-amber-50 hover:bg-stone-800"
            >
              <PlayCircle className="h-4 w-4" />
              <span>Reanudar visita</span>
            </button>
          </div>
        </div>
      )}

      {/* Single Clean Top Bar */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-md ${theme.headerBg}`}>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Left: Identity + Tree + Board Scale */}
          <div className="flex flex-wrap items-center gap-3">
            {onBackToLab && (
              <button
                type="button"
                onClick={onBackToLab}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${theme.cardBorder} ${theme.cardBg} hover:opacity-80`}
              >
                ← Laberinto
              </button>
            )}
            <div className="flex items-baseline gap-2.5">
              <span className="font-serif text-xl font-bold tracking-tight">Mesa de Cerco</span>
              <span className="rounded border border-amber-700/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                {EI_GO_RELEASE}
              </span>
            </div>

            <select
              aria-label="Seleccionar árbol de relato"
              value={session.treeId}
              onChange={(e) => handleSelectTree(e.target.value)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${theme.cardBorder} ${theme.cardBg} ${theme.textPrimary}`}
            >
              {allTreesList.map((t) => (
                <option key={t.id} value={t.id} className="bg-stone-900 text-stone-100">
                  {t.title}
                </option>
              ))}
            </select>

            <select
              aria-label="Escala lógica de variables generables"
              value={session.boardSize}
              onChange={(e) => handleChangeBoardSize(Number(e.target.value) as GoBoardSize)}
              className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs ${theme.cardBorder} ${theme.cardBg} ${theme.textPrimary}`}
              title="Alegoría de escala: determina el presupuesto de variables generables y ecos miméticos"
            >
              {([5, 9, 13, 19] as GoBoardSize[]).map((sz) => (
                <option key={sz} value={sz} className="bg-stone-900 text-stone-100">
                  Escala {sz}×{sz} ({GO_BOARD_PROFILES[sz].saturationCeiling} vars)
                </option>
              ))}
            </select>
          </div>

          {/* Center: Mode toggle (1 Usuario vs Multijugador por Pestaña) */}
          <div className={`flex items-center rounded-lg border p-0.5 text-xs ${theme.cardBorder} ${theme.subtleBg}`}>
            <button
              type="button"
              onClick={() => handleSwitchPlayMode('solo_all_branches')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                session.playMode === 'solo_all_branches'
                  ? 'bg-stone-900 text-amber-50 shadow-sm'
                  : theme.textSecondary
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>1 Usuario · 4 Ramas</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchPlayMode('multiplayer_tab')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                session.playMode === 'multiplayer_tab'
                  ? 'bg-stone-900 text-amber-50 shadow-sm'
                  : theme.textSecondary
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Multijugador por Pestaña</span>
            </button>
          </div>

          {/* Right: Semaphore, Active Clock + Ausencia, IA-less Collector, Portable Gateway */}
          <div className="flex flex-wrap items-center gap-2">
            <div className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-semibold ${theme.accentBadge}`}>
              <span>{theme.name}</span>
              <span className="font-mono">{budget.saturationPct}%</span>
            </div>

            <button
              type="button"
              onClick={handleToggleAusencia}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${theme.cardBorder} ${theme.cardBg}`}
              title="Pausar reloj de visita activa (Ausencia)"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{formatClock(visitActiveMs)}</span>
              <span className="font-sans text-[11px] font-semibold opacity-80">· Ausencia</span>
            </button>

            <button
              type="button"
              onClick={() => setMamaCentralOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${theme.cardBorder} ${theme.cardBg} hover:opacity-85`}
              title="Central de Alertas (t42-central-v1 · ANC-AD Andorra · CCN-CERT ES) y Biblioteca Mama Office Tomo I"
            >
              <Shield className="h-3.5 w-3.5 text-amber-700" />
              <span>Central · Mama Office</span>
            </button>

            {onOpenEquipos && (
              <button
                type="button"
                onClick={onOpenEquipos}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${theme.cardBorder} ${theme.cardBg} hover:opacity-85`}
                title="Gestión de equipos dispuestos a reclutar y salas compartidas"
              >
                <Users className="h-3.5 w-3.5 text-emerald-700" />
                <span>Equipos</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDespachoOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${theme.cardBorder} ${theme.cardBg} hover:opacity-85`}
              title="Despacho GPT-OSS 20B (:17005) · Construye expedientes accesibles desde public/expedientes"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-700" />
              <span>Despacho GPT</span>
            </button>

            <button
              type="button"
              onClick={() => setCollectorOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${theme.cardBorder} ${theme.cardBg} hover:opacity-85`}
            >
              <FolderPlus className="h-3.5 w-3.5 text-amber-700" />
              <span>Colección IA-less</span>
            </button>

            <button
              type="button"
              onClick={() => setGatewayOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 transition hover:bg-stone-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Pasarela Portátil</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
        {/* UNIFIED CASE SELECTOR + LIVE /SUBROOT CONNECTION BAR */}
        <section className={`rounded-2xl border p-4 shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className={`flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wide ${theme.textSecondary}`}>
                <span>Consola Unificada por Casos · Mesa de Cerco ↔ Laberinto /subroot</span>
                {(session.dossierSeed || activeTree.dossierSeed) && (
                  <span className="rounded border border-amber-700/35 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-900 dark:text-amber-300">
                    Jornada {session.journeyNumber} · Semilla: {session.dossierSeed || activeTree.dossierSeed}
                  </span>
                )}
              </div>
              <p className={`mt-0.5 text-xs ${theme.textSecondary}`}>
                {caseLabBridge.subrootHint}
                {' '}· Ruta activa:{' '}
                <code className="font-mono font-semibold">
                  {hasUnifiedExpedienteSubroot ? session.subrootCwd || '/subroot' : labState?.cwd || '/subroot'}
                </code>
                {typeof session.opBudgetRemaining === 'number' && typeof session.opBudgetMax === 'number' ? (
                  <>
                    {' '}· Presupuesto del expediente:{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {session.opBudgetRemaining}/{session.opBudgetMax}
                    </span>{' '}
                    ops
                  </>
                ) : labState ? (
                  <>
                    {' '}· Margen{' '}
                    <span className="font-mono font-semibold tabular-nums">{labState.expedition.opBudget}</span> ops
                  </>
                ) : null}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customSeedInput}
                  onChange={(e) => setCustomSeedInput(e.target.value)}
                  placeholder="Semilla opcional..."
                  aria-label="Semilla opcional para nueva jornada"
                  className={`w-36 rounded-lg border px-2.5 py-1.5 font-mono text-xs ${theme.cardBorder} ${theme.subtleBg} ${theme.textPrimary}`}
                />
                <button
                  type="button"
                  onClick={() => handleStartNewJourneyOriginalDossier()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 transition hover:bg-stone-800 whitespace-nowrap shrink-0"
                  title="Solo una nueva jornada genera otro expediente original; restaurar una partida conserva exactamente lo sucedido"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>Nueva Jornada</span>
                </button>
              </div>

              <div className={`inline-flex items-center rounded-lg border p-0.5 text-xs ${theme.cardBorder} ${theme.subtleBg}`}>
                {(
                  [
                    { id: 'unified', label: 'Consola unificada' },
                    { id: 'mesa', label: 'Solo Mesa' },
                    { id: 'subroot', label: 'Solo /subroot' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setConsoleViewMode(tab.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition whitespace-nowrap shrink-0 ${
                      consoleViewMode === tab.id ? 'bg-stone-900 text-amber-50' : theme.textSecondary
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {onOpenAudience && (
                <button
                  type="button"
                  onClick={onOpenAudience}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${theme.cardBorder} ${theme.subtleBg} hover:border-amber-700`}
                >
                  Audiencia ({labState?.resolvedPillars.length ?? 0}/3)
                </button>
              )}
            </div>
          </div>

          {/* Case Cards (Organizado por casos · incluye el Update Git 2.9.2 de Avatar simulado en vivo) */}
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {allTreesList.map((treeItem) => {
              const isActiveCase = treeItem.id === session.treeId;
              const cached = isActiveCase ? session : caseSessionsMap[treeItem.id];
              const doneBranches = cached
                ? computeBranchProgress(cached, treeItem).filter((b) => b.completed).length
                : 0;
              return (
                <button
                  key={treeItem.id}
                  type="button"
                  onClick={() => handleSelectTree(treeItem.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    isActiveCase
                      ? isDarkTheme
                        ? 'border-amber-400/75 bg-amber-950/30'
                        : 'border-stone-900 bg-amber-50/75'
                      : `${theme.cardBorder} ${theme.subtleBg} hover:border-amber-700/60`
                  }`}
                >
                  <div className={`flex items-center justify-between gap-2 text-[11px] ${theme.textSecondary}`}>
                    <span className="font-semibold">
                      {treeItem.caseBadge || (treeItem.id === 'ntp-flood-embebido' ? 'Caso 02 · Update Git 2.9.2' : 'Caso IA-less')}
                    </span>
                    <span className="font-mono tabular-nums">{doneBranches}/4 ramas</span>
                  </div>
                  <div className="mt-1 font-serif text-base font-semibold">{treeItem.title}</div>
                  <div className={`mt-0.5 line-clamp-1 text-[11px] ${theme.textSecondary}`}>
                    {treeItem.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4 Invariant Branches Strip + Multiplayer Room Controls */}
        <section className={`rounded-2xl border p-4 shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest opacity-75">
                <Layers className="h-3.5 w-3.5" />
                <span>
                  Las 4 Ramas Invariantes · {completedBranchesCount}/4 completadas ·{' '}
                  {session.playMode === 'solo_all_branches'
                    ? 'Modo 1 Usuario (completa las 4 ramas)'
                    : `Sala ${session.roomCode} (cada jugador en su pestaña)`}
                </span>
              </div>
              {roomSyncNote && session.playMode === 'multiplayer_tab' && (
                <p className={`mt-0.5 text-xs ${theme.textSecondary}`}>{roomSyncNote}</p>
              )}
            </div>

            {session.playMode === 'solo_all_branches' ? (
              <button
                type="button"
                onClick={() => setBranchFilter('all')}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  branchFilter === 'all'
                    ? 'border-stone-900 bg-stone-900 text-amber-50'
                    : `${theme.cardBorder} ${theme.textSecondary}`
                }`}
              >
                Ver las 4 ramas juntas
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="flex items-center gap-1.5">
                  <span className={theme.textSecondary}>Sala:</span>
                  <input
                    type="text"
                    value={session.roomCode}
                    onChange={(e) =>
                      setSession((prev) => ({
                        ...prev,
                        roomCode: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20) || 'SALA-EIGO1',
                      }))
                    }
                    className={`w-28 rounded border px-2 py-1 font-mono text-xs ${theme.cardBorder} ${theme.subtleBg}`}
                  />
                </label>
                <span className={`rounded border px-2 py-1 text-[11px] ${theme.cardBorder} ${theme.subtleBg}`}>
                  Pestañas activas: {Math.max(1, roomPlayers.length)}
                </span>
              </div>
            )}
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {branchProgress.map((bp) => {
              const meta = BRANCH_META[bp.branch];
              const isAssignedHere = session.playMode === 'multiplayer_tab' && session.assignedBranch === bp.branch;
              const isSelectedFilter =
                session.playMode === 'solo_all_branches' ? branchFilter === bp.branch : isAssignedHere;
              return (
                <div
                  key={bp.branch}
                  className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                    isSelectedFilter
                      ? isDarkTheme
                        ? 'border-amber-400/70 bg-amber-950/30'
                        : 'border-amber-800/70 bg-amber-50/70'
                      : `${theme.cardBorder} ${theme.subtleBg}`
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (session.playMode === 'solo_all_branches') {
                        setBranchFilter(bp.branch);
                        setSession((prev) =>
                          appendMarianeStepIntervention(
                            { ...prev, activeBranch: bp.branch },
                            `Revisión de rama ${meta.label}`,
                            extraTrees,
                          ),
                        );
                      } else {
                        handleAssignBranch(bp.branch);
                      }
                    }}
                    className="text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider opacity-80">
                        {meta.shortCode}
                      </span>
                      {bp.completed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Rama cerrada</span>
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] opacity-75">
                          {bp.discreditedCount}/{bp.totalClaims} cercadas
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-serif text-base font-semibold">{meta.label}</div>
                    <div className={`mt-0.5 text-[11px] ${theme.textSecondary}`}>
                      {isAssignedHere
                        ? 'Tu pestaña asignada'
                        : session.playMode === 'multiplayer_tab'
                          ? 'Pulsa para asumir o abre en otra pestaña'
                          : `${bp.seenEvidenceCount} prueba(s) en cuaderno`}
                    </div>
                  </button>

                  {session.playMode === 'multiplayer_tab' && !isAssignedHere && (
                    <div className="mt-2.5 flex items-center gap-1.5 border-t border-current/10 pt-2">
                      <a
                        href={buildBranchTabUrl(bp.branch)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-current/20 px-2 py-1 text-[11px] font-semibold hover:opacity-80"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Abrir pestaña</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyBranchLink(bp.branch)}
                        className="inline-flex items-center gap-1 rounded border border-current/20 px-2 py-1 text-[11px] hover:opacity-80"
                        title="Copiar enlace de esta rama"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedBranchLink === bp.branch ? 'Copiado' : 'Enlace'}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* System / Narrative Notice */}
        {session.lastNotice && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
              isDarkTheme
                ? 'border-amber-400/35 bg-amber-950/35 text-amber-100'
                : 'border-amber-700/30 bg-amber-50/90 text-amber-950'
            }`}
          >
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{session.lastNotice}</span>
          </div>
        )}

        {/* Main 2-Column Editorial Layout */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* LEFT / MAIN STAGE (8 cols) */}
          <div className="space-y-6 lg:col-span-8">
            {/* Puck Belle Époque Archival Plate */}
            {consoleViewMode !== 'subroot' && (
            <article className={`overflow-hidden rounded-2xl border shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-stone-900">
                <img
                  src={renderedPlateUrl || sceneVisual.localPath || sceneVisual.svgFallback}
                  alt={sceneVisual.title}
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.src !== window.location.origin + sceneVisual.svgFallback) {
                      target.src = sceneVisual.svgFallback;
                    }
                  }}
                  className="h-full w-full object-cover transition-transform duration-700"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-stone-950/90 via-stone-950/45 to-transparent p-5 text-stone-100">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-amber-300">
                        <span>{currentScene.stage.toUpperCase()}</span>
                        <span>·</span>
                        <span>{BRANCH_META[currentScene.branch].label}</span>
                        <span>·</span>
                        <span>{theme.name}</span>
                      </div>
                      <h1 className="mt-1 font-serif text-2xl font-semibold sm:text-3xl">{currentScene.title}</h1>
                      <p className="mt-1 max-w-2xl text-xs italic text-stone-200/90">
                        Puck · «{currentScene.puckVisualAnchor}»
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isRenderingVisual}
                      onClick={handleAsyncVisualRender}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-stone-950/75 px-3 py-1.5 text-xs font-medium text-amber-100 backdrop-blur-sm transition hover:bg-stone-900 disabled:opacity-60"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>{isRenderingVisual ? 'Renderizando (:7860)...' : 'Lámina local SD (:7860)'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {renderedPlateNotice && (
                <div className={`border-b px-5 py-2 text-xs ${theme.cardBorder} ${theme.subtleBg} ${theme.textSecondary}`}>
                  {renderedPlateNotice}
                </div>
              )}

              {/* Narrative Reading Prose + Decisions */}
              <div className="space-y-4 p-6">
                <div className="space-y-3 font-serif text-[17px] leading-[1.75]">
                  {currentScene.body.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>

                {/* Scene Options */}
                <div className="border-t border-current/10 pt-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className={`text-[11px] font-semibold uppercase tracking-widest ${theme.textSecondary}`}>
                      Decisiones de la escena (revisar pasos previos nunca penaliza tu defensa)
                    </span>
                    {typeof session.opBudgetRemaining === 'number' && typeof session.opBudgetMax === 'number' && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                        Presupuesto del caso (Git 2.9.2): {session.opBudgetRemaining}/{session.opBudgetMax} ops
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    {currentScene.options.map((opt, idx) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleChooseOption(opt.id)}
                        className={`flex w-full items-start justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${
                          isDarkTheme
                            ? 'border-stone-700 bg-stone-900/70 hover:border-amber-400/60 hover:bg-stone-800/80'
                            : 'border-stone-300 bg-white hover:border-amber-800/60 hover:bg-amber-50/50'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                            0{idx + 1}
                          </span>
                          <div>
                            <div className="font-medium">{opt.label}</div>
                            <div className={`mt-0.5 text-[11px] ${theme.textSecondary}`}>
                              Rama: {BRANCH_META[opt.branch].label}
                              {typeof opt.opCost === 'number' ? ` · Coste: ${opt.opCost} op` : ''}
                              {opt.emitsReceipts && opt.emitsReceipts.length > 0
                                ? ` · Emite recibo: ${opt.emitsReceipts.join(', ')}`
                                : ''}
                              {opt.returnToRoot ? ' · Retorno a raíz protegido' : ''}
                              {opt.isRevisit ? ' · Cotejo / revisión sin penalización' : ''}
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </article>
            )}

            {/* CONSOLA /SUBROOT EN VIVO INTEGRADA EN LA MESA DE CERCO */}
            {consoleViewMode !== 'mesa' && (
              <section className={`rounded-2xl border p-5 shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-current/10 pb-3.5">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wide text-amber-800 dark:text-amber-300">
                      <Terminal className="h-3.5 w-3.5" />
                      <span>
                        Consola viva del Laberinto /subroot · {caseLabBridge.caseCode} · Rama {BRANCH_META[activeBranchForConsole].label}
                      </span>
                    </div>
                    <h2 className="mt-1 font-serif text-xl font-semibold">
                      Inspecciona /subroot y traslada pruebas directo al caso
                    </h2>
                  </div>

                  <div className={`text-right font-mono text-[11px] tabular-nums ${theme.textSecondary}`}>
                    <div>pwd: {hasUnifiedExpedienteSubroot ? session.subrootCwd || '/subroot' : labState?.cwd || '/subroot'}</div>
                    <div>
                      Alias ls:{' '}
                      {hasUnifiedExpedienteSubroot
                        ? session.subrootAliasActive === false
                          ? 'neutralizado'
                          : 'activo'
                        : labState?.neutralizedAliases.includes('ls')
                          ? 'neutralizado'
                          : 'activo'}{' '}
                      · En cuaderno:{' '}
                      {(hasUnifiedExpedienteSubroot
                        ? session.discoveredInSubrootIds || []
                        : labState?.expedition.independentProofsRead || []
                      ).join(', ') || 'ninguna'}
                    </div>
                  </div>
                </div>

                {/* Contextual 1-click commands for the active Case + active Branch */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {caseLabBridge.branchCommands[activeBranchForConsole].map((preset) => (
                    <button
                      key={preset.command}
                      type="button"
                      title={preset.hint}
                      onClick={() => handleRunIntegratedLabCommand(preset.command)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${theme.cardBorder} ${theme.subtleBg} hover:border-amber-700`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleRunIntegratedLabCommand('ls')}
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${theme.cardBorder} ${theme.subtleBg} hover:border-amber-700`}
                  >
                    ls
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunIntegratedLabCommand('unalias ls')}
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${theme.cardBorder} ${theme.subtleBg} hover:border-amber-700`}
                  >
                    unalias ls
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunIntegratedLabCommand('volver_campamento')}
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${theme.cardBorder} ${theme.subtleBg} hover:border-amber-700`}
                  >
                    volver_campamento
                  </button>
                </div>

                {/* Live Terminal Output Window */}
                <div
                  className={`mt-3 overflow-y-auto rounded-xl border border-stone-800 bg-[#121613] p-3.5 font-mono text-xs leading-relaxed text-[#dfd8c8] ${
                    consoleViewMode === 'subroot' ? 'max-h-[460px]' : 'max-h-60'
                  }`}
                >
                  {hasUnifiedExpedienteSubroot ? (
                    session.subrootLog && session.subrootLog.length > 0 ? (
                      session.subrootLog.slice(consoleViewMode === 'subroot' ? -36 : -14).map((entry) => (
                        <div
                          key={entry.id}
                          className={`whitespace-pre-wrap py-0.5 ${
                            entry.type === 'command'
                              ? 'font-semibold text-[#e7c47a]'
                              : entry.type === 'error'
                                ? 'text-rose-300'
                                : entry.type === 'clue'
                                  ? 'text-emerald-300'
                                  : 'text-[#d4cfc0]'
                          }`}
                        >
                          {entry.text}
                        </div>
                      ))
                    ) : (
                      <div className="text-stone-400">
                        Laboratorio aislado listo para este expediente ({session.dossierSeed || activeTree.dossierSeed}).
                        Ejecuta <code>ls</code>, <code>alias</code>, <code>unalias ls</code> o cualquiera de los
                        comandos del caso arriba para descubrir pruebas y sumarlas al cuaderno unificado.
                      </div>
                    )
                  ) : labState && labState.terminalLines.length > 0 ? (
                    labState.terminalLines.slice(consoleViewMode === 'subroot' ? -36 : -14).map((entry) => (
                      <div
                        key={entry.id}
                        className={`whitespace-pre-wrap py-0.5 ${
                          entry.type === 'command'
                            ? 'font-semibold text-[#e7c47a]'
                            : entry.type === 'error'
                              ? 'text-rose-300'
                              : entry.type === 'clue' || entry.type === 'mutation'
                                ? 'text-emerald-300'
                                : 'text-[#d4cfc0]'
                        }`}
                      >
                        {entry.text}
                      </div>
                    ))
                  ) : (
                    <div className="text-stone-400">
                      Consola /subroot lista. Pulsa cualquier comando sugerido del caso o escribe una orden Linux (p. ej.{' '}
                      <code>ls</code>, <code>alias</code>, <code>unalias ls</code>, <code>help</code>).
                    </div>
                  )}
                  <div ref={terminalEndRef} />
                </div>

                {/* Live Shell Prompt Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleRunIntegratedLabCommand(subrootInput);
                  }}
                  className="mt-3 flex gap-2"
                >
                  <div className="flex flex-1 items-center gap-2 rounded-lg border border-stone-700 bg-[#161b17] px-3 py-2 font-mono text-xs text-[#f3eddc]">
                    <span className="shrink-0 text-amber-300">
                      {hasUnifiedExpedienteSubroot ? session.subrootCwd || '/subroot' : labState?.cwd || '/subroot'}$
                    </span>
                    <input
                      type="text"
                      value={subrootInput}
                      onChange={(e) => setSubrootInput(e.target.value)}
                      placeholder="Ejecuta un comando en /subroot (ls, alias, unalias ls, cat <archivo>, sha256sum <archivo>)..."
                      className="w-full bg-transparent text-[#f3eddc] placeholder:text-stone-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!subrootInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-amber-50 transition hover:bg-stone-800 disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Ejecutar</span>
                  </button>
                </form>
              </section>
            )}

            {/* MESA DE CERCO Y DESACREDITACIÓN (Falsos hechos, Alucinaciones y Ecos Miméticos) */}
            {consoleViewMode !== 'subroot' && (
            <section className={`rounded-2xl border p-6 shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-current/10 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                    <Compass className="h-3.5 w-3.5" />
                    <span>Mesa de Cerco Cooperativo · Ayudas a Mariane frente a Miniyo.v2</span>
                  </div>
                  <h2 className="mt-1 font-serif text-2xl font-semibold">
                    Ayuda a Mariane a cercar falsos hechos y alucinaciones
                  </h2>
                  <p className={`mt-1 text-xs leading-relaxed ${theme.textSecondary}`}>
                    No resuelves el cerco en solitario: pásale a <strong>Mariane</strong> pruebas verificadas del cuaderno
                    para que cierre cada afirmación en <strong>0 libertades</strong>. Cada movimiento activa a la vez la
                    réplica de Miniyo.v2 y el <strong>prompt de Mariane</strong> pidiéndote el siguiente paso.
                  </p>
                </div>

                <div className={`rounded-lg border px-3 py-1.5 text-xs ${theme.cardBorder} ${theme.subtleBg}`}>
                  Pruebas independientes: <strong className="font-mono">{uniqueProofsCount}</strong>
                </div>
              </div>

              <div className="mt-4 space-y-3.5">
                {visibleClaims.map((claim) => {
                  const remainingLiberties = claim.libertiesRequired.filter(
                    (req) => !claim.appliedLiberties.includes(req),
                  );
                  const needsOriginAudit = remainingLiberties.includes('audit_origin');
                  const needsPruneConfirm = remainingLiberties.includes('prune_confirm');
                  const claimKindLabel =
                    claim.claimType === 'mimetic_echo'
                      ? 'Eco mimético (prof. 1)'
                      : claim.claimType === 'hallucination'
                        ? 'Alucinación'
                        : 'Falso hecho';

                  return (
                    <div
                      key={claim.id}
                      className={`rounded-xl border p-4 transition ${
                        claim.discredited
                          ? isDarkTheme
                            ? 'border-emerald-700/50 bg-emerald-950/20 opacity-85'
                            : 'border-emerald-300 bg-emerald-50/60'
                          : `${theme.cardBorder} ${theme.subtleBg}`
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                            <span className="font-mono text-amber-800 dark:text-amber-300">
                              {BRANCH_META[claim.branch].shortCode}
                            </span>
                            <span className="opacity-50">·</span>
                            <span className={claim.mimetic ? 'text-rose-700 dark:text-rose-300' : theme.textSecondary}>
                              {claimKindLabel}
                            </span>
                            {claim.hasConsolidatedReceipt && (
                              <span className="rounded border border-emerald-600/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                                Recibo protegido
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 font-serif text-lg font-semibold">{claim.title}</h3>
                        </div>

                        {claim.discredited ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-600/15 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Desacreditado (0 libertades)</span>
                          </span>
                        ) : (
                          <span className="rounded-lg border border-rose-600/35 bg-rose-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-rose-800 dark:text-rose-300">
                            {remainingLiberties.length} libertad{remainingLiberties.length === 1 ? '' : 'es'} abiertas
                          </span>
                        )}
                      </div>

                      <p className={`mt-2 text-sm leading-relaxed ${theme.textSecondary}`}>{claim.statement}</p>

                      {/* Mariane Stealth Lantern Overlay (invisible to Miniyo.v2!) */}
                      {session.marianeStealthLantern && (
                        <div
                          className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                            isDarkTheme
                              ? 'border-emerald-400/40 bg-emerald-950/40 text-emerald-100'
                              : 'border-emerald-700/30 bg-emerald-50 text-emerald-950'
                          }`}
                        >
                          <div className="font-semibold">
                            Linterna de Sigilo de Mariane · <code className="font-mono">originId: {claim.originId}</code>
                          </div>
                          <div className="mt-0.5">
                            <strong>Sesgo detectado:</strong> {claim.cognitiveBias}
                          </div>
                          <div className="mt-0.5">
                            <strong>Pista de cerco:</strong> {claim.rectificationHint}
                          </div>
                        </div>
                      )}

                      {/* Action Controls to surround & discredit */}
                      {!claim.discredited && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-current/10 pt-3">
                          {session.seenEvidenceIds.map((evId) => {
                            const ev = activeTree.evidences[evId];
                            if (!ev) return null;
                            const alreadyApplied = claim.appliedLiberties.includes(evId);
                            return (
                              <button
                                key={evId}
                                type="button"
                                disabled={alreadyApplied}
                                onClick={() => handleApplyEvidence(claim.id, evId)}
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                  alreadyApplied
                                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 opacity-70'
                                    : ev.mimetic
                                      ? 'border-rose-500/45 bg-rose-500/10 text-rose-800 dark:text-rose-200 hover:border-rose-600'
                                      : selectedEvidenceId === evId
                                        ? 'border-amber-700 bg-amber-800 text-amber-50'
                                        : `${theme.cardBorder} ${theme.cardBg} hover:border-amber-700`
                                }`}
                              >
                                {alreadyApplied
                                  ? `✓ Mariane aplicó ${ev.code}`
                                  : ev.mimetic
                                    ? `Eco ${ev.code} (no sustituye recibo)`
                                    : `Pasar ${ev.code} a Mariane`}
                              </button>
                            );
                          })}

                          {needsOriginAudit && (
                            <button
                              type="button"
                              onClick={() => handleAuditEcho(claim.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-700/60 bg-amber-600/15 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-600/25 dark:text-amber-200"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              <span>Pedir a Mariane cotejar originId</span>
                            </button>
                          )}

                          {needsPruneConfirm && (
                            <button
                              type="button"
                              onClick={() => setPruneChatOpen(true)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-600/50 bg-rose-600/15 px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-600/25 dark:text-rose-200"
                            >
                              <Scissors className="h-3.5 w-3.5" />
                              <span>Ayudar a Mariane a pactar poda</span>
                            </button>
                          )}

                          {caseLabBridge.branchCommands[claim.branch][0] && (
                            <button
                              type="button"
                              onClick={() => {
                                if (consoleViewMode === 'mesa') setConsoleViewMode('unified');
                                handleRunIntegratedLabCommand(caseLabBridge.branchCommands[claim.branch][0].command);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${theme.cardBorder} ${theme.cardBg} hover:border-amber-700`}
                              title={caseLabBridge.branchCommands[claim.branch][0].hint}
                            >
                              <Terminal className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                              <span>Verificar en /subroot</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
            )}

            {/* PULSO MIMÉTICO DE MINIYO.V2 + PRESUPUESTO N×N + CHAT DE PODA */}
            <section className={`rounded-2xl border p-6 shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-400">
                    <Flame className="h-3.5 w-3.5" />
                    <span>Alegoría Go bajo el capó · Reacción mimética de Miniyo.v2</span>
                  </div>
                  <h2 className="mt-1 font-serif text-xl font-semibold">
                    Presupuesto de variables ({session.boardSize}×{session.boardSize}) y Poda pactada
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={session.mirrorReshufflesRemaining <= 0}
                    onClick={handleDoorReshuffle}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-45 ${theme.cardBorder} ${theme.subtleBg}`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Puerta del espejo ({session.mirrorReshufflesRemaining})</span>
                  </button>
                  <button
                    type="button"
                    disabled={session.journeyReshuffleUsed}
                    onClick={handleJourneyReshuffle}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-45 ${theme.cardBorder} ${theme.subtleBg}`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Nueva jornada ({session.journeyReshuffleUsed ? 'usada' : '1 vez'})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPruneChatOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 hover:bg-stone-800"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    <span>Chat de Poda</span>
                  </button>
                </div>
              </div>

              {/* Generable variables bar */}
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className={`rounded-xl border p-3 ${theme.cardBorder} ${theme.subtleBg}`}>
                  <div className="flex justify-between text-xs">
                    <span className={theme.textSecondary}>Variables generables</span>
                    <span className="font-mono font-semibold">
                      {budget.usedVariables}/{budget.ceiling} ({budget.saturationPct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-400/30">
                    <div
                      className={`h-full transition-all duration-500 ${theme.progressFill}`}
                      style={{ width: `${Math.min(100, budget.saturationPct)}%` }}
                    />
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${theme.cardBorder} ${theme.subtleBg}`}>
                  <div className={`text-xs ${theme.textSecondary}`}>Ecos miméticos activos (tope ~15%)</div>
                  <div className="mt-1 font-mono text-base font-semibold">
                    {budget.echoesCount} / {budget.maxEchoes}
                  </div>
                </div>
                <div className={`rounded-xl border p-3 ${theme.cardBorder} ${theme.subtleBg}`}>
                  <div className={`text-xs ${theme.textSecondary}`}>Estado de generación</div>
                  <div className="mt-1 text-xs font-semibold">
                    {budget.requiresPruningChat
                      ? 'Saturado · pacta poda para liberar'
                      : budget.reshuffleOnly
                        ? 'Ámbar · reorganización activa'
                        : 'Verde · variables disponibles'}
                  </div>
                </div>
              </div>

              {/* Interactive Pruning Chat Panel */}
              {pruneChatOpen && (
                <div
                  className={`mt-4 rounded-xl border p-4 ${
                    isDarkTheme
                      ? 'border-rose-400/40 bg-rose-950/25'
                      : 'border-amber-800/35 bg-amber-50/80'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold">
                      Poda pactada con Miniyo.v2 (requiere confirmación explícita)
                    </h3>
                    <div className="flex gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setPruneCriterion('mimetic_echoes')}
                        className={`rounded-md border px-2.5 py-1 font-medium ${
                          pruneCriterion === 'mimetic_echoes'
                            ? 'border-stone-900 bg-stone-900 text-amber-50'
                            : theme.cardBorder
                        }`}
                      >
                        Podar ecos miméticos
                      </button>
                      <button
                        type="button"
                        onClick={() => setPruneCriterion('without_receipt')}
                        className={`rounded-md border px-2.5 py-1 font-medium ${
                          pruneCriterion === 'without_receipt'
                            ? 'border-stone-900 bg-stone-900 text-amber-50'
                            : theme.cardBorder
                        }`}
                      >
                        Podar ramas sin recibo
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                    <div className={`rounded-lg border p-3 ${theme.cardBorder} ${theme.cardBg}`}>
                      <div className="font-semibold text-amber-800 dark:text-amber-300">
                        Candidatas a podar ({prunePreview.proposed.length})
                      </div>
                      <ul className="mt-1.5 space-y-1">
                        {prunePreview.proposed.length === 0 ? (
                          <li className={theme.textSecondary}>No hay ecos o ramas frías elegibles con este criterio.</li>
                        ) : (
                          prunePreview.proposed.map((p) => <li key={p.id}>• {p.label}</li>)
                        )}
                      </ul>
                    </div>

                    <div className={`rounded-lg border p-3 ${theme.cardBorder} ${theme.cardBg}`}>
                      <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                        Blindadas intactas ({prunePreview.protectedNodes.length})
                      </div>
                      <ul className="mt-1.5 space-y-1">
                        {prunePreview.protectedNodes.length === 0 ? (
                          <li className={theme.textSecondary}>Recibos consolidados y retorno a raíz siempre blindados.</li>
                        ) : (
                          prunePreview.protectedNodes.map((p) => (
                            <li key={p.id}>
                              • {p.label}{' '}
                              <span className="opacity-70">
                                ({p.isReturnToRoot ? 'retorno a raíz' : 'recibo consolidado'})
                              </span>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>
                  </div>

                  <label className="mt-3 flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={pruneExplicitConfirm}
                      onChange={(e) => setPruneExplicitConfirm(e.target.checked)}
                    />
                    <span>
                      Confirmo explícitamente la poda seleccionada sabiendo que mis recibos consolidados y el retorno a
                      la raíz quedan blindados.
                    </span>
                  </label>

                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPruneChatOpen(false)}
                      className={`rounded-lg border px-3 py-1.5 text-xs ${theme.cardBorder}`}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={!pruneExplicitConfirm}
                      onClick={handleConfirmPrune}
                      className="rounded-lg bg-stone-900 px-4 py-1.5 text-xs font-semibold text-amber-50 disabled:opacity-40"
                    >
                      Ejecutar poda con Miniyo.v2
                    </button>
                  </div>
                </div>
              )}

              {/* Pulso en dos voces: Prompt interactivo de Mariane ↔ Reacciones miméticas de Miniyo.v2 */}
              <div className="mt-5 grid gap-4 xl:grid-cols-12">
                {latestMarianeStep && (
                  <div
                    className={`rounded-xl border p-4 xl:col-span-7 ${
                      isDarkTheme
                        ? 'border-emerald-500/40 bg-emerald-950/30'
                        : 'border-emerald-800/30 bg-emerald-50/75'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-700/20 pb-2">
                      <div className="flex items-center gap-2">
                        <Terminal className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
                        <span className="font-mono text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                          {latestMarianeStep.promptHandle || `mariane@cerco:${BRANCH_META[session.activeBranch].shortCode}$`}
                        </span>
                      </div>
                      <span className={`font-mono text-[11px] ${theme.textSecondary}`}>
                        {latestMarianeStep.timestamp} ·{' '}
                        {marianeEnrichingId === latestMarianeStep.id
                          ? 'Gemma (:17001) respondiendo...'
                          : latestMarianeStep.source === 'local_gemma'
                            ? 'Gemma 3 12B (:17001)'
                            : 'Guion local'}
                      </span>
                    </div>

                    <div className={`mt-2 text-[11px] font-medium ${theme.textSecondary}`}>
                      Respuesta de Mariane tras: <span className="font-semibold">{latestMarianeStep.stepTrigger}</span>
                    </div>

                    <h3 className="mt-1 font-serif text-base font-semibold">{latestMarianeStep.headline}</h3>
                    <p className={`mt-1 text-sm leading-relaxed ${theme.textPrimary}`}>{latestMarianeStep.message}</p>

                    {/* Active Prompt Line asking player(s) to guide Mariane */}
                    <div
                      className={`mt-3 rounded-lg border px-3 py-2.5 font-mono text-xs leading-relaxed ${
                        isDarkTheme
                          ? 'border-emerald-400/35 bg-stone-950/75 text-emerald-200'
                          : 'border-emerald-800/25 bg-white/90 text-emerald-950'
                      }`}
                    >
                      <span className="mr-1.5 font-bold text-emerald-600 dark:text-emerald-400">❯</span>
                      <span>
                        {latestMarianeStep.promptQuestion ||
                          '¿Qué prueba del cuaderno me pasas ahora o qué afirmación quieres que coteje?'}
                      </span>
                    </div>

                    {/* Direct interactive prompt input to help/guide Mariane right inside the Cerco */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void askMarianeDirectly(marianeQuickReply);
                      }}
                      className="mt-2.5 flex gap-2"
                    >
                      <div
                        className={`flex flex-1 items-center gap-2 rounded-lg border px-3 py-1.5 ${
                          isDarkTheme
                            ? 'border-emerald-500/35 bg-stone-950/70'
                            : 'border-emerald-800/25 bg-white'
                        }`}
                      >
                        <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">❯</span>
                        <input
                          type="text"
                          value={marianeQuickReply}
                          onChange={(e) => setMarianeQuickReply(e.target.value)}
                          placeholder="Responde al prompt de Mariane para guiar su siguiente movimiento..."
                          className="w-full bg-transparent text-xs focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={marianeReplyBusy || !marianeQuickReply.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-50 hover:bg-emerald-700 disabled:opacity-45"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Guiar</span>
                      </button>
                    </form>

                    {latestMarianeStep.suggestedActions.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {latestMarianeStep.suggestedActions.map((act, idx) => (
                          <button
                            key={`cerco_${act.id}`}
                            type="button"
                            onClick={() => handleExecuteMarianeAction(act)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                              idx === 0
                                ? 'bg-stone-900 text-amber-50 hover:bg-stone-800'
                                : `border ${theme.cardBorder} ${theme.cardBg} hover:border-emerald-700`
                            }`}
                          >
                            {act.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {session.mimeticReactions.length > 0 && (
                  <div className="space-y-2 xl:col-span-5">
                    <div className={`text-[11px] font-semibold uppercase tracking-widest ${theme.textSecondary}`}>
                      Réplicas miméticas de Miniyo.v2
                    </div>
                    {session.mimeticReactions.slice(0, 3).map((rx) => (
                      <div
                        key={rx.id}
                        className={`rounded-lg border px-3.5 py-2.5 text-xs ${theme.cardBorder} ${theme.subtleBg}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] opacity-75">
                          <span>
                            {rx.timestamp} · {rx.playerAction}
                          </span>
                          <span>
                            {rx.variablesDelta >= 0 ? `+${rx.variablesDelta}` : rx.variablesDelta} vars
                          </span>
                        </div>
                        <p className="mt-1 font-serif text-sm italic">«{rx.miniyoLine}»</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT RAIL (4 cols) — MARIANE (UN SOLO BANDO FIJO · INTERACCIÓN A CADA PASO) */}
          <aside className="space-y-5 lg:col-span-4">
            {/* Mariane Step-by-Step Interactive Companion + Stealth Lantern */}
            <div className={`rounded-2xl border p-5 shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-current/10 pb-3">
                <div>
                  <div className="text-[11px] font-semibold tracking-wide text-emerald-800 dark:text-emerald-400">
                    Mariane · Gemma 3 12B · Un solo bando fijo
                  </div>
                  <h2 className="mt-0.5 font-serif text-xl font-semibold">Voz en cada paso</h2>
                </div>
                <button
                  type="button"
                  onClick={handleToggleStealthLantern}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    session.marianeStealthLantern
                      ? 'bg-emerald-800 text-emerald-50 shadow-sm'
                      : 'border border-current/25 hover:opacity-80'
                  }`}
                  title="Coste 0 e invisible para Miniyo.v2: ilumina originId y sesgos cognitivos"
                >
                  {session.marianeStealthLantern ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Linterna activa</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Linterna de sigilo</span>
                    </>
                  )}
                </button>
              </div>

              {/* Active Step Intervention from Mariane */}
              {latestMarianeStep && (
                <div className="mt-3.5 space-y-3">
                  <div className={`flex flex-wrap items-center justify-between gap-2 text-[11px] ${theme.textSecondary}`}>
                    <span className="font-semibold">
                      {(
                        {
                          alert: 'Alerta crítica',
                          warning: 'Aviso de Mariane',
                          rectification: 'Aviso de contraste',
                          praise: 'Acierto verificado',
                          suggestion: 'Sugerencia de paso',
                        } as Record<MarianeInterventionKind, string>
                      )[latestMarianeStep.kind]}{' '}
                      · <span className="font-mono tabular-nums">{latestMarianeStep.timestamp}</span>
                    </span>
                    <span className="font-mono text-[10px] opacity-80">
                      {marianeEnrichingId === latestMarianeStep.id
                        ? 'Gemma (:17001) afinando...'
                        : latestMarianeStep.source === 'local_gemma'
                          ? 'Gemma 3 12B (:17001)'
                          : 'Guion IA-less'}
                    </span>
                  </div>

                  <div>
                    <div className="font-serif text-base font-semibold">{latestMarianeStep.headline}</div>
                    <p className={`mt-1 text-sm leading-relaxed ${theme.textPrimary}`}>{latestMarianeStep.message}</p>
                    <div
                      className={`mt-2 rounded-lg border px-2.5 py-2 font-mono text-[11px] leading-relaxed ${
                        isDarkTheme
                          ? 'border-emerald-400/30 bg-emerald-950/30 text-emerald-200'
                          : 'border-emerald-800/20 bg-emerald-50/70 text-emerald-950'
                      }`}
                    >
                      <span className="mr-1 font-bold text-emerald-600 dark:text-emerald-400">❯</span>
                      <span>
                        {latestMarianeStep.promptQuestion ||
                          '¿Qué prueba o indicación me das para este paso?'}
                      </span>
                    </div>
                    <div className={`mt-1 text-[11px] ${theme.textSecondary}`}>
                      Tras: {latestMarianeStep.stepTrigger}
                    </div>
                  </div>

                  {latestMarianeStep.warning && (
                    <div
                      className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                        budget.semaphore === 'red_bosque'
                          ? 'border-rose-500/40 bg-rose-950/35 text-rose-100'
                          : isDarkTheme
                            ? 'border-amber-400/35 bg-amber-950/30 text-amber-100'
                            : 'border-amber-700/30 bg-amber-50 text-amber-950'
                      }`}
                    >
                      {latestMarianeStep.warning}
                    </div>
                  )}

                  {/* 1-click suggested actions from Mariane */}
                  {latestMarianeStep.suggestedActions.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {latestMarianeStep.suggestedActions.map((act, idx) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => handleExecuteMarianeAction(act)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                            idx === 0
                              ? 'bg-stone-900 text-amber-50 hover:bg-stone-800'
                              : `border ${theme.cardBorder} ${theme.subtleBg} hover:border-amber-700`
                          }`}
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Direct Reply to Mariane at any step */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void askMarianeDirectly(marianeQuickReply);
                }}
                className="mt-4 flex gap-2 border-t border-current/10 pt-3"
              >
                <input
                  type="text"
                  value={marianeQuickReply}
                  onChange={(e) => setMarianeQuickReply(e.target.value)}
                  placeholder="Ayuda o indica a Mariane qué revisar en este paso..."
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs ${theme.cardBorder} ${theme.subtleBg}`}
                />
                <button
                  type="submit"
                  disabled={marianeReplyBusy || !marianeQuickReply.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-2 text-xs font-semibold text-amber-50 disabled:opacity-45"
                  aria-label="Responder a Mariane"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              {/* Live Gemma toggle + Previous interventions collapsible */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <label className={`inline-flex items-center gap-1.5 ${theme.textSecondary}`}>
                  <input
                    type="checkbox"
                    checked={marianeLiveGemma}
                    onChange={(e) => setMarianeLiveGemma(e.target.checked)}
                  />
                  <span>Voz viva Gemma (:17001) en cada paso</span>
                </label>

                {session.marianeFeed.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowMarianeHistory((v) => !v)}
                    className={`font-medium underline-offset-2 hover:underline ${theme.textSecondary}`}
                  >
                    {showMarianeHistory
                      ? 'Ocultar pasos previos'
                      : `Pasos previos (${session.marianeFeed.length - 1})`}
                  </button>
                )}
              </div>

              {showMarianeHistory && session.marianeFeed.length > 1 && (
                <div className="mt-3 space-y-2 border-t border-current/10 pt-3">
                  {session.marianeFeed.slice(1, 5).map((item) => (
                    <div key={item.id} className={`rounded-lg border px-3 py-2 text-xs ${theme.cardBorder} ${theme.subtleBg}`}>
                      <div className={`flex items-center justify-between gap-2 text-[10px] ${theme.textSecondary}`}>
                        <span className="font-semibold">{item.headline}</span>
                        <span className="font-mono tabular-nums">{item.timestamp}</span>
                      </div>
                      <p className={`mt-1 leading-relaxed ${theme.textSecondary}`}>{item.message}</p>
                    </div>
                  ))}
                </div>
              )}

              <p className={`mt-3 border-t border-current/10 pt-2.5 text-[11px] leading-relaxed ${theme.textSecondary}`}>
                Linterna de sigilo (coste 0 · invisible para Miniyo.v2): ilumina el{' '}
                <code className="font-mono">originId</code> y el sesgo oculto sin disparar reflejos.
              </p>
            </div>

            {/* Strict Notebook vs Novel Chapters */}
            <div className={`rounded-2xl border p-5 shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
              <div className="flex items-center gap-2 border-b border-current/10 pb-3">
                <button
                  type="button"
                  onClick={() => setRailTab('notebook')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                    railTab === 'notebook' ? 'bg-stone-900 text-amber-50' : theme.textSecondary
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Cuaderno ({session.seenEvidenceIds.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRailTab('novel')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                    railTab === 'novel' ? 'bg-stone-900 text-amber-50' : theme.textSecondary
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Cuaderno en Novela</span>
                </button>
              </div>

              {railTab === 'notebook' ? (
                <div className="mt-3 space-y-2.5">
                  <div className={`text-[11px] ${theme.textSecondary}`}>
                    Solo constan evidencias vistas en tus escenas (cero revelaciones ocultas).
                  </div>
                  {session.seenEvidenceIds.map((evId) => {
                    const ev = activeTree.evidences[evId];
                    if (!ev) return null;
                    const isFocused = selectedEvidenceId === evId;
                    return (
                      <button
                        key={evId}
                        type="button"
                        onClick={() => setSelectedEvidenceId(evId)}
                        className={`w-full rounded-xl border p-3 text-left transition ${
                          isFocused
                            ? 'border-amber-700 bg-amber-500/10'
                            : `${theme.cardBorder} ${theme.subtleBg}`
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-amber-800 dark:text-amber-300">
                            {ev.code} · {BRANCH_META[ev.branch].shortCode}
                          </span>
                          <span className="font-mono text-[10px] opacity-65">{ev.originId}</span>
                        </div>
                        <div className="mt-1 text-xs font-semibold">{ev.title}</div>
                        <p className={`mt-1 text-xs leading-relaxed ${theme.textSecondary}`}>{ev.excerpt}</p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  {novelChapters.map((chap, idx) => (
                    <div key={idx} className={`rounded-xl border p-3.5 ${theme.cardBorder} ${theme.subtleBg}`}>
                      <h4 className="font-serif text-sm font-semibold">
                        {chap.chapter} · {chap.title}
                      </h4>
                      <p className={`mt-1.5 font-serif text-sm leading-relaxed ${theme.textSecondary}`}>
                        {chap.prose}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {activeTree.despachoMeta?.ficha && (
                <details className={`mt-4 rounded-xl border p-3 text-xs ${theme.cardBorder} ${theme.subtleBg}`}>
                  <summary className="cursor-pointer select-none font-semibold">
                    Ficha de procedencia · {activeTree.despachoMeta.ficha.nombre} ({activeTree.despachoMeta.ficha.territorio})
                  </summary>
                  <pre className={`mt-2 whitespace-pre-wrap font-mono text-[11px] leading-relaxed ${theme.textSecondary}`}>
                    {formatearFichaProcedencia(activeTree.despachoMeta.ficha)}
                  </pre>
                </details>
              )}
            </div>

            {/* Free Consultation & Model Transparency */}
            <div className={`rounded-2xl border p-5 shadow-sm ${theme.cardBg} ${theme.cardBorder}`}>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest opacity-75">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Consultas libres (0 penalización) · Transparencia de motor</span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-1.5 text-xs">
                {(['Mariane', 'Miniyo.v2', 'Puck'] as Phase2Character[]).map((char) => (
                  <button
                    key={char}
                    type="button"
                    onClick={() => setVoiceChar(char)}
                    className={`rounded-lg border py-1.5 font-semibold transition ${
                      voiceChar === char
                        ? 'border-stone-900 bg-stone-900 text-amber-50'
                        : `${theme.cardBorder} ${theme.subtleBg}`
                    }`}
                  >
                    {char}
                  </button>
                ))}
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                <select
                  aria-label="Motor configurado para el personaje"
                  value={session.selectedRoutes[voiceChar]}
                  onChange={(e) =>
                    setSession((prev) => ({
                      ...prev,
                      selectedRoutes: {
                        ...prev.selectedRoutes,
                        [voiceChar]: e.target.value as Phase2ProviderId,
                      },
                    }))
                  }
                  className={`flex-1 rounded-lg border px-2 py-1 text-xs ${theme.cardBorder} ${theme.subtleBg}`}
                >
                  <option value="local_gemma" className="bg-stone-900 text-stone-100">
                    Excalibur · Gemma 3 12B (:17001)
                  </option>
                  <option value="local_deepseek" className="bg-stone-900 text-stone-100">
                    Excalibur · DeepSeek R1 7B (:17003)
                  </option>
                  <option value="local_gpt_oss" className="bg-stone-900 text-stone-100">
                    Excalibur · GPT-OSS 20B (:17005)
                  </option>
                  <option value="guion_local" className="bg-stone-900 text-stone-100">
                    Guion local IA-less (100% offline)
                  </option>
                </select>
              </div>

              <label className="mt-2 flex items-center gap-2 text-[11px] opacity-80">
                <input
                  type="checkbox"
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                />
                <span>Simular fallo de motor local (comprueba respaldo sin salto a nube)</span>
              </label>

              <form onSubmit={handleAskVoice} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={voiceQuery}
                  onChange={(e) => setVoiceQuery(e.target.value)}
                  placeholder={`Pregunta a ${voiceChar} sobre tu cuaderno...`}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs ${theme.cardBorder} ${theme.subtleBg}`}
                />
                <button
                  type="submit"
                  disabled={voiceBusy || !voiceQuery.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-2 text-xs font-semibold text-amber-50 disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>

              {voiceHistory.length > 0 && (
                <div className="mt-3 space-y-2.5">
                  {voiceHistory.slice(0, 2).map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-3 text-xs ${theme.cardBorder} ${theme.subtleBg}`}
                    >
                      <div className="font-semibold">{item.character}</div>
                      <p className="mt-1 leading-relaxed">{item.reply}</p>
                      <div className={`mt-2 border-t border-current/10 pt-1.5 font-mono text-[10px] ${theme.textSecondary}`}>
                        Motor: {item.telemetry.respondingModel} · Nube pago automática:{' '}
                        {item.telemetry.paidApiCalled ? 'SÍ' : 'NO'}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className={`mt-3 text-[10px] ${theme.textSecondary}`}>
                Ruta verificada {voiceChar}:{' '}
                <code className="font-mono">{VERIFIED_EXCALIBUR_ROUTES[voiceChar].route}</code>
                {insertCoin.enabled ? ` · Insert Coin listo (${insertCoin.provider})` : ''}
              </div>
            </div>
          </aside>
        </div>

        {/* BOTTOM DUAL-AXIS DEFENSE + TIMING → ADAPTIVE WORLD & CASE FORGE */}
        <footer className={`rounded-2xl border p-5 shadow-sm space-y-4 ${theme.cardBg} ${theme.cardBorder}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              {defenseSummary.perfectDefense ? (
                <ShieldCheck className="mt-0.5 h-6 w-6 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <ShieldAlert className="mt-0.5 h-6 w-6 text-amber-700 dark:text-amber-400" />
              )}
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-widest opacity-70">
                  Registro de tiempos y defensa del caso · Motor adaptativo ({EI_GO_RELEASE})
                </div>
                <div className="mt-0.5 font-serif text-lg font-semibold">{defenseSummary.label}</div>
                <p className={`text-xs ${theme.textSecondary}`}>
                  Tiempo activo: <strong className="font-mono">{timingDefenseProfile.totalActiveSec}s</strong> (pausas de
                  Ausencia excluidas; una pausa o un tiempo de respuesta nunca demuestran engaño) · Cotejos:{' '}
                  <strong className="font-mono">{timingDefenseProfile.revisitsCount}</strong> (revisar nunca resta
                  perfección). Pruebas ficticias de laboratorio aislado (cero datos personales).
                </p>
              </div>
            </div>

            {completedBranchesCount === 4 ? (
              <div className="rounded-xl border border-emerald-600/40 bg-emerald-600/15 px-4 py-2.5 text-right">
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  4/4 Ramas Invariantes Completadas · {EI_GO_RELEASE}
                </div>
                <div className="text-xs opacity-85">
                  Todos los falsos hechos y alucinaciones han quedado cercados y desacreditados.
                </div>
              </div>
            ) : (
              <div className={`text-right text-xs ${theme.textSecondary}`}>
                <div>
                  Progreso global: <strong className="font-mono">{completedBranchesCount}/4</strong> ramas cerradas
                </div>
                <div>
                  Faltas activas: <strong className="font-mono">{defenseSummary.faultsCount}</strong> · Foco detectado:{' '}
                  <strong>{BRANCH_META[timingDefenseProfile.weakestBranch].label}</strong>
                </div>
              </div>
            )}
          </div>

          {/* New Journey Original Dossier Generator driven by Player Decisions */}
          <div className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${theme.cardBorder} ${theme.subtleBg}`}>
            <div className="max-w-3xl space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Nueva Jornada · Expediente original guiado por tus decisiones</span>
                <span className="font-mono opacity-80">
                  · {timingDefenseProfile.recommendedBoardSize}×{timingDefenseProfile.recommendedBoardSize} ·{' '}
                  Jornada {session.journeyNumber + 1}
                </span>
              </div>
              <div className="font-serif text-base font-semibold">
                Hechos verificables primero → Árbol narrativo después (Puck · Miniyo.v2 · Mariane)
              </div>
              <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>
                Solo al iniciar una nueva jornada se genera otro expediente original con semilla propia, evidencias y
                rutas nuevas. Restaurar una partida guardada conserva exactamente lo sucedido.
              </p>
              <div className={`flex flex-wrap gap-3 pt-1 font-mono text-[11px] ${theme.textSecondary}`}>
                {INVARIANT_BRANCHES.map((b) => (
                  <span key={b}>
                    {BRANCH_META[b].shortCode}: {timingDefenseProfile.branchDurationsSec[b]}s
                  </span>
                ))}
                <span>· Repo exclusivo: labyrinth.t42.pro (Fox and Hounds sin cambios)</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleForgeAdaptiveWorld}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-amber-50 transition hover:bg-stone-800 whitespace-nowrap shrink-0"
            >
              <Wand2 className="h-4 w-4 text-amber-300" />
              <span>Iniciar Nueva Jornada (expediente original)</span>
            </button>
          </div>
        </footer>
      </main>

      {/* Modals */}
      <DespachoGptModal
        open={despachoOpen}
        onClose={() => setDespachoOpen(false)}
        sourceTreeTitle={activeTree.title}
        timingDefenseProfile={timingDefenseProfile}
        onExpedienteLoaded={(tree, recommendedBoardSize) => {
          const nextExtra = { ...extraTrees, [tree.id]: tree };
          setExtraTrees(nextExtra);
          const nextSession = appendMarianeStepIntervention(
            createPhase2Session({
              treeId: tree.id,
              boardSize: recommendedBoardSize,
              playMode: session.playMode,
              roomCode: session.roomCode,
              assignedBranch: session.assignedBranch,
              extraTrees: nextExtra,
            }),
            `Expediente abierto desde Despacho GPT: ${tree.title}`,
            nextExtra,
          );
          setSession({
            ...nextSession,
            lastNotice: `Expediente del Despacho GPT cargado en la consola unificada: «${tree.title}» (disponible también en public/expedientes/${tree.id}.json).`,
          });
          setBranchFilter(nextSession.playMode === 'multiplayer_tab' ? nextSession.assignedBranch : 'all');
          notifyLabSync(nextSession, `Expediente Despacho GPT abierto (${tree.title})`, nextSession.activeBranch);
        }}
      />

      <IaLessCollectorModal
        open={collectorOpen}
        onClose={() => setCollectorOpen(false)}
        availableTrees={allTreesList}
        imagesLibrary={imagesLibrary}
        onTreeCollected={(tree) => {
          setExtraTrees((prev) => ({ ...prev, [tree.id]: tree }));
        }}
        onImageCollected={(img) => {
          setImagesLibrary((prev) => [...prev.filter((i) => i.id !== img.id), img]);
        }}
        onSelectTree={handleSelectTree}
      />

      <MamaCentralModal
        open={mamaCentralOpen}
        onClose={() => setMamaCentralOpen(false)}
        existingTrees={{ ...BUILTIN_STORY_TREES, ...extraTrees }}
        playerAxes={labState?.livingBook.profileAxes}
        trainingProfile={labState?.trainingProfile}
        recordedPuckChoices={labState?.puckTrainingChoices ?? []}
        onOpenTreeInConsole={(tree, recommendedBoardSize = 9, customNotice) => {
          const nextExtra = { ...extraTrees, [tree.id]: tree };
          setExtraTrees(nextExtra);
          const nextSession = appendMarianeStepIntervention(
            createPhase2Session({
              treeId: tree.id,
              boardSize: recommendedBoardSize,
              playMode: session.playMode,
              roomCode: session.roomCode,
              assignedBranch: session.assignedBranch,
              extraTrees: nextExtra,
            }),
            `Expediente abierto desde Central · Mama Office: ${tree.title}`,
            nextExtra,
          );
          setSession({
            ...nextSession,
            lastNotice:
              customNotice ||
              `Expediente «${tree.title}» cargado en la consola unificada (/subroot + Mesa de Cerco).`,
          });
          setBranchFilter(nextSession.playMode === 'multiplayer_tab' ? nextSession.assignedBranch : 'all');
          notifyLabSync(
            nextSession,
            tree.despachoMeta?.top144Quartet
              ? `Árbol formativo de Puck abierto (${tree.despachoMeta.top144Quartet.seed})`
              : `Mama Office / Central abierto (${tree.title})`,
            tree.despachoMeta?.top144Quartet?.focusBranch || nextSession.activeBranch,
            nextExtra,
          );
        }}
      />

      <PortableGatewayModal
        open={gatewayOpen}
        onClose={() => setGatewayOpen(false)}
        session={session}
        extraTrees={extraTrees}
        insertCoin={insertCoin}
        onChangeInsertCoin={setInsertCoin}
        onImportSession={(imported, notice, restoredTree) => {
          if (restoredTree) {
            setExtraTrees((prev) => ({ ...prev, [restoredTree.id]: restoredTree }));
          }
          setSession({ ...imported, lastNotice: notice });
          setGatewayOpen(false);
        }}
      />
    </div>
  );
};
