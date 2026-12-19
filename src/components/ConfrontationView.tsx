import { useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Scale, Send } from 'lucide-react';
import { STORY_BLUEPRINT } from '../data/storyBlueprint';
import { assessDeliriumState } from '../engine/delirium';
import { resolveObservation } from '../engine/worldContent';
import type { GameState, PillarId, ProviderId } from '../types/game';

interface ConfrontationViewProps {
  state: GameState;
  isSending: boolean;
  serverHasGemini?: boolean;
  errorMsg: string | null;
  onSelectProvider: (providerId: ProviderId) => void;
  onSendArgument: (message: string, evidenceIds: string[]) => void;
  onBackToTerminal: () => void;
}

const PILLAR_ORDER: PillarId[] = ['aislamiento', 'asimetria_fechas', 'verificacion_cruzada'];

export function ConfrontationView({
  state,
  isSending,
  serverHasGemini = false,
  errorMsg,
  onSelectProvider,
  onSendArgument,
  onBackToTerminal,
}: ConfrontationViewProps) {
  const [message, setMessage] = useState('');
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>([]);

  const delirium = assessDeliriumState(state);
  const discoveredObs = state.discoveredObservationIds
    .map((id) => resolveObservation(id, state.recreatedWorld, delirium.level))
    .filter((o): o is NonNullable<typeof o> => Boolean(o));

  const effectiveProvider: 'guion_local' | 'excalibur_local' | 'gemini' =
    state.activeProviderId === 'gemini' && serverHasGemini
      ? 'gemini'
      : state.activeProviderId === 'excalibur_local'
        ? 'excalibur_local'
        : 'guion_local';

  const toggleEvidence = (id: string) => {
    setSelectedEvidenceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isSending) return;
    onSendArgument(message.trim(), selectedEvidenceIds);
    setMessage('');
  };

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-5">
        <div>
          <p className="font-terminal text-xs text-[#E5A93C]">
            Audiencia de contraste · Cierre de los 3 pilares · {state.resolvedPillars.length}/3 resueltos
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#E8E6E1]">
            Sostener cada conclusión con fechas y pruebas verificables
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* Explicit engine toggle for Audiencia */}
          <div className="inline-flex items-center rounded-lg border border-[#262E35] bg-[#151A1E] p-1 text-xs">
            <button
              type="button"
              onClick={() => onSelectProvider('guion_local')}
              className={`rounded-md px-3 py-1 font-medium ${
                effectiveProvider === 'guion_local' ? 'bg-[#E5A93C] text-[#0E1113]' : 'text-[#939DA7]'
              }`}
            >
              Guion local (sin API)
            </button>
            <button
              type="button"
              onClick={() => onSelectProvider('excalibur_local')}
              className={`rounded-md px-3 py-1 font-medium ${
                effectiveProvider === 'excalibur_local' ? 'bg-[#E5A93C] text-[#0E1113]' : 'text-[#939DA7]'
              }`}
            >
              Excalibur 8K (local)
            </button>
            {serverHasGemini && (
              <button
                type="button"
                onClick={() => onSelectProvider('gemini')}
                className={`rounded-md px-3 py-1 font-medium ${
                  effectiveProvider === 'gemini' ? 'bg-[#E5A93C] text-[#0E1113]' : 'text-[#939DA7]'
                }`}
              >
                Gemini (explícito)
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onBackToTerminal}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#37424D] bg-[#151A1E] px-3.5 py-1.5 text-xs text-[#E8E6E1] hover:border-[#E5A93C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Volver a /subroot
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Dialogue & Composer (8 cols) */}
        <section className="lg:col-span-8 space-y-5">
          {/* Transcript */}
          <div className="rounded-xl border border-[#262E35] bg-[#111519] p-5 space-y-3 max-h-[420px] overflow-y-auto terminal-scroll">
            {state.confrontationHistory.map((turn) => (
              <div
                key={turn.id}
                className={`rounded-xl border p-4 text-xs leading-relaxed ${
                  turn.sender === 'player'
                    ? 'border-[#E5A93C]/40 bg-[#1B1811] text-[#F2E6CE]'
                    : 'border-[#262E35] bg-[#151A1E] text-[#D4D8DC]'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 font-terminal text-[11px]">
                  <span className={turn.sender === 'player' ? 'text-[#E5A93C]' : 'text-[#52B788]'}>
                    {turn.sender === 'player' ? 'Tu alegación' : 'Mesa de contraste'}
                  </span>
                  {turn.providerUsed && <span className="text-[#7D8892]">Motor: {turn.providerUsed}</span>}
                </div>
                <p>{turn.text}</p>
              </div>
            ))}
          </div>

          {/* Argument Form */}
          <form onSubmit={handleSubmit} className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
            <div className="space-y-1.5">
              <span className="font-terminal text-[11px] text-[#939DA7]">
                Adjunta observaciones del Cuaderno ({selectedEvidenceIds.length} seleccionadas):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {discoveredObs.length === 0 ? (
                  <span className="text-xs text-[#7D8892]">
                    Aún no hay observaciones consolidadas; puedes explorar /subroot o redactar tu argumento directo.
                  </span>
                ) : (
                  discoveredObs.map((obs) => {
                    const active = selectedEvidenceIds.includes(obs.id);
                    return (
                      <button
                        key={obs.id}
                        type="button"
                        onClick={() => toggleEvidence(obs.id)}
                        className={`rounded-md border px-2.5 py-1 font-terminal text-[11px] ${
                          active
                            ? 'border-[#52B788] bg-[#13221B] text-[#52B788]'
                            : 'border-[#262E35] bg-[#111519] text-[#939DA7]'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {obs.code} · {obs.title.slice(0, 34)}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Presenta tu argumento citando fechas reales, medidas reversibles o verificación en cari..."
              className="w-full rounded-lg border border-[#37424D] bg-[#0B0E11] p-3 text-xs text-[#E8E6E1] placeholder:text-[#6D7781]"
            />

            {errorMsg && (
              <div className="rounded-xl border border-[#D96B52]/50 bg-[#241412] p-3 text-xs text-[#F3C8BC] flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={isSending || !message.trim()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955] disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {isSending ? 'Evaluando...' : 'Presentar argumento'}
              </button>
            </div>
          </form>
        </section>

        {/* Right: 3 Pillars Checklist & Starters (4 cols) */}
        <aside className="lg:col-span-4 space-y-3">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
            <h2 className="font-editorial text-lg font-semibold text-[#E8E6E1]">Los tres pilares a sostener</h2>
          </div>

          {PILLAR_ORDER.map((id) => {
            const p = STORY_BLUEPRINT.pillars[id];
            const solved = state.resolvedPillars.includes(id);
            return (
              <article
                key={id}
                className={`rounded-xl border p-4 space-y-2 ${
                  solved ? 'border-[#52B788]/50 bg-[#13201A]' : 'border-[#262E35] bg-[#151A1E]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#E8E6E1]">{p.shortLabel}</h3>
                  {solved ? (
                    <span className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#52B788]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Resuelto
                    </span>
                  ) : (
                    <span className="font-terminal text-[11px] text-[#E5A93C]">Pendiente</span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-[#939DA7]">Supuesto inicial: {p.delusion}</p>
                {!solved && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessage(p.starterArgument);
                      if (
                        state.discoveredObservationIds.includes(p.suggestedEvidenceId) &&
                        !selectedEvidenceIds.includes(p.suggestedEvidenceId)
                      ) {
                        setSelectedEvidenceIds((prev) => [...prev, p.suggestedEvidenceId]);
                      }
                    }}
                    className="font-terminal text-[11px] text-[#E5A93C] hover:underline"
                  >
                    {p.starterLabel}
                  </button>
                )}
              </article>
            );
          })}
        </aside>
      </div>
    </main>
  );
}
