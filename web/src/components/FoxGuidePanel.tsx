import { useState, type FormEvent } from 'react';
import { AlertTriangle, Compass, Cpu, Play, Send, Sparkles } from 'lucide-react';
import type { FoxGuideEngine, GameState } from '../types/game';

interface FoxGuidePanelProps {
  state: GameState;
  context: 'laberinto' | 'alpine';
  isLoading: boolean;
  errorMsg: string | null;
  onSelectEngine: (engine: FoxGuideEngine) => void;
  onSendGuidance: (guidance: string, context: 'laberinto' | 'alpine') => void;
  onConfirmCommand: (cmd: string) => void;
}

const ENGINE_OPTIONS: Array<{ id: FoxGuideEngine; label: string; hint: string }> = [
  { id: 'gemma_local', label: 'Gemma local', hint: 'gemma-3-12b-it · Ollama / Excalibur' },
  { id: 'gemini_api', label: 'Gemini API', hint: 'Proxy seguro en servidor' },
  { id: 'guion_local', label: 'Guion local', hint: 'Sin conexión' },
];

export function FoxGuidePanel({
  state,
  context,
  isLoading,
  errorMsg,
  onSelectEngine,
  onSendGuidance,
  onConfirmCommand,
}: FoxGuidePanelProps) {
  const [guidanceInput, setGuidanceInput] = useState('');
  const { foxCompanion, expedition } = state;
  const lastTurn = foxCompanion.history[foxCompanion.history.length - 1] ?? null;
  const lsAliasActive = !state.neutralizedAliases.includes('ls');

  const quickPrompts =
    context === 'alpine'
      ? [
          'Comprueba el enlace bebe ↔ cari sin romper nada',
          '¿Qué medida reversible nos falta en Alpine?',
          'Volvamos a entrar en /subroot para revisar pruebas',
        ]
      : [
          lsAliasActive
            ? 'Revisa qué oculta ls sin alterar el disco'
            : 'Léeme qué ha cambiado en folio_vivo.txt',
          'Guíame hacia El_parte_de_ausencia',
          expedition.opBudget <= 3
            ? 'Volvamos al campamento antes de agotar el margen'
            : '¿Cómo cruzamos salir_de_subroot hacia Alpine?',
        ];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = guidanceInput.trim();
    if (!text || isLoading) return;
    onSendGuidance(text, context);
    setGuidanceInput('');
  };

  return (
    <section
      aria-label="Guía a Mariane (zorra protagonista)"
      className="rounded-xl border border-[#454d40] bg-[#1c231b] p-4 sm:p-5 space-y-3.5"
    >
      {/* Top Row: Fox identity + Engine segmented selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343c30] pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#e1be7a]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Mariane (zorra) · Protagonista guiada en miniyo.v2</span>
          </div>
          <p className="font-terminal text-[11px] text-[#c6c8b6] tabular-nums">
            Pasos guiados en equipo: {foxCompanion.guidedMovesCount} · Sala: {state.cwd} · Ninguna IA altera el expediente sin tu confirmación
          </p>
        </div>

        <div
          className="inline-flex items-center gap-0.5 rounded-lg border border-[#454d40] bg-[#141914] p-0.5"
          role="group"
          aria-label="Motor de Mariane"
        >
          {ENGINE_OPTIONS.map((opt) => {
            const active = foxCompanion.engine === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                title={opt.hint}
                onClick={() => onSelectEngine(opt.id)}
                className={`rounded-md px-2.5 py-1 font-terminal text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2a3428] text-[#e1be7a]'
                    : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fox's latest spoken response & observation */}
      <div className="rounded-lg border border-[#363f32] bg-[#141914] p-3.5 space-y-2">
        {lastTurn ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px] text-[#a7dca4]">
              <span>Mariane dice ({lastTurn.modelLabel})</span>
              <span className="text-[#9fa392]">{lastTurn.timestamp}</span>
            </div>
            <p className="text-xs leading-relaxed text-[#f3eddc]">«{lastTurn.reply}»</p>
            <p className="font-terminal text-[11px] text-[#c6c8b6]">
              Observación: {lastTurn.observation}
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 font-terminal text-[11px] text-[#a7dca4]">
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mariane espera tu indicación en la puerta SSH</span>
            </div>
            <p className="text-xs leading-relaxed text-[#f3eddc]">
              «Soy Mariane; seguí el rastro contigo desde el jardín del 4.3 y el molino hasta <code className="text-[#e1be7a]">miniyo.v2</code>.
              A veces dudo y agradezco que caminemos juntos: dime qué quieres inspeccionar y te propondré el comando SSH
              exacto para que lo confirmes.»
            </p>
          </>
        )}

        {/* Confirmed-by-human command proposal */}
        {foxCompanion.pendingCommand && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#293126] pt-2.5">
            <span className="font-terminal text-[11px] text-[#c6c8b6]">
              Paso propuesto por Mariane:{' '}
              <code className="text-[#e1be7a]">{foxCompanion.pendingCommand}</code>
            </span>
            <button
              type="button"
              onClick={() => onConfirmCommand(foxCompanion.pendingCommand!)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-3 py-1 font-terminal text-xs font-semibold text-[#141914] transition-colors hover:bg-[#edd096] whitespace-nowrap shrink-0"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              Ejecutar en SSH: {foxCompanion.pendingCommand}
            </button>
          </div>
        )}
      </div>

      {/* Explicit error display (never silent fake output) */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-[#ffa698]/45 bg-[#2a1b18] p-3 text-xs text-[#ffd2c9] space-y-1.5"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ffa698]" aria-hidden="true" />
            <p>{errorMsg}</p>
          </div>
          {foxCompanion.engine !== 'guion_local' && (
            <button
              type="button"
              onClick={() => onSelectEngine('guion_local')}
              className="font-terminal text-[11px] font-semibold text-[#e1be7a] underline underline-offset-2"
            >
              Cambiar a «Guion local» (sin conexión)
            </button>
          )}
        </div>
      )}

      {/* Quick guidance chips (interactive buttons) */}
      <div className="flex flex-wrap gap-1.5">
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isLoading}
            onClick={() => onSendGuidance(prompt, context)}
            className="inline-flex items-center gap-1 rounded-md border border-[#3a4336] bg-[#141914] px-2.5 py-1 text-[11px] text-[#c6c8b6] transition-colors hover:border-[#e1be7a] hover:text-[#f3eddc] disabled:opacity-50"
          >
            <Compass className="h-3 w-3 text-[#e1be7a] shrink-0" aria-hidden="true" />
            <span>{prompt}</span>
          </button>
        ))}
      </div>

      {/* Team / User guidance input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={guidanceInput}
          onChange={(e) => setGuidanceInput(e.target.value)}
          placeholder="¿Qué le indicas a Mariane? (ej.: revisa los aliases ocultos o vuelve al campamento)"
          aria-label="Indicación para guiar a Mariane"
          className="min-w-0 flex-1 rounded-lg border border-[#454d40] bg-[#141914] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#8c9180] focus:border-[#e1be7a] focus:outline-none"
        />
        <button
          type="submit"
          disabled={isLoading || !guidanceInput.trim()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#e1be7a]/70 bg-[#262e23] px-3.5 py-1.5 text-xs font-semibold text-[#e1be7a] transition-colors hover:bg-[#e1be7a] hover:text-[#141914] disabled:opacity-45 whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          {isLoading ? 'Pensando...' : 'Guiar'}
        </button>
      </form>
    </section>
  );
}
