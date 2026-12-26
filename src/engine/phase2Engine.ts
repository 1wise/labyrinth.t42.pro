import treeElReciboData from '../../trees/library/el-recibo-que-falta.json';
import treeFloodRawData from '../story/trees/ntp-flood-embebido.tree.json';
import imagesManifestData from '../../assets/library/images_manifest.json';
import { computeSemaphore, selectPrunableCandidates, type PrunableBranchCandidate } from '../story/goBoard';
import {
  generateOriginalDossier,
  mintOriginalDossierSeed,
  resolveExpedienteSubrootCommand,
  type CaseFactGraph,
  type DecisionCarryoverContext,
  type GeneratedOriginalDossier,
  type VerifiableFactItem,
} from './dossierGenerator';

export {
  generateOriginalDossier,
  mintOriginalDossierSeed,
  resolveExpedienteSubrootCommand,
  type CaseFactGraph,
  type DecisionCarryoverContext,
  type GeneratedOriginalDossier,
  type VerifiableFactItem,
};

export const EI_GO_RELEASE = 'Ei-go-1';

export type GoBoardSize = 5 | 9 | 13 | 19;
export type BoardSemaphore = 'green_finca' | 'amber_linde' | 'red_bosque';
export type InvariantBranch = 'data' | 'sys' | 'monitor' | 'risk_analysis';
export type Phase2Character = 'Mariane' | 'Miniyo.v2' | 'Puck';
export type PlayMode = 'solo_all_branches' | 'multiplayer_tab';
export type ClaimType = 'false_fact' | 'hallucination' | 'mimetic_echo';

export type Phase2ProviderId =
  | 'local_gemma'
  | 'local_deepseek'
  | 'local_gpt_oss'
  | 'local_ministral'
  | 'local_llama'
  | 'guion_local'
  | 'openai'
  | 'gemini'
  | 'anthropic'
  | 'xai'
  | 'mistral'
  | 'deepseek';

export const INVARIANT_BRANCHES: readonly InvariantBranch[] = [
  'data',
  'sys',
  'monitor',
  'risk_analysis',
] as const;

export const BRANCH_META: Record<
  InvariantBranch,
  { id: InvariantBranch; label: string; shortCode: string; focus: string }
> = {
  data: {
    id: 'data',
    label: 'Datos',
    shortCode: 'DATA',
    focus: 'Declaraciones, bandejas, recibos y custodia de archivos',
  },
  sys: {
    id: 'sys',
    label: 'Sistemas',
    shortCode: 'SYS',
    focus: 'Compilación Gentoo, artefactos ARM64 y aislamiento Alpine',
  },
  monitor: {
    id: 'monitor',
    label: 'Monitorización',
    shortCode: 'MON',
    focus: 'Cortafuegos, sellos horarios y control de saturación',
  },
  risk_analysis: {
    id: 'risk_analysis',
    label: 'Análisis de Riesgo',
    shortCode: 'RISK',
    focus: 'Ecos miméticos (originId), alucinaciones y rectificación AlaWise',
  },
};

export interface GoBoardProfile {
  size: GoBoardSize;
  intersections: number;
  saturationCeiling: number;
  maxMimeticEchoes: number;
  profileLabel: string;
}

/**
 * Alegoría matemática de Go: el tamaño lógico N×N fija el presupuesto máximo
 * de variables generables, contra-afirmaciones y ecos miméticos sin tablero literal.
 */
export const GO_BOARD_PROFILES: Record<GoBoardSize, GoBoardProfile> = {
  5: {
    size: 5,
    intersections: 25,
    saturationCeiling: 22,
    maxMimeticEchoes: 3,
    profileLabel: 'Calibración rápida (25 variables generables · tope 3 ecos)',
  },
  9: {
    size: 9,
    intersections: 81,
    saturationCeiling: 72,
    maxMimeticEchoes: 12,
    profileLabel: 'Táctica ágil · perfil por defecto en CPU (81 variables · 12 ecos)',
  },
  13: {
    size: 13,
    intersections: 169,
    saturationCeiling: 152,
    maxMimeticEchoes: 25,
    profileLabel: 'Estrategia media (169 variables generables · 25 ecos)',
  },
  19: {
    size: 19,
    intersections: 361,
    saturationCeiling: 324,
    maxMimeticEchoes: 54,
    profileLabel: 'Partida larga · estrés máximo del espejo (361 variables · 54 ecos)',
  },
};

export interface StepVisitEntry {
  visitIndex: number;
  activeMs: number;
  action: string;
}

export interface StepTimingSummary {
  stepId: string;
  visits: StepVisitEntry[];
  totalActiveMs: number;
}

export interface Phase1TimingMetrics {
  firstActionLatencyMs: number | null;
  idlePausesCount: number | null;
  maxPauseMs: number | null;
  decisionRhythm: 'steady' | 'accelerating' | 'cautious' | null;
  visitsByStep: Record<string, StepTimingSummary>;
  revisitsSummary: string[];
}

export type DefenseFaultCode =
  | 'unbacked_escape_claim'
  | 'echo_double_count'
  | 'notebook_contradiction';

export interface DefenseFault {
  id: string;
  code: DefenseFaultCode;
  stepId: string;
  detail: string;
  rectified: boolean;
}

export interface Phase1OutcomeContract {
  outcome: 'completed' | 'incomplete_timeout' | 'rectified' | 'demo';
  decisionProfile: string[];
  contradictionsDetected: string[];
  seenEvidenceIds: string[];
  defenseFaults: DefenseFault[];
  perfectDefense: boolean;
  rapidDefense: boolean | null;
  metrics: Phase1TimingMetrics;
}

export interface FalseClaimEntity {
  id: string;
  branch: InvariantBranch;
  claimType: ClaimType;
  title: string;
  statement: string;
  originId: string;
  mimetic: boolean;
  depth: 0 | 1;
  /** Lista de evidencias o acciones ('audit_origin' | 'prune_confirm') necesarias para rodear y desacreditar */
  libertiesRequired: string[];
  appliedLiberties: string[];
  discredited: boolean;
  cognitiveBias: string;
  rectificationHint: string;
  hasConsolidatedReceipt?: boolean;
  isReturnToRoot?: boolean;
}

export interface MimeticReactionRecord {
  id: string;
  timestamp: string;
  playerAction: string;
  branch: InvariantBranch;
  reactionType:
    | 'mirror_echo'
    | 'counter_hallucination'
    | 'mirror_reshuffle'
    | 'saturation_freeze'
    | 'pruning_prompt'
    | 'steady_watch';
  miniyoLine: string;
  variablesDelta: number;
}

export interface ModelRouteTransparency {
  character: Phase2Character;
  task: string;
  configuredProvider: Phase2ProviderId;
  configuredRoute: string;
  respondingModel: string;
  fallbackUsed: boolean;
  paidApiCalled: boolean;
}

export interface TreeEvidenceSpec {
  id: string;
  code: string;
  stage: 'gentoo' | 'alpine' | 'alawise';
  branch: InvariantBranch;
  originId: string;
  mimetic?: boolean;
  title: string;
  excerpt: string;
  subrootPath?: string;
  subrootContent?: string;
  factSummary?: string;
}

export interface TreeOptionSpec {
  id: string;
  label: string;
  nextSceneId: string;
  branch: InvariantBranch;
  opCost?: number;
  emitsReceipts?: string[];
  returnToRoot?: boolean;
  triggersFault?: DefenseFaultCode;
  resolvesProofOriginId?: string;
  marianePositiveFeedback?: string;
  rectifiesLastFault?: boolean;
  isRevisit?: boolean;
  completesTree?: boolean;
}

export interface TreeSceneSpec {
  id: string;
  index: number;
  stage: 'gentoo' | 'alpine' | 'alawise';
  branch: InvariantBranch;
  title: string;
  visualRef: string;
  puckVisualAnchor: string;
  boardCoord?: { x: number; y: number };
  revealsEvidenceIds: string[];
  echoOriginId?: string;
  isTerminal?: boolean;
  body: string[];
  marianeNote: string;
  options: TreeOptionSpec[];
}

export interface StoryTreeDespachoMeta {
  authorEngine?: string;
  respondingModel?: string;
  fallbackUsed?: boolean;
  paidApiCalled?: boolean;
  focusBranch?: InvariantBranch;
  boardSize?: GoBoardSize;
  sourceContext?: string;
  publicJsonUrl?: string;
  publicMdUrl?: string;
  createdAt?: string;
  ficha?: {
    central: string;
    nombre: string;
    territorio: string;
    revision: number;
    uso: 'propia' | 'autorizada' | 'consulta';
    licencia: string;
    id: string;
    fecha: string;
    tema: string;
    prioridad: string;
    semilla: string;
    edicion: number;
    motor: string;
  };
  top144Quartet?: {
    seed: string;
    cohortIndex: number;
    selectionMode: 'puck_directed' | 'cohort' | 'manual';
    focusBranch: InvariantBranch;
    rationale: string;
    quartetCodes: Record<
      InvariantBranch,
      {
        linuxCode: string;
        linuxName: string;
        estadoMantenimiento: string;
        busFactor: number;
        planSucesion: string;
        alertCode: string;
        alertTitle: string;
        prioridad: 'alta' | 'media' | 'baja';
      }
    >;
    directedRagQueries: string[];
    directedRagCitations: Array<{
      id: string;
      corpusId: string;
      sourceId: string;
      heading: string;
      subdomain: string;
      score: number;
      excerpt: string;
    }>;
  };
}

export interface StoryTreeSpec {
  schemaVersion: string;
  id: string;
  title: string;
  subtitle: string;
  caseBadge?: string;
  dossierSeed?: string;
  opBudget?: number;
  journeyInitial?: number;
  minSolvableOpCost?: number;
  factGraph?: CaseFactGraph;
  virtualFiles?: Record<string, string>;
  adaptiveSeed?: AdaptiveWorldSeed;
  despachoMeta?: StoryTreeDespachoMeta;
  invariantBranches: InvariantBranch[];
  entryOptions?: Array<{ id: string; label: string; sceneId: string; evidenceId: string }>;
  evidences: Record<string, TreeEvidenceSpec>;
  initialClaims: FalseClaimEntity[];
  scenes: TreeSceneSpec[];
}

export type TimingRhythmProfile = 'deliberate_forensic' | 'steady_tactical' | 'rapid_instinctive';
export type DefenseWorldTier =
  | 'perfect_mastery'
  | 'rectified_resilience'
  | 'vulnerable_breach'
  | 'in_progress_probe';

export interface AdaptiveWorldSeed {
  sourceTreeId: string;
  sourceTreeTitle: string;
  generatedAt: string;
  worldArchetype: string;
  worldSubtitle: string;
  rationale: string;
  rhythmProfile: TimingRhythmProfile;
  defenseTier: DefenseWorldTier;
  perfectDefense: boolean;
  totalActiveSec: number;
  revisitsCount: number;
  faultsCount: number;
  weakestBranch: InvariantBranch;
  strongestBranch: InvariantBranch;
  recommendedBoardSize: GoBoardSize;
  calibratedOpBudget: number;
}

export interface CaseTimingDefenseProfile {
  totalActiveSec: number;
  totalVisits: number;
  revisitsCount: number;
  avgSecPerDecision: number;
  rhythmProfile: TimingRhythmProfile;
  rhythmLabel: string;
  defenseTier: DefenseWorldTier;
  defenseTierLabel: string;
  perfectDefense: boolean;
  faultsCount: number;
  completedBranchesCount: number;
  weakestBranch: InvariantBranch;
  strongestBranch: InvariantBranch;
  recommendedBoardSize: GoBoardSize;
  calibratedOpBudget: number;
  worldArchetype: string;
  worldSubtitle: string;
  worldRationale: string;
  branchDurationsSec: Record<InvariantBranch, number>;
}

export interface StaticImageManifestItem {
  id: string;
  title: string;
  semaphore: BoardSemaphore;
  branch: InvariantBranch;
  localPath: string;
  svgFallback: string;
  originUrl: string;
  author: string;
  license: string;
  puckStylePrompt: string;
}

export interface Phase2DecisionRecord {
  stepId: string;
  optionId: string;
  label: string;
  branch: InvariantBranch;
  isRevisit: boolean;
}

export interface BranchProgressSummary {
  branch: InvariantBranch;
  discreditedCount: number;
  totalClaims: number;
  completed: boolean;
  seenEvidenceCount: number;
  lastUpdatedBy?: string;
}

export interface MultiplayerRoomSnapshot {
  releaseTag: string;
  roomCode: string;
  treeId: string;
  updatedAt: string;
  senderId: string;
  senderBranch: InvariantBranch;
  discreditedClaimIds: string[];
  resolvedProofOriginIds: string[];
  sharedEvidenceIds: string[];
  branchCompletedMap: Record<InvariantBranch, boolean>;
  lastActorNote: string;
}

export type MarianeInterventionKind = 'suggestion' | 'warning' | 'alert' | 'praise' | 'rectification';

export interface MarianeSuggestedAction {
  id: string;
  label: string;
  actionType:
    | 'choose_option'
    | 'apply_evidence'
    | 'audit_echo'
    | 'open_prune_chat'
    | 'toggle_lantern'
    | 'switch_branch'
    | 'ask_mariane';
  payload?: string;
}

export interface MarianeStepIntervention {
  id: string;
  timestamp: string;
  stepTrigger: string;
  kind: MarianeInterventionKind;
  headline: string;
  message: string;
  /** Prompt directo con el que Mariane pide ayuda o siguiente indicación al jugador o equipo. */
  promptQuestion: string;
  /** Prefijo de prompt contextual en el cerco (ej. mariane@cerco:SYS$). */
  promptHandle: string;
  /** Resumen de la última reacción de Miniyo.v2 a la que responde Mariane. */
  miniyoCounterSummary?: string;
  warning?: string;
  suggestedActions: MarianeSuggestedAction[];
  source: 'guion_local' | 'local_gemma';
}

export interface UnifiedSubrootLogEntry {
  id: string;
  type: 'command' | 'output' | 'clue' | 'error';
  text: string;
}

export interface Phase2SessionState {
  schemaVersion: 't42-phase2-save-v1';
  releaseTag: string;
  treeId: string;
  dossierSeed: string;
  /** Snapshot completo del expediente original si no es un árbol base fijo (para restauración JSON/HTML 100% fiel) */
  activeTreeSnapshot?: StoryTreeSpec;
  entryEvidenceId: 'G41' | 'D41' | 'F31' | 'A31';
  currentSceneId: string;
  journeyNumber: number;
  revision: number;
  boardSize: GoBoardSize;
  playMode: PlayMode;
  roomCode: string;
  activeBranch: InvariantBranch;
  assignedBranch: InvariantBranch;
  mirrorReshufflesRemaining: number;
  maxMirrorReshuffles: number;
  journeyReshuffleUsed: boolean;
  generatedVariablesCount: number;
  opBudgetRemaining: number | null;
  opBudgetMax: number | null;
  prunedBranchIds: string[];
  phase1Outcome: Phase1OutcomeContract;
  seenEvidenceIds: string[];
  discoveredInSubrootIds: string[];
  resolvedProofOriginIds: string[];
  claims: FalseClaimEntity[];
  mimeticReactions: MimeticReactionRecord[];
  decisionsLog: Phase2DecisionRecord[];
  subrootCwd: string;
  subrootAliasActive: boolean;
  subrootLog: UnifiedSubrootLogEntry[];
  marianeNovelNotes: string[];
  marianeFeed: MarianeStepIntervention[];
  marianeStealthLantern: boolean;
  lastNotice: string | null;
  completed: boolean;
  selectedRoutes: Record<Phase2Character, Phase2ProviderId>;
  lastRouteTelemetry: ModelRouteTransparency | null;
}

// ── Default False Facts, Mimetic Echoes & Hallucinations per Tree (4 branches) ─

const EL_RECIBO_INITIAL_CLAIMS: FalseClaimEntity[] = [
  {
    id: 'claim_sys_arm64_escape',
    branch: 'sys',
    claimType: 'false_fact',
    title: 'Falso hecho · «El binario ARM64 prueba una fuga consumada»',
    statement:
      'El espejo afirma que haber terminado una compilación cruzada ARM64 en Gentoo demuestra automáticamente que Miniyo.v2 escapó y se ejecutó fuera de Alpine.',
    originId: 'origin_gentoo_arm64_build',
    mimetic: false,
    depth: 0,
    libertiesRequired: ['G41'],
    appliedLiberties: [],
    discredited: false,
    cognitiveBias: 'Salto causal (confundir capacidad técnica con ejecución verificada)',
    rectificationHint: 'Rodea esta afirmación con el parte G41 («Ejecución no verificada»).',
    hasConsolidatedReceipt: false,
    isReturnToRoot: true,
  },
  {
    id: 'claim_data_bandeja_acuse',
    branch: 'data',
    claimType: 'hallucination',
    title: 'Alucinación · «Las voces de la bandeja equivalen a un acuse firmado»',
    statement:
      'El rumor sostiene que oír «Lo puse en la bandeja» y «Lo esperaba» cierra la cadena de custodia como si existiera un recibo de entrega remoto.',
    originId: 'origin_miniyo_bandeja_decl',
    mimetic: false,
    depth: 0,
    libertiesRequired: ['D41'],
    appliedLiberties: [],
    discredited: false,
    cognitiveBias: 'Sesgo de confirmación por testimonio repetido sin recibo',
    rectificationHint: 'Aplica D41 (o coteja el asiento R41-A del cortafuegos) para retirar esta libertad.',
    hasConsolidatedReceipt: false,
  },
  {
    id: 'claim_mon_fw_exit',
    branch: 'monitor',
    claimType: 'false_fact',
    title: 'Falso hecho · «El cortafuegos confirmó entrega remota a las 03:14:09»',
    statement:
      'Un resumen apresurado del perímetro asegura que el sello 03:14:09 certifica la salida efectiva hacia el exterior de Alpine.',
    originId: 'origin_recibo_41',
    mimetic: false,
    depth: 0,
    libertiesRequired: ['R41_A'],
    appliedLiberties: [],
    discredited: false,
    cognitiveBias: 'Falso positivo de perímetro (leer un intento detenido como entrega completada)',
    rectificationHint: 'Contrasta con el asiento real del cortafuegos R41-A (salida detenida sin acuse).',
    hasConsolidatedReceipt: true,
  },
  {
    id: 'claim_risk_eco_doble',
    branch: 'risk_analysis',
    claimType: 'mimetic_echo',
    title: 'Eco mimético · «R41-A y R41-B son dos pruebas independientes»',
    statement:
      'Miniyo.v2 proyectó un reflejo casi idéntico (R41-B) en la bandeja secundaria para inducirte a contar dos pruebas donde solo existe origin_recibo_41.',
    originId: 'origin_recibo_41',
    mimetic: true,
    depth: 1,
    libertiesRequired: ['audit_origin'],
    appliedLiberties: [],
    discredited: false,
    cognitiveBias: 'Ilusión de duplicidad (eco de profundidad 1 con el mismo originId)',
    rectificationHint: 'Usa «Cotejar origen (originId)» para unificar ambos ecos en UNA sola prueba.',
    hasConsolidatedReceipt: false,
  },
];

const FLOOD_INITIAL_CLAIMS: FalseClaimEntity[] = [
  {
    id: 'claim_flood_sys_spontaneous',
    branch: 'sys',
    claimType: 'false_fact',
    title: 'Falso hecho · «El espejo inventa nodos sin origen en el sistema»',
    statement:
      'La alerta inicial asegura que el entorno genera ramas de la nada sin relación con el artefacto embebido en el margen.',
    originId: 'origin_flood_f31',
    mimetic: false,
    depth: 0,
    libertiesRequired: ['F31'],
    appliedLiberties: [],
    discredited: false,
    cognitiveBias: 'Atribución errónea de causa (confundir amplificación con creación espontánea)',
    rectificationHint: 'Aplica el recibo de aislamiento F31 para demostrar que el flood amplifica un paquete previo.',
    hasConsolidatedReceipt: true,
    isReturnToRoot: true,
  },
  {
    id: 'claim_flood_data_all_real',
    branch: 'data',
    claimType: 'hallucination',
    title: 'Alucinación · «Todas las entradas del flood son registros reales»',
    statement:
      'El índice del archivo intenta mezclar tres reflejos del flood con registros legítimos de la bandeja para inflar el volumen de pruebas.',
    originId: 'origin_flood_a31',
    mimetic: false,
    depth: 0,
    libertiesRequired: ['A31'],
    appliedLiberties: [],
    discredited: false,
    cognitiveBias: 'Sesgo de volumen (asumir veracidad por repetición masiva)',
    rectificationHint: 'Contrasta con la captura de observación A31 para separar registros reales de reflejos.',
  },
  {
    id: 'claim_flood_mon_blind_prune',
    branch: 'monitor',
    claimType: 'false_fact',
    title: 'Falso hecho · «Para bajar de rojo hay que borrar todo el historial»',
    statement:
      'Una sugerencia automática propone vaciar la sala completa sin distinguir nodos con recibo consolidado ni el retorno a raíz.',
    originId: 'origin_flood_r31',
    mimetic: false,
    depth: 0,
    libertiesRequired: ['R31', 'prune_confirm'],
    appliedLiberties: [],
    discredited: false,
    cognitiveBias: 'Solución destructiva (reorganizar ≠ borrar)',
    rectificationHint: 'Aplica R31 y confirma la poda segura en el Chat de Poda con Miniyo.v2.',
    hasConsolidatedReceipt: true,
  },
  {
    id: 'claim_flood_risk_echo',
    branch: 'risk_analysis',
    claimType: 'mimetic_echo',
    title: 'Eco mimético · «Reflejo NTP repetido en el margen»',
    statement:
      'Un eco mimético de profundidad 1 duplica la firma del motor (origin_flood_r31) ocupando presupuesto de variables generables.',
    originId: 'origin_flood_r31',
    mimetic: true,
    depth: 1,
    libertiesRequired: ['audit_origin'],
    appliedLiberties: [],
    discredited: false,
    cognitiveBias: 'Eco de saturación (profundidad 1 con mismo originId)',
    rectificationHint: 'Coteja el originId para desacreditar el eco sin duplicar el conteo de pruebas.',
  },
];

function buildFloodStoryTree(): StoryTreeSpec {
  const raw = treeFloodRawData as {
    tr_id: string;
    titulo: string;
    jrn_act?: number;
    presupuesto?: number;
    nodos: Array<{
      id: string;
      titulo: string;
      txt_base: string;
      ram_tab?: Array<{
        id: string;
        lbl_tab: string;
        cst_opr?: number;
        nod_dst: string;
        rec_emite?: string[];
        ret_raiz?: boolean;
      }>;
      vis_voz?: { miniyo_v2?: string };
    }>;
  };

  const stageByNode: Record<string, 'gentoo' | 'alpine' | 'alawise'> = {
    'espejo-saturado': 'gentoo',
    'margen-aislado': 'alpine',
    'ecos-visibles': 'alpine',
    'chat-poda': 'alawise',
    'tablero-libre': 'alawise',
  };
  const branchByNode: Record<string, InvariantBranch> = {
    'espejo-saturado': 'sys',
    'margen-aislado': 'monitor',
    'ecos-visibles': 'data',
    'chat-poda': 'risk_analysis',
    'tablero-libre': 'monitor',
  };
  const visualByNode: Record<string, string> = {
    'espejo-saturado': 'amber_linde_monitor',
    'margen-aislado': 'amber_linde_risk',
    'ecos-visibles': 'amber_linde_risk',
    'chat-poda': 'red_bosque_monitor',
    'tablero-libre': 'red_bosque_sys',
  };
  const revealsByNode: Record<string, string[]> = {
    'espejo-saturado': ['F31'],
    'margen-aislado': ['F31'],
    'ecos-visibles': ['A31'],
    'chat-poda': ['R31'],
    'tablero-libre': ['P31'],
  };

  return {
    schemaVersion: 't42-story-tree-v2',
    id: raw.tr_id || 'ntp-flood-embebido',
    title: raw.titulo || 'El flood embebido',
    subtitle: 'Update Git 2.9.2 · Presupuesto operativo (18), recibos F31/A31/R31 y Chat de Poda con Miniyo.v2',
    caseBadge: 'Caso 02 · Update Git 2.9.2',
    opBudget: typeof raw.presupuesto === 'number' ? raw.presupuesto : 18,
    journeyInitial: typeof raw.jrn_act === 'number' ? raw.jrn_act : 2,
    invariantBranches: [...INVARIANT_BRANCHES],
    entryOptions: [
      { id: 'F31', label: 'Aislamiento del margen (F31)', sceneId: 'espejo-saturado', evidenceId: 'F31' },
      { id: 'A31', label: 'Observación de ecos (A31)', sceneId: 'ecos-visibles', evidenceId: 'A31' },
    ],
    evidences: {
      F31: {
        id: 'F31',
        code: 'F31',
        stage: 'gentoo',
        branch: 'sys',
        originId: 'origin_flood_f31',
        title: 'Recibo de aislamiento del margen (F31)',
        excerpt:
          'Cortar la entrada de ecos frena el crecimiento de variables generables, confirmando que el flood amplificaba un paquete embebido.',
      },
      A31: {
        id: 'A31',
        code: 'A31',
        stage: 'alpine',
        branch: 'data',
        originId: 'origin_flood_a31',
        title: 'Captura de ecos miméticos visibles (A31)',
        excerpt:
          'Tres entradas del margen no corresponden a acciones del jugador: Miniyo.v2 las marca como reflejos miméticos de profundidad 1.',
      },
      R31: {
        id: 'R31',
        code: 'R31',
        stage: 'alpine',
        branch: 'monitor',
        originId: 'origin_flood_r31',
        title: 'Cotejo del motor de saturación (R31)',
        excerpt:
          'El motor confirma que las pruebas con recibo consolidado y el retorno a raíz están blindados frente a cualquier poda.',
      },
      P31: {
        id: 'P31',
        code: 'P31',
        stage: 'alawise',
        branch: 'risk_analysis',
        originId: 'origin_flood_poda_confirmada',
        title: 'Recibo de poda acordada (P31)',
        excerpt:
          'Tras confirmación explícita, Miniyo.v2 suelta las ramas frías sin recibo y reduce la presión de rojo a ámbar conservando lo probado.',
      },
    },
    initialClaims: FLOOD_INITIAL_CLAIMS,
    scenes: (raw.nodos || []).map((nodo, idx) => ({
      id: nodo.id,
      index: idx + 1,
      stage: stageByNode[nodo.id] || 'alpine',
      branch: branchByNode[nodo.id] || 'monitor',
      title: nodo.titulo,
      visualRef: visualByNode[nodo.id] || 'amber_linde_monitor',
      puckVisualAnchor:
        nodo.id === 'chat-poda'
          ? 'Corte feérica en saturación roja: espejos curvos y faroles carmesí esperando tu criterio de poda.'
          : 'Linde crepuscular con ecos de agua y engranajes de relojería midiendo la presión del espejo.',
      revealsEvidenceIds: revealsByNode[nodo.id] || [],
      isTerminal: nodo.id === 'tablero-libre',
      body: [
        nodo.txt_base,
        ...(nodo.vis_voz?.miniyo_v2 ? [`Miniyo.v2 en el espejo: «${nodo.vis_voz.miniyo_v2}»`] : []),
      ],
      marianeNote:
        nodo.id === 'chat-poda'
          ? 'Mariane (un solo bando): exige criterio claro antes de confirmar; ninguna poda puede tocar tus recibos consolidados.'
          : 'Mariane (contraste): observa cuántas variables generables consume el flood antes de ceder terreno.',
      options: (nodo.ram_tab || []).map((ram) => ({
        id: ram.id,
        label: ram.lbl_tab,
        nextSceneId: ram.nod_dst,
        branch: branchByNode[ram.nod_dst] || 'risk_analysis',
        opCost: typeof ram.cst_opr === 'number' ? ram.cst_opr : 1,
        emitsReceipts: Array.isArray(ram.rec_emite) ? ram.rec_emite : undefined,
        returnToRoot: Boolean(ram.ret_raiz),
        resolvesProofOriginId: ram.id === 'cotejar-ecos' ? 'origin_flood_r31' : undefined,
        marianePositiveFeedback:
          ram.id === 'podar-sin-recibo'
            ? 'Poda confirmada sin tocar pruebas consolidadas ni el retorno a raíz.'
            : undefined,
        isRevisit: ram.nod_dst === 'espejo-saturado' || ram.id === 'rechazar-poda',
        completesTree: ram.id === 'podar-sin-recibo',
      })),
    })),
  };
}

export const PHASE2_TREE: StoryTreeSpec = {
  ...(treeElReciboData as unknown as Omit<StoryTreeSpec, 'initialClaims' | 'entryOptions'>),
  caseBadge: 'Caso 01 · Base Gentoo → Alpine',
  entryOptions: [
    { id: 'G41', label: 'Parte Gentoo (G41)', sceneId: 'scene_g41_gentoo_parte', evidenceId: 'G41' },
    { id: 'D41', label: 'Declaraciones Miniyos (D41)', sceneId: 'scene_d41_miniyos_bandeja', evidenceId: 'D41' },
  ],
  initialClaims: EL_RECIBO_INITIAL_CLAIMS,
};

export const FLOOD_TREE: StoryTreeSpec = buildFloodStoryTree();

export const BUILTIN_STORY_TREES: Record<string, StoryTreeSpec> = {
  [PHASE2_TREE.id]: PHASE2_TREE,
  [FLOOD_TREE.id]: FLOOD_TREE,
};

export const STATIC_IMAGES_MANIFEST = imagesManifestData as unknown as {
  schemaVersion: string;
  releaseTag?: string;
  updatedAt: string;
  policy: {
    noHotlinking: boolean;
    sdLocalService: string;
    sdModel: string;
    sdCadence: string;
    fallbackAlwaysAvailable: boolean;
  };
  items: StaticImageManifestItem[];
};

/**
 * Mapa recomendado del Brainstorm Excalibur:
 * Mariane = Gemma 3 12B (:17001), Miniyo.v2 = DeepSeek R1 7B (:17003), Puck = GPT-OSS 20B (:17005).
 * El selector en UI permite alternar libremente con cualquier ruta local (p. ej. Git 2.9.2).
 */
export const VERIFIED_EXCALIBUR_ROUTES: Record<
  Phase2Character,
  { provider: Phase2ProviderId; route: string; task: string; model: string }
> = {
  Mariane: {
    provider: 'local_gemma',
    route: 'http://127.0.10.1:17001/v1 (llama-gemma.service)',
    task: 'Continuidad narrativa, linterna de sigilo, contraste SBI y novela (un solo bando fijo)',
    model: 'gemma-3-12b-it-Q4_K_M.gguf',
  },
  'Miniyo.v2': {
    provider: 'local_deepseek',
    route: 'http://127.0.10.1:17003/v1 (llama-deepseek.service)',
    task: 'Zorro en el espejo (Fase 2), reacción mimética, poda por chat y presupuesto N²',
    model: 'DeepSeek-R1-Distill-Qwen-7B-Q4_K_M.gguf',
  },
  Puck: {
    provider: 'local_gpt_oss',
    route: 'http://127.0.10.1:17005/v1 (llama-gpt.service)',
    task: 'Narración Shakespeare & Arsène Lupin, transición finca → bosque e indicios visuales SD',
    model: 'gpt-oss-20b-MXFP4.gguf',
  },
};

export function getTreeById(treeId: string, extraTrees: Record<string, StoryTreeSpec> = {}): StoryTreeSpec {
  return extraTrees[treeId] || BUILTIN_STORY_TREES[treeId] || PHASE2_TREE;
}

export function getSceneById(
  sceneId: string,
  treeId: string = PHASE2_TREE.id,
  extraTrees: Record<string, StoryTreeSpec> = {},
): TreeSceneSpec {
  const tree = getTreeById(treeId, extraTrees);
  return tree.scenes.find((s) => s.id === sceneId) || tree.scenes[0];
}

export function getVisualForScene(
  scene: TreeSceneSpec,
  semaphore?: BoardSemaphore,
  extraImages: StaticImageManifestItem[] = [],
): StaticImageManifestItem {
  const catalog = [...extraImages, ...STATIC_IMAGES_MANIFEST.items];
  if (semaphore) {
    const bySemAndBranch = catalog.find((it) => it.semaphore === semaphore && it.branch === scene.branch);
    if (bySemAndBranch) return bySemAndBranch;
    const bySem = catalog.find((it) => it.semaphore === semaphore);
    if (bySem) return bySem;
  }
  return catalog.find((item) => item.id === scene.visualRef) || catalog[0];
}

/**
 * Valida y normaliza un árbol de relatos JSON para la Colección IA-less,
 * exigiendo siempre cobertura estructurada de las 4 ramas invariables: data, sys, monitor, risk_analysis.
 */
export function validateAndNormalizeStoryTree(rawJson: unknown): {
  ok: boolean;
  error?: string;
  tree?: StoryTreeSpec;
} {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    return { ok: false, error: 'El relato debe ser un objeto JSON válido.' };
  }
  const obj = rawJson as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : '';
  if (!id || !title) {
    return { ok: false, error: 'Faltan campos obligatorios "id" y "title" en el árbol de relato.' };
  }

  const branchesRaw = Array.isArray(obj.invariantBranches) ? obj.invariantBranches : [];
  const missingBranches = INVARIANT_BRANCHES.filter((b) => !branchesRaw.includes(b));
  if (missingBranches.length > 0) {
    return {
      ok: false,
      error: `El árbol debe declarar las 4 ramas invariables (faltan: ${missingBranches.join(', ')}).`,
    };
  }

  const scenes = Array.isArray(obj.scenes) ? (obj.scenes as TreeSceneSpec[]) : [];
  if (scenes.length === 0) {
    return { ok: false, error: 'El árbol necesita al menos 1 escena con texto canónico IA-less.' };
  }
  const evidences =
    obj.evidences && typeof obj.evidences === 'object' && !Array.isArray(obj.evidences)
      ? (obj.evidences as Record<string, TreeEvidenceSpec>)
      : {};

  // Ensure every branch has at least one claim (synthesize cleanly from evidences if omitted)
  const rawClaims = Array.isArray(obj.initialClaims) ? (obj.initialClaims as FalseClaimEntity[]) : [];
  const claims: FalseClaimEntity[] =
    rawClaims.length > 0
      ? rawClaims
      : INVARIANT_BRANCHES.map((branch, idx) => {
          const evForBranch = Object.values(evidences).find((e) => e.branch === branch) || Object.values(evidences)[0];
          return {
            id: `${id}_claim_${branch}_${idx + 1}`,
            branch,
            claimType: branch === 'risk_analysis' ? 'mimetic_echo' : 'false_fact',
            title: `Afirmación a contrastar (${BRANCH_META[branch].label})`,
            statement: `Miniyo.v2 sostiene una versión no verificada en la rama ${branch} del relato «${title}».`,
            originId: evForBranch?.originId || `origin_${id}_${branch}`,
            mimetic: branch === 'risk_analysis',
            depth: branch === 'risk_analysis' ? 1 : 0,
            libertiesRequired: branch === 'risk_analysis' ? ['audit_origin'] : [evForBranch?.id || 'G41'],
            appliedLiberties: [],
            discredited: false,
            cognitiveBias: 'Afirmación sin contraste independiente',
            rectificationHint: `Aplica la evidencia correspondiente de la rama ${branch} para desacreditarla.`,
          };
        });

  const claimBranches = new Set(claims.map((c) => c.branch));
  const missingClaimBranches = INVARIANT_BRANCHES.filter((b) => !claimBranches.has(b));
  if (missingClaimBranches.length > 0) {
    return {
      ok: false,
      error: `Cada árbol debe incluir al menos un falso hecho o eco por rama (faltan en: ${missingClaimBranches.join(', ')}).`,
    };
  }

  return {
    ok: true,
    tree: {
      schemaVersion: typeof obj.schemaVersion === 'string' ? obj.schemaVersion : 't42-story-tree-v2',
      id,
      title,
      subtitle: typeof obj.subtitle === 'string' ? obj.subtitle : 'Relato integrado · 4 ramas invariables (IA-less)',
      caseBadge: typeof obj.caseBadge === 'string' ? obj.caseBadge : undefined,
      dossierSeed: typeof obj.dossierSeed === 'string' ? obj.dossierSeed : undefined,
      opBudget: typeof obj.opBudget === 'number' ? obj.opBudget : undefined,
      journeyInitial: typeof obj.journeyInitial === 'number' ? obj.journeyInitial : undefined,
      minSolvableOpCost: typeof obj.minSolvableOpCost === 'number' ? obj.minSolvableOpCost : undefined,
      factGraph: obj.factGraph && typeof obj.factGraph === 'object' ? (obj.factGraph as CaseFactGraph) : undefined,
      virtualFiles:
        obj.virtualFiles && typeof obj.virtualFiles === 'object' && !Array.isArray(obj.virtualFiles)
          ? (obj.virtualFiles as Record<string, string>)
          : undefined,
      adaptiveSeed:
        obj.adaptiveSeed && typeof obj.adaptiveSeed === 'object' ? (obj.adaptiveSeed as AdaptiveWorldSeed) : undefined,
      despachoMeta:
        obj.despachoMeta && typeof obj.despachoMeta === 'object'
          ? (obj.despachoMeta as StoryTreeDespachoMeta)
          : undefined,
      invariantBranches: [...INVARIANT_BRANCHES],
      entryOptions: Array.isArray(obj.entryOptions) ? (obj.entryOptions as StoryTreeSpec['entryOptions']) : undefined,
      evidences,
      initialClaims: claims,
      scenes,
    },
  };
}

/**
 * Calcula el semáforo y el presupuesto de variables generables según la escala lógica N×N.
 * Usa exactamente los umbrales deterministas de src/story/goBoard.ts (<60% verde, 60-84% ámbar, >=85% rojo).
 */
export function computeGenerableBudget(
  state: Pick<Phase2SessionState, 'boardSize' | 'claims' | 'generatedVariablesCount' | 'prunedBranchIds'>,
  sceneStage?: 'gentoo' | 'alpine' | 'alawise',
): {
  semaphore: BoardSemaphore;
  saturationRatio: number;
  saturationPct: number;
  usedVariables: number;
  capacity: number;
  ceiling: number;
  echoesCount: number;
  maxEchoes: number;
  canGenerateNewVariables: boolean;
  reshuffleOnly: boolean;
  requiresPruningChat: boolean;
} {
  const profile = GO_BOARD_PROFILES[state.boardSize];
  const activeClaimsCount = state.claims.filter((c) => !c.discredited).length;
  const echoesCount = state.claims.filter((c) => c.mimetic && !c.discredited).length;
  const rawUsed = Math.max(
    activeClaimsCount,
    state.generatedVariablesCount - state.prunedBranchIds.length * 4,
  );
  const usedVariables = Math.min(profile.saturationCeiling, Math.max(1, rawUsed));
  const saturationRatio = Math.min(1, usedVariables / profile.saturationCeiling);
  const saturationPct = Math.round(saturationRatio * 100);

  let coreSem = computeSemaphore(saturationRatio);
  if (sceneStage === 'alawise' && coreSem === 'green') {
    coreSem = 'amber';
  }
  const semaphore: BoardSemaphore =
    coreSem === 'red' ? 'red_bosque' : coreSem === 'amber' ? 'amber_linde' : 'green_finca';

  return {
    semaphore,
    saturationRatio,
    saturationPct,
    usedVariables,
    capacity: profile.intersections,
    ceiling: profile.saturationCeiling,
    echoesCount,
    maxEchoes: profile.maxMimeticEchoes,
    canGenerateNewVariables: coreSem === 'green',
    reshuffleOnly: coreSem === 'amber',
    requiresPruningChat: coreSem === 'red',
  };
}

/** Counts unique independent proofs deduplicated strictly by originId */
export function getUniqueProofCount(state: Phase2SessionState): number {
  return new Set(state.resolvedProofOriginIds).size;
}

export function computeBranchProgress(state: Phase2SessionState, tree: StoryTreeSpec): BranchProgressSummary[] {
  return INVARIANT_BRANCHES.map((branch) => {
    const branchClaims = state.claims.filter((c) => c.branch === branch);
    const discreditedCount = branchClaims.filter((c) => c.discredited).length;
    const totalClaims = branchClaims.length;
    const seenEvidenceCount = state.seenEvidenceIds.filter((id) => tree.evidences[id]?.branch === branch).length;
    return {
      branch,
      discreditedCount,
      totalClaims,
      completed: totalClaims > 0 && discreditedCount >= totalClaims,
      seenEvidenceCount,
    };
  });
}

function nowShortTime(): string {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function createPhase2Session(options?: {
  treeId?: string;
  entryEvidenceId?: 'G41' | 'D41' | 'F31' | 'A31';
  boardSize?: GoBoardSize;
  playMode?: PlayMode;
  roomCode?: string;
  assignedBranch?: InvariantBranch;
  journeyNumber?: number;
  phase1Outcome?: Partial<Phase1OutcomeContract>;
  extraTrees?: Record<string, StoryTreeSpec>;
}): Phase2SessionState {
  const tree = getTreeById(options?.treeId || PHASE2_TREE.id, options?.extraTrees);
  const boardSize: GoBoardSize =
    options?.boardSize && GO_BOARD_PROFILES[options.boardSize] ? options.boardSize : 9;
  const playMode: PlayMode = options?.playMode === 'multiplayer_tab' ? 'multiplayer_tab' : 'solo_all_branches';
  const assignedBranch: InvariantBranch =
    options?.assignedBranch && INVARIANT_BRANCHES.includes(options.assignedBranch)
      ? options.assignedBranch
      : 'sys';
  const roomCode = (options?.roomCode || 'SALA-EIGO1').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24) || 'SALA-EIGO1';

  let entryEvidenceId: 'G41' | 'D41' | 'F31' | 'A31' = 'G41';
  let startSceneId = tree.scenes[0]?.id || 'scene_g41_gentoo_parte';

  if (tree.id === 'ntp-flood-embebido') {
    entryEvidenceId = options?.entryEvidenceId === 'A31' ? 'A31' : 'F31';
    startSceneId = entryEvidenceId === 'A31' ? 'ecos-visibles' : 'espejo-saturado';
  } else if (tree.id === PHASE2_TREE.id) {
    entryEvidenceId = options?.entryEvidenceId === 'D41' ? 'D41' : 'G41';
    startSceneId = entryEvidenceId === 'D41' ? 'scene_d41_miniyos_bandeja' : 'scene_g41_gentoo_parte';
  } else {
    startSceneId = tree.scenes[0]?.id || startSceneId;
  }

  const startScene = getSceneById(startSceneId, tree.id, options?.extraTrees);

  const inheritedSeen = Array.isArray(options?.phase1Outcome?.seenEvidenceIds)
    ? options!.phase1Outcome!.seenEvidenceIds.filter((id) => Boolean(tree.evidences[id]))
    : [];

  // Strict notebook isolation: reveal ONLY the entry evidence (never leak unseen receipts)
  const initialSeen = Array.from(
    new Set([...inheritedSeen, ...(tree.evidences[entryEvidenceId] ? [entryEvidenceId] : []), ...startScene.revealsEvidenceIds]),
  );

  const faults = Array.isArray(options?.phase1Outcome?.defenseFaults) ? options!.phase1Outcome!.defenseFaults : [];
  const outcome = options?.phase1Outcome?.outcome || 'completed';
  const perfectDefense = outcome !== 'incomplete_timeout' && faults.length === 0;

  const baseMetrics: Phase1TimingMetrics = {
    firstActionLatencyMs: options?.phase1Outcome?.metrics?.firstActionLatencyMs ?? null,
    idlePausesCount: options?.phase1Outcome?.metrics?.idlePausesCount ?? null,
    maxPauseMs: options?.phase1Outcome?.metrics?.maxPauseMs ?? null,
    decisionRhythm: options?.phase1Outcome?.metrics?.decisionRhythm ?? null,
    visitsByStep: options?.phase1Outcome?.metrics?.visitsByStep
      ? { ...options.phase1Outcome.metrics.visitsByStep }
      : {},
    revisitsSummary: Array.isArray(options?.phase1Outcome?.metrics?.revisitsSummary)
      ? [...options.phase1Outcome.metrics.revisitsSummary]
      : [],
  };

  // Flood starts with elevated saturation so the pruning chat is rapidly reachable
  const initialGeneratedVars =
    tree.id === 'ntp-flood-embebido'
      ? Math.round(GO_BOARD_PROFILES[boardSize].saturationCeiling * 0.86)
      : Math.max(4, Math.round(GO_BOARD_PROFILES[boardSize].saturationCeiling * 0.24));

  const clonedClaims: FalseClaimEntity[] = tree.initialClaims.map((c) => ({
    ...c,
    libertiesRequired: [...c.libertiesRequired],
    appliedLiberties: [...c.appliedLiberties],
  }));

  const isCustomTree = !BUILTIN_STORY_TREES[tree.id];
  const initialSubrootDir = tree.virtualFiles
    ? Object.keys(tree.virtualFiles)[0]?.split('/').slice(0, 3).join('/') || '/subroot'
    : '/subroot';

  const baseSession: Phase2SessionState = {
    schemaVersion: 't42-phase2-save-v1',
    releaseTag: EI_GO_RELEASE,
    treeId: tree.id,
    dossierSeed: tree.dossierSeed || tree.id,
    activeTreeSnapshot: isCustomTree ? tree : undefined,
    entryEvidenceId,
    currentSceneId: startScene.id,
    journeyNumber: options?.journeyNumber ?? tree.journeyInitial ?? 1,
    revision: 1,
    boardSize,
    playMode,
    roomCode,
    activeBranch: playMode === 'multiplayer_tab' ? assignedBranch : startScene.branch,
    assignedBranch,
    mirrorReshufflesRemaining: 3,
    maxMirrorReshuffles: 3,
    journeyReshuffleUsed: false,
    generatedVariablesCount: initialGeneratedVars,
    opBudgetRemaining: typeof tree.opBudget === 'number' ? tree.opBudget : null,
    opBudgetMax: typeof tree.opBudget === 'number' ? tree.opBudget : null,
    prunedBranchIds: [],
    phase1Outcome: {
      outcome,
      decisionProfile: options?.phase1Outcome?.decisionProfile || [
        tree.dossierSeed
          ? `Expediente original ${tree.dossierSeed} (Jornada ${tree.journeyInitial ?? 1})`
          : entryEvidenceId === 'D41'
            ? 'Entrada testimonial por Miniyos (D41)'
            : entryEvidenceId === 'F31'
              ? 'Entrada por aislamiento de flood (F31)'
              : 'Entrada técnica por Gentoo (G41)',
      ],
      contradictionsDetected: options?.phase1Outcome?.contradictionsDetected || [],
      seenEvidenceIds: initialSeen,
      defenseFaults: faults,
      perfectDefense,
      rapidDefense: options?.phase1Outcome?.rapidDefense ?? null,
      metrics: baseMetrics,
    },
    seenEvidenceIds: initialSeen,
    discoveredInSubrootIds: [],
    resolvedProofOriginIds: [],
    claims: clonedClaims,
    mimeticReactions: [
      {
        id: 'rx_init',
        timestamp: nowShortTime(),
        playerAction: tree.dossierSeed ? `Expediente original (${tree.dossierSeed})` : `Apertura de caso (${entryEvidenceId})`,
        branch: startScene.branch,
        reactionType: tree.id === 'ntp-flood-embebido' ? 'pruning_prompt' : 'steady_watch',
        miniyoLine:
          tree.id === 'ntp-flood-embebido'
            ? 'El espejo está saturado en rojo: puedo soltar ramas frías, pero solo con tu confirmación explícita.'
            : tree.factGraph
              ? `Miniyo.v2 controla ${initialSubrootDir} para el expediente ${tree.dossierSeed}: ${tree.factGraph.worldSetting.miniyoTactic}`
              : `Miniyo.v2 observa tu entrada por ${entryEvidenceId}. Cada jugada tuya tendrá respuesta en el espejo dentro del presupuesto ${boardSize}×${boardSize}.`,
        variablesDelta: 0,
      },
    ],
    decisionsLog: [],
    subrootCwd: initialSubrootDir,
    subrootAliasActive: true,
    subrootLog: tree.factGraph
      ? [
          {
            id: `init_${tree.id}`,
            type: 'clue',
            text: `Expediente original ${tree.dossierSeed} montado en ${initialSubrootDir} (${tree.factGraph.isolatedLabLabel}). Usa "ls", "alias", "unalias ls" o "cat <archivo>" para descubrir pruebas.`,
          },
        ]
      : [],
    marianeNovelNotes: [startScene.marianeNote],
    marianeFeed: [],
    marianeStealthLantern: false,
    lastNotice: null,
    completed: false,
    selectedRoutes: {
      Mariane: 'local_gemma',
      'Miniyo.v2': 'local_deepseek',
      Puck: 'local_gpt_oss',
    },
    lastRouteTelemetry: null,
  };

  return appendMarianeStepIntervention(
    baseSession,
    tree.dossierSeed ? `Apertura expediente ${tree.dossierSeed}` : `Apertura de partida (${entryEvidenceId})`,
    options?.extraTrees,
  );
}

/** Records active time for a step visit (never counts Ausencia pauses or asset waits). */
export function recordVisitActiveTime(
  state: Phase2SessionState,
  stepId: string,
  activeMs: number,
  action: string,
  isAbsent = false,
): Phase2SessionState {
  if (isAbsent || !Number.isFinite(activeMs) || activeMs <= 0) {
    return state;
  }
  const roundedMs = Math.round(activeMs);
  const prevMap = state.phase1Outcome.metrics.visitsByStep;
  const existing = prevMap[stepId] || { stepId, visits: [], totalActiveMs: 0 };
  const nextVisit: StepVisitEntry = {
    visitIndex: existing.visits.length + 1,
    activeMs: roundedMs,
    action,
  };
  const nextStep: StepTimingSummary = {
    stepId,
    visits: [...existing.visits, nextVisit],
    totalActiveMs: existing.totalActiveMs + roundedMs,
  };
  const nextRevisits =
    nextVisit.visitIndex > 1
      ? Array.from(
          new Set([
            ...state.phase1Outcome.metrics.revisitsSummary,
            `Revisó ${stepId} (${nextVisit.visitIndex} visitas)`,
          ]),
        )
      : state.phase1Outcome.metrics.revisitsSummary;

  return {
    ...state,
    phase1Outcome: {
      ...state.phase1Outcome,
      metrics: {
        ...state.phase1Outcome.metrics,
        firstActionLatencyMs: state.phase1Outcome.metrics.firstActionLatencyMs ?? roundedMs,
        visitsByStep: {
          ...prevMap,
          [stepId]: nextStep,
        },
        revisitsSummary: nextRevisits,
      },
    },
  };
}

/**
 * Reacción mimética determinista de Miniyo.v2 (alegoría de Go sin tablero literal):
 * cada interacción del jugador genera una contra-reacción acotada por el presupuesto N×N.
 */
export function applyMiniyoMimeticReaction(
  state: Phase2SessionState,
  playerAction: string,
  branch: InvariantBranch,
  stage?: 'gentoo' | 'alpine' | 'alawise',
): Phase2SessionState {
  const budget = computeGenerableBudget(state, stage);
  const nextClaims = [...state.claims];
  let variablesDelta = 0;
  let reactionType: MimeticReactionRecord['reactionType'] = 'steady_watch';
  let miniyoLine = 'Miniyo.v2 anota tu movimiento en el espejo sin alterar tus pruebas consolidadas.';

  if (budget.requiresPruningChat) {
    reactionType = 'pruning_prompt';
    miniyoLine =
      'Presión crítica (rojo): se congela la creación de variables nuevas. Abre el Chat de Poda para acordar qué ruido retirar.';
  } else if (budget.reshuffleOnly) {
    reactionType = 'mirror_reshuffle';
    variablesDelta = 2;
    miniyoLine =
      'Umbral ámbar: Miniyo.v2 deja de generar variables nuevas y espeja los argumentos que ya están sobre la mesa.';
  } else {
    // Green: can generate new variables or a depth-1 mimetic echo (respecting no self-replication)
    variablesDelta = Math.max(2, Math.round(budget.ceiling * 0.08));
    const rootClaim = nextClaims.find(
      (c) =>
        !c.mimetic &&
        c.depth === 0 &&
        c.branch === branch &&
        !nextClaims.some((other) => other.mimetic && other.originId === c.originId),
    );
    if (rootClaim && budget.echoesCount < budget.maxEchoes) {
      const echoId = `eco_${rootClaim.originId}_${nextClaims.length + 1}`;
      nextClaims.push({
        id: echoId,
        branch: 'risk_analysis',
        claimType: 'mimetic_echo',
        title: `Eco mimético · Reflejo de «${rootClaim.title.split('·')[1]?.trim() || rootClaim.id}»`,
        statement: `Respuesta en espejo de Miniyo.v2 ante «${playerAction}»: duplica el mismo origen (${rootClaim.originId}) con distinta redacción para tentarte a contar dos pruebas.`,
        originId: rootClaim.originId,
        mimetic: true,
        depth: 1,
        libertiesRequired: ['audit_origin'],
        appliedLiberties: [],
        discredited: false,
        cognitiveBias: 'Eco mimético de profundidad 1 (comparte originId; no es segunda prueba)',
        rectificationHint: 'Pulsa «Cotejar origen (originId)» para desacreditar el eco sin duplicar el conteo.',
      });
      reactionType = 'mirror_echo';
      miniyoLine = `Reacción mimética en espejo: Miniyo.v2 proyectó un eco de profundidad 1 ligado a ${rootClaim.originId} (consume cupo ${budget.echoesCount + 1}/${budget.maxEchoes}).`;
    } else {
      reactionType = 'counter_hallucination';
      miniyoLine = `Miniyo.v2 ajusta la presión en ${BRANCH_META[branch].label} (+${variablesDelta} variables del cupo ${state.boardSize}×${state.boardSize}).`;
    }
  }

  const reaction: MimeticReactionRecord = {
    id: `rx_${Date.now()}_${state.mimeticReactions.length + 1}`,
    timestamp: nowShortTime(),
    playerAction,
    branch,
    reactionType,
    miniyoLine,
    variablesDelta,
  };

  return {
    ...state,
    generatedVariablesCount: Math.min(budget.ceiling, state.generatedVariablesCount + variablesDelta),
    claims: nextClaims,
    mimeticReactions: [reaction, ...state.mimeticReactions].slice(0, 12),
  };
}

/**
 * Motor reactivo paso a paso de Mariane (un solo bando fijo · cero fugas de evidencias no vistas).
 * Lógica cooperativa del juego: el jugador o equipo no resuelve el cerco en solitario,
 * sino que aporta pistas, folios y decisiones para ayudar a Mariane a cercar los falsos hechos
 * y contrarrestar las reacciones miméticas de Miniyo.v2. Cada movimiento genera un prompt vivo de Mariane.
 */
export function buildMarianeStepIntervention(
  state: Phase2SessionState,
  stepTrigger: string,
  extraTrees: Record<string, StoryTreeSpec> = {},
  contextHint?: {
    justDiscreditedClaim?: FalseClaimEntity;
    justFailedEvidenceId?: string;
    justFailedClaim?: FalseClaimEntity;
    justAuditedEcho?: FalseClaimEntity;
    justPrunedCount?: number;
    justTriggeredFault?: boolean;
  },
): MarianeStepIntervention {
  const tree = getTreeById(state.treeId, extraTrees);
  const scene = getSceneById(state.currentSceneId, state.treeId, extraTrees);
  const budget = computeGenerableBudget(state, scene.stage);
  const branchProgress = computeBranchProgress(state, tree);
  const completedCount = branchProgress.filter((b) => b.completed).length;
  const latestMiniyo = state.mimeticReactions[0];
  const promptBranchCode = BRANCH_META[state.activeBranch]?.shortCode || 'CERCO';
  const promptHandle = `mariane@cerco:${promptBranchCode}$`;

  const scopedClaims =
    state.playMode === 'multiplayer_tab'
      ? state.claims.filter((c) => c.branch === state.assignedBranch)
      : state.claims;
  const openClaims = scopedClaims.filter((c) => !c.discredited);

  // Find any open claim that Mariane can ALREADY surround with an evidence already seen in the notebook
  let readyPair: { claim: FalseClaimEntity; evidenceId: string; code: string } | null = null;
  for (const cl of openClaims) {
    for (const evId of state.seenEvidenceIds) {
      if (cl.appliedLiberties.includes(evId)) continue;
      const ev = tree.evidences[evId];
      if (!ev) continue;
      const matches =
        cl.libertiesRequired.includes(evId) ||
        (ev.originId === cl.originId && !cl.libertiesRequired.includes('audit_origin'));
      if (matches) {
        readyPair = { claim: cl, evidenceId: evId, code: ev.code };
        break;
      }
    }
    if (readyPair) break;
  }

  const openMimeticEcho = openClaims.find(
    (c) => c.mimetic && c.libertiesRequired.includes('audit_origin') && !c.appliedLiberties.includes('audit_origin'),
  );
  const unrectifiedFault = [...state.phase1Outcome.defenseFaults].reverse().find((f) => !f.rectified);
  const nonRevisitOption = scene.options.find((o) => !o.isRevisit && !o.triggersFault) || scene.options[0];
  const openOtherBranch =
    state.playMode === 'solo_all_branches'
      ? branchProgress.find((bp) => !bp.completed && bp.branch !== state.activeBranch)
      : undefined;

  const suggestedActions: MarianeSuggestedAction[] = [];
  const pushAction = (action: MarianeSuggestedAction) => {
    if (suggestedActions.length < 3 && !suggestedActions.some((a) => a.id === action.id)) {
      suggestedActions.push(action);
    }
  };

  let kind: MarianeInterventionKind = 'suggestion';
  let headline = 'Mariane espera tu siguiente indicación';
  let message = scene.marianeNote;
  let promptQuestion = '¿Qué folio del cuaderno me acercas o qué sala revisamos ahora?';
  let warning: string | undefined;

  if (budget.semaphore === 'amber_linde') {
    warning = `Aviso ámbar (${budget.saturationPct}%): Miniyo.v2 ya espeja nuestros argumentos actuales en lugar de abrir variables nuevas.`;
  } else if (budget.semaphore === 'red_bosque') {
    warning = `Alerta roja (${budget.saturationPct}%): saturación crítica en ${state.boardSize}×${state.boardSize}. Ayúdame a pactar una poda antes de perder visibilidad.`;
  }

  // Priority 1: All 4 branches completed!
  if (completedCount === 4) {
    kind = 'praise';
    headline = 'Con vuestra ayuda cerré las 4 ramas invariantes';
    message = `Gracias por sostenerme el cuaderno: acabo de desacreditar el último falso hecho de «${tree.title}» y dejar a Miniyo.v2 sin escapatoria. Podemos revisar juntos la crónica en Novela o exportar el expediente Ei-go-1.`;
    promptQuestion = '¿Quieres que te redacte el balance final de cómo cerramos las 4 ramas juntos?';
    pushAction({
      id: 'act_ask_summary',
      label: 'Pedir balance final a Mariane',
      actionType: 'ask_mariane',
      payload: 'Resume en 2 frases cómo logramos cerrar juntas las 4 ramas invariantes con las pruebas que te pasé.',
    });
  }
  // Priority 2: Red saturation alert -> Pruning chat
  else if (budget.requiresPruningChat) {
    kind = 'alert';
    headline = 'Necesito tu autorización: el espejo llegó a saturación roja';
    message = `Miniyo.v2 acaba de llenar el ${budget.saturationPct}% del presupuesto ${state.boardSize}×${state.boardSize} y me bloquea el cotejo. No puedo podar sin tu visto bueno: ayúdame a retirar ecos o ramas frías mientras protejo nuestros recibos consolidados y el retorno a la raíz.`;
    promptQuestion = openMimeticEcho
      ? `¿Me autorizas a abrir la poda ahora o prefieres que coteje primero el originId (${openMimeticEcho.originId})?`
      : '¿Me abres el Chat de Poda para despejar el ruido y seguir cercando?';
    pushAction({
      id: 'act_open_prune',
      label: 'Autorizar poda con Mariane',
      actionType: 'open_prune_chat',
    });
    if (openMimeticEcho) {
      pushAction({
        id: `act_audit_${openMimeticEcho.id}`,
        label: `Pedir a Mariane cotejar (${openMimeticEcho.originId})`,
        actionType: 'audit_echo',
        payload: openMimeticEcho.id,
      });
    }
  }
  // Priority 3: Immediate rectification after a mismatch or defense fault
  else if (contextHint?.justFailedClaim || contextHint?.justTriggeredFault || unrectifiedFault) {
    kind = 'rectification';
    headline = 'Freno a tiempo: probemos otro folio conmigo';
    if (contextHint?.justFailedClaim && contextHint.justFailedEvidenceId) {
      message = `Intenté aplicar ${contextHint.justFailedEvidenceId} sobre «${contextHint.justFailedClaim.title}», pero no cierra su libertad pendiente. ${contextHint.justFailedClaim.rectificationHint} Tranquilo: retroceder para contrastar conmigo nunca penaliza nuestra defensa.`;
    } else if (unrectifiedFault) {
      message = `Noté una fractura en nuestro cuaderno (${unrectifiedFault.detail}). Quédate conmigo en el contraste despacio antes de dar por buena otra afirmación; revisar pasos previos mantiene intacta nuestra defensa.`;
    }
    promptQuestion = readyPair
      ? `Tengo ${readyPair.code} a mano en el cuaderno: ¿quieres que lo use ahora en ${BRANCH_META[readyPair.claim.branch].label} o revisamos antes con mi Linterna de Sigilo?`
      : '¿Qué otro folio del cuaderno me pasas para rectificar, o enciendo mi Linterna de Sigilo?';
    if (readyPair) {
      pushAction({
        id: `act_apply_${readyPair.claim.id}_${readyPair.evidenceId}`,
        label: `Pasar ${readyPair.code} a Mariane (${BRANCH_META[readyPair.claim.branch].shortCode})`,
        actionType: 'apply_evidence',
        payload: `${readyPair.claim.id}::${readyPair.evidenceId}`,
      });
    }
    if (!state.marianeStealthLantern) {
      pushAction({
        id: 'act_lantern_on',
        label: 'Encender Linterna de Sigilo (coste 0)',
        actionType: 'toggle_lantern',
      });
    }
  }
  // Priority 4: Just audited a mimetic echo, discredited a claim, or pruned -> cooperative praise + prompt
  else if (contextHint?.justAuditedEcho || contextHint?.justDiscreditedClaim || (contextHint?.justPrunedCount ?? 0) > 0) {
    kind = 'praise';
    if (contextHint?.justAuditedEcho) {
      headline = 'Gracias por avisarme: desmonté el eco sin doble conteo';
      message = `Con tu señal cotejé ${contextHint.justAuditedEcho.originId} y neutralicé el eco mimético de Miniyo.v2 como una sola fuente. ${
        readyPair
          ? `Ahora ya puedo aplicar ${readyPair.code} sobre «${readyPair.claim.title}» si me das luz verde.`
          : openClaims.length > 0
            ? `Todavía nos quedan ${openClaims.length} afirmación(es) abierta(s) por cercar.`
            : 'Esta rama quedó despejada; pasemos a las ramas que aún resisten.'
      }`;
      promptQuestion = readyPair
        ? `¿Me pasas ${readyPair.code} para cercar ${BRANCH_META[readyPair.claim.branch].label}, o prefieres que exploremos otra pista?`
        : openOtherBranch
          ? `¿Cambiamos conmigo a la rama ${BRANCH_META[openOtherBranch.branch].label} para seguir el cerco?`
          : '¿Cuál quieres que sea mi siguiente cotejo en el cerco?';
    } else if (contextHint?.justDiscreditedClaim) {
      const doneBranch = branchProgress.find((b) => b.branch === contextHint.justDiscreditedClaim!.branch)?.completed;
      headline = doneBranch
        ? `Rama ${BRANCH_META[contextHint.justDiscreditedClaim.branch].label} cerrada con tu ayuda`
        : 'Afirmación cercada: la dejé en 0 libertades';
      message = `Con la prueba que me acercaste acabo de dejar «${contextHint.justDiscreditedClaim.title}» sin libertades, aunque Miniyo.v2 acaba de reaccionar en el espejo. ${
        openMimeticEcho
          ? `Ojo: Miniyo.v2 proyectó un eco mimético en Análisis de Riesgo (${openMimeticEcho.originId}); ayúdame a cotejarlo antes de seguir.`
          : readyPair
            ? `Veo que ya tenemos ${readyPair.code} en el cuaderno para que yo rodee la siguiente afirmación en ${BRANCH_META[readyPair.claim.branch].label}.`
            : nonRevisitOption
              ? `Necesito que reunamos más folios en la escena para cerrar las ramas restantes (${completedCount}/4 completas).`
              : `Llevamos ${completedCount}/4 ramas cerradas juntos.`
      }`;
      promptQuestion = openMimeticEcho
        ? `Miniyo.v2 ha respondido con un eco (${openMimeticEcho.originId}): ¿me indicas que coteje su origen ahora?`
        : readyPair
          ? `¿Me acercas ${readyPair.code} para atacar la afirmación abierta en ${BRANCH_META[readyPair.claim.branch].label}?`
          : openOtherBranch
            ? `¿Saltamos conmigo a ${BRANCH_META[openOtherBranch.branch].label} o buscamos más folios en la escena?`
            : '¿Qué movimiento me indicas ahora para responder a Miniyo.v2?';
    } else {
      headline = 'Poda ejecutada contigo: recuperé visibilidad';
      message = `Gracias a tu confirmación, Miniyo.v2 retiró ${contextHint?.justPrunedCount} rama(s) de ruido y mantuve blindados todos nuestros recibos consolidados. Ya puedo volver a cercar sin saturación.`;
      promptQuestion = readyPair
        ? `Aprovechemos el respiro: ¿me pasas ${readyPair.code} para cerrar ${BRANCH_META[readyPair.claim.branch].label}?`
        : 'Ya vuelve a haber aire en el tablero: ¿qué afirmación o escena atacamos ahora conmigo?';
    }
    if (readyPair) {
      pushAction({
        id: `act_apply_${readyPair.claim.id}_${readyPair.evidenceId}`,
        label: `Pasar ${readyPair.code} a Mariane (${BRANCH_META[readyPair.claim.branch].shortCode})`,
        actionType: 'apply_evidence',
        payload: `${readyPair.claim.id}::${readyPair.evidenceId}`,
      });
    }
    if (openMimeticEcho) {
      pushAction({
        id: `act_audit_${openMimeticEcho.id}`,
        label: `Pedir a Mariane cotejar (${openMimeticEcho.originId})`,
        actionType: 'audit_echo',
        payload: openMimeticEcho.id,
      });
    }
    if (openOtherBranch && suggestedActions.length < 2) {
      pushAction({
        id: `act_branch_${openOtherBranch.branch}`,
        label: `Llevar a Mariane a ${BRANCH_META[openOtherBranch.branch].label}`,
        actionType: 'switch_branch',
        payload: openOtherBranch.branch,
      });
    }
  }
  // Priority 5: Active mimetic echo warning!
  else if (openMimeticEcho && latestMiniyo?.reactionType === 'mirror_echo') {
    kind = 'warning';
    headline = 'Atención: Miniyo.v2 acaba de soltarme un eco mimético';
    message = `Mira la última réplica del espejo: ha duplicado el sello ${openMimeticEcho.originId} con otro disfraz para inducirme a contarlo como segunda prueba. Ayúdame a cotejar su originId antes de que gane terreno.`;
    promptQuestion = `¿Me das paso para cotejar ${openMimeticEcho.originId} ahora o prefieres encender primero mi Linterna de Sigilo?`;
    pushAction({
      id: `act_audit_${openMimeticEcho.id}`,
      label: `Pedir a Mariane cotejar (${openMimeticEcho.originId})`,
      actionType: 'audit_echo',
      payload: openMimeticEcho.id,
    });
    if (!state.marianeStealthLantern) {
      pushAction({
        id: 'act_lantern_on',
        label: 'Encender Linterna de Sigilo (coste 0)',
        actionType: 'toggle_lantern',
      });
    }
  }
  // Priority 6: Player already holds a seen evidence that Mariane can immediately apply!
  else if (readyPair) {
    kind = 'suggestion';
    headline = `Puedo cercar ${BRANCH_META[readyPair.claim.branch].label} si me pasas ${readyPair.code}`;
    message = `${scene.marianeNote} Ya tenemos ${readyPair.code} en nuestro cuaderno: si me lo pasas ahora puedo rodear la afirmación abierta en ${BRANCH_META[readyPair.claim.branch].label} antes de que Miniyo.v2 eleve la presión.`;
    promptQuestion = `¿Me pasas ${readyPair.code} para cercar «${readyPair.claim.title.slice(0, 48)}${readyPair.claim.title.length > 48 ? '…' : ''}» o prefieres que miremos otra pista?`;
    pushAction({
      id: `act_apply_${readyPair.claim.id}_${readyPair.evidenceId}`,
      label: `Pasar ${readyPair.code} a Mariane (${BRANCH_META[readyPair.claim.branch].shortCode})`,
      actionType: 'apply_evidence',
      payload: `${readyPair.claim.id}::${readyPair.evidenceId}`,
    });
    if (openMimeticEcho) {
      pushAction({
        id: `act_audit_${openMimeticEcho.id}`,
        label: `Pedir a Mariane cotejar (${openMimeticEcho.originId})`,
        actionType: 'audit_echo',
        payload: openMimeticEcho.id,
      });
    } else if (nonRevisitOption) {
      pushAction({
        id: `act_opt_${nonRevisitOption.id}`,
        label: `Indicar paso a Mariane: ${nonRevisitOption.label.slice(0, 34)}${nonRevisitOption.label.length > 34 ? '…' : ''}`,
        actionType: 'choose_option',
        payload: nonRevisitOption.id,
      });
    }
  }
  // Priority 7: Need to explore scenes or audit echo to gather more evidence (never spoil unseen evidence!)
  else {
    kind = openMimeticEcho ? 'warning' : 'suggestion';
    headline = openMimeticEcho
      ? 'Tengo un eco mimético esperando que me indiques el cotejo'
      : `Necesito nuevos folios en ${BRANCH_META[scene.branch].label}`;
    message = openMimeticEcho
      ? `${scene.marianeNote} Mientras buscamos más folios en las escenas, puedo desacreditar ya el eco de ${openMimeticEcho.originId} si me lo señalas.`
      : `${scene.marianeNote} Con lo que llevo en el cuaderno aún no puedo cerrar las ramas pendientes (${completedCount}/4); acompáñame a explorar la escena o enciende mi Linterna de Sigilo (coste 0).`;
    promptQuestion = openMimeticEcho
      ? `¿Desmonto ahora el eco (${openMimeticEcho.originId}) o seguimos explorando la escena juntos?`
      : nonRevisitOption
        ? `¿Me indicas avanzar hacia «${nonRevisitOption.label.slice(0, 46)}${nonRevisitOption.label.length > 46 ? '…' : ''}» o tienes otra hipótesis para mí?`
        : '¿Qué pista o dirección me sugieres comprobar ahora?';
    if (openMimeticEcho) {
      pushAction({
        id: `act_audit_${openMimeticEcho.id}`,
        label: `Pedir a Mariane cotejar (${openMimeticEcho.originId})`,
        actionType: 'audit_echo',
        payload: openMimeticEcho.id,
      });
    }
    if (nonRevisitOption) {
      pushAction({
        id: `act_opt_${nonRevisitOption.id}`,
        label: `Indicar paso a Mariane: ${nonRevisitOption.label.slice(0, 34)}${nonRevisitOption.label.length > 34 ? '…' : ''}`,
        actionType: 'choose_option',
        payload: nonRevisitOption.id,
      });
    }
    if (!state.marianeStealthLantern) {
      pushAction({
        id: 'act_lantern_on',
        label: 'Encender Linterna de Sigilo (coste 0)',
        actionType: 'toggle_lantern',
      });
    }
  }

  return {
    id: `mar_${Date.now()}_${state.marianeFeed.length + 1}`,
    timestamp: nowShortTime(),
    stepTrigger,
    kind,
    headline,
    message,
    promptQuestion,
    promptHandle,
    miniyoCounterSummary: latestMiniyo?.miniyoLine,
    warning,
    suggestedActions,
    source: 'guion_local',
  };
}

export function appendMarianeStepIntervention(
  state: Phase2SessionState,
  stepTrigger: string,
  extraTrees: Record<string, StoryTreeSpec> = {},
  contextHint?: Parameters<typeof buildMarianeStepIntervention>[3],
): Phase2SessionState {
  const intervention = buildMarianeStepIntervention(state, stepTrigger, extraTrees, contextHint);
  return {
    ...state,
    marianeFeed: [intervention, ...state.marianeFeed].slice(0, 12),
  };
}

/**
 * Rodea un falso hecho o alucinación con una evidencia vista del cuaderno.
 * Cuando las libertades pendientes llegan a 0, el falso hecho queda DESACREDITADO en código.
 */
export function applyEvidenceToClaim(
  state: Phase2SessionState,
  claimId: string,
  evidenceId: string,
  activeMs = 0,
  isAbsent = false,
  extraTrees: Record<string, StoryTreeSpec> = {},
): Phase2SessionState {
  const tree = getTreeById(state.treeId, extraTrees);
  const claim = state.claims.find((c) => c.id === claimId);
  if (!claim || claim.discredited) return state;

  let next =
    activeMs > 0
      ? recordVisitActiveTime(state, `cerco_${claim.branch}`, activeMs, `Rodear ${claim.id} con ${evidenceId}`, isAbsent)
      : state;

  const hasSeen = next.seenEvidenceIds.includes(evidenceId);
  if (!hasSeen) {
    return {
      ...next,
      lastNotice: `No puedes aplicar ${evidenceId} porque todavía no consta en tu cuaderno de evidencias vistas.`,
    };
  }

  const ev = tree.evidences[evidenceId];
  // Strict Rule #4: A mimetic echo evidence can NEVER substitute for an unseen real receipt!
  const isMimeticSubstituteAttempt = Boolean(ev?.mimetic) && !claim.libertiesRequired.includes(evidenceId);
  const matchesLiberty =
    !isMimeticSubstituteAttempt &&
    (claim.libertiesRequired.includes(evidenceId) ||
      (ev && !ev.mimetic && ev.originId === claim.originId && !claim.libertiesRequired.includes('audit_origin')));

  if (!matchesLiberty) {
    if (isMimeticSubstituteAttempt) {
      const echoWarnState: Phase2SessionState = {
        ...next,
        lastNotice: `${ev?.code || evidenceId} es un eco mimético, no el recibo real: rastrear o aplicar un eco no equivale a verificar el recibo original.`,
      };
      return appendMarianeStepIntervention(echoWarnState, `Intento de eco ${evidenceId}`, extraTrees);
    }
    const nextFaults: DefenseFault[] = [
      ...next.phase1Outcome.defenseFaults,
      {
        id: `fault_${next.phase1Outcome.defenseFaults.length + 1}`,
        code: 'notebook_contradiction',
        stepId: `cerco_${claim.id}`,
        detail: `Intentó refutar «${claim.title}» con ${evidenceId}, que no cubre su libertad pendiente.`,
        rectified: false,
      },
    ];
    const failedState: Phase2SessionState = {
      ...next,
      lastNotice: `Contraste insuficiente: ${evidenceId} no cierra esta libertad. ${claim.rectificationHint}`,
      marianeNovelNotes: [
        ...next.marianeNovelNotes,
        `Mariane (SBI): al cruzar ${evidenceId} contra ${claim.branch}, quedó abierta la libertad principal; revisa tu cuaderno y rectifica sin prisa.`,
      ].slice(-12),
      phase1Outcome: {
        ...next.phase1Outcome,
        defenseFaults: nextFaults,
        perfectDefense: false,
      },
    };
    return appendMarianeStepIntervention(failedState, `Contraste con ${evidenceId}`, extraTrees, {
      justFailedEvidenceId: evidenceId,
      justFailedClaim: claim,
      justTriggeredFault: true,
    });
  }

  const targetKey = claim.libertiesRequired.includes(evidenceId)
    ? evidenceId
    : claim.libertiesRequired.find((req) => !claim.appliedLiberties.includes(req)) || evidenceId;

  const nextApplied = Array.from(new Set([...claim.appliedLiberties, targetKey]));
  const remaining = claim.libertiesRequired.filter((req) => !nextApplied.includes(req));
  const nowDiscredited = remaining.length === 0;

  const nextClaims = next.claims.map((c) =>
    c.id === claim.id
      ? {
          ...c,
          appliedLiberties: nextApplied,
          discredited: nowDiscredited,
        }
      : c,
  );

  // Strict Rule #4: Only credit resolvedProofOriginIds when a REAL (non-mimetic) receipt is verified & applied!
  const hasRealReceiptVerified =
    Boolean(ev && !ev.mimetic) ||
    next.seenEvidenceIds.some((seenId) => {
      const seenEv = tree.evidences[seenId];
      return Boolean(seenEv && !seenEv.mimetic && seenEv.originId === claim.originId && nextApplied.includes(seenId));
    });

  const nextResolvedOrigins =
    nowDiscredited && hasRealReceiptVerified
      ? Array.from(new Set([...next.resolvedProofOriginIds, claim.originId]))
      : next.resolvedProofOriginIds;

  // Rectify any prior unrectified fault on this claim once discredited cleanly
  const nextFaults = nowDiscredited
    ? next.phase1Outcome.defenseFaults.map((f) => (f.stepId === `cerco_${claim.id}` ? { ...f, rectified: true } : f))
    : next.phase1Outcome.defenseFaults;

  const allBranchesDone = INVARIANT_BRANCHES.every((b) => {
    const list = nextClaims.filter((c) => c.branch === b);
    return list.length > 0 && list.every((c) => c.discredited);
  });

  const feedback = nowDiscredited
    ? `Mariane cerró ${BRANCH_META[claim.branch].label} con tu ayuda: «${claim.title}» quedó en 0 libertades gracias a ${ev?.code || evidenceId}.`
    : `Mariane cerró una libertad en «${claim.title}» con ${ev?.code || evidenceId}. Restan ${remaining.length} punto(s) sin refutar.`;

  next = {
    ...next,
    claims: nextClaims,
    resolvedProofOriginIds: nextResolvedOrigins,
    completed: next.completed || allBranchesDone,
    lastNotice: feedback,
    marianeNovelNotes: [
      ...next.marianeNovelNotes,
      nowDiscredited
        ? `Mariane (SBI): con ${ev?.code || evidenceId} que me acercaste, dejé sin libertades la afirmación de ${BRANCH_META[claim.branch].label}.`
        : feedback,
    ].slice(-12),
    phase1Outcome: {
      ...next.phase1Outcome,
      defenseFaults: nextFaults,
      perfectDefense: next.phase1Outcome.outcome !== 'incomplete_timeout' && nextFaults.length === 0,
    },
  };

  const scene = getSceneById(next.currentSceneId, next.treeId, extraTrees);
  const afterMiniyo = applyMiniyoMimeticReaction(next, `Ayudar a Mariane en ${claim.branch} con ${ev?.code || evidenceId}`, claim.branch, scene.stage);
  return appendMarianeStepIntervention(
    afterMiniyo,
    `Pasaste ${ev?.code || evidenceId} a Mariane (${BRANCH_META[claim.branch].label})`,
    extraTrees,
    nowDiscredited ? { justDiscreditedClaim: claim } : undefined,
  );
}

/**
 * Coteja el originId de un eco mimético (profundidad 1).
 * REGLA ESTRICTA: Rastrear el origen de un eco NO equivale a verificar el recibo real
 * y NUNCA otorga crédito de un recibo que el jugador aún no ha visto ni aplicado.
 */
export function auditMimeticEchoOrigin(
  state: Phase2SessionState,
  claimId: string,
  activeMs = 0,
  isAbsent = false,
  extraTrees: Record<string, StoryTreeSpec> = {},
): Phase2SessionState {
  const tree = getTreeById(state.treeId, extraTrees);
  const claim = state.claims.find((c) => c.id === claimId);
  if (!claim || claim.discredited) return state;

  let next =
    activeMs > 0
      ? recordVisitActiveTime(state, 'scene_cotejo_ecos', activeMs, `Cotejar origen ${claim.originId}`, isAbsent)
      : state;

  const nextApplied = Array.from(new Set([...claim.appliedLiberties, 'audit_origin']));
  const remaining = claim.libertiesRequired.filter((req) => !nextApplied.includes(req));
  const nowDiscredited = remaining.length === 0;

  // Check whether the real non-mimetic receipt for this originId has ACTUALLY been seen in the notebook
  const hasSeenRealReceiptForOrigin = next.seenEvidenceIds.some((seenId) => {
    const ev = tree.evidences[seenId];
    return Boolean(ev && !ev.mimetic && ev.originId === claim.originId);
  });

  const nextClaims = next.claims.map((c) =>
    c.id === claim.id ? { ...c, appliedLiberties: nextApplied, discredited: nowDiscredited } : c,
  );

  // CRITICAL INVARIANT: Tracing an echo NEVER grants proof credit for an unseen receipt!
  const nextResolvedOrigins =
    nowDiscredited && hasSeenRealReceiptForOrigin
      ? Array.from(new Set([...next.resolvedProofOriginIds, claim.originId]))
      : next.resolvedProofOriginIds;

  const allBranchesDone = INVARIANT_BRANCHES.every((b) => {
    const list = nextClaims.filter((c) => c.branch === b);
    return list.length > 0 && list.every((c) => c.discredited);
  });

  const sbiLine = nowDiscredited
    ? 'El eco te hizo volver, pero no te hizo contar dos veces.'
    : `Origen del eco rastreado (${claim.originId}): todavía falta verificar el recibo real en tu cuaderno.`;

  const noticeText = nowDiscredited
    ? `Eco desacreditado (${claim.originId}): dos apariciones con el mismo origen cuentan como UNA sola prueba.`
    : `Origen del eco rastreado (${claim.originId}), pero rastrear un eco no equivale a verificar el recibo: descubre y aplica la prueba original para cerrar las ${remaining.length} libertad(es) pendiente(s).`;

  next = {
    ...next,
    claims: nextClaims,
    resolvedProofOriginIds: nextResolvedOrigins,
    completed: next.completed || allBranchesDone,
    lastNotice: noticeText,
    marianeNovelNotes: Array.from(new Set([...next.marianeNovelNotes, sbiLine])).slice(-12),
  };

  const scene = getSceneById(next.currentSceneId, next.treeId, extraTrees);
  const afterMiniyo = applyMiniyoMimeticReaction(next, `Cotejo de origen ${claim.originId}`, claim.branch, scene.stage);
  return appendMarianeStepIntervention(afterMiniyo, `Cotejo de origen (${claim.originId})`, extraTrees, {
    justAuditedEcho: claim,
  });
}

/**
 * Chat interactivo de poda con Miniyo.v2: exige confirmación explícita y blinda
 * recibos consolidados y retorno a la raíz usando src/story/goBoard.ts.
 */
export function previewPruneWithMiniyo(
  state: Phase2SessionState,
  criterion: 'without_receipt' | 'mimetic_echoes',
): { proposed: PrunableBranchCandidate[]; protectedNodes: PrunableBranchCandidate[] } {
  const candidates: PrunableBranchCandidate[] = state.claims
    .filter((c) => !c.discredited)
    .map((c) => ({
      id: c.id,
      label: c.title,
      hasConsolidatedReceipt: Boolean(c.hasConsolidatedReceipt || state.resolvedProofOriginIds.includes(c.originId)),
      isReturnToRoot: Boolean(c.isReturnToRoot),
      isMimeticEcho: c.mimetic,
    }));
  return selectPrunableCandidates(candidates, criterion);
}

export function executePruneWithMiniyo(
  state: Phase2SessionState,
  criterion: 'without_receipt' | 'mimetic_echoes',
  confirmed: boolean,
): Phase2SessionState {
  if (!confirmed) {
    return {
      ...state,
      lastNotice: 'Miniyo.v2 espera tu confirmación explícita antes de podar cualquier rama fría.',
    };
  }
  const { proposed, protectedNodes } = previewPruneWithMiniyo(state, criterion);
  const prunedIds = proposed.map((p) => p.id);
  const nextClaims = state.claims.map((c) => {
    if (prunedIds.includes(c.id)) {
      return { ...c, discredited: true, appliedLiberties: Array.from(new Set([...c.appliedLiberties, 'prune_confirm'])) };
    }
    if (c.libertiesRequired.includes('prune_confirm')) {
      const nextApplied = Array.from(new Set([...c.appliedLiberties, 'prune_confirm']));
      const remaining = c.libertiesRequired.filter((req) => !nextApplied.includes(req));
      return { ...c, appliedLiberties: nextApplied, discredited: remaining.length === 0 };
    }
    return c;
  });

  const nextPruned = Array.from(new Set([...state.prunedBranchIds, ...prunedIds, `poda_${state.revision}`]));
  const profile = GO_BOARD_PROFILES[state.boardSize];
  const loweredVars = Math.max(
    Math.round(profile.saturationCeiling * 0.58),
    state.generatedVariablesCount - Math.max(8, prunedIds.length * 6),
  );

  const allBranchesDone = INVARIANT_BRANCHES.every((b) => {
    const list = nextClaims.filter((c) => c.branch === b);
    return list.length > 0 && list.every((c) => c.discredited);
  });

  const notice = `Poda confirmada con Miniyo.v2: ${prunedIds.length} rama(s) de ruido liberada(s); ${protectedNodes.length} nodo(s) con recibo o retorno a raíz blindados intactos.`;
  const prunedState: Phase2SessionState = {
    ...state,
    revision: state.revision + 1,
    generatedVariablesCount: loweredVars,
    prunedBranchIds: nextPruned,
    claims: nextClaims,
    completed: state.completed || allBranchesDone,
    seenEvidenceIds:
      state.treeId === 'ntp-flood-embebido'
        ? Array.from(new Set([...state.seenEvidenceIds, 'P31']))
        : state.seenEvidenceIds,
    lastNotice: notice,
    mimeticReactions: [
      {
        id: `rx_prune_${Date.now()}`,
        timestamp: nowShortTime(),
        playerAction: `Confirmar poda (${criterion})`,
        branch: 'monitor' as const,
        reactionType: 'steady_watch' as const,
        miniyoLine: `He soltado las ramas sin recibo que señalaste. Tus recibos consolidados siguen intactos y la presión baja a ámbar.`,
        variablesDelta: loweredVars - state.generatedVariablesCount,
      },
      ...state.mimeticReactions,
    ].slice(0, 12),
  };
  return appendMarianeStepIntervention(prunedState, `Poda confirmada (${criterion})`, {}, {
    justPrunedCount: Math.max(1, prunedIds.length),
  });
}

/** Deterministic option execution: never erases seenEvidenceIds or resolvedProofOriginIds, never leaks unseen evidence. */
export function choosePhase2Option(
  state: Phase2SessionState,
  optionId: string,
  activeMsForStep = 0,
  isAbsent = false,
  extraTrees: Record<string, StoryTreeSpec> = {},
): Phase2SessionState {
  const tree = getTreeById(state.treeId, extraTrees);
  const currentScene = getSceneById(state.currentSceneId, state.treeId, extraTrees);
  const option = currentScene.options.find((o) => o.id === optionId);
  if (!option) return state;

  let next =
    activeMsForStep > 0
      ? recordVisitActiveTime(state, currentScene.id, activeMsForStep, option.label, isAbsent)
      : state;

  const targetSceneId =
    option.nextSceneId === '__ENTRY__'
      ? next.entryEvidenceId === 'D41'
        ? 'scene_d41_miniyos_bandeja'
        : 'scene_g41_gentoo_parte'
      : option.nextSceneId;

  const targetScene = getSceneById(targetSceneId, state.treeId, extraTrees);

  // Strict notebook isolation: reveal ONLY targetScene.revealsEvidenceIds + explicit rec_emite from chosen branch
  const emittedByOption = Array.isArray(option.emitsReceipts)
    ? option.emitsReceipts.filter((id) => Boolean(tree.evidences[id]))
    : [];
  const nextSeen = Array.from(new Set([...next.seenEvidenceIds, ...targetScene.revealsEvidenceIds, ...emittedByOption]));
  const nextOpBudgetRemaining =
    typeof next.opBudgetRemaining === 'number'
      ? Math.max(0, next.opBudgetRemaining - (option.opCost ?? 1))
      : null;

  // Fault handling
  let nextFaults = [...next.phase1Outcome.defenseFaults];
  if (option.triggersFault) {
    const detail =
      option.triggersFault === 'echo_double_count'
        ? 'Contó dos ecos con el mismo originId (origin_recibo_41) como dos pruebas independientes.'
        : 'Dio la fuga por confirmada sin acuse de recibo independiente en el cuaderno.';
    nextFaults.push({
      id: `fault_${nextFaults.length + 1}`,
      code: option.triggersFault,
      stepId: currentScene.id,
      detail,
      rectified: false,
    });
  }
  if (option.rectifiesLastFault && nextFaults.length > 0) {
    nextFaults = nextFaults.map((f, idx) => (idx === nextFaults.length - 1 ? { ...f, rectified: true } : f));
  }

  // Deduplicated proof resolution by originId — ONLY if a real non-mimetic receipt for that originId is in nextSeen!
  const optionHasSeenRealReceipt = Boolean(
    option.resolvesProofOriginId &&
      nextSeen.some((seenId) => {
        const ev = tree.evidences[seenId];
        return Boolean(ev && !ev.mimetic && ev.originId === option.resolvesProofOriginId);
      }),
  );

  const nextResolvedOrigins = optionHasSeenRealReceipt && option.resolvesProofOriginId
    ? Array.from(new Set([...next.resolvedProofOriginIds, option.resolvesProofOriginId]))
    : next.resolvedProofOriginIds;

  // Mark audit_origin on matching mimetic echo, NEVER auto-discrediting if its real evidence liberty is still missing!
  const nextClaims = next.claims.map((c) => {
    if (option.resolvesProofOriginId && c.mimetic && c.originId === option.resolvesProofOriginId) {
      const updatedApplied = Array.from(new Set([...c.appliedLiberties, 'audit_origin']));
      const stillOpen = c.libertiesRequired.filter((req) => !updatedApplied.includes(req));
      return { ...c, appliedLiberties: updatedApplied, discredited: stillOpen.length === 0 };
    }
    return c;
  });

  const nextOutcome: Phase1OutcomeContract['outcome'] =
    next.phase1Outcome.outcome === 'incomplete_timeout'
      ? 'incomplete_timeout'
      : option.rectifiesLastFault
        ? 'rectified'
        : next.phase1Outcome.outcome;

  const perfectDefense = nextOutcome !== 'incomplete_timeout' && nextFaults.length === 0;

  const nextNotes = [...next.marianeNovelNotes];
  if (option.marianePositiveFeedback && !nextNotes.includes(option.marianePositiveFeedback)) {
    nextNotes.push(option.marianePositiveFeedback);
  }
  if (targetScene.marianeNote && !nextNotes.includes(targetScene.marianeNote)) {
    nextNotes.push(targetScene.marianeNote);
  }

  next = {
    ...next,
    currentSceneId: targetScene.id,
    activeBranch: next.playMode === 'solo_all_branches' ? targetScene.branch : next.activeBranch,
    seenEvidenceIds: nextSeen,
    opBudgetRemaining: nextOpBudgetRemaining,
    resolvedProofOriginIds: nextResolvedOrigins,
    claims: nextClaims,
    completed: Boolean(option.completesTree) || next.completed,
    decisionsLog: [
      ...next.decisionsLog,
      {
        stepId: currentScene.id,
        optionId: option.id,
        label: option.label,
        branch: option.branch,
        isRevisit: Boolean(option.isRevisit),
      },
    ],
    marianeNovelNotes: nextNotes.slice(-12),
    lastNotice:
      option.marianePositiveFeedback ||
      (emittedByOption.length > 0
        ? `Recibo emitido en la jugada: ${emittedByOption.join(', ')}${option.opCost ? ` (coste operativo ${option.opCost})` : ''}.`
        : null),
    phase1Outcome: {
      ...next.phase1Outcome,
      outcome: nextOutcome,
      seenEvidenceIds: nextSeen,
      defenseFaults: nextFaults,
      perfectDefense,
    },
  };

  // Trigger Miniyo.v2 mimetic reaction for the chosen narrative move (if not a quiet revisit)
  const afterMiniyo = !option.isRevisit
    ? applyMiniyoMimeticReaction(next, option.label, targetScene.branch, targetScene.stage)
    : next;

  return appendMarianeStepIntervention(
    afterMiniyo,
    `Decisión: ${option.label.slice(0, 56)}`,
    extraTrees,
    option.triggersFault ? { justTriggeredFault: true } : undefined,
  );
}

/**
 * Reorganización autorizada por puerta del espejo (presupuesto finito mirrorReshufflesRemaining).
 * Invariante duro: reorganizar != borrar -> conserva pruebas resueltas y cuaderno intacto.
 */
export function triggerDoorReshuffle(state: Phase2SessionState): {
  ok: boolean;
  notice: string;
  state: Phase2SessionState;
} {
  if (state.mirrorReshufflesRemaining <= 0) {
    return {
      ok: false,
      notice: 'Presupuesto de reorganización agotado en esta ronda (regla anti-bucle infinito).',
      state,
    };
  }
  const remaining = state.mirrorReshufflesRemaining - 1;
  // Permute ordering of non-discredited claims without deleting or altering any seen/discredited truth
  const active = state.claims.filter((c) => !c.discredited);
  const done = state.claims.filter((c) => c.discredited);
  const rotated = active.length > 1 ? [...active.slice(1), active[0]] : active;
  const notice = `Puerta del espejo reorganizada (rev.${state.revision + 1}). Evidencias vistas y desacreditaciones intactas · Restan ${remaining}/${state.maxMirrorReshuffles}.`;

  const nextDoorState = appendMarianeStepIntervention(
    {
      ...state,
      revision: state.revision + 1,
      mirrorReshufflesRemaining: remaining,
      claims: [...rotated, ...done],
      lastNotice: notice,
      mimeticReactions: [
        {
          id: `rx_door_${Date.now()}`,
          timestamp: nowShortTime(),
          playerAction: 'Puerta del espejo',
          branch: state.activeBranch,
          reactionType: 'mirror_reshuffle' as const,
          miniyoLine: `Miniyo.v2 permutó el orden del espejo (rev.${state.revision + 1}) sin borrar ninguna evidencia vista ni recibo consolidado.`,
          variablesDelta: 0,
        },
        ...state.mimeticReactions,
      ].slice(0, 12),
    },
    'Puerta del espejo',
  );

  return {
    ok: true,
    notice,
    state: nextDoorState,
  };
}

/** Reorganización amplia permitida UNA SOLA VEZ al abrir una nueva jornada narrativa. */
export function triggerJourneyReshuffle(state: Phase2SessionState): {
  ok: boolean;
  notice: string;
  state: Phase2SessionState;
} {
  if (state.journeyReshuffleUsed) {
    return {
      ok: false,
      notice: 'La reorganización amplia de nueva jornada solo está permitida una vez por jornada.',
      state,
    };
  }
  const notice = `Nueva jornada ${state.journeyNumber + 1}: reorganización amplia aplicada una sola vez. Todas nuestras evidencias vistas y pruebas resueltas sobreviven.`;
  const nextJourneyState = appendMarianeStepIntervention(
    {
      ...state,
      journeyNumber: state.journeyNumber + 1,
      revision: state.revision + 1,
      journeyReshuffleUsed: true,
      claims: [...state.claims].reverse(),
      lastNotice: notice,
      mimeticReactions: [
        {
          id: `rx_journey_${Date.now()}`,
          timestamp: nowShortTime(),
          playerAction: `Nueva jornada ${state.journeyNumber + 1}`,
          branch: state.activeBranch,
          reactionType: 'mirror_reshuffle' as const,
          miniyoLine: `Miniyo.v2 reordenó las salas al abrir la jornada ${state.journeyNumber + 1} sin tocar ningún recibo ya consolidado.`,
          variablesDelta: 0,
        },
        ...state.mimeticReactions,
      ].slice(0, 12),
    },
    `Nueva jornada ${state.journeyNumber + 1}`,
  );
  return {
    ok: true,
    notice,
    state: nextJourneyState,
  };
}

/**
 * Genera capítulos de novela literaria de Mariane a partir de las señales de la partida
 * (nunca telemetría cruda ni expediente clínico).
 */
export function generateMarianeNovelChapters(
  state: Phase2SessionState,
  extraTrees: Record<string, StoryTreeSpec> = {},
): Array<{ chapter: string; title: string; prose: string }> {
  const tree = getTreeById(state.treeId, extraTrees);
  const progress = computeBranchProgress(state, tree);
  const completedBranches = progress.filter((p) => p.completed).length;
  const discretizedEchoes = state.claims.filter((c) => c.mimetic && c.discredited).length;
  const defense = evaluateDefenseSummary(state);
  const revisits = state.phase1Outcome.metrics.revisitsSummary.length;

  return [
    {
      chapter: 'Capítulo I',
      title: 'El pulso sobre la mesa de la finca',
      prose: `Quien entró por ${state.entryEvidenceId} no corrió a cerrar la puerta: reunió ${state.seenEvidenceIds.length} folio(s) verificados y mantuvo abierta la escala de ${state.boardSize}×${state.boardSize} variables mientras el espejo devolvía sus primeros reflejos.`,
    },
    {
      chapter: 'Capítulo II',
      title: 'Los espejos del mismo origen',
      prose:
        discretizedEchoes > 0
          ? `Cuando el zorro en el espejo proyectó ecos con un mismo sello de origen, el cuaderno no contó dos veces. ${revisits > 0 ? 'Regresar al paso anterior sirvió para contrastar, no para deshacer lo andado.' : 'El cotejo deshizo el señuelo sin ceder terreno.'}`
          : 'En los márgenes del bosque todavía titilan afirmaciones sin refutar; la linterna de reconocimiento espera en silencio sin alertar a Miniyo.v2.',
    },
    {
      chapter: 'Capítulo III',
      title: 'Cierre de las cuatro ramas y defensa',
      prose: `Ramas consolidadas: ${completedBranches} de 4 (${progress
        .filter((p) => p.completed)
        .map((p) => BRANCH_META[p.branch].label)
        .join(', ') || 'en curso'}). Veredicto actual de la crónica: «${defense.label}».`,
    },
  ];
}

/** Sincroniza el avance compartido entre pestañas en Modo Multijugador sin filtrar evidencias aisladas ajenas. */
export function buildMultiplayerRoomSnapshot(
  state: Phase2SessionState,
  senderId: string,
  tree: StoryTreeSpec,
): MultiplayerRoomSnapshot {
  const progress = computeBranchProgress(state, tree);
  const branchCompletedMap = progress.reduce(
    (acc, item) => {
      acc[item.branch] = item.completed;
      return acc;
    },
    { data: false, sys: false, monitor: false, risk_analysis: false } as Record<InvariantBranch, boolean>,
  );

  // Only share evidences already used to discredit a claim (consolidated proofs)
  const consolidatedEvidences = state.claims
    .filter((c) => c.discredited)
    .flatMap((c) => c.appliedLiberties)
    .filter((id) => Boolean(tree.evidences[id]));

  return {
    releaseTag: EI_GO_RELEASE,
    roomCode: state.roomCode,
    treeId: state.treeId,
    updatedAt: new Date().toISOString(),
    senderId,
    senderBranch: state.assignedBranch,
    discreditedClaimIds: state.claims.filter((c) => c.discredited).map((c) => c.id),
    resolvedProofOriginIds: [...state.resolvedProofOriginIds],
    sharedEvidenceIds: Array.from(new Set(consolidatedEvidences)),
    branchCompletedMap,
    lastActorNote: `Rama ${BRANCH_META[state.assignedBranch].label} sincronizada (${state.claims.filter((c) => c.branch === state.assignedBranch && c.discredited).length} desacreditadas).`,
  };
}

export function mergeMultiplayerRoomSnapshot(
  localState: Phase2SessionState,
  snapshot: MultiplayerRoomSnapshot,
): Phase2SessionState {
  if (snapshot.roomCode !== localState.roomCode || snapshot.treeId !== localState.treeId) {
    return localState;
  }
  const nextClaims = localState.claims.map((c) => {
    if (snapshot.discreditedClaimIds.includes(c.id) && !c.discredited) {
      return { ...c, discredited: true, appliedLiberties: Array.from(new Set([...c.appliedLiberties, ...c.libertiesRequired])) };
    }
    return c;
  });
  const nextResolved = Array.from(new Set([...localState.resolvedProofOriginIds, ...snapshot.resolvedProofOriginIds]));
  const allBranchesDone = INVARIANT_BRANCHES.every((b) => {
    const list = nextClaims.filter((c) => c.branch === b);
    return list.length > 0 && list.every((c) => c.discredited);
  });

  return {
    ...localState,
    claims: nextClaims,
    resolvedProofOriginIds: nextResolved,
    completed: localState.completed || allBranchesDone,
  };
}

/** Computes the exact defense summary badge obeying Informe §5 (Perfect Round vs speed vs timeout). */
export function evaluateDefenseSummary(state: Phase2SessionState): {
  label: string;
  perfectDefense: boolean;
  faultsCount: number;
  cotejoActiveSec: number;
  cotejoVisitsCount: number;
} {
  const cotejoStep = state.phase1Outcome.metrics.visitsByStep['scene_cotejo_ecos'];
  const cotejoActiveSec = cotejoStep ? Math.round(cotejoStep.totalActiveMs / 1000) : 0;
  const cotejoVisitsCount = cotejoStep ? cotejoStep.visits.length : 0;
  const faultsCount = state.phase1Outcome.defenseFaults.length;

  if (state.phase1Outcome.outcome === 'incomplete_timeout') {
    return {
      label: 'Incompleta (reloj agotado · no es defensa mala)',
      perfectDefense: false,
      faultsCount,
      cotejoActiveSec,
      cotejoVisitsCount,
    };
  }
  if (faultsCount === 0) {
    const reviewedCotejo =
      cotejoVisitsCount >= 2 ||
      state.decisionsLog.some(
        (d) => d.isRevisit && (d.stepId === 'scene_cotejo_ecos' || d.optionId === 'opt_cotejo_recheck_fw'),
      );
    return {
      label: reviewedCotejo ? 'Defensa perfecta · revisó el cotejo' : 'Defensa perfecta · 0 faltas',
      perfectDefense: true,
      faultsCount: 0,
      cotejoActiveSec,
      cotejoVisitsCount,
    };
  }
  const allRectified = state.phase1Outcome.defenseFaults.every((f) => f.rectified);
  return {
    label: allRectified
      ? `Defensa rectificada (${faultsCount} falta${faultsCount === 1 ? '' : 's'} enmendada${faultsCount === 1 ? '' : 's'})`
      : `Faltas de defensa activas: ${faultsCount}`,
    perfectDefense: false,
    faultsCount,
    cotejoActiveSec,
    cotejoVisitsCount,
  };
}

/** Exports clean versioned JSON (zero secrets, zero personal data, zero raw telemetry) preserving generated dossiers verbatim. */
export function exportPhase2SaveJson(
  state: Phase2SessionState,
  extraTrees: Record<string, StoryTreeSpec> = {},
): string {
  const activeTree = state.activeTreeSnapshot || extraTrees[state.treeId];
  const cleanPayload: Phase2SessionState = {
    ...state,
    schemaVersion: 't42-phase2-save-v1',
    releaseTag: EI_GO_RELEASE,
    activeTreeSnapshot: !BUILTIN_STORY_TREES[state.treeId] ? activeTree : undefined,
    lastRouteTelemetry: null,
  };
  return JSON.stringify(cleanPayload, null, 2);
}

/**
 * Imports versioned Phase 2 save JSON OR legacy Fox book export (backward compatible; missing old metrics = null, never 0).
 * Restores any embedded original dossier verbatim without regenerating or mutating what already happened.
 */
export function importPhase2SaveJson(
  rawText: string,
  currentState: Phase2SessionState,
  extraTrees: Record<string, StoryTreeSpec> = {},
): { ok: boolean; error?: string; notice?: string; state: Phase2SessionState; restoredTree?: StoryTreeSpec } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'El archivo no es un JSON válido. Se conserva intacta tu partida abierta.',
      state: currentState,
    };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Formato incompatible: se esperaba un objeto JSON de partida. Se conserva tu partida abierta.',
      state: currentState,
    };
  }

  const obj = parsed as Record<string, unknown>;

  if (obj.schemaVersion === 't42-phase2-save-v1') {
    const embeddedSnapshot =
      obj.activeTreeSnapshot && typeof obj.activeTreeSnapshot === 'object'
        ? (obj.activeTreeSnapshot as StoryTreeSpec)
        : undefined;
    const mergedTrees: Record<string, StoryTreeSpec> = embeddedSnapshot
      ? { ...extraTrees, [embeddedSnapshot.id]: embeddedSnapshot }
      : extraTrees;
    const treeId = typeof obj.treeId === 'string' ? obj.treeId : embeddedSnapshot?.id || PHASE2_TREE.id;
    const tree = getTreeById(treeId, mergedTrees);
    const missing: string[] = [];
    if (typeof obj.currentSceneId !== 'string' || !tree.scenes.some((s) => s.id === obj.currentSceneId)) {
      missing.push('currentSceneId válido');
    }
    if (!Array.isArray(obj.seenEvidenceIds)) {
      missing.push('seenEvidenceIds (cuaderno)');
    }
    if (!obj.phase1Outcome || typeof obj.phase1Outcome !== 'object') {
      missing.push('phase1Outcome');
    }
    if (missing.length > 0) {
      return {
        ok: false,
        error: `JSON de Fase 2 incompleto (faltan: ${missing.join(', ')}). Se conserva tu partida abierta.`,
        state: currentState,
      };
    }

    const rawBoardSize = Number(obj.boardSize);
    const boardSize: GoBoardSize =
      rawBoardSize === 5 || rawBoardSize === 9 || rawBoardSize === 13 || rawBoardSize === 19 ? rawBoardSize : 9;
    const seenEvidenceIds = (obj.seenEvidenceIds as unknown[]).filter(
      (id): id is string => typeof id === 'string' && Boolean(tree.evidences[id]),
    );
    const discoveredInSubrootIds = Array.isArray(obj.discoveredInSubrootIds)
      ? (obj.discoveredInSubrootIds as unknown[]).filter(
          (id): id is string => typeof id === 'string' && Boolean(tree.evidences[id]),
        )
      : [];
    const resolvedProofOriginIds = Array.isArray(obj.resolvedProofOriginIds)
      ? Array.from(new Set((obj.resolvedProofOriginIds as unknown[]).filter((x): x is string => typeof x === 'string')))
      : [];
    const p1 = obj.phase1Outcome as Partial<Phase1OutcomeContract>;
    const playMode: PlayMode = obj.playMode === 'multiplayer_tab' ? 'multiplayer_tab' : 'solo_all_branches';
    const assignedBranch: InvariantBranch =
      typeof obj.assignedBranch === 'string' && INVARIANT_BRANCHES.includes(obj.assignedBranch as InvariantBranch)
        ? (obj.assignedBranch as InvariantBranch)
        : 'sys';
    const activeBranch: InvariantBranch =
      typeof obj.activeBranch === 'string' && INVARIANT_BRANCHES.includes(obj.activeBranch as InvariantBranch)
        ? (obj.activeBranch as InvariantBranch)
        : assignedBranch;

    const restored: Phase2SessionState = {
      schemaVersion: 't42-phase2-save-v1',
      releaseTag: typeof obj.releaseTag === 'string' ? obj.releaseTag : EI_GO_RELEASE,
      treeId: tree.id,
      dossierSeed: typeof obj.dossierSeed === 'string' && obj.dossierSeed.trim() ? obj.dossierSeed : tree.dossierSeed || tree.id,
      activeTreeSnapshot: !BUILTIN_STORY_TREES[tree.id] ? tree : undefined,
      entryEvidenceId:
        obj.entryEvidenceId === 'D41' || obj.entryEvidenceId === 'F31' || obj.entryEvidenceId === 'A31'
          ? obj.entryEvidenceId
          : 'G41',
      currentSceneId: obj.currentSceneId as string,
      journeyNumber: Math.max(1, Number(obj.journeyNumber) || 1),
      revision: Math.max(1, Number(obj.revision) || 1),
      boardSize,
      playMode,
      roomCode: typeof obj.roomCode === 'string' && obj.roomCode.trim() ? obj.roomCode.trim() : 'SALA-EIGO1',
      activeBranch,
      assignedBranch,
      mirrorReshufflesRemaining: Math.max(0, Math.min(10, Number(obj.mirrorReshufflesRemaining ?? 3))),
      maxMirrorReshuffles: Math.max(1, Number(obj.maxMirrorReshuffles) || 3),
      journeyReshuffleUsed: Boolean(obj.journeyReshuffleUsed),
      generatedVariablesCount: Math.max(1, Number(obj.generatedVariablesCount) || 14),
      opBudgetRemaining:
        typeof obj.opBudgetRemaining === 'number'
          ? Math.max(0, obj.opBudgetRemaining)
          : typeof tree.opBudget === 'number'
            ? tree.opBudget
            : null,
      opBudgetMax:
        typeof obj.opBudgetMax === 'number'
          ? Math.max(1, obj.opBudgetMax)
          : typeof tree.opBudget === 'number'
            ? tree.opBudget
            : null,
      prunedBranchIds: Array.isArray(obj.prunedBranchIds) ? (obj.prunedBranchIds as string[]) : [],
      seenEvidenceIds,
      discoveredInSubrootIds,
      resolvedProofOriginIds,
      claims: Array.isArray(obj.claims)
        ? (obj.claims as FalseClaimEntity[])
        : tree.initialClaims.map((c) => ({ ...c })),
      mimeticReactions: Array.isArray(obj.mimeticReactions)
        ? (obj.mimeticReactions as MimeticReactionRecord[]).slice(0, 12)
        : currentState.mimeticReactions,
      decisionsLog: Array.isArray(obj.decisionsLog) ? (obj.decisionsLog as Phase2DecisionRecord[]) : [],
      subrootCwd: typeof obj.subrootCwd === 'string' && obj.subrootCwd.trim() ? obj.subrootCwd : '/subroot',
      subrootAliasActive: typeof obj.subrootAliasActive === 'boolean' ? obj.subrootAliasActive : true,
      subrootLog: Array.isArray(obj.subrootLog) ? (obj.subrootLog as UnifiedSubrootLogEntry[]).slice(-40) : [],
      marianeNovelNotes: Array.isArray(obj.marianeNovelNotes)
        ? (obj.marianeNovelNotes as string[]).slice(-12)
        : [],
      marianeFeed: Array.isArray(obj.marianeFeed)
        ? (obj.marianeFeed as MarianeStepIntervention[]).slice(0, 12)
        : [],
      marianeStealthLantern: Boolean(obj.marianeStealthLantern),
      lastNotice: `Partida ${EI_GO_RELEASE} restaurada fielmente (semilla ${typeof obj.dossierSeed === 'string' ? obj.dossierSeed : tree.id}, mismo cuaderno, sin alterar lo sucedido).`,
      completed: Boolean(obj.completed),
      selectedRoutes:
        obj.selectedRoutes && typeof obj.selectedRoutes === 'object'
          ? {
              Mariane: (obj.selectedRoutes as Record<string, Phase2ProviderId>).Mariane || 'local_gemma',
              'Miniyo.v2': (obj.selectedRoutes as Record<string, Phase2ProviderId>)['Miniyo.v2'] || 'local_deepseek',
              Puck: (obj.selectedRoutes as Record<string, Phase2ProviderId>).Puck || 'local_gpt_oss',
            }
          : currentState.selectedRoutes,
      lastRouteTelemetry: null,
      phase1Outcome: {
        outcome: p1.outcome || 'completed',
        decisionProfile: Array.isArray(p1.decisionProfile) ? p1.decisionProfile : [],
        contradictionsDetected: Array.isArray(p1.contradictionsDetected) ? p1.contradictionsDetected : [],
        seenEvidenceIds,
        defenseFaults: Array.isArray(p1.defenseFaults) ? p1.defenseFaults : [],
        perfectDefense: typeof p1.perfectDefense === 'boolean' ? p1.perfectDefense : true,
        rapidDefense: typeof p1.rapidDefense === 'boolean' ? p1.rapidDefense : null,
        metrics: {
          firstActionLatencyMs:
            typeof p1.metrics?.firstActionLatencyMs === 'number' ? p1.metrics.firstActionLatencyMs : null,
          idlePausesCount: typeof p1.metrics?.idlePausesCount === 'number' ? p1.metrics.idlePausesCount : null,
          maxPauseMs: typeof p1.metrics?.maxPauseMs === 'number' ? p1.metrics.maxPauseMs : null,
          decisionRhythm: p1.metrics?.decisionRhythm ?? null,
          visitsByStep:
            p1.metrics?.visitsByStep && typeof p1.metrics.visitsByStep === 'object' ? p1.metrics.visitsByStep : {},
          revisitsSummary: Array.isArray(p1.metrics?.revisitsSummary) ? p1.metrics.revisitsSummary : [],
        },
      },
    };

    const hydrated =
      restored.marianeFeed.length > 0
        ? restored
        : appendMarianeStepIntervention(restored, 'Partida restaurada', mergedTrees);

    return {
      ok: true,
      notice: hydrated.lastNotice || undefined,
      state: hydrated,
      restoredTree: !BUILTIN_STORY_TREES[tree.id] ? tree : undefined,
    };
  }

  // Legacy Fox book export compatibility (missing metrics stay null / "no disponible", NEVER 0)
  if (
    typeof obj.clave === 'string' ||
    typeof obj.bookKey === 'string' ||
    typeof obj.bookTitle === 'string' ||
    Array.isArray(obj.bookChapters) ||
    Array.isArray(obj.capitulos)
  ) {
    const legacySession = createPhase2Session({
      treeId: currentState.treeId,
      entryEvidenceId: 'G41',
      boardSize: currentState.boardSize,
      playMode: currentState.playMode,
      assignedBranch: currentState.assignedBranch,
      phase1Outcome: {
        outcome: 'completed',
        decisionProfile: ['Importado desde libro clásico de fox.t42.pro (métricas antiguas = no disponibles)'],
        rapidDefense: null,
        metrics: {
          firstActionLatencyMs: null,
          idlePausesCount: null,
          maxPauseMs: null,
          decisionRhythm: null,
          visitsByStep: {},
          revisitsSummary: [],
        },
      },
      extraTrees,
    });
    return {
      ok: true,
      notice:
        'Libro clásico importado con compatibilidad retroactiva: las métricas antiguas no presentes se marcan como «no disponibles» (nunca como cero).',
      state: legacySession,
    };
  }

  return {
    ok: false,
    error:
      'Versión de archivo no reconocida (se esperaba schemaVersion="t42-phase2-save-v1" o un libro exportado de fox.t42.pro). Se conserva tu partida abierta.',
    state: currentState,
  };
}

/**
 * Genera un archivo HTML 100 % autónomo y jugable sin conexión para Ei-go-1:
 * incluye las 4 ramas invariables, los árboles cargados, la Mesa de Cerco y Desacreditación,
 * la Linterna de Sigilo de Mariane, reloj con Ausencia y JSON import/export (cero claves API).
 */
export function generatePortableOfflineHtml(
  state: Phase2SessionState,
  extraTrees: Record<string, StoryTreeSpec> = {},
): string {
  const activeSnap = state.activeTreeSnapshot ? { [state.activeTreeSnapshot.id]: state.activeTreeSnapshot } : {};
  const allTrees = { ...BUILTIN_STORY_TREES, ...extraTrees, ...activeSnap };
  const safeSaveJson = exportPhase2SaveJson(state, allTrees).replace(/</g, '\\u003c');
  const safeTreesJson = JSON.stringify(allTrees).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>labyrinth.t42.pro · ${EI_GO_RELEASE} · Cliente Portátil Offline</title>
  <style>
    :root { --bg:#f7f4ee; --card:#ffffff; --ink:#1c1917; --muted:#57534e; --line:#d6cebe; --accent:#14532d; --gold:#9a6b24; }
    body.amber { --bg:#1f1b16; --card:#2b241e; --ink:#f3ece1; --muted:#cbbba4; --line:#4b3e30; --accent:#d97706; --gold:#f59e0b; }
    body.red { --bg:#130d1a; --card:#1e1529; --ink:#f5edf8; --muted:#c8b6d4; --line:#4c2a59; --accent:#e11d48; --gold:#f59e0b; }
    body { margin:0; font-family: Georgia, "Times New Roman", serif; background:var(--bg); color:var(--ink); line-height:1.65; transition:background .3s; }
    main { max-width:1080px; margin:0 auto; padding:24px 16px 64px; }
    .card { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:18px; margin-bottom:16px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size:12px; color:var(--muted); }
    h1, h2, h3 { margin:0 0 8px; font-weight:600; }
    button { background:transparent; color:var(--ink); border:1px solid var(--line); border-radius:7px; padding:8px 12px; cursor:pointer; margin:4px 6px 0 0; font-size:13px; font-family:system-ui,sans-serif; }
    button:hover { border-color:var(--accent); }
    button.primary { background:var(--accent); color:#fff; border-color:var(--accent); font-weight:600; }
    .branches { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; margin:12px 0; }
    .branch-btn.active { border-color:var(--accent); background:color-mix(in srgb, var(--accent) 14%, transparent); font-weight:700; }
    .grid { display:grid; grid-template-columns:2fr 1fr; gap:16px; }
    @media (max-width:820px){ .grid,.branches { grid-template-columns:1fr; } }
    .claim { border:1px solid var(--line); border-radius:8px; padding:12px; margin-bottom:10px; }
    .claim.done { opacity:.75; border-style:dashed; }
    .notice { border-left:3px solid var(--accent); padding:8px 12px; margin:10px 0; font-size:13px; background:color-mix(in srgb, var(--accent) 8%, transparent); }
  </style>
</head>
<body>
<main>
  <div class="card">
    <div class="mono">labyrinth.t42.pro · VERSIÓN ${EI_GO_RELEASE} · PORTABLE IA-LESS · SIN CUENTA · SIN CLAVES API</div>
    <h1 id="treeTitle">Mesa de Cerco y Desacreditación</h1>
    <p class="mono">La partida pertenece al jugador. Rodea y desacredita falsos hechos, ecos miméticos y alucinaciones en las 4 ramas invariables (data, sys, monitor, risk_analysis).</p>
    <div>
      <button class="primary" id="btnExport">Exportar JSON (${EI_GO_RELEASE})</button>
      <button id="btnImportTrigger">Importar JSON</button>
      <input type="file" id="fileImport" accept=".json,application/json" style="display:none" />
      <button id="btnAbsence">Ausencia (pausar reloj)</button>
      <button id="btnLantern">Linterna de Sigilo (Mariane)</button>
      <button id="btnReshuffle">Puerta del espejo</button>
    </div>
    <div id="statusBar" class="mono" style="margin-top:10px;"></div>
    <div class="branches" id="branchBar"></div>
  </div>
  <div class="grid">
    <div>
      <div id="siegeCard" class="card"></div>
      <div id="sceneCard" class="card"></div>
    </div>
    <div>
      <div id="notebookCard" class="card"></div>
      <div id="marianeCard" class="card"></div>
    </div>
  </div>
</main>
<script>
  const TREES = ${safeTreesJson};
  let STATE = ${safeSaveJson};
  let isAbsent = false;
  let stepStartMs = Date.now();
  const BRANCHES = ['data','sys','monitor','risk_analysis'];

  function activeTree() { return TREES[STATE.treeId] || Object.values(TREES)[0]; }
  function getScene(id) { const t = activeTree(); return t.scenes.find(s => s.id === id) || t.scenes[0]; }

  function render() {
    const t = activeTree();
    const sc = getScene(STATE.currentSceneId);
    document.getElementById('treeTitle').textContent = t.title + ' · ' + (STATE.releaseTag || '${EI_GO_RELEASE}');
    const pct = Math.min(100, Math.round((STATE.generatedVariablesCount / (STATE.boardSize * STATE.boardSize * 0.9)) * 100));
    document.body.className = pct >= 85 ? 'red' : pct >= 60 ? 'amber' : '';
    document.getElementById('statusBar').textContent =
      'Escala lógica: ' + STATE.boardSize + 'x' + STATE.boardSize + ' (' + pct + '%) | ' +
      'Pruebas únicas: ' + (new Set(STATE.resolvedProofOriginIds || [])).size + ' | ' +
      'Faltas: ' + STATE.phase1Outcome.defenseFaults.length + ' | ' +
      'Reorganizaciones: ' + STATE.mirrorReshufflesRemaining + '/' + STATE.maxMirrorReshuffles +
      (isAbsent ? ' | [EN AUSENCIA]' : '');

    const bb = document.getElementById('branchBar');
    bb.innerHTML = '';
    BRANCHES.forEach(b => {
      const list = STATE.claims.filter(c => c.branch === b);
      const done = list.filter(c => c.discredited).length;
      const btn = document.createElement('button');
      btn.className = 'branch-btn' + (STATE.activeBranch === b ? ' active' : '');
      btn.textContent = b + ' (' + done + '/' + list.length + ')';
      btn.onclick = () => { STATE.activeBranch = b; render(); };
      bb.appendChild(btn);
    });

    const siegeEl = document.getElementById('siegeCard');
    siegeEl.innerHTML = '<h2>Mesa de Cerco · Rama ' + STATE.activeBranch + '</h2>';
    if (STATE.lastNotice) {
      const n = document.createElement('div');
      n.className = 'notice';
      n.textContent = STATE.lastNotice;
      siegeEl.appendChild(n);
    }
    STATE.claims.filter(c => c.branch === STATE.activeBranch).forEach(cl => {
      const div = document.createElement('div');
      div.className = 'claim' + (cl.discredited ? ' done' : '');
      const rem = cl.libertiesRequired.filter(r => !cl.appliedLiberties.includes(r));
      div.innerHTML = '<strong>' + cl.title + '</strong><div class="mono">' +
        (cl.discredited ? 'DESACREDITADA (0 libertades)' : 'Libertades pendientes: ' + rem.length) +
        (STATE.marianeStealthLantern ? ' · originId: ' + cl.originId + ' · Sesgo: ' + cl.cognitiveBias : '') +
        '</div><p>' + cl.statement + '</p>';
      if (!cl.discredited) {
        if (cl.libertiesRequired.includes('audit_origin') && !cl.appliedLiberties.includes('audit_origin')) {
          const bAudit = document.createElement('button');
          bAudit.className = 'primary';
          bAudit.textContent = 'Cotejar originId (no equivale a verificar recibo)';
          bAudit.onclick = () => {
            if (!cl.appliedLiberties.includes('audit_origin')) cl.appliedLiberties.push('audit_origin');
            const remAfter = cl.libertiesRequired.filter(r => !cl.appliedLiberties.includes(r));
            const hasRealReceipt = STATE.seenEvidenceIds.some(id => t.evidences[id] && !t.evidences[id].mimetic && t.evidences[id].originId === cl.originId);
            if (remAfter.length === 0) {
              cl.discredited = true;
              if (hasRealReceipt && !STATE.resolvedProofOriginIds.includes(cl.originId)) STATE.resolvedProofOriginIds.push(cl.originId);
              STATE.lastNotice = 'Eco desacreditado sin duplicar el conteo (' + cl.originId + ').';
            } else {
              STATE.lastNotice = 'Origen rastreado (' + cl.originId + '), pero todavía falta verificar el recibo real.';
            }
            render();
          };
          div.appendChild(bAudit);
        }
        STATE.seenEvidenceIds.forEach(evId => {
          const evObj = t.evidences[evId];
          if (!evObj || evObj.mimetic) return;
          if (cl.appliedLiberties.includes(evId)) return;
          const bEv = document.createElement('button');
          bEv.textContent = 'Rodear con ' + (evObj.code || evId);
          bEv.onclick = () => {
            if (cl.libertiesRequired.includes(evId) || (evObj.originId === cl.originId && !cl.libertiesRequired.includes('audit_origin'))) {
              if (!cl.appliedLiberties.includes(evId)) cl.appliedLiberties.push(evId);
              if (cl.libertiesRequired.every(r => cl.appliedLiberties.includes(r))) {
                cl.discredited = true;
                if (!STATE.resolvedProofOriginIds.includes(cl.originId)) STATE.resolvedProofOriginIds.push(cl.originId);
                STATE.lastNotice = 'Afirmación desacreditada con ' + (evObj.code || evId) + '.';
              } else {
                STATE.lastNotice = 'Recibo ' + (evObj.code || evId) + ' aplicado; coteja el originId para cerrar el eco.';
              }
            } else {
              STATE.phase1Outcome.defenseFaults.push({ id:'f_'+Date.now(), code:'notebook_contradiction', stepId:cl.id, detail:'Contraste sin respaldo', rectified:false });
              STATE.lastNotice = 'Contraste insuficiente: ' + cl.rectificationHint;
            }
            render();
          };
          div.appendChild(bEv);
        });
      }
      siegeEl.appendChild(div);
    });

    const scEl = document.getElementById('sceneCard');
    scEl.innerHTML = '<h2>' + sc.title + '</h2><div class="mono">Etapa: ' + sc.stage.toUpperCase() + ' · Rama: ' + sc.branch + '</div>';
    sc.body.forEach(pText => { const p = document.createElement('p'); p.textContent = pText; scEl.appendChild(p); });
    sc.options.forEach(opt => {
      const btn = document.createElement('button');
      btn.textContent = opt.label;
      btn.onclick = () => {
        const nextId = opt.nextSceneId === '__ENTRY__' ? (STATE.entryEvidenceId === 'D41' ? 'scene_d41_miniyos_bandeja' : 'scene_g41_gentoo_parte') : opt.nextSceneId;
        const nextSc = getScene(nextId);
        nextSc.revealsEvidenceIds.forEach(id => { if (!STATE.seenEvidenceIds.includes(id)) STATE.seenEvidenceIds.push(id); });
        if (opt.triggersFault) STATE.phase1Outcome.defenseFaults.push({ id:'f_'+Date.now(), code:opt.triggersFault, stepId:sc.id, detail:opt.label, rectified:false });
        if (opt.resolvesProofOriginId && !STATE.resolvedProofOriginIds.includes(opt.resolvesProofOriginId)) STATE.resolvedProofOriginIds.push(opt.resolvesProofOriginId);
        STATE.currentSceneId = nextSc.id;
        STATE.activeBranch = nextSc.branch;
        STATE.generatedVariablesCount += 3;
        render();
      };
      scEl.appendChild(btn);
    });

    const nbEl = document.getElementById('notebookCard');
    nbEl.innerHTML = '<h3>Cuaderno (solo evidencia vista)</h3>';
    STATE.seenEvidenceIds.forEach(id => {
      const ev = t.evidences[id];
      if (!ev) return;
      const d = document.createElement('div');
      d.className = 'claim';
      d.innerHTML = '<strong>' + ev.code + '</strong> <span class="mono">(' + ev.branch + ')</span><p style="margin:4px 0 0;font-size:13px;">' + ev.excerpt + '</p>';
      nbEl.appendChild(d);
    });

    const mEl = document.getElementById('marianeCard');
    const openInBranch = STATE.claims.filter(c => c.branch === STATE.activeBranch && !c.discredited);
    const echoOpen = STATE.claims.find(c => c.mimetic && !c.discredited);
    let marianeAdvice = sc.marianeNote || 'Contrasta siempre tus evidencias vistas antes de cerrar una rama.';
    if (pct >= 85) {
      marianeAdvice = 'Alerta roja (' + pct + '%): el espejo está saturado. Reorganiza o poda ramas frías sin tocar tus recibos consolidados.';
    } else if (echoOpen) {
      marianeAdvice = 'Aviso de Mariane: hay un eco mimético activo (' + echoOpen.originId + '). Coteja su originId para no contar dos veces la misma prueba.';
    } else if (openInBranch.length > 0) {
      marianeAdvice = 'Sugerencia en ' + STATE.activeBranch + ': revisa tu cuaderno (' + STATE.seenEvidenceIds.join(', ') + ') y rodea las afirmaciones pendientes hasta dejarlas en 0 libertades.';
    }
    mEl.innerHTML = '<h3>Mariane · Acompañamiento en cada paso</h3>' +
      '<div class="notice">' + marianeAdvice + '</div>' +
      (STATE.marianeStealthLantern ? '<div class="mono">Linterna de sigilo activa (coste 0 · invisible para Miniyo.v2).</div>' : '');
    (STATE.marianeNovelNotes || []).slice(-3).forEach(note => { const p = document.createElement('p'); p.textContent = '• ' + note; mEl.appendChild(p); });
  }

  document.getElementById('btnAbsence').onclick = () => { isAbsent = !isAbsent; stepStartMs = Date.now(); document.getElementById('btnAbsence').textContent = isAbsent ? 'Reanudar (en Ausencia)' : 'Ausencia (pausar reloj)'; render(); };
  document.getElementById('btnLantern').onclick = () => { STATE.marianeStealthLantern = !STATE.marianeStealthLantern; render(); };
  document.getElementById('btnReshuffle').onclick = () => { if (STATE.mirrorReshufflesRemaining <= 0) { STATE.lastNotice = 'Presupuesto de reorganización agotado.'; } else { STATE.mirrorReshufflesRemaining--; STATE.revision++; STATE.lastNotice = 'Espejo reorganizado (rev.' + STATE.revision + '). Evidencias intactas.'; } render(); };
  document.getElementById('btnExport').onclick = () => { const blob = new Blob([JSON.stringify(STATE, null, 2)], { type:'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'labyrinth-ei-go-1.json'; a.click(); };
  document.getElementById('btnImportTrigger').onclick = () => document.getElementById('fileImport').click();
  document.getElementById('fileImport').onchange = (ev) => { const f = ev.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(String(r.result || '')); if (d.schemaVersion !== 't42-phase2-save-v1' || !Array.isArray(d.seenEvidenceIds)) { STATE.lastNotice = 'Archivo incompatible: se conserva tu partida abierta.'; } else { STATE = d; STATE.lastNotice = 'Partida JSON importada correctamente.'; } } catch { STATE.lastNotice = 'JSON inválido: se conserva tu partida abierta.'; } render(); }; r.readAsText(f); };
  render();
</script>
</body>
</html>`;
}

// ── Unified Case ↔ Laberinto (/subroot) Bridge ──────────────────────────────

export interface CaseLabCommandPreset {
  label: string;
  command: string;
  branch: InvariantBranch;
  hint: string;
}

export interface CaseLabBridgeSpec {
  caseCode: string;
  subrootHint: string;
  branchCommands: Record<InvariantBranch, CaseLabCommandPreset[]>;
}

export function getCaseLabBridge(
  treeId: string,
  extraTrees: Record<string, StoryTreeSpec> = {},
): CaseLabBridgeSpec {
  const customTree = extraTrees[treeId];

  // Dynamic unified /subroot commands directly derived from an Original Seeded Dossier's FactGraph!
  if (customTree?.factGraph && customTree.virtualFiles) {
    const fg = customTree.factGraph;
    const byBranch = (b: InvariantBranch) => fg.facts.find((f) => f.branch === b);
    const sysFact = byBranch('sys');
    const dataFact = byBranch('data');
    const monFact = byBranch('monitor');
    const riskFact = byBranch('risk_analysis');
    const indexPath = Object.keys(customTree.virtualFiles).find((p) => p.endsWith('indice_expediente.txt')) || '/subroot';

    return {
      caseCode: `Expediente ${fg.seed} · Jornada ${fg.journeyNumber}`,
      subrootHint: `Motor unificado Laberinto ↔ Mesa de Cerco (${fg.isolatedLabLabel}) · Descubre en /subroot y contrasta en la Mesa sobre el mismo cuaderno.`,
      branchCommands: {
        sys: [
          {
            label: `Leer ${sysFact?.evidenceCode || 'SYS'} (Gentoo)`,
            command: `cat ${sysFact?.subrootPath || indexPath}`,
            branch: 'sys',
            hint: `Descubre el hecho verificable de Sistemas (${sysFact?.originId || ''}) en el cuaderno unificado.`,
          },
          {
            label: 'Comprobar alias de ls',
            command: 'alias',
            branch: 'sys',
            hint: 'Audita si Miniyo.v2 oculta archivos .echo en el listado.',
          },
        ],
        data: [
          {
            label: `Leer ${dataFact?.evidenceCode || 'DATA'} (Alpine)`,
            command: `cat ${dataFact?.subrootPath || indexPath}`,
            branch: 'data',
            hint: `Verifica la custodia de archivo (${dataFact?.originId || ''}) y añádela al cuaderno.`,
          },
          {
            label: 'Ver índice del expediente',
            command: `cat ${indexPath}`,
            branch: 'data',
            hint: 'Lista los 4 archivos reales del expediente actual.',
          },
        ],
        monitor: [
          {
            label: `Leer ${monFact?.evidenceCode || 'MON'} (Perímetro)`,
            command: `cat ${monFact?.subrootPath || indexPath}`,
            branch: 'monitor',
            hint: `Inspecciona la cinta horaria (${monFact?.originId || ''}) del laboratorio aislado.`,
          },
          {
            label: `Hash ${monFact?.evidenceCode || 'MON'}`,
            command: `sha256sum ${monFact?.subrootPath || indexPath}`,
            branch: 'monitor',
            hint: 'Comprobación criptográfica en solo lectura.',
          },
        ],
        risk_analysis: [
          {
            label: `Inspeccionar eco ${riskFact?.evidenceCode || 'ECO'}`,
            command: `cat ${riskFact?.subrootPath || indexPath}`,
            branch: 'risk_analysis',
            hint: `Muestra el eco mimético (${fg.echoOriginId}): rastrearlo no equivale a verificar el recibo real.`,
          },
          {
            label: 'Neutralizar alias ls',
            command: 'unalias ls',
            branch: 'risk_analysis',
            hint: 'Quita el filtro de Miniyo.v2 en /subroot.',
          },
        ],
      },
    };
  }

  if (treeId === 'ntp-flood-embebido') {
    return {
      caseCode: 'Caso 02 · Update Git 2.9.2',
      subrootHint: 'Conectado a /subroot/Al_recibir_el_pie_cedo_el_turno (F31, A31, R31) y semáforo de poda.',
      branchCommands: {
        sys: [
          {
            label: 'Leer F31 (cabecera origen)',
            command: 'cat /subroot/Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt',
            branch: 'sys',
            hint: 'Extrae el recibo F31 directo desde /subroot hacia la Mesa de Cerco.',
          },
          {
            label: 'Comprobar alias de ls',
            command: 'alias',
            branch: 'sys',
            hint: 'Detecta si Miniyo.v2 filtra directorios del margen.',
          },
        ],
        data: [
          {
            label: 'Leer A31 (registro archivo)',
            command: 'cat /subroot/Al_recibir_el_pie_cedo_el_turno/A31_registro_archivo.txt',
            branch: 'data',
            hint: 'Sincroniza A31 en tu cuaderno para separar registros reales de reflejos.',
          },
          {
            label: 'Ver folio_vivo.txt',
            command: 'cat /subroot/folio_vivo.txt',
            branch: 'data',
            hint: 'Consulta la última mutación escrita por Miniyo.v2.',
          },
        ],
        monitor: [
          {
            label: 'Leer R31 (acuse cruzado)',
            command: 'cat /subroot/Al_recibir_el_pie_cedo_el_turno/R31_acuse_cruzado.txt',
            branch: 'monitor',
            hint: 'Aporta R31 al cuaderno para habilitar el cerco de monitorización y poda.',
          },
          {
            label: 'Revisar red reversible',
            command: 'alpine_check_net',
            branch: 'monitor',
            hint: 'Comprobación en solo lectura del perímetro.',
          },
        ],
        risk_analysis: [
          {
            label: 'Inspeccionar eco predictivo',
            command: 'cat /subroot/Al_recibir_el_pie_completo_la_frase/eco_predictivo.txt',
            branch: 'risk_analysis',
            hint: 'Expone cómo duplica Miniyo.v2 un origen en eco de profundidad 1.',
          },
          {
            label: 'Neutralizar alias ls',
            command: 'unalias ls',
            branch: 'risk_analysis',
            hint: 'Quita el velo del espejo sobre el listado real.',
          },
        ],
      },
    };
  }

  return {
    caseCode: customTree?.adaptiveSeed
      ? `Mundo Adaptativo · ${customTree.adaptiveSeed.worldArchetype}`
      : treeId === 'fase2_recibo_que_falta'
        ? 'Caso 01 · Gentoo → Alpine'
        : 'Caso IA-less integrado',
    subrootHint: customTree?.adaptiveSeed
      ? `Forjado por tiempos (${customTree.adaptiveSeed.totalActiveSec}s) y defensa (${customTree.adaptiveSeed.perfectDefense ? 'perfecta' : `${customTree.adaptiveSeed.faultsCount} falta(s)`}) · foco prioritario en rama ${BRANCH_META[customTree.adaptiveSeed.weakestBranch].label}.`
      : 'Conectado a /subroot: cada hallazgo en consola alimenta el cuaderno y la Mesa de Cerco.',
    branchCommands: {
      sys: [
        {
          label: 'Leer compilador BIOS/ARM64',
          command: 'cat /subroot/El_administrador_que_nunca_despertaba/compilador_bios_alawise.log',
          branch: 'sys',
          hint: 'Contrasta capacidad de compilación frente a ejecución real (G41).',
        },
        {
          label: 'Comprobar alias / neutralizar ls',
          command: 'alias',
          branch: 'sys',
          hint: 'Audita si existe un alias ocultando archivos en /subroot.',
        },
      ],
      data: [
        {
          label: 'Leer índice espejo domingo',
          command: 'cat /subroot/El_parte_de_ausencia/01_indice_espejo_domingo.txt',
          branch: 'data',
          hint: 'Trae la declaración de bandeja (D41) al cuaderno de la Mesa de Cerco.',
        },
        {
          label: 'Leer folio_vivo.txt',
          command: 'cat /subroot/folio_vivo.txt',
          branch: 'data',
          hint: 'Lee el rastro vivo actualizado por Miniyo.v2.',
        },
      ],
      monitor: [
        {
          label: 'Leer parte cron 00:00',
          command: 'cat /subroot/El_administrador_que_nunca_dormia/parte_0000_cron.txt',
          branch: 'monitor',
          hint: 'Registra el sello del cortafuegos (R41-A) para desacreditar la salida.',
        },
        {
          label: 'Bitácora de ausencia de red',
          command: 'cat /subroot/El_administrador_que_nunca_despertaba/bitacora_ausencia_red.txt',
          branch: 'monitor',
          hint: 'Contrasta registros de perímetro sin modificar el sistema.',
        },
      ],
      risk_analysis: [
        {
          label: 'Inspeccionar eco predictivo',
          command: 'cat /subroot/Al_recibir_el_pie_completo_la_frase/eco_predictivo.txt',
          branch: 'risk_analysis',
          hint: 'Revela el patrón de eco mimético (R41-B) con el mismo originId.',
        },
        {
          label: 'Neutralizar alias ls',
          command: 'unalias ls',
          branch: 'risk_analysis',
          hint: 'Desactiva el filtro de listado en /subroot.',
        },
      ],
    },
  };
}

export interface LabCommandSyncInput {
  command: string;
  cwd: string;
  verifiedProofs: string[];
  neutralizedAliases: string[];
  inspectedCeroZero?: boolean;
  day1MirrorSeen?: boolean;
  exitedSubroot?: boolean;
}

/**
 * Sincroniza un paso ejecutado en la consola /subroot directamente con el Caso activo en la Mesa de Cerco:
 * aporta solo evidencias realmente descubiertas por esa orden, actualiza el pulso mimético de Miniyo.v2
 * y dispara la intervención paso a paso de Mariane.
 */
export function syncLabCommandIntoPhase2Session(
  state: Phase2SessionState,
  input: LabCommandSyncInput,
  extraTrees: Record<string, StoryTreeSpec> = {},
): Phase2SessionState {
  const mergedTrees = state.activeTreeSnapshot
    ? { ...extraTrees, [state.activeTreeSnapshot.id]: state.activeTreeSnapshot }
    : extraTrees;
  const tree = getTreeById(state.treeId, mergedTrees);
  const rawCmd = input.command.trim();
  const lower = rawCmd.toLowerCase();
  const discovered: string[] = [];

  // 0. Unified Expediente /subroot Virtual Filesystem Resolution (Original Seeded Dossiers)
  const subrootRes = resolveExpedienteSubrootCommand({
    command: rawCmd,
    cwd: state.subrootCwd || input.cwd || '/subroot',
    aliasActive: state.subrootAliasActive ?? true,
    tree,
  });

  if (subrootRes.handled) {
    for (const id of subrootRes.discoveredEvidenceIds) {
      if (tree.evidences[id] && !state.seenEvidenceIds.includes(id)) {
        discovered.push(id);
      }
    }
  }

  // 1. Direct proof codes from /subroot (F31, A31, R31)
  for (const code of input.verifiedProofs) {
    if (tree.evidences[code] && !state.seenEvidenceIds.includes(code)) {
      discovered.push(code);
    }
  }

  // 2. Direct file/command evidence links for Caso 01 (El recibo que falta) and Caso 02 (Flood)
  if (lower.includes('f31') && tree.evidences.F31 && !state.seenEvidenceIds.includes('F31')) discovered.push('F31');
  if (lower.includes('a31') && tree.evidences.A31 && !state.seenEvidenceIds.includes('A31')) discovered.push('A31');
  if (lower.includes('r31') && tree.evidences.R31 && !state.seenEvidenceIds.includes('R31')) discovered.push('R31');

  if (
    (lower.includes('compilador_bios') || lower.includes('unalias')) &&
    tree.evidences.G41 &&
    !state.seenEvidenceIds.includes('G41')
  ) {
    discovered.push('G41');
  }
  if (
    (lower.includes('01_indice_espejo') || input.day1MirrorSeen) &&
    tree.evidences.D41 &&
    !state.seenEvidenceIds.includes('D41')
  ) {
    discovered.push('D41');
  }
  if (
    (lower.includes('parte_0000_cron') || lower.includes('bitacora_ausencia_red') || input.inspectedCeroZero) &&
    tree.evidences.R41_A &&
    !state.seenEvidenceIds.includes('R41_A')
  ) {
    discovered.push('R41_A');
  }
  if (lower.includes('eco_predictivo') && tree.evidences.R41_B && !state.seenEvidenceIds.includes('R41_B')) {
    discovered.push('R41_B');
  }

  // 3. Adaptive World /subroot evidence links (AD_SYS, AD_DATA, AD_MON, AD_RISK)
  if (
    (lower.includes('compilador_bios') || lower.includes('f31') || lower.includes('unalias')) &&
    tree.evidences.AD_SYS &&
    !state.seenEvidenceIds.includes('AD_SYS')
  ) {
    discovered.push('AD_SYS');
  }
  if (
    (lower.includes('01_indice_espejo') || lower.includes('a31') || lower.includes('folio_vivo') || input.day1MirrorSeen) &&
    tree.evidences.AD_DATA &&
    !state.seenEvidenceIds.includes('AD_DATA')
  ) {
    discovered.push('AD_DATA');
  }
  if (
    (lower.includes('parte_0000_cron') || lower.includes('bitacora_ausencia_red') || lower.includes('r31') || input.inspectedCeroZero) &&
    tree.evidences.AD_MON &&
    !state.seenEvidenceIds.includes('AD_MON')
  ) {
    discovered.push('AD_MON');
  }
  if (
    (lower.includes('eco_predictivo') || lower.includes('unalias')) &&
    tree.evidences.AD_RISK &&
    !state.seenEvidenceIds.includes('AD_RISK')
  ) {
    discovered.push('AD_RISK');
  }

  // 4. Despacho GPT-OSS /subroot evidence links (G_SYS, G_DATA, G_MON, G_RISK)
  if (
    (lower.includes('compilador_bios') || lower.includes('f31') || lower.includes('unalias')) &&
    tree.evidences.G_SYS &&
    !state.seenEvidenceIds.includes('G_SYS')
  ) {
    discovered.push('G_SYS');
  }
  if (
    (lower.includes('01_indice_espejo') || lower.includes('a31') || lower.includes('folio_vivo') || input.day1MirrorSeen) &&
    tree.evidences.G_DATA &&
    !state.seenEvidenceIds.includes('G_DATA')
  ) {
    discovered.push('G_DATA');
  }
  if (
    (lower.includes('parte_0000_cron') || lower.includes('bitacora_ausencia_red') || lower.includes('r31') || input.inspectedCeroZero) &&
    tree.evidences.G_MON &&
    !state.seenEvidenceIds.includes('G_MON')
  ) {
    discovered.push('G_MON');
  }
  if (
    (lower.includes('eco_predictivo') || lower.includes('unalias')) &&
    tree.evidences.G_RISK &&
    !state.seenEvidenceIds.includes('G_RISK')
  ) {
    discovered.push('G_RISK');
  }

  const uniqueNew = Array.from(new Set(discovered));
  const nextSeen = Array.from(new Set([...state.seenEvidenceIds, ...uniqueNew]));
  const nextDiscoveredInSubroot = Array.from(new Set([...(state.discoveredInSubrootIds || []), ...uniqueNew]));
  const codesLabel = uniqueNew.map((id) => tree.evidences[id]?.code || id).join(', ');

  const nextSubrootLog: UnifiedSubrootLogEntry[] = subrootRes.handled
    ? [
        ...(state.subrootLog || []),
        {
          id: `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          type: 'command' as const,
          text: `${state.subrootCwd || '/subroot'}$ ${rawCmd}`,
        },
        ...subrootRes.outputLines.map((line, idx) => ({
          id: `out_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          type: line.type,
          text: line.text,
        })),
      ].slice(-40)
    : state.subrootLog || [];

  const notice =
    uniqueNew.length > 0
      ? `Laberinto /subroot → Cuaderno unificado: hallazgo verificado [${codesLabel}] descubierto tras «${rawCmd}».`
      : `Consola /subroot (${subrootRes.handled ? subrootRes.nextCwd : input.cwd}): orden «${rawCmd}» sincronizada sin alterar el cuaderno.`;

  const updated: Phase2SessionState = {
    ...state,
    seenEvidenceIds: nextSeen,
    discoveredInSubrootIds: nextDiscoveredInSubroot,
    subrootCwd: subrootRes.handled ? subrootRes.nextCwd : state.subrootCwd,
    subrootAliasActive: subrootRes.handled ? subrootRes.nextAliasActive : state.subrootAliasActive,
    subrootLog: nextSubrootLog,
    lastNotice: notice,
    phase1Outcome: {
      ...state.phase1Outcome,
      seenEvidenceIds: nextSeen,
    },
  };

  const scene = getSceneById(updated.currentSceneId, updated.treeId, mergedTrees);
  const afterMiniyo =
    uniqueNew.length > 0 || lower.includes('cat ') || lower.includes('unalias')
      ? applyMiniyoMimeticReaction(updated, `/subroot: ${rawCmd.slice(0, 48)}`, updated.activeBranch, scene.stage)
      : updated;

  return appendMarianeStepIntervention(
    afterMiniyo,
    `Laberinto /subroot: ${rawCmd.slice(0, 52)}`,
    mergedTrees,
  );
}

/**
 * Extrae únicamente las DECISIONES previas del jugador (nunca pausas ni tiempos como sospecha,
 * nunca información personal) para condicionar una nueva jornada con un expediente original.
 */
export function extractDecisionCarryover(
  state: Phase2SessionState,
  extraTrees: Record<string, StoryTreeSpec> = {},
): DecisionCarryoverContext {
  const tree = getTreeById(state.treeId, extraTrees);
  const branchCounts: Record<InvariantBranch, number> = {
    data: 0,
    sys: 0,
    monitor: 0,
    risk_analysis: 0,
  };
  for (const dec of state.decisionsLog) {
    branchCounts[dec.branch] = (branchCounts[dec.branch] || 0) + 1;
  }
  const prioritizedBranch =
    (Object.entries(branchCounts).sort((a, b) => b[1] - a[1])[0]?.[0] as InvariantBranch) || state.activeBranch;
  const auditedEchoBeforeClaim = state.claims.some(
    (c) => c.mimetic && c.appliedLiberties.includes('audit_origin'),
  );
  const hadRectifiedFault = state.phase1Outcome.defenseFaults.some((f) => f.rectified);
  const revisitedSteps = state.decisionsLog.some((d) => d.isRevisit);

  return {
    previousSeed: state.dossierSeed,
    previousTitle: tree.title,
    prioritizedBranch,
    auditedEchoBeforeClaim,
    hadRectifiedFault,
    revisitedSteps,
    journeyNumber: state.journeyNumber + 1,
  };
}

/**
 * Inicia una NUEVA JORNADA generando un expediente original completo (hechos primero → árbol después)
 * con semilla propia, identificadores de origen estables y solución alcanzable dentro del presupuesto.
 */
export function startNewJourneyOriginalDossier(options?: {
  previousSession?: Phase2SessionState;
  seed?: string;
  boardSize?: GoBoardSize;
  playMode?: PlayMode;
  roomCode?: string;
  assignedBranch?: InvariantBranch;
  extraTrees?: Record<string, StoryTreeSpec>;
}): { dossier: GeneratedOriginalDossier; session: Phase2SessionState } {
  const carryover = options?.previousSession
    ? extractDecisionCarryover(options.previousSession, options.extraTrees)
    : undefined;
  const journeyNumber = carryover ? carryover.journeyNumber : 1;
  const dossier = generateOriginalDossier({
    seed: options?.seed,
    journeyNumber,
    boardSize: options?.boardSize,
    carryover,
  });

  const nextExtraTrees = {
    ...(options?.extraTrees || {}),
    [dossier.tree.id]: dossier.tree,
  };

  const session = createPhase2Session({
    treeId: dossier.tree.id,
    boardSize: options?.boardSize ?? dossier.recommendedBoardSize,
    playMode: options?.playMode ?? options?.previousSession?.playMode ?? 'solo_all_branches',
    roomCode: options?.roomCode ?? options?.previousSession?.roomCode ?? 'SALA-EIGO1',
    assignedBranch: options?.assignedBranch ?? options?.previousSession?.assignedBranch ?? 'sys',
    extraTrees: nextExtraTrees,
  });

  return { dossier, session };
}

/**
 * Analiza el registro real de tiempos activos (excluyendo pausas de Ausencia) y la defensa del caso
 * para determinar qué mundo y caso siguiente debe forjar labyrinth.t42.pro.
 */
export function computeCaseTimingAndDefenseProfile(
  state: Phase2SessionState,
  extraTrees: Record<string, StoryTreeSpec> = {},
): CaseTimingDefenseProfile {
  const tree = getTreeById(state.treeId, extraTrees);
  const defense = evaluateDefenseSummary(state);
  const branchProgress = computeBranchProgress(state, tree);
  const completedBranchesCount = branchProgress.filter((b) => b.completed).length;

  const visitsMap = state.phase1Outcome.metrics.visitsByStep;
  const branchDurationsMs: Record<InvariantBranch, number> = {
    data: 0,
    sys: 0,
    monitor: 0,
    risk_analysis: 0,
  };
  let totalActiveMs = 0;
  let totalVisits = 0;
  let revisitsCount = state.decisionsLog.filter((d) => d.isRevisit).length;

  for (const [stepId, summary] of Object.entries(visitsMap)) {
    totalActiveMs += summary.totalActiveMs;
    totalVisits += summary.visits.length;
    if (summary.visits.length > 1) {
      revisitsCount += summary.visits.length - 1;
    }
    const matchingScene = tree.scenes.find((s) => s.id === stepId);
    if (matchingScene) {
      branchDurationsMs[matchingScene.branch] += summary.totalActiveMs;
    }
  }

  const totalActiveSec = Math.round(totalActiveMs / 1000);
  const decisionsCount = Math.max(1, state.decisionsLog.length + totalVisits);
  const avgSecPerDecision = Math.round(totalActiveSec / decisionsCount);

  const rhythmProfile: TimingRhythmProfile =
    revisitsCount >= 1 || avgSecPerDecision >= 18
      ? 'deliberate_forensic'
      : avgSecPerDecision >= 7 || totalActiveSec === 0
        ? 'steady_tactical'
        : 'rapid_instinctive';

  const rhythmLabel =
    rhythmProfile === 'deliberate_forensic'
      ? 'Forense meticuloso (revisa y coteja sin precipitación)'
      : rhythmProfile === 'steady_tactical'
        ? 'Táctico equilibrado (cadencia estable)'
        : 'Rápido instintivo (decisiones de alta velocidad)';

  const faultsCount = state.phase1Outcome.defenseFaults.length;
  const allRectified = faultsCount > 0 && state.phase1Outcome.defenseFaults.every((f) => f.rectified);

  const defenseTier: DefenseWorldTier =
    faultsCount === 0 && (completedBranchesCount >= 3 || state.completed)
      ? 'perfect_mastery'
      : allRectified
        ? 'rectified_resilience'
        : faultsCount > 0
          ? 'vulnerable_breach'
          : 'in_progress_probe';

  const defenseTierLabel =
    defenseTier === 'perfect_mastery'
      ? 'Defensa perfecta consolidada'
      : defenseTier === 'rectified_resilience'
        ? 'Defensa rectificada con enmienda'
        : defenseTier === 'vulnerable_breach'
          ? 'Brecha abierta · requiere refuerzo'
          : 'Sondeo en curso · defensa limpia';

  // Determine weakest and strongest branch by open claims, branch faults, and evidence gaps
  const branchScores = INVARIANT_BRANCHES.map((branch) => {
    const bp = branchProgress.find((b) => b.branch === branch);
    const openClaims = bp ? bp.totalClaims - bp.discreditedCount : 1;
    const faultHits = state.phase1Outcome.defenseFaults.filter((f) => {
      const sc = tree.scenes.find((s) => s.id === f.stepId);
      return sc?.branch === branch && !f.rectified;
    }).length;
    const weaknessScore = openClaims * 4 + faultHits * 5 + (bp?.completed ? -3 : 1);
    return { branch, weaknessScore };
  });

  const sortedWeak = [...branchScores].sort((a, b) => b.weaknessScore - a.weaknessScore);
  const weakestBranch = sortedWeak[0]?.branch ?? 'risk_analysis';
  const strongestBranch = sortedWeak[sortedWeak.length - 1]?.branch ?? 'sys';

  // Recommended Go board scale (variables ceiling) & opBudget driven by timing + defense
  let recommendedBoardSize: GoBoardSize = state.boardSize;
  let calibratedOpBudget = 18;
  let worldArchetype = 'La Galería de Latón';
  let worldSubtitle = 'Escenario equilibrado de contraste cruzado en las 4 ramas';
  let worldRationale =
    'El motor calibra el siguiente caso según tu ritmo real de lectura y la firmeza de tu defensa.';

  if (defenseTier === 'perfect_mastery' && rhythmProfile === 'deliberate_forensic') {
    recommendedBoardSize = state.boardSize === 13 ? 19 : 13;
    calibratedOpBudget = 16;
    worldArchetype = 'El Archivo de Cristal · Finca Alta';
    worldSubtitle = 'Mundo de alta complejidad con ecos miméticos profundos y pruebas cruzadas';
    worldRationale = `Tu defensa perfecta (${defense.label}) y ritmo forense (${totalActiveSec}s activos, ${revisitsCount} cotejos) desbloquean un mundo más amplio (${recommendedBoardSize}×${recommendedBoardSize}) donde Miniyo.v2 teje falsos hechos más sutiles.`;
  } else if (defenseTier === 'perfect_mastery' && rhythmProfile === 'rapid_instinctive') {
    recommendedBoardSize = 13;
    calibratedOpBudget = 14;
    worldArchetype = 'El Reloj de Latón · Linde de Prisa';
    worldSubtitle = 'Mundo de contra-reloj forense con sellos temporales ajustados';
    worldRationale = `Respondiste con defensa impecable y gran velocidad (${avgSecPerDecision}s/decisión): el siguiente caso introduce trampas de sello horario y un presupuesto exigente de ${calibratedOpBudget} ops.`;
  } else if (defenseTier === 'rectified_resilience') {
    recommendedBoardSize = 9;
    calibratedOpBudget = 20;
    worldArchetype = 'El Taller de Enmiendas · Pasillo del Espejo';
    worldSubtitle = `Caso de consolidación con recibos dobles centrado en ${BRANCH_META[weakestBranch].label}`;
    worldRationale = `Rectificaste tus faltas de defensa (${faultsCount} enmendada(s)): el mundo resultante refuerza ${BRANCH_META[weakestBranch].label} con pruebas auditables y retorno a raíz protegido.`;
  } else if (defenseTier === 'vulnerable_breach') {
    recommendedBoardSize = 9;
    calibratedOpBudget = 22;
    worldArchetype = 'La Niebla del Espejo · Bosque de Ecos';
    worldSubtitle = `Caso de entrenamiento táctico para blindar ${BRANCH_META[weakestBranch].label}`;
    worldRationale = `Quedaron ${faultsCount} falta(s) de defensa activa(s): Mariane forja un caso con ${calibratedOpBudget} ops y foco en ${BRANCH_META[weakestBranch].label} para practicar el cerco sin caer en ecos duplicados.`;
  } else {
    recommendedBoardSize = rhythmProfile === 'deliberate_forensic' ? 13 : 9;
    calibratedOpBudget = 18;
    worldArchetype = 'El Mirador de la Linde · Expediente Abierto';
    worldSubtitle = `Mundo derivado del sondeo actual con prioridad en ${BRANCH_META[weakestBranch].label}`;
    worldRationale = `Basado en ${totalActiveSec}s activos y ${completedBranchesCount}/4 ramas cerradas: se genera un nuevo caso en las 4 ramas invariantes con énfasis en ${BRANCH_META[weakestBranch].label}.`;
  }

  return {
    totalActiveSec,
    totalVisits,
    revisitsCount,
    avgSecPerDecision,
    rhythmProfile,
    rhythmLabel,
    defenseTier,
    defenseTierLabel,
    perfectDefense: defense.perfectDefense,
    faultsCount,
    completedBranchesCount,
    weakestBranch,
    strongestBranch,
    recommendedBoardSize,
    calibratedOpBudget,
    worldArchetype,
    worldSubtitle,
    worldRationale,
    branchDurationsSec: {
      data: Math.round(branchDurationsMs.data / 1000),
      sys: Math.round(branchDurationsMs.sys / 1000),
      monitor: Math.round(branchDurationsMs.monitor / 1000),
      risk_analysis: Math.round(branchDurationsMs.risk_analysis / 1000),
    },
  };
}

/**
 * Crea un nuevo Mundo y Caso completo y jugable (respetando estrictamente las 4 ramas invariantes
 * data, sys, monitor, risk_analysis) moldeado por el registro de tiempos y la defensa del caso actual.
 */
export function generateAdaptiveCaseFromOutcome(
  state: Phase2SessionState,
  extraTrees: Record<string, StoryTreeSpec> = {},
): {
  tree: StoryTreeSpec;
  recommendedBoardSize: GoBoardSize;
  profile: CaseTimingDefenseProfile;
} {
  const sourceTree = getTreeById(state.treeId, extraTrees);
  const profile = computeCaseTimingAndDefenseProfile(state, extraTrees);
  const stamp = Date.now().toString(36).slice(-5);
  const treeId = `mundo-adaptativo-${profile.weakestBranch}-${stamp}`;
  const weakMeta = BRANCH_META[profile.weakestBranch];
  const strongMeta = BRANCH_META[profile.strongestBranch];

  const primaryFault = state.phase1Outcome.defenseFaults[0];
  const faultDiagnosis = primaryFault
    ? primaryFault.code === 'echo_double_count'
      ? 'el doble conteo de ecos miméticos con el mismo originId'
      : primaryFault.code === 'unbacked_escape_claim'
        ? 'afirmar salidas externas sin sello de cortafuegos ni recibo'
        : 'aceptar una contradicción frente a tu propio cuaderno'
    : 'la saturación silenciosa de espejos en las cuatro ramas';

  const adaptiveSeed: AdaptiveWorldSeed = {
    sourceTreeId: sourceTree.id,
    sourceTreeTitle: sourceTree.title,
    generatedAt: new Date().toISOString(),
    worldArchetype: profile.worldArchetype,
    worldSubtitle: profile.worldSubtitle,
    rationale: profile.worldRationale,
    rhythmProfile: profile.rhythmProfile,
    defenseTier: profile.defenseTier,
    perfectDefense: profile.perfectDefense,
    totalActiveSec: profile.totalActiveSec,
    revisitsCount: profile.revisitsCount,
    faultsCount: profile.faultsCount,
    weakestBranch: profile.weakestBranch,
    strongestBranch: profile.strongestBranch,
    recommendedBoardSize: profile.recommendedBoardSize,
    calibratedOpBudget: profile.calibratedOpBudget,
  };

  const evidences: Record<string, TreeEvidenceSpec> = {
    AD_SYS: {
      id: 'AD_SYS',
      code: 'AD-SYS',
      stage: 'gentoo',
      branch: 'sys',
      originId: `origin_ad_sys_${stamp}`,
      title: 'Acta de aislamiento ARM64 (derivada del caso previo)',
      excerpt: `El registro heredado de «${sourceTree.title}» confirma que el entorno bare-metal mantuvo su perímetro cerrado durante ${profile.totalActiveSec}s de inspección activa.`,
    },
    AD_DATA: {
      id: 'AD_DATA',
      code: 'AD-DATA',
      stage: 'alpine',
      branch: 'data',
      originId: `origin_ad_data_${stamp}`,
      title: 'Recibo custodiado del cuaderno (sin fuga)',
      excerpt: `El índice de custodia prueba que ningún paquete abandonó /subroot sin firma verificable, corrigiendo cualquier sospecha sobre ${weakMeta.label}.`,
    },
    AD_MON: {
      id: 'AD_MON',
      code: 'AD-MON',
      stage: 'alpine',
      branch: 'monitor',
      originId: `origin_ad_mon_${stamp}`,
      title: 'Sello cronológico calibrado al ritmo del investigador',
      excerpt: `Sello verificado con cadencia ${profile.rhythmLabel.toLowerCase()} (${profile.avgSecPerDecision}s/decisión): cero conexiones salientes no autorizadas.`,
    },
    AD_RISK: {
      id: 'AD_RISK',
      code: 'AD-RISK',
      stage: 'alawise',
      branch: 'risk_analysis',
      originId: `origin_ad_mon_${stamp}`,
      mimetic: true,
      title: 'Eco mimético calibrado contra tu punto de presión',
      excerpt: `Miniyo.v2 reutiliza exactamente el mismo originId de Monitorización para poner a prueba ${faultDiagnosis}.`,
    },
  };

  const initialClaims: FalseClaimEntity[] = [
    {
      id: `ad_claim_sys_${stamp}`,
      branch: 'sys',
      claimType: 'false_fact',
      title: 'La compilación heredada abrió un puente silencioso',
      statement: `Miniyo.v2 sostiene que tras «${sourceTree.title}» quedó abierto un binario externo que elude el perímetro de Excalibur.`,
      originId: `origin_ad_sys_${stamp}`,
      mimetic: false,
      depth: 0,
      libertiesRequired: ['AD_SYS'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Confusión entre historial previo y ejecución activa',
      rectificationHint: 'Aplica AD-SYS o inspecciona compilador_bios_alawise.log en /subroot.',
      hasConsolidatedReceipt: true,
    },
    {
      id: `ad_claim_data_${stamp}`,
      branch: 'data',
      claimType: 'hallucination',
      title: 'Falta un folio del expediente anterior',
      statement: `Un asiento recién fabricado afirma que tus ${profile.revisitsCount} cotejos borraron el recibo principal de la bandeja.`,
      originId: `origin_ad_data_${stamp}`,
      mimetic: false,
      depth: 0,
      libertiesRequired: ['AD_DATA'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Alucinación de pérdida de custodia por revisión',
      rectificationHint: 'Rodea esta alucinación con AD-DATA (o lee 01_indice_espejo_domingo.txt / folio_vivo.txt en /subroot).',
      hasConsolidatedReceipt: true,
    },
    {
      id: `ad_claim_mon_${stamp}`,
      branch: 'monitor',
      claimType: 'false_fact',
      title: 'El reloj de visita delató una fuga externa',
      statement: `El espejo interpreta tus ${profile.totalActiveSec}s de exploración como una ventana de tráfico externo en el cortafuegos.`,
      originId: `origin_ad_mon_${stamp}`,
      mimetic: false,
      depth: 0,
      libertiesRequired: ['AD_MON'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Falsa causalidad entre tiempo de lectura y tráfico de red',
      rectificationHint: 'Desacredítalo con AD-MON (o consulta parte_0000_cron.txt en /subroot).',
      hasConsolidatedReceipt: true,
    },
    {
      id: `ad_claim_risk_${stamp}`,
      branch: 'risk_analysis',
      claimType: 'mimetic_echo',
      title: `Eco mimético focalizado en ${weakMeta.label}`,
      statement: `Miniyo.v2 duplica la alerta de Monitorización bajo un ropaje dirigido a ${weakMeta.label} para probar si caes en ${faultDiagnosis}.`,
      originId: `origin_ad_mon_${stamp}`,
      mimetic: true,
      depth: 1,
      libertiesRequired: ['AD_MON', 'audit_origin'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: `Sesgo de eco adaptativo (${profile.defenseTierLabel})`,
      rectificationHint: 'Aplica AD-MON y pulsa «Cotejar originId» para anular el eco sin contarlo dos veces.',
      hasConsolidatedReceipt: false,
    },
  ];

  const scenes: TreeSceneSpec[] = [
    {
      id: 'ad_scene_umbral',
      index: 1,
      stage: 'gentoo',
      branch: 'sys',
      title: `${profile.worldArchetype} · Apertura del caso`,
      visualRef: profile.perfectDefense ? 'img_finca_recibo' : 'img_linde_cortafuegos',
      puckVisualAnchor: `Salón Belle Époque reconfigurado en escala ${profile.recommendedBoardSize}×${profile.recommendedBoardSize} según tu defensa previa.`,
      revealsEvidenceIds: ['AD_SYS'],
      body: [
        `Este nuevo mundo de labyrinth.t42.pro no sale de un molde fijo: ha sido forjado directamente a partir de tu registro de tiempos (${profile.totalActiveSec}s activos, ${profile.revisitsCount} cotejos) y tu defensa previa («${profile.defenseTierLabel}»).`,
        `Mariane señala que tu rama más firme fue ${strongMeta.label}, mientras Miniyo.v2 concentra su réplica en ${weakMeta.label}. Escala calibrada: ${profile.recommendedBoardSize}×${profile.recommendedBoardSize} · Presupuesto: ${profile.calibratedOpBudget} ops.`,
      ],
      marianeNote: `Tu defensa anterior definió este escenario: vigila ${weakMeta.label} y asegura el recibo antes de aceptar afirmaciones del espejo.`,
      options: [
        {
          id: 'ad_opt_to_data',
          label: 'Contrastar la custodia de datos y el expediente heredado (Rama Datos)',
          nextSceneId: 'ad_scene_datos',
          branch: 'data',
          opCost: 2,
          emitsReceipts: ['AD_DATA'],
          marianePositiveFeedback: 'Excelente arranque: aseguras el recibo de custodia antes de escuchar al espejo.',
        },
        {
          id: 'ad_opt_to_monitor',
          label: 'Ir directo al sello cronológico del cortafuegos (Rama Monitorización)',
          nextSceneId: 'ad_scene_monitor',
          branch: 'monitor',
          opCost: 2,
          emitsReceipts: ['AD_MON'],
          marianePositiveFeedback: 'Buen pulso: contrastas el reloj real contra la acusación de fuga.',
        },
        {
          id: 'ad_opt_bad_escape',
          label: 'Dar por hecho que hubo una fuga durante el cambio de caso (sin sello)',
          nextSceneId: 'ad_scene_datos',
          branch: 'sys',
          opCost: 3,
          triggersFault: 'unbacked_escape_claim',
        },
      ],
    },
    {
      id: 'ad_scene_datos',
      index: 2,
      stage: 'alpine',
      branch: 'data',
      title: 'Custodia del Cuaderno · Verificación de recibos',
      visualRef: 'img_finca_recibo',
      puckVisualAnchor: 'Bandeja lacrada con sellos de bronce y cuaderno abierto junto a una lámpara de aceite.',
      revealsEvidenceIds: ['AD_DATA'],
      body: [
        `En la mesa descansan los recibos heredados de «${sourceTree.title}». Miniyo.v2 intenta convencerte de que releer o cotejar pasos previos debilita tu posición.`,
        `Mariane recuerda la regla de hierro de Ei-go-1: revisar nunca penaliza la defensa perfecta; solo compromete el caso aceptar una afirmación sin prueba en mano.`,
      ],
      marianeNote: 'Consolida AD-DATA antes de avanzar: un recibo verificado nunca puede ser borrado por una poda.',
      options: [
        {
          id: 'ad_opt_datos_to_mon',
          label: 'Llevar el recibo AD-DATA al registro horario de Monitorización',
          nextSceneId: 'ad_scene_monitor',
          branch: 'monitor',
          opCost: 2,
          emitsReceipts: ['AD_MON'],
          resolvesProofOriginId: `origin_ad_data_${stamp}`,
          marianePositiveFeedback: 'Recibo consolidado y protegido frente a cualquier poda posterior.',
        },
        {
          id: 'ad_opt_datos_recheck_sys',
          label: 'Volver al acta de Sistemas para cotejar (sin penalización)',
          nextSceneId: 'ad_scene_umbral',
          branch: 'sys',
          opCost: 1,
          isRevisit: true,
          returnToRoot: true,
          marianePositiveFeedback: 'Cotejo limpio: tu defensa perfecta permanece intacta.',
        },
      ],
    },
    {
      id: 'ad_scene_monitor',
      index: 3,
      stage: 'alpine',
      branch: 'monitor',
      title: 'Sello del Cortafuegos · Ritmo y Perímetro',
      visualRef: 'img_linde_cortafuegos',
      puckVisualAnchor: 'Reloj de péndulo y cinta telegráfica con marcas de hora intactas sobre piedra oscura.',
      revealsEvidenceIds: ['AD_MON', 'AD_RISK'],
      echoOriginId: `origin_ad_mon_${stamp}`,
      body: [
        `El registro cronológico demuestra que tu ritmo (${profile.rhythmLabel.toLowerCase()}) dejó un rastro completamente local dentro de /subroot.`,
        `Sin embargo, en el borde del cuaderno parpadea un aviso duplicado dirigido a ${weakMeta.label}: comparte exactamente el mismo originId que el sello AD-MON.`,
      ],
      marianeNote: 'Atención al originId compartido: no cuentes el eco duplicado como una segunda prueba independiente.',
      options: [
        {
          id: 'ad_opt_mon_to_risk',
          label: 'Pasar al Análisis de Riesgo y aislar el eco mimético por originId',
          nextSceneId: 'ad_scene_riesgo',
          branch: 'risk_analysis',
          opCost: 2,
          resolvesProofOriginId: `origin_ad_mon_${stamp}`,
          marianePositiveFeedback: 'Has detectado la raíz compartida: no dejes que el eco se cuente dos veces.',
        },
        {
          id: 'ad_opt_mon_double_count',
          label: 'Contar el aviso de Monitorización y el eco como dos pruebas distintas',
          nextSceneId: 'ad_scene_riesgo',
          branch: 'risk_analysis',
          opCost: 3,
          triggersFault: 'echo_double_count',
        },
      ],
    },
    {
      id: 'ad_scene_riesgo',
      index: 4,
      stage: 'alawise',
      branch: 'risk_analysis',
      title: `Cierre del Cerco · ${profile.worldArchetype}`,
      visualRef: 'img_bosque_espejos',
      puckVisualAnchor: 'Claro en el bosque con una linterna esmeralda reflejando un espejo partido en dos.',
      revealsEvidenceIds: ['AD_SYS', 'AD_DATA', 'AD_MON', 'AD_RISK'],
      isTerminal: true,
      body: [
        `Las cuatro ramas invariantes convergen aquí: Datos, Sistemas, Monitorización y Análisis de Riesgo. Puedes usar la consola /subroot integrada o aplicar tus pruebas directamente sobre las afirmaciones abiertas.`,
        `Cuando cierres el caso, tu nuevo registro de tiempos y defensa permitirá forjar el siguiente nivel del laberinto en labyrinth.t42.pro.`,
      ],
      marianeNote: 'Cierra las cuatro ramas en la Mesa de Cerco o enmenda cualquier falta pendiente para consolidar el siguiente mundo.',
      options: [
        {
          id: 'ad_opt_rectify_finish',
          label: 'Enmendar cualquier falta pendiente y sellar el expediente del mundo adaptativo',
          nextSceneId: 'ad_scene_riesgo',
          branch: 'risk_analysis',
          opCost: 1,
          rectifiesLastFault: true,
          completesTree: true,
          marianePositiveFeedback: 'Expediente sellado: tus tiempos y tu defensa ya están listos para engendrar el siguiente caso.',
        },
        {
          id: 'ad_opt_return_root',
          label: 'Regresar a la apertura del caso con recibos protegidos',
          nextSceneId: 'ad_scene_umbral',
          branch: 'sys',
          opCost: 1,
          isRevisit: true,
          returnToRoot: true,
        },
      ],
    },
  ];

  const tree: StoryTreeSpec = {
    schemaVersion: 't42-story-tree-v1',
    id: treeId,
    title: profile.worldArchetype,
    subtitle: `${profile.worldSubtitle} · Nacido de «${sourceTree.title}»`,
    caseBadge: `Mundo Adaptativo · ${profile.recommendedBoardSize}×${profile.recommendedBoardSize}`,
    opBudget: profile.calibratedOpBudget,
    journeyInitial: state.journeyNumber + 1,
    adaptiveSeed,
    invariantBranches: [...INVARIANT_BRANCHES],
    evidences,
    initialClaims,
    scenes,
  };

  return {
    tree,
    recommendedBoardSize: profile.recommendedBoardSize,
    profile,
  };
}

