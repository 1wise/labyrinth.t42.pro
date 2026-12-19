import { ArrowRight, ShieldCheck, Terminal } from 'lucide-react';
import type {
  BookRewriteVoice,
  FoxGuideEngine,
  GameState,
  LocalLlmModelId,
  QwenGuideRagMode,
} from '../types/game';
import { FedoraChannelView } from './FedoraChannelView';
import { FoxGuidePanel } from './FoxGuidePanel';
import { PuckCompanionBar } from './PuckCompanionBar';

interface WorkstationViewProps {
  state: GameState;
  isFoxLoading: boolean;
  isRewritingBook?: boolean;
  isReinventingScene?: boolean;
  isGeneratingImage?: boolean;
  serverHasGemini?: boolean;
  foxError: string | null;
  onRunAlpineCommand: (command: string) => void;
  onSelectFoxEngine: (engine: FoxGuideEngine) => void;
  onSelectLocalModel?: (model: LocalLlmModelId) => void;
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
  onGoToTerminal: () => void;
  onOpenCore: () => void;
  onUnlockPhase3FromWorkstation: () => void;
  onAskLaDeArriba: () => void;
  onAcceptImitationTrap: () => void;
  onCheckFedoraSyncAndAction: () => void;
  onVerifyMateoOnFedora: () => void;
  onAskPuck: () => void;
}

export function WorkstationView({
  state,
  isFoxLoading,
  isRewritingBook,
  isReinventingScene,
  isGeneratingImage,
  serverHasGemini = false,
  foxError,
  onRunAlpineCommand,
  onSelectFoxEngine,
  onSelectLocalModel,
  onSendFoxGuidance,
  onRewriteBookWithAi,
  onReinventScene,
  onRegenerateSceneImage,
  onConfirmFoxCommand,
  onGoToTerminal,
  onOpenCore,
  onUnlockPhase3FromWorkstation,
  onAskLaDeArriba,
  onAcceptImitationTrap,
  onCheckFedoraSyncAndAction,
  onVerifyMateoOnFedora,
  onAskPuck,
}: WorkstationViewProps) {
  const safeMeasures = [
    {
      id: 'unalias_ls',
      cmd: 'unalias ls',
      title: 'Desactivar filtro ls en sesión',
      desc: 'Restaura la visibilidad de .ashrc y .alpine_admin sin modificar el disco.',
    },
    {
      id: 'alpine_check_net',
      cmd: 'alpine_check_net',
      title: 'Auditar enlace bebe ↔ cari',
      desc: 'Comprueba la regla del viernes 18:10 (copia unidireccional en lote).',
    },
    {
      id: 'alpine_lock_ro',
      cmd: 'alpine_lock_ro',
      title: 'Protección temporal solo-lectura',
      desc: 'Asegura la integridad del archivo en /subroot antes de cerrar la ronda.',
    },
  ];

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#454d40] pb-5">
        <div>
          <p className="font-terminal text-xs text-[#e1be7a]">
            Tomo III · ~38 h entrando y saliendo con Puck y Mariane · Contenedor bebe (Alpine) → escritorio cari (Fedora)
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-normal text-[#f3eddc]">
            Guiar a Mariane hasta dominar la salida del Alpine
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onGoToTerminal}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#454d40] bg-[#1c231b] px-3.5 py-1.5 text-xs text-[#f3eddc] hover:border-[#e1be7a] whitespace-nowrap shrink-0"
          >
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            Volver a entrar en /subroot
          </button>
          <button
            type="button"
            onClick={onOpenCore}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-4 py-1.5 text-xs font-semibold text-[#141914] hover:bg-[#edd096] whitespace-nowrap shrink-0"
          >
            Ir a Audiencia final
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Constant Guide: Puck */}
      <PuckCompanionBar
        state={state}
        context="alpine"
        onSuggestCommand={onRunAlpineCommand}
        onAskPuckInVoices={onAskPuck}
      />

      {/* Guided Fox Protagonist inside Alpine exterior */}
      <FoxGuidePanel
        state={state}
        context="alpine"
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

      {/* Phase III Wall & Mateo Verification */}
      <FedoraChannelView
        state={state}
        onUnlockPhase3FromWorkstation={onUnlockPhase3FromWorkstation}
        onAskLaDeArriba={onAskLaDeArriba}
        onAcceptImitationTrap={onAcceptImitationTrap}
        onCheckFedoraSyncAndAction={onCheckFedoraSyncAndAction}
        onVerifyMateoOnFedora={onVerifyMateoOnFedora}
      />

      {/* Reversible Alpine Hardening Deck */}
      <section className="rounded-xl border border-[#454d40] bg-[#1c231b] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#a7dca4]" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-normal text-[#f3eddc]">
              Equipamiento de contención reversible en Alpine (bebe)
            </h2>
          </div>
          <span className="font-terminal text-xs text-[#a7dca4] tabular-nums">
            Aplicadas: {state.alpineHardening.length}/3
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {safeMeasures.map((m) => {
            const done = state.alpineHardening.includes(m.id);
            return (
              <div
                key={m.id}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  done ? 'border-[#a7dca4]/55 bg-[#18241a]' : 'border-[#3a4336] bg-[#141914]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#f3eddc]">{m.title}</span>
                  <span className={`font-terminal text-[11px] ${done ? 'text-[#a7dca4]' : 'text-[#c6c8b6]'}`}>
                    {done ? 'Aplicada' : 'Disponible'}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#c6c8b6]">{m.desc}</p>
                <button
                  type="button"
                  disabled={done}
                  onClick={() => onRunAlpineCommand(m.cmd)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#454d40] bg-[#1c231b] px-3 py-1 font-terminal text-xs text-[#e1be7a] hover:border-[#e1be7a] disabled:opacity-45"
                >
                  $ {m.cmd}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
