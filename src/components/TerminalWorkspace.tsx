import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  FileText,
  Folder,
  Grid3X3,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  Sparkles,
  Terminal,
  Tent,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EVIDENCE_PHOTOS } from '../data/narrative';
import {
  TRAINING_PROFILES,
  TRAINING_PROFILE_LIST,
  summarizePhase1Hesitations,
} from '../data/trainingProfiles';
import { TRAINING_BASE_STORY_IMAGES } from '../data/trainingStoryImages';
import { formatRound42Clock } from '../engine/mateo';
import { assessDeliriumState, distortTextForDelirium } from '../engine/delirium';
import { getTabCompletions } from '../engine/shell';
import { buildVfsForPhase, listVisibleChildren, resolveNode } from '../engine/vfs';
import type {
  BookRewriteVoice,
  FoxGuideEngine,
  GameState,
  LocalLlmModelId,
  QwenGuideRagMode,
  ReadingLayout,
  TrainingProfileId,
} from '../types/game';
import { FoxGuidePanel } from './FoxGuidePanel';
import { Phase2GoView } from './Phase2GoView';
import { PuckCompanionBar } from './PuckCompanionBar';
import { SubrootSiegePanel } from './SubrootSiegePanel';

interface TerminalWorkspaceProps {
  state: GameState;
  isSabotageLoading: boolean;
  isFoxLoading: boolean;
  isRewritingBook?: boolean;
  isReinventingScene?: boolean;
  isGeneratingImage?: boolean;
  serverHasGemini?: boolean;
  sceneImageError?: string | null;
  foxError: string | null;
  onRunCommand: (command: string) => void;
  onSelectFoxEngine: (engine: FoxGuideEngine) => void;
  onSelectLocalModel?: (model: LocalLlmModelId) => void;
  onSelectTrainingProfile?: (profileId: TrainingProfileId) => void;
  onSendFoxGuidance: (
    guidance: string,
    context: 'laberinto' | 'alpine',
    ragMod?: QwenGuideRagMode,
    comFlt?: 0 | 1,
    incCor?: 0 | 1,
  ) => void;
  onRewriteBookWithAi?: (
    voice: BookRewriteVoice,
    context: 'laberinto' | 'alpine',
    playerNote?: string,
  ) => void;
  onReinventScene?: (
    context: 'laberinto' | 'alpine',
    playerNote?: string,
    generateImage?: boolean,
  ) => void;
  onRegenerateSceneImage?: (context: 'laberinto' | 'alpine') => void;
  onConfirmFoxCommand: (command: string) => void;
  onSelectPhoto: (photoId: string | null) => void;
  onToggleSound: () => void;
  onSetReadingLayout: (layout: ReadingLayout) => void;
  onClearActiveFile: () => void;
  onOpenCore: () => void;
  onOpenWorkstation: () => void;
  onOpenTomes: () => void;
  onAskPuck: () => void;
  initialSubMode?: 'subroot_go' | 'fase2_recibo';
}

export function TerminalWorkspace({
  state,
  isFoxLoading,
  isRewritingBook,
  isReinventingScene,
  isGeneratingImage,
  serverHasGemini = false,
  sceneImageError,
  foxError,
  onRunCommand,
  onSelectFoxEngine,
  onSelectLocalModel,
  onSelectTrainingProfile,
  onSendFoxGuidance,
  onRewriteBookWithAi,
  onReinventScene,
  onRegenerateSceneImage,
  onConfirmFoxCommand,
  onSelectPhoto,
  onToggleSound,
  onSetReadingLayout,
  onClearActiveFile,
  onOpenCore,
  onOpenWorkstation,
  onOpenTomes,
  onAskPuck,
  initialSubMode = 'subroot_go',
}: TerminalWorkspaceProps) {
  const [commandInput, setCommandInput] = useState('');
  const [tabHints, setTabHints] = useState<string[]>([]);
  const [workspaceMode, setWorkspaceMode] = useState<'subroot_go' | 'fase2_recibo'>(initialSubMode);
  const [bookTab, setBookTab] = useState<'capitulo' | 'folio'>('capitulo');
  const [selfInclusionDraft, setSelfInclusionDraft] = useState(state.expedition.selfInclusionText);
  const termEndRef = useRef<HTMLDivElement | null>(null);

  const delirium = useMemo(() => assessDeliriumState(state), [state]);
  const root = useMemo(
    () => buildVfsForPhase(state.phase, state.livingBook, state.recreatedWorld, delirium.level),
    [state.phase, state.livingBook, state.recreatedWorld, delirium.level],
  );
  const currentDir = useMemo(() => resolveNode(root, state.cwd) ?? root, [root, state.cwd]);
  const activeFileNode = useMemo(
    () => (state.activeFilePath ? resolveNode(root, state.activeFilePath) : null),
    [root, state.activeFilePath],
  );
  const lsAliasActive = !state.neutralizedAliases.includes('ls');
  const visibleChildren = useMemo(
    () =>
      listVisibleChildren(currentDir, {
        showHidden: false,
        lsAliasActive,
        dayNumber: state.expedition.dayNumber,
      }),
    [currentDir, lsAliasActive, state.expedition.dayNumber],
  );

  useEffect(() => {
    termEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [state.terminalLines.length]);

  const { expedition, round42 } = state;
  const nearReturnMargin = expedition.opBudget <= expedition.returnReserveCost;
  const activePhoto = state.activePhotoId ? EVIDENCE_PHOTOS[state.activePhotoId] : null;
  const activeProfile = TRAINING_PROFILES[state.trainingProfile];
  const hesitationSummary = summarizePhase1Hesitations(state.phase1Hesitations);
  const activeReinvented =
    state.reinventedScene && state.reinventedScene.profileId === state.trainingProfile
      ? state.reinventedScene
      : null;
  const activeSceneImageUrl = activeReinvented?.imageUrl || TRAINING_BASE_STORY_IMAGES[state.trainingProfile];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandInput.trim()) return;
    onRunCommand(commandInput);
    setCommandInput('');
    setTabHints([]);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const res = getTabCompletions(commandInput, state);
      setCommandInput(res.completed);
      setTabHints(res.candidates);
    }
  };

  const handleSubmitSelfInclusion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selfInclusionDraft.trim()) return;
    onRunCommand(`autoinclusion ${selfInclusionDraft.trim()}`);
  };

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 space-y-5">
      {/* Calm Expedition Strip */}
      <section className="rounded-xl border border-[#454d40] bg-[#1c231b] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="font-terminal text-xs text-[#e1be7a]">
              Pasarela SSH → miniyo.v2 ({state.cwd}) · Reescritura #{state.livingBook.rewriteCount} · Jornada {expedition.dayNumber}
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-normal text-[#f3eddc]">
              {currentDir.chapter?.title ?? currentDir.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-terminal text-xs tabular-nums text-[#c6c8b6]">
            <span>
              Ronda: <strong className="text-[#e1be7a]">{formatRound42Clock(round42.elapsedMinutes)} / 42:00</strong>
            </span>
            <span>
              Integridad:{' '}
              <strong
                className={
                  delirium.level >= 3
                    ? 'text-[#f0abfc]'
                    : delirium.level >= 2
                      ? 'text-[#fbbf24]'
                      : 'text-[#a7dca4]'
                }
              >
                {delirium.integrity}% ({delirium.shortTag})
              </strong>
            </span>
            <span>
              Reloj: <strong className="text-[#f3eddc]">{expedition.fictionalClock}</strong>
            </span>
            <span>
              Margen:{' '}
              <strong className={nearReturnMargin ? 'text-[#ffa698]' : 'text-[#a7dca4]'}>
                {expedition.opBudget}/{expedition.opBudgetMax} ops
              </strong>
            </span>
          </div>
        </div>

        {/* Clean Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#343c30] pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Switch between /subroot Siege Panel and Phase 2 Ei-go-1 Mesa de Cerco */}
            <div className="inline-flex items-center rounded-lg border border-[#454d40] bg-[#141914] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setWorkspaceMode('subroot_go')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                  workspaceMode === 'subroot_go'
                    ? 'bg-[#e1be7a] text-[#141914] font-semibold'
                    : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
                Cerco /subroot
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode('fase2_recibo')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                  workspaceMode === 'fase2_recibo'
                    ? 'bg-[#e1be7a] text-[#141914] font-semibold'
                    : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Mesa de Cerco · Ei-go-1
              </button>
            </div>

            {workspaceMode === 'subroot_go' && (
              <div className="inline-flex items-center rounded-lg border border-[#454d40] bg-[#141914] p-0.5 text-xs">
                {(
                  [
                    { id: 'split', label: 'Cerco + Libro + SSH' },
                    { id: 'book_only', label: 'Cerco + Libro' },
                    { id: 'terminal_only', label: 'Solo SSH' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSetReadingLayout(item.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                      state.readingLayout === item.id
                        ? 'bg-[#2a3428] text-[#e1be7a]'
                        : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#454d40] bg-[#141914] px-3 py-1 text-xs text-[#c6c8b6] hover:border-[#e1be7a] hover:text-[#f3eddc] whitespace-nowrap shrink-0"
              title={state.soundEnabled ? 'Silenciar efectos' : 'Activar efectos'}
            >
              {state.soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[#e1be7a]" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-[#9fa392]" aria-hidden="true" />
              )}
              {state.soundEnabled ? 'Audio' : 'Silencio'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onRunCommand('volver_campamento')}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                nearReturnMargin
                  ? 'border-[#e1be7a] bg-[#2a2518] text-[#e1be7a]'
                  : 'border-[#454d40] bg-[#141914] text-[#f3eddc] hover:border-[#e1be7a] hover:text-[#e1be7a]'
              }`}
            >
              <Tent className="h-3.5 w-3.5" aria-hidden="true" />
              Volver al campamento (Jornada {expedition.dayNumber})
            </button>

            <button
              type="button"
              onClick={() => (state.guardias.exitedSubroot ? onOpenWorkstation() : onRunCommand('salir_de_subroot'))}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#e1be7a] px-3.5 py-1.5 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#edd096] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {state.guardias.exitedSubroot
                ? 'Ir al entorno Alpine (bebe → cari)'
                : 'salir_de_subroot (~2 h · Salir del laberinto)'}
            </button>
          </div>
        </div>

        {expedition.lastReturnSummary && (
          <p className="border-t border-[#343c30] pt-3 text-xs leading-relaxed text-[#c6c8b6]">
            <strong className="font-terminal text-[#a7dca4]">Amanecer Jornada {expedition.dayNumber}: </strong>
            {expedition.lastReturnSummary}
          </p>
        )}
      </section>

      {/* Constant Guide: Puck */}
      <PuckCompanionBar
        state={state}
        context="laberinto"
        onSuggestCommand={onRunCommand}
        onAskPuckInVoices={onAskPuck}
      />

      {workspaceMode === 'fase2_recibo' ? (
        <Phase2GoView onBackToLab={() => setWorkspaceMode('subroot_go')} />
      ) : (
      /* Two-Leaf Main Workspace: /subroot Allegorical Siege Panel + Open Parchment Book (left) + Guided Fox & SSH Engine (right) */
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Leaf: /subroot Allegorical Siege Panel + Open Parchment Book */}
        {state.readingLayout !== 'terminal_only' && (
          <section
            className={`${state.readingLayout === 'book_only' ? 'lg:col-span-12' : 'lg:col-span-7'} space-y-5`}
          >
            {/* Allegorical Mimetic Reaction & 4-Branch Siege Panel (no literal Go board) */}
            <SubrootSiegePanel
              stepCount={state.terminalLines.length}
              hallucinationAlerts={delirium.level}
              verifiedEvidences={state.resolvedPillars}
              onOpenFase2Go={() => setWorkspaceMode('fase2_recibo')}
              onSelectBranchCommand={(branch) => onRunCommand(`ls # rama ${branch}`)}
            />

            {/* Active Specific Training Profile & 3-Engine Reinvented Visual Scene */}
            <section
              aria-label="Escena viva reinventada por los 3 motores"
              className={`overflow-hidden rounded-xl border bg-[#182017] ${
                delirium.level >= 3
                  ? 'border-[#d946ef]/80 shadow-[0_0_28px_rgba(217,70,239,0.2)]'
                  : delirium.level >= 2
                    ? 'border-[#f59e0b]/65'
                    : 'border-[#454d40]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#343c30] bg-[#141914] px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-terminal text-[11px] text-[#c6c8b6] mr-1">Perfil:</span>
                  {TRAINING_PROFILE_LIST.map((p) => {
                    const isActive = p.id === state.trainingProfile;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onSelectTrainingProfile?.(p.id)}
                        className={`rounded-md px-2.5 py-1 font-terminal text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-[#2a3428] text-[#e1be7a] border border-[#e1be7a]/50'
                            : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                        }`}
                      >
                        {p.shortLabel}
                      </button>
                    );
                  })}
                </div>
                <span
                  className={`font-terminal text-[11px] tabular-nums ${
                    delirium.level >= 3
                      ? 'text-[#f0abfc]'
                      : delirium.level >= 2
                        ? 'text-[#fbbf24]'
                        : 'text-[#a7dca4]'
                  }`}
                >
                  {delirium.level >= 1
                    ? `${delirium.label} · Deriva ${delirium.driftScore}/85`
                    : `Espejo Fase 1: ${hesitationSummary.totalSignals} señal(es)`}
                </span>
              </div>

              <div className="relative aspect-video w-full overflow-hidden border-b border-[#343c30] bg-[#0f1410]">
                <img
                  src={activeSceneImageUrl}
                  alt={activeReinvented?.title || activeProfile.baseStoryTitle}
                  referrerPolicy="no-referrer"
                  className={`h-full w-full object-cover transition-all duration-500 ${
                    delirium.level >= 3
                      ? 'hue-rotate-90 saturate-200 contrast-125'
                      : delirium.level >= 2
                        ? 'hue-rotate-30 saturate-150'
                        : ''
                  }`}
                />
                <div
                  className={`absolute inset-0 bg-gradient-to-t ${
                    delirium.level >= 3
                      ? 'from-[#1a0b24] via-[#d946ef]/20 to-[#22d3ee]/10'
                      : 'from-[#141914] via-[#141914]/30 to-transparent'
                  }`}
                />
                <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-end justify-between gap-2">
                  <div className="space-y-0.5">
                    <p
                      className="font-terminal text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: activeProfile.accentHex }}
                    >
                      {activeProfile.label}
                      {activeReinvented ? ` · Reinvento ${activeReinvented.timestamp}` : ' · Historia base'}
                    </p>
                    <h2 className="font-editorial text-xl sm:text-2xl font-normal text-[#f3eddc]">
                      {activeReinvented?.title || activeProfile.baseStoryTitle}
                    </h2>
                  </div>
                  {activeReinvented?.imageEngineLabel && (
                    <span className="font-terminal text-[10px] text-[#c6c8b6] bg-[#141914]/85 border border-[#454d40] rounded px-2 py-0.5">
                      {activeReinvented.imageEngineLabel}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3.5">
                {activeReinvented ? (
                  <div className="space-y-2.5 text-xs leading-relaxed">
                    <div className="rounded-lg border border-[#363f32] bg-[#141914] p-3 space-y-1">
                      <p className="font-terminal text-[10px] uppercase tracking-wider text-[#e1be7a]">
                        Motor 1 · Mariane (Gemma 3 12B · Motor de Historias + RAG completo)
                      </p>
                      <p className="text-[#f3eddc]">
                        {delirium.level >= 2
                          ? distortTextForDelirium(activeReinvented.marianeStory, delirium.level, 'scene:m')
                          : activeReinvented.marianeStory}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#363f32] bg-[#141914] p-3 space-y-1">
                        <p className="font-terminal text-[10px] uppercase tracking-wider text-[#a7dca4]">
                          Motor 2 · Puck (GPT-OSS · entrenamiento {activeProfile.shortLabel})
                        </p>
                        <p className="text-[#dfdfd0]">
                          {delirium.level >= 2
                            ? distortTextForDelirium(activeReinvented.puckTrainingDrill, delirium.level, 'scene:p')
                            : activeReinvented.puckTrainingDrill}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#363f32] bg-[#141914] p-3 space-y-1">
                        <p className="font-terminal text-[10px] uppercase tracking-wider text-[#8ecae6]">
                          Motor 3 · Miniyo.v2 (DeepSeek R1 7B · Laberinto /subroot)
                        </p>
                        <p className="text-[#dfdfd0]">
                          {delirium.level >= 2
                            ? distortTextForDelirium(activeReinvented.miniyoMutation, delirium.level, 'scene:q')
                            : activeReinvented.miniyoMutation}
                        </p>
                      </div>
                    </div>
                    {activeReinvented.hesitationMirror && (
                      <p className="font-terminal text-[11px] text-[#c6c8b6] border-t border-[#2d352a] pt-2">
                        <strong className="text-[#e1be7a]">Reflejo de dudas de Fase 1: </strong>
                        {activeReinvented.hesitationMirror}
                      </p>
                    )}
                    {state.recreatedWorld && (
                      <p className="font-terminal text-[11px] text-[#a7dca4]">
                        ✓ Contenido real recreado (Edición #{state.recreatedWorld.editionNumber}): Pasarela (B17/R17/P22/T-02) · Laberinto (/subroot + {state.recreatedWorld.laberinto.extraFileName}) · Pruebas (F31/A31/R31 y Cuaderno).
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs leading-relaxed">
                    <p className="text-[#f3eddc]">{activeProfile.openingPassage}</p>
                    <p className="font-terminal text-[11px] text-[#c6c8b6]">
                      <strong className="text-[#a7dca4]">Foco ({activeProfile.shortLabel}): </strong>
                      {activeProfile.specificTrainingAim}
                    </p>
                    <p className="font-terminal text-[11px] text-[#9fa392]">
                      {hesitationSummary.deliriumMirrorLabel}
                    </p>
                  </div>
                )}

                {(foxError || sceneImageError) && (
                  <div
                    role="alert"
                    className="space-y-1.5 rounded-lg border border-[#ffa698]/45 bg-[#2a1b18] px-3 py-2 text-[11px] text-[#ffd2c9]"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ffa698]" aria-hidden="true" />
                      <p>{foxError || sceneImageError}</p>
                    </div>
                    {foxError && state.foxCompanion.engine !== 'guion_local' && (
                      <div className="flex flex-wrap items-center gap-3 pl-5">
                        {serverHasGemini && state.foxCompanion.engine !== 'gemini_api' && (
                          <button
                            type="button"
                            onClick={() => onSelectFoxEngine('gemini_api')}
                            className="font-terminal text-[11px] font-semibold text-[#e1be7a] underline underline-offset-2"
                          >
                            Cambiar a Gemini API
                          </button>
                        )}
                        {state.foxCompanion.engine !== 'gemma_local' && (
                          <button
                            type="button"
                            onClick={() => onSelectFoxEngine('gemma_local')}
                            className="font-terminal text-[11px] font-semibold text-[#e1be7a] underline underline-offset-2"
                          >
                            Cambiar a Excalibur 8K
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectFoxEngine('guion_local')}
                          className="font-terminal text-[11px] font-semibold text-[#a7dca4] underline underline-offset-2"
                        >
                          Cambiar a Guion local
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#343c30] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {onReinventScene && (
                      <button
                        type="button"
                        disabled={isReinventingScene || isGeneratingImage}
                        onClick={() => onReinventScene('laberinto', undefined, true)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-3.5 py-1.5 font-terminal text-xs font-semibold text-[#141914] transition-colors hover:bg-[#edd096] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {isReinventingScene
                          ? 'Recreando pasarela, laberinto y pruebas...'
                          : '✦ Recrear pasarela, laberinto y pruebas'}
                      </button>
                    )}
                    {onRegenerateSceneImage && (
                      <button
                        type="button"
                        disabled={isGeneratingImage || isReinventingScene}
                        onClick={() => onRegenerateSceneImage('laberinto')}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#454d40] bg-[#141914] px-3 py-1.5 font-terminal text-xs text-[#f3eddc] transition-colors hover:border-[#a7dca4] hover:text-[#a7dca4] disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isGeneratingImage ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        {isGeneratingImage ? 'Generando imagen...' : 'Nueva imagen IA'}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRunCommand(activeProfile.recommendedFirstCommand)}
                    className="font-terminal text-[11px] text-[#a7dca4] hover:underline whitespace-nowrap shrink-0"
                  >
                    $ {activeProfile.recommendedFirstCommand}
                  </button>
                </div>
              </div>
            </section>

            <article className="fox-book-frame overflow-hidden">
              <div className="fox-parchment p-6 sm:p-8 space-y-5">
                {/* Parchment Header & Chapter / Folio Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#8a6837]/40 pb-3.5">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#75441e]" aria-hidden="true" />
                    <span className="font-terminal text-xs font-semibold text-[#75441e]">
                      {currentDir.chapter?.number ?? currentDir.path} · {state.livingBook.lastMutationTag}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {state.cwd !== '/subroot' && (
                      <button
                        type="button"
                        onClick={() => onRunCommand('cd ..')}
                        className="inline-flex items-center gap-1 font-terminal text-xs text-[#5b3214] hover:underline whitespace-nowrap shrink-0"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        cd ..
                      </button>
                    )}

                    <div className="inline-flex rounded-md border border-[#8a6837]/50 bg-[#e2d0a5] p-0.5 text-[11px] font-terminal">
                      <button
                        type="button"
                        onClick={() => setBookTab('capitulo')}
                        className={`rounded px-2.5 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                          bookTab === 'capitulo'
                            ? 'bg-[#3c2616] text-[#f3eddc]'
                            : 'text-[#5b3214] hover:text-[#302517]'
                        }`}
                      >
                        Capítulo
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookTab('folio')}
                        className={`rounded px-2.5 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                          bookTab === 'folio'
                            ? 'bg-[#3c2616] text-[#f3eddc]'
                            : 'text-[#5b3214] hover:text-[#302517]'
                        }`}
                      >
                        folio_vivo.txt (#{state.livingBook.rewriteCount})
                      </button>
                    </div>
                  </div>
                </div>

                {bookTab === 'folio' ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-terminal text-xs text-[#75441e]">
                        {state.livingBook.lastRewriteNotice}
                      </p>
                      <button
                        type="button"
                        onClick={onOpenTomes}
                        className="font-terminal text-xs font-semibold text-[#5b3214] underline underline-offset-2 whitespace-nowrap shrink-0"
                      >
                        Abrir Tres Tomos y Perfil →
                      </button>
                    </div>
                    <pre className="max-h-[460px] overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#8a6837]/45 bg-[#f7eed4]/80 p-4 font-terminal text-xs leading-6 text-[#302517]">
                      {state.livingBook.liveFolioText}
                    </pre>
                  </div>
                ) : (
                  <>
                    {currentDir.chapter?.epigraph && (
                      <blockquote className="font-editorial text-base italic text-[#5b3214] border-b border-[#8a6837]/25 pb-3">
                        {currentDir.chapter.epigraph}
                      </blockquote>
                    )}

                    <div className="max-w-[66ch] space-y-3 text-[15px] leading-relaxed text-[#302517]">
                      {(currentDir.chapter?.narrative ?? []).map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </div>

                    {/* Living Rewrite Footnote */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#8a6837]/30 pt-3 text-xs text-[#5b3214]">
                      <span>{state.livingBook.lastRewriteNotice}</span>
                      <button
                        type="button"
                        onClick={onOpenTomes}
                        className="font-terminal font-semibold text-[#3c2616] underline underline-offset-2 whitespace-nowrap shrink-0"
                      >
                        Ver Tres Tomos →
                      </button>
                    </div>

                    {/* Clickable Branches & Files in current SSH directory */}
                    <div className="border-t border-[#8a6837]/40 pt-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-terminal text-xs font-semibold uppercase tracking-wider text-[#75441e]">
                          Caminos y registros en {state.cwd}
                        </h2>
                        {lsAliasActive && state.cwd === '/subroot' && (
                          <button
                            type="button"
                            onClick={() => onRunCommand('alias')}
                            className="font-terminal text-xs font-semibold text-[#5b3214] underline underline-offset-2"
                          >
                            Auditar alias oculto
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {visibleChildren.map((child) => {
                          const isRead = state.readFiles.includes(child.path);
                          return (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => {
                                if (child.type === 'dir') onRunCommand(`cd ${child.name}`);
                                else if (child.type === 'portal') onOpenCore();
                                else if (child.alpineActionCommand) onRunCommand(child.alpineActionCommand);
                                else onRunCommand(`cat ${child.name}`);
                              }}
                              className="rounded-lg border border-[#8a6837]/50 bg-[#f6ecd0]/75 p-3.5 text-left transition-colors hover:border-[#3c2616] hover:bg-[#faf2dc]"
                            >
                              <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#5b3214] truncate">
                                  {child.type === 'dir' ? (
                                    <Folder className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  ) : child.type === 'photo' ? (
                                    <ImageIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  ) : child.type === 'portal' ? (
                                    <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span className="truncate">{child.name}</span>
                                </span>
                                {isRead && (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2e6b43]" aria-hidden="true" />
                                )}
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#302517]">{child.adventureChoice}</p>
                              <p className="mt-1 font-terminal text-[10px] text-[#75441e]">
                                {child.workRef} · {child.modified}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </article>

            {/* Scene Dar el pie: Autoinclusión + Independent Proofs */}
            {(currentDir.id === 'dir_pie_cedo' || currentDir.id === 'dir_pie_completo') && (
              <section className="rounded-xl border border-[#454d40] bg-[#1c231b] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-editorial text-lg font-normal text-[#f3eddc]">
                    Escena «Dar el pie» · Pruebas independientes y autoinclusión
                  </h2>
                  <span className="font-terminal text-xs text-[#a7dca4] tabular-nums">
                    Leídas: {expedition.independentProofsRead.length}/3 (F31 · A31 · R31)
                  </span>
                </div>

                <form onSubmit={handleSubmitSelfInclusion} className="space-y-2.5">
                  <label htmlFor="self-inclusion-input" className="block text-xs font-medium text-[#f3eddc]">
                    Pregunta de autoinclusión: «
                    {state.recreatedWorld?.pruebas.selfInclusionQuestion || '¿Qué escribí yo al contar?'}»
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      id="self-inclusion-input"
                      type="text"
                      value={selfInclusionDraft}
                      onChange={(e) => setSelfInclusionDraft(e.target.value)}
                      placeholder="Ej.: Di por hecho un diálogo donde solo había orden de copia..."
                      className="min-w-[240px] flex-1 rounded-lg border border-[#454d40] bg-[#141914] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#8c9180]"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] hover:bg-[#edd096] whitespace-nowrap shrink-0"
                    >
                      Anotar respuesta
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Active File Reader on Parchment-tinted Card */}
            {activeFileNode && activeFileNode.content && (
              <section className="rounded-xl border border-[#454d40] bg-[#1c231b] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 font-terminal text-xs border-b border-[#343c30] pb-2.5">
                  <span className="text-[#e1be7a]">{activeFileNode.path}</span>
                  <button
                    type="button"
                    onClick={onClearActiveFile}
                    className="text-[#c6c8b6] hover:text-[#f3eddc]"
                  >
                    Cerrar lectura
                  </button>
                </div>
                <pre className="whitespace-pre-wrap break-words font-terminal text-xs leading-6 text-[#f3eddc]">
                  {activeFileNode.content}
                </pre>
              </section>
            )}

            {/* Active Evidence Photo */}
            {activePhoto && (
              <section className="rounded-xl border border-[#454d40] bg-[#1c231b] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-terminal text-xs text-[#e1be7a]">
                      {activePhoto.workRef} · {activePhoto.timestamp}
                    </p>
                    <h3 className="font-editorial text-lg font-normal text-[#f3eddc]">{activePhoto.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPhoto(null)}
                    className="font-terminal text-xs text-[#c6c8b6] hover:text-[#f3eddc]"
                  >
                    Cerrar foto
                  </button>
                </div>
                <img
                  src={activePhoto.imageUrl}
                  alt={activePhoto.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[320px] w-full rounded-lg border border-[#454d40] object-cover"
                />
                <p className="text-xs leading-relaxed text-[#c6c8b6]">{activePhoto.caption}</p>
              </section>
            )}
          </section>
        )}

        {/* Right Leaf: Guided Fox Protagonist + Real SSH BusyBox ash Terminal */}
        {state.readingLayout !== 'book_only' && (
          <aside
            className={`${state.readingLayout === 'terminal_only' ? 'lg:col-span-12' : 'lg:col-span-5'} space-y-4`}
          >
            {/* Guided Fox Protagonist (Gemma local / Gemini API / Guion local) */}
            <FoxGuidePanel
              state={state}
              context="laberinto"
              isLoading={isFoxLoading}
              isRewritingBook={isRewritingBook}
              isReinventingScene={isReinventingScene}
              isGeneratingImage={isGeneratingImage}
              serverHasGemini={serverHasGemini}
              errorMsg={foxError}
              onSelectEngine={onSelectFoxEngine}
              onSelectLocalModel={onSelectLocalModel}
              onSendGuidance={onSendFoxGuidance}
              onRewriteBookWithAi={onRewriteBookWithAi}
              onReinventScene={onReinventScene}
              onRegenerateSceneImage={onRegenerateSceneImage}
              onConfirmCommand={onConfirmFoxCommand}
            />

            {/* Real SSH Engine Console (miniyo.v2 · BusyBox ash) */}
            <div className="overflow-hidden rounded-xl border border-[#454d40] bg-[#0f1410]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#343c30] bg-[#1c231b] px-4 py-3 font-terminal text-xs">
                <div className="flex items-center gap-2 text-[#f3eddc]">
                  <Terminal className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />
                  <span>SSH miniyo.v2 · BusyBox ash</span>
                </div>
                <span className="text-[#c6c8b6]">[Tab] autocompleta</span>
              </div>

              <div className="terminal-scroll h-[340px] overflow-y-auto p-4 font-terminal text-xs leading-relaxed space-y-2.5">
                {state.terminalLines.map((line) => (
                  <div key={line.id}>
                    {line.type === 'command' ? (
                      <p className="text-[#e1be7a]">
                        <span className="text-[#a7dca4]">bebe:{line.cwd ?? state.cwd}$</span> {line.text}
                      </p>
                    ) : (
                      <pre
                        className={`whitespace-pre-wrap break-words font-terminal ${
                          line.type === 'error' || line.type === 'trap'
                            ? 'text-[#ffa698]'
                            : line.type === 'clue' || line.type === 'portal'
                              ? 'text-[#a7dca4]'
                              : line.type === 'mutation'
                                ? 'text-[#e1be7a]'
                                : 'text-[#dfdfd0]'
                        }`}
                      >
                        {line.text}
                      </pre>
                    )}
                  </div>
                ))}
                <div ref={termEndRef} />
              </div>

              {tabHints.length > 0 && (
                <div className="border-t border-[#2d362a] bg-[#161c16] px-4 py-2 font-terminal text-[11px] text-[#e1be7a]">
                  [Tab]: {tabHints.join('   ')}
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-[#343c30] bg-[#161c16] px-3 py-2.5">
                <span className="font-terminal text-xs text-[#a7dca4] shrink-0">$</span>
                <input
                  type="text"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="ls, alias, \ls -la, cd ..., volver_campamento"
                  aria-label="Comando SSH en /subroot"
                  className="w-full bg-transparent font-terminal text-xs text-[#f3eddc] placeholder:text-[#8c9180] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#e1be7a] px-3 py-1 font-terminal text-xs font-semibold text-[#141914] hover:bg-[#edd096] shrink-0"
                >
                  Ejecutar
                </button>
              </form>
            </div>
          </aside>
        )}
      </div>
      )}
    </main>
  );
}
