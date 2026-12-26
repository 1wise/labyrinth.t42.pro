export type GameMode = 'INTRO' | 'EXPLORING' | 'CONFRONTATION' | 'VICTORY' | 'DEFEAT';

export type ActiveView =
  | 'ipxe'
  | 'libro'
  | 'fase2_go'
  | 'equipos'
  | 'workstation'
  | 'mesa_te'
  | 'cuaderno'
  | 'dosier'
  | 'descargas';

export type EntryTrack = 'novice' | 'ipxe_vm';

export type ReadingLayout = 'split' | 'book_only' | 'terminal_only';

export type TreePhase = 1 | 2 | 3 | 4;

/** Los tres pilares de contraste en la Audiencia de Revisión 2.6 */
export type PillarId = 'aislamiento' | 'asimetria_fechas' | 'verificacion_cruzada';

/** Las 5 gemas de AlaWise en su orden canónico estricto */
export type GemId = 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise';

/** Seis perspectivas de lectura: siempre letra + color, nunca solo color */
export type PerspectiveId = 'D' | 'S' | 'M' | 'P' | 'C' | 'H';

/** Roles narrativos desacoplados del modelo o proveedor IA */
export type VoiceId = 'voz_archivo' | 'voz_diario' | 'maria' | 'mateo';

/** Motores / proveedores seleccionables de forma explícita (sin fallback silencioso) */
export type ProviderId =
  | 'guion_local'
  | 'excalibur_local'
  | 'gemini'
  | 'ask_jeeves'
  | 'openai'
  | 'deepseek'
  | 'mistral'
  | 'anthropic'
  | 'xai';

/** Identificadores heredados para compatibilidad con exportaciones */
export type CronistaId = 'gemini' | 'grok' | 'claude';
export type AngelitoId = 'maria_gpt' | 'confucio_deepseek' | 'francisco_qwen' | 'cyrano_mistral';

export interface PerspectiveDef {
  id: PerspectiveId;
  letter: PerspectiveId;
  colorName: string;
  hex: string;
  label: string;
  question: string;
}

export interface ObservationDef {
  id: string;
  code: string;
  title: string;
  excerpt: string;
  sourcePath: string;
  pillarHint: PillarId;
  /** Clasificación forense: observación verificable o testimonio de voz */
  kind: 'observacion' | 'testimonio';
  /** Fecha/hora real de escritura (si se conoce) */
  writtenAt?: string;
  /** Orden cronológico real de escritura (1..N) */
  writtenOrder?: number;
  /** Fecha/hora de incorporación en el espejo */
  ingestedAt?: string;
  /** Orden de incorporación en el espejo (1..N) */
  ingestedOrder?: number;
  /** Equipo o lugar de origen */
  originHost?: 'rellano' | 'pasarela' | 'bebe' | 'cari' | 'taller';
  /** Autor o sistema emisor */
  author?: string;
}

export interface EvidencePhotoDef {
  id: string;
  filename: string;
  title: string;
  timestamp: string;
  workRef: string;
  imageUrl: string;
  caption: string;
  unlocksObservationId: string;
}

export interface ChapterMeta {
  number: string;
  title: string;
  workRef: string;
  epigraph: string;
  narrative: string[];
  photoId?: string;
}

export interface TerminalEntry {
  id: string;
  type: 'command' | 'output' | 'system' | 'error' | 'clue' | 'mutation' | 'trap' | 'portal';
  text: string;
  cwd?: string;
}

export interface CustomNote {
  id: string;
  text: string;
  createdAt: string;
  category: 'observacion' | 'testimonio' | 'hipotesis';
  perspectiveId?: PerspectiveId;
}

export interface ManualDeduction {
  id: string;
  createdAt: string;
  claim: string;
  evidenceCodes: string[];
  gemTarget: GemId;
  status: 'verificada' | 'pendiente';
  feedback: string;
}

export interface EventAuditEntry {
  id: string;
  timestamp: string;
  phase: 'Prólogo' | 'Fase I' | 'Fase II' | 'Fase III' | 'Ronda 42h' | 'Audiencia' | 'Mesa de Voces';
  actor: string;
  action: string;
  consequence: string;
}

export interface ConfrontationTurn {
  id: string;
  sender: 'player' | 'core';
  voiceId?: VoiceId;
  providerUsed?: ProviderId;
  text: string;
  evidenceCode?: string;
  pillarResolved?: PillarId;
  modeTag?: string;
}

export interface VoiceDialogueTurn {
  id: string;
  createdAt: string;
  voiceId: VoiceId;
  providerRequested: ProviderId;
  providerEffective: ProviderId;
  prompt: string;
  reply: string;
  boundaryNote: string;
  gemSuggested?: GemId;
}

/** Estado del prólogo público sin spoilers («La hora del cuarto») */
export interface PrologueState {
  noticeRead: boolean;
  inspectedTestimonies: Array<'ines' | 'pau' | 'luz' | 'guillermo'>;
  independentSourceAnswer: 1 | 2 | 3 | null;
  independentSourceSolved: boolean;
  independentSourceFeedback: string | null;
  timelineChoice: 'antes' | 'despues' | 'no_se_sabe' | null;
  timelineSolved: boolean;
  timelineFeedback: string | null;
  puckSilent: boolean;
  puckHintsShown: number;
  solved: boolean;
  foxPreliminaryCredited: boolean;
}

/** Sellos del billete de La Marmota (Serie 43) emitidos en fox.t42.pro/caza.html */
export type FoxTicketSeal = 'mano' | 'golpes' | 'freno';

export type FoxVerificationMethod =
  | 'clave_libro'
  | 'clave_demo'
  | 'billete_jardin'
  | 'handoff_url'
  | 'handoff_postmessage'
  | 'handoff_server_transfer'
  | 'sesion_importada';

export interface FoxBookChapter {
  index: number;
  title: string;
  choice?: string;
  text: string;
}

/** Paquete completo extensible t42-fox-handoff-v2 transmitido de servidor a servidor o cliente */
export interface FoxBookBundle {
  schemaVersion: string;
  handoffId?: string;
  sourceServer?: string;
  receivedAt?: string;
  bookTitle?: string;
  bookEdition?: string;
  bookFullText?: string;
  bookChapters?: FoxBookChapter[];
  bookChoices?: string[];
  teamName?: string;
  teamMembers?: string[];
  extraData?: Record<string, unknown>;
}

/** Acreditación de la fase previa obligatoria en fox.t42.pro (v1 clave + v2 libro entero y equipo) */
export interface FoxAccessState {
  verified: boolean;
  method: FoxVerificationMethod | null;
  bookKeyGrouped: string | null;
  bookPagesCount: number;
  ticketSeal: FoxTicketSeal | null;
  stationName: string;
  travelerAlias: string;
  verifiedAt: string | null;
  embeddedInFox: boolean;
  /** Identificador de transferencia servidor-a-servidor (POST /api/fox-handoff/transfer) */
  handoffId?: string | null;
  /** Paquete completo del libro, equipo y datos extensibles para futuras versiones */
  fullBook?: FoxBookBundle | null;
  /** Indica si ya se forjó el guion adaptado al cruzar de la Pasarela iPXE al Laberinto */
  labyrinthScriptForged?: boolean;
}

/** Cinco ejes transparentes que conforman el perfil final del jugador a partir de los 3 tomos */
export interface PlayerProfileAxes {
  observacion: number;
  verificacion: number;
  prudencia: number;
  autonomia: number;
  tecnica: number;
}

/** Cada jugada o reescritura IA inscribe un asiento vivo en Tomo I, II o III */
export interface TomeRewriteEntry {
  id: string;
  moveNumber: number;
  tome: 1 | 2 | 3;
  timestamp: string;
  location: string;
  action: string;
  rewriteEffect: string;
  stanza: string;
  engineLabel?: string;
  modelId?: string;
  tokensUsed?: number;
}

/** Estado del libro vivo en miniyo.v2 que se reescribe a cada jugada */
export interface LivingBookState {
  rewriteCount: number;
  hostLabel: string;
  profileAxes: PlayerProfileAxes;
  tomeEntries: TomeRewriteEntry[];
  liveFolioText: string;
  lastRewriteNotice: string;
  lastMutationTag: string;
}

/** Motores de Mariane y reescritura del libro: LLM local (<=8K), Gemini API en servidor o Guion local */
export type FoxGuideEngine = 'gemma_local' | 'gemini_api' | 'guion_local';

/** Modelos locales activos de Excalibur (tríada :17001 Gemma · :17003 DeepSeek · :17005 GPT-OSS + opcionales :17004/:17006) */
export type LocalLlmModelId =
  | 'local_gemma'
  | 'local_deepseek'
  | 'local_ministral'
  | 'local_gpt_oss'
  | 'local_llama';

/** Voces del libro vivo: Mariane (Gemma 3 12B · Motor de Historias), Puck (GPT-OSS · Ángel), Miniyo.v2 (DeepSeek R1 7B · Laberinto) o Conjunto */
export type BookRewriteVoice = 'Mariane' | 'Puck' | 'Miniyo.v2' | 'Conjunto';

/** Modos RAG disponibles en el panel de Mariane (Motor de Historias, Triaje Humano, Formación Linux o Core Alawise) */
export type QwenGuideRagMode = 'story' | 'qwen_triage' | 'qwen_formacion' | 'core_alawise';

export interface DualRagCitationHit {
  id: string;
  corpus_id?: 'human_research' | 'linux_foundation' | 'core';
  heading_path: string;
  source_id: string;
  source_file: string;
  source_url: string;
  subdomain: string;
  license_spdx: string;
  commercial_ok: boolean;
  allow_derivatives: boolean;
  citation_mode: string;
  verbatim_required: boolean;
  attribution?: string;
  score: number;
  text: string;
}

export interface DualRagCitationPayload {
  rag_mod: 'qwen_triage' | 'qwen_formacion' | 'core_alawise';
  rag_crp: 'human_research' | 'linux_foundation' | 'core';
  com_flt: 0 | 1;
  inc_cor?: 0 | 1;
  chunks: DualRagCitationHit[];
  core_chunks?: DualRagCitationHit[];
  shouldAbstain: boolean;
  abstentionReason: string | null;
  suggestedSwitchMode: 'qwen_triage' | 'qwen_formacion' | 'core_alawise' | null;
  hasVerbatimOnly: boolean;
  attribution?: string;
  sampling?: {
    temperature: number;
    top_p: number;
    top_k_sampling: number;
    presence_penalty: number;
    enable_thinking: boolean;
  };
}

/** 4 perfiles de entrenamiento específico y sus 4 historias base */
export type TrainingProfileId = 'data' | 'systems' | 'monitor' | 'penetration';

/** Dudas y vacilaciones registradas en Fase 1 para reflejarlas al reinventar la historia */
export interface Phase1HesitationState {
  gateFailures: number;
  puckHintsRequested: number;
  prologueWrongChoices: number;
  pasarelaWrongRecipes: number;
  extraLooks: number;
  tabSwitches: number;
  hesitationLog: string[];
}

/** Escena reinventada por los 3 motores + nueva imagen generada */
export interface ReinventedSceneRecord {
  id: string;
  timestamp: string;
  profileId: TrainingProfileId;
  title: string;
  marianeStory: string;
  puckTrainingDrill: string;
  miniyoMutation: string;
  hesitationMirror: string;
  visualPrompt: string;
  imageUrl?: string;
  imageEngineLabel?: string;
  enginesUsed: string[];
  totalTokens: number;
}

export interface RecreatedPasarelaDocOverride {
  title: string;
  summary: string;
  content: string;
}

export interface RecreatedPasarelaContent {
  caseHeading: string;
  notices: [string, string, string];
  firstLookCaption: string;
  secondLookCaption: string;
  secondLookChangeNote: string;
  docs: {
    B17: RecreatedPasarelaDocOverride;
    R17: RecreatedPasarelaDocOverride;
    P22: RecreatedPasarelaDocOverride;
    FICHA_TALLER: RecreatedPasarelaDocOverride;
  };
}

export interface RecreatedRoomOverride {
  title: string;
  epigraph: string;
  narrative: string[];
}

export type RecreatedRoomId =
  | 'dir_dormia'
  | 'dir_despertaba'
  | 'dir_parte_ausencia'
  | 'dir_pie_completo'
  | 'dir_pie_cedo';

export type RecreatedFileId =
  | 'file_latido_0000'
  | 'file_turno_silencio'
  | 'file_indice_espejo'
  | 'file_cabeceras_escritura'
  | 'file_eco_frase'
  | 'file_f31'
  | 'file_a31'
  | 'file_r31';

export interface RecreatedLaberintoContent {
  rootChapter: RecreatedRoomOverride;
  rooms: Partial<Record<RecreatedRoomId, RecreatedRoomOverride>>;
  files: Partial<Record<RecreatedFileId, string>>;
  extraFileName: string;
  extraFileTargetCwd: string;
  extraFileContent: string;
}

export interface RecreatedPruebaOverride {
  title: string;
  excerpt: string;
}

export interface RecreatedPruebasContent {
  challengeTitle: string;
  challengePrompt: string;
  selfInclusionQuestion: string;
  parteDocs: Partial<
    Record<'doc_firewall' | 'doc_sigo_aqui' | 'doc_he_vuelto' | 'doc_espejo', RecreatedPruebaOverride>
  >;
  observations: Partial<Record<string, RecreatedPruebaOverride>>;
}

export interface RecreatedWorldContent {
  editionNumber: number;
  profileId: TrainingProfileId;
  timestamp: string;
  enginesUsed: string[];
  pasarela: RecreatedPasarelaContent;
  laberinto: RecreatedLaberintoContent;
  pruebas: RecreatedPruebasContent;
}

export interface TokenBudgetTelemetry {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  limit: number;
}

export interface FoxGuideTurn {
  id: string;
  timestamp: string;
  guidance: string;
  reply: string;
  observation: string;
  suggestedCommand: string | null;
  engineUsed: FoxGuideEngine;
  modelId?: string;
  modelLabel: string;
  tokenBudget?: TokenBudgetTelemetry;
  ragCitations?: DualRagCitationPayload;
  executed: boolean;
}

/** Estado de Mariane (guía protagonista · Motor de Historias) dentro de miniyo.v2 */
export interface FoxCompanionState {
  engine: FoxGuideEngine;
  localModel: LocalLlmModelId;
  history: FoxGuideTurn[];
  pendingCommand: string | null;
  guidedMovesCount: number;
}

/** Seguimiento de la Ronda Perfecta de 42 horas (incluye 1 h preliminar iPXE / Caza del zorro) */
export interface Round42State {
  totalHours: 42;
  preliminaryFoxHours: 1;
  preliminaryCompleted: boolean;
  /** Minutos ficticios transcurridos sobre un total de 2520 (42 * 60) */
  elapsedMinutes: number;
  lateReturnsCount: number;
  sabotageAttemptsCount: number;
  imitationTrapAccepted: boolean;
  perfectEligible: boolean;
}

/** Estado efímero de la jornada actual dentro de /subroot */
export interface ExpeditionDayState {
  dayNumber: number;
  treeRevision: number;
  fictionalClock: string;
  opBudget: number;
  opBudgetMax: number;
  returnReserveCost: number;
  status: 'en_curso' | 'retirada_a_tiempo' | 'retirada_tardia';
  provisionalObsIds: string[];
  lastReturnSummary: string | null;
  darElPieChoice: 'completo_la_frase' | 'cedo_el_turno' | null;
  independentProofsRead: Array<'F31' | 'A31' | 'R31'>;
  selfInclusionAnswered: boolean;
  selfInclusionText: string;
}

/** Estado del caso «El parte de ausencia» (Jornada 1 → Jornada 2) */
export interface ParteAusenciaState {
  day1MirrorSeen: boolean;
  day2AuthorshipSeen: boolean;
  orderedDocIds: string[];
  verified: boolean;
  attempts: number;
  feedback: string | null;
}

/** Perfil de ayuda opcional y revocable */
export interface HelpProfileState {
  alias: string;
  perspectiveId: PerspectiveId;
  puckSilent: boolean;
  savedAt: string | null;
}

export interface Phase1State {
  lookCount: number;
  b17Recovered: boolean;
  r17Inspected: boolean;
  p22Inspected: boolean;
  workshopSheetInspected: boolean;
  selectedRecipeId: string | null;
  selectedProofIds: string[];
  validationStatus: 'idle' | 'error' | 'solved';
  validationFeedback: string | null;
  resolutionCode: string | null;
  organizationNotified: boolean;
  completedAt: string | null;
}

export interface GuardiasState {
  visitedDormia: boolean;
  visitedDespertaba: boolean;
  inspectedCeroZero: boolean;
  exitedSubroot: boolean;
  exitedAt: string | null;
}

export interface Phase3State {
  unlocked: boolean;
  stillInAlpineConfirmed: boolean;
  askedLaDeArriba: boolean;
  acceptedImitationTrap: boolean;
  fedoraDeliveryConfirmed: boolean;
  independentActionSeen: boolean;
  verifiedMateo: boolean;
  mateoPromptResponse: string | null;
}

export interface DailyChronicleRecord {
  dayNumber: number;
  treeRevision: number;
  returnStatus: 'retirada_a_tiempo' | 'retirada_tardia';
  consolidatedCodes: string[];
  pendingCodes: string[];
  summary: string;
  recordedAt: string;
}

export type PuckSelectionMode = 'puck_directed' | 'cohort' | 'manual';

export interface DirectedRagSnippet {
  id: string;
  corpusId: string;
  sourceId: string;
  heading: string;
  subdomain: string;
  score: number;
  excerpt: string;
}

export interface PuckTrainingBranchDecision {
  timestamp: string;
  branch: 'data' | 'sys' | 'monitor' | 'risk_analysis';
  action: string;
  summary: string;
  evidenceCodes?: string[];
}

export interface PuckQuartetCompactBranchMeta {
  linuxCode: string;
  linuxName: string;
  estadoMantenimiento: string;
  busFactor: number;
  planSucesion: string;
  alertCode: string;
  alertTitle: string;
  prioridad: 'alta' | 'media' | 'baja';
}

export interface PuckTrainingChoiceRecord {
  id: string;
  recordedAt: string;
  treeId: string;
  treeTitle: string;
  seed: string;
  cohortIndex: number;
  selectionMode: PuckSelectionMode;
  focusBranch: 'data' | 'sys' | 'monitor' | 'risk_analysis';
  rationale: string;
  quartetCodes: Record<'data' | 'sys' | 'monitor' | 'risk_analysis', PuckQuartetCompactBranchMeta>;
  directedRagQueries: string[];
  directedRagCitations: DirectedRagSnippet[];
  branchDecisions: PuckTrainingBranchDecision[];
  completedBranchesCount: number;
  status: 'en_curso' | 'completado';
}

export interface GameState {
  sessionId: string;
  mode: GameMode;
  activeView: ActiveView;
  entryTrack: EntryTrack;
  readingLayout: ReadingLayout;
  phase: TreePhase;
  cwd: string;
  activeFilePath: string | null;
  activePhotoId: string | null;
  /** Prólogo sin spoilers «La hora del cuarto» */
  prologue: PrologueState;
  /** Acreditación de la fase previa obligatoria en fox.t42.pro */
  foxAccess: FoxAccessState;
  /** Perfil activo de entrenamiento específico (data | systems | monitor | penetration) */
  trainingProfile: TrainingProfileId;
  /** Dudas y vacilaciones registradas en la primera fase para reflejarlas al reinventar todo */
  phase1Hesitations: Phase1HesitationState;
  /** Escena reinventada más reciente (texto de los 3 motores + imagen regenerada) */
  reinventedScene: ReinventedSceneRecord | null;
  /** Contenido real recreado por los 3 motores para la Pasarela, el Laberinto (/subroot) y las Pruebas */
  recreatedWorld: RecreatedWorldContent | null;
  /** Contador de escenas reinventadas e imágenes generadas en esta partida */
  reinventedScenesCount: number;
  generatedImagesCount: number;
  /** Libro vivo en miniyo.v2: reescritura en cada jugada, Tres Tomos y perfil del jugador */
  livingBook: LivingBookState;
  /** Registro persistente de elecciones multidisciplinarias propuestas por el árbol formativo de Puck (144×144) */
  puckTrainingChoices: PuckTrainingChoiceRecord[];
  /** Protagonista Zorro guiado por el usuario o el equipo sobre el motor SSH miniyo.v2 */
  foxCompanion: FoxCompanionState;
  /** Ciclo de Ronda Perfecta de 42 horas (incluye 1 hora preliminar iPXE / Caza del zorro) */
  round42: Round42State;
  /** Estado efímero de la jornada actual dentro de /subroot */
  expedition: ExpeditionDayState;
  /** Crónicas cerradas de jornadas anteriores (estado persistente de la saga) */
  closedChronicles: DailyChronicleRecord[];
  /** Estado de «El parte de ausencia» */
  parteAusencia: ParteAusenciaState;
  /** Perfil de ayuda opcional (siempre visible y borrable) */
  helpProfile: HelpProfileState;
  /** Voz y motor seleccionados en la Mesa de Voces / Audiencia */
  activeVoiceId: VoiceId;
  activeProviderId: ProviderId;
  /** Compatibilidad heredada */
  activeCronistaId: CronistaId;
  /** Diálogo desacoplado de la Mesa de Voces */
  voiceHistory: VoiceDialogueTurn[];
  /** Historial legado (conservado vacío o reflejado para compatibilidad) */
  teaTableHistory: VoiceDialogueTurn[];
  /** Fase I: Pasarela AUX / iPXE */
  ipxeCompleted: boolean;
  phase1: Phase1State;
  /** Fase II: Guardias, aliases en /subroot y endurecimiento Alpine */
  guardias: GuardiasState;
  discoveredAliases: string[];
  neutralizedAliases: string[];
  alpineHardening: string[];
  /** Fase III: La pared (bebe Alpine → cari Fedora → taller Mateo) */
  phase3: Phase3State;
  /** Registro consolidado de observaciones y testimonios */
  discoveredObservationIds: string[];
  customNotes: CustomNote[];
  manualDeductions: ManualDeduction[];
  earnedGems: GemId[];
  eventAuditLog: EventAuditEntry[];
  readFiles: string[];
  queryCount: number;
  resolvedPillars: PillarId[];
  integrity: number;
  sabotageAttempts: number;
  lastSabotageMessage: string | null;
  terminalLines: TerminalEntry[];
  confrontationHistory: ConfrontationTurn[];
  soundEnabled: boolean;
  /** Desbloquea la lectura posterior de AlaWise al resolver Fase III o victoria */
  postReadingUnlocked: boolean;
}
