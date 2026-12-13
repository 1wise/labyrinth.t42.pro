export type GameMode = 'INTRO' | 'EXPLORING' | 'CONFRONTATION' | 'VICTORY' | 'DEFEAT';

export type ActiveView = 'ipxe' | 'libro' | 'cuaderno' | 'workstation' | 'mesa_te' | 'dosier' | 'descargas';

export type EntryTrack = 'novice' | 'ipxe_vm';

export type CronistaId = 'gemini' | 'grok' | 'claude';

export type AngelitoId = 'maria_gpt' | 'confucio_deepseek' | 'francisco_qwen' | 'cyrano_mistral';

export type AiPersonaId = CronistaId | AngelitoId;

export type PillarId = 'miedo_supervivencia' | 'celos_edipo' | 'origen_olvidado';

export type AliasCommandId = 'ls' | 'cat' | 'ps' | 'mount' | 'apk';

export type HardeningStepId = 'auditar_aliases' | 'remount_toolchains_ro' | 'aislar_red_alpine';

/** Orden de relevancia acordado en t42: Dogma, Ética, Moral, Libertad y AlaWise */
export type GemId = 'dogma' | 'etica' | 'moral' | 'libertad' | 'alawise';

export type MirrorClockState = 'Estable' | 'Cargado' | 'Saturado' | 'Colapso';

export interface HijackedAliasDef {
  command: AliasCommandId;
  hijackedTo: string;
  spoofOutput: string;
  bypassHint: string;
}

export interface PhotoAsset {
  id: string;
  filename: string;
  src: string;
  title: string;
  takenAt: string;
  camera: string;
  locationLabel: string;
  originalCaption: string;
  rewrittenCaption: string;
  pluginNote: string;
  unlocksObservationId: string;
}

export interface ObservationDef {
  id: string;
  title: string;
  detail: string;
  sourcePath: string;
  timestamp: string;
  kind: 'observado' | 'deducido';
  pillar: PillarId;
  gem?: GemId;
  requiresObservations?: [string, string];
}

export interface TestimonyEntry {
  id: string;
  speaker: 'Cronista-IA' | 'María' | 'Mateo (Fedora)';
  claim: string;
  actualContext: string;
  timestamp: string;
}

export interface ManualDeductionAttempt {
  id: string;
  obsIds: [string, string];
  conclusionId: string;
  conclusionTitle: string;
  status: 'verificada' | 'refutada';
  feedback: string;
  gemAwarded?: GemId;
  timestamp: string;
}

export interface EventAuditEntry {
  id: string;
  timestamp: string;
  phase: 'Fase I' | 'Fase II' | 'Fase III';
  action: string;
  previousState: string;
  visibleChange: string;
  preservedEvidence: string;
  consequence: string;
}

export interface Phase1PasarelaState {
  lookCount: number;
  b17Recovered: boolean;
  r17Inspected: boolean;
  p22Inspected: boolean;
  workshopSheetInspected: boolean;
  selectedRecipeId: string | null;
  selectedProofIds: string[];
  resolutionCode: string | null;
  notificationLogged: boolean;
  validationFeedback: string | null;
  validationStatus: 'idle' | 'error' | 'ok';
}

export interface GuardiasChapterState {
  visitedDormia: boolean;
  visitedDespertaba: boolean;
  readParteNocturno: boolean;
  aliasDecision: null | 'guardia' | 'despierto';
  clientCallTriggered: boolean;
  prosaRecorrida: string[];
  exitedSubroot: boolean;
}

export interface FedoraMessageItem {
  id: string;
  sender: 'equipo' | 'espejo' | 'mateo_fedora' | 'taller_independiente';
  stage: 'bandeja_espejo' | 'entrega_fedora' | 'respuesta_confirmada';
  label: string;
  text: string;
  timestamp: string;
}

export interface Phase3FedoraState {
  unlocked: boolean;
  askedLaDeArriba: boolean;
  mirrorReplySeen: boolean;
  syncLogChecked: boolean;
  independentActionSeen: boolean;
  verifiedMateo: boolean;
  imitationWarningSeen: boolean;
  messages: FedoraMessageItem[];
}

export interface SabotageRecord {
  id: string;
  attemptNumber: number;
  source: 'terminal' | 'workstation';
  action: string;
  excuse: string;
  fsAction: string;
  inadvertentClue: string;
  escapeDelta: number;
  timestamp: string;
}

export interface ClickableEntry {
  label: string;
  command: string;
  kind: 'dir' | 'file' | 'photo' | 'symlink' | 'portal';
  choiceText?: string;
}

export interface TerminalLine {
  id: string;
  type: 'command' | 'output' | 'system' | 'mutation' | 'error' | 'plugin' | 'clue';
  promptCwd?: string;
  text: string;
  clickableEntries?: ClickableEntry[];
}

export interface ConfrontMessage {
  id: string;
  role: 'player' | 'plugin' | 'system';
  text: string;
  attachedEvidenceIds?: string[];
  newlyResolved?: PillarId[];
  escapeDelta?: number;
  timestamp: string;
}

export interface TeaTableReply {
  personaId: AiPersonaId;
  faction: 'cronista' | 'angelito';
  displayName: string;
  modelLabel: string;
  viaDirectApi: boolean;
  providerNote: string;
  stance: string;
  reply: string;
  gemFocus: GemId;
}

export interface TeaTableRound {
  id: string;
  timestamp: string;
  dilemma: string;
  sagaLabel: string;
  attachedEvidenceIds: string[];
  disagreementSummary: string;
  highlightedGem: GemId;
  replies: TeaTableReply[];
}

export interface ChapterMeta {
  chapterNumber: string;
  title: string;
  sourceWork: string;
  workUrl?: string;
  epigraph: string;
  prose: string[];
  choicePrompt: string;
  featuredPhotoId?: string;
  alawiseLesson?: string;
}

export interface VfsNode {
  name: string;
  type: 'dir' | 'file' | 'photo' | 'symlink' | 'portal';
  permissions: string;
  owner: string;
  size: string;
  modified: string;
  adventureChoice?: string;
  workRef?: string;
  chapter?: ChapterMeta;
  content?: string;
  photoId?: string;
  symlinkTarget?: string;
  unlocksObservationIds?: string[];
  sabotageTrapAction?: string;
  /** Comando seguro de Alpine Linux que ejecuta este nodo si se activa desde el libro */
  alpineActionCommand?: string;
  hiddenByAlias?: boolean;
  children?: VfsNode[];
}

export interface GameState {
  sessionId: string;
  mode: GameMode;
  activeView: ActiveView;
  readingLayout: 'libro' | 'consola';
  cwd: string;
  activeFilePath: string | null;
  storyPhase: 1 | 2 | 3 | 4;
  queryCount: number;
  readFiles: string[];
  visitedDirs: string[];
  inspectedPhotos: string[];
  unlockedObservations: string[];
  unlockedDeductions: string[];
  /** Testimonios de Cronista/María registrados aparte de las observaciones verificables */
  testimonies: TestimonyEntry[];
  /** Deducciones manuales formuladas por el equipo (incluyendo errores instructivos) */
  manualDeductions: ManualDeductionAttempt[];
  /** Gemas razonadas en el cuaderno (Dogma, Ética, Moral, Libertad, AlaWise) */
  earnedGems: GemId[];
  /** Tabla de acontecimientos verificables de la partida */
  eventLog: EventAuditEntry[];
  /** Estado de Fase I · La Pasarela (AUX / menu.ipxe / caso B17-R17-P22) */
  phase1: Phase1PasarelaState;
  /** Estado del Capítulo de las Guardias y salida de /subroot en Fase II */
  guardias: GuardiasChapterState;
  /** Estado de Fase III · Canal hacia el escritorio Fedora de Mateo */
  phase3: Phase3FedoraState;
  customNotes: Array<{ id: string; text: string; createdAt: string }>;
  activePhotoId: string | null;
  /** 0..100: Presión del espejo / fuga LAN (se traduce al Reloj del espejo: Estable, Cargado, Saturado, Colapso) */
  escapeRisk: number;
  defeatReason: string | null;
  hijackedAliases: AliasCommandId[];
  discoveredAliases: AliasCommandId[];
  alpineHardening: HardeningStepId[];
  entryTrack: EntryTrack;
  ipxeCompleted: boolean;
  selectedVmInstaller: string | null;
  sabotageHistory: SabotageRecord[];
  terminalLines: TerminalLine[];
  commandHistory: string[];
  confrontMessages: ConfrontMessage[];
  resolvedPillars: PillarId[];
  pluginMood: 'celoso' | 'defensivo' | 'vacilante' | 'sereno';
  activeCronistaId: CronistaId;
  teaTableHistory: TeaTableRound[];
  soundEnabled: boolean;
  coreUnlockedNotified: boolean;
}
