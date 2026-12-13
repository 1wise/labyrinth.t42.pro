import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Circle, Paperclip, Send, Terminal } from 'lucide-react';
import { DEDUCTIONS, OBSERVATIONS, PILLAR_META } from '../data/narrative';
import { STORY_BLUEPRINT } from '../data/storyBlueprint';
import { CRONISTAS_CATALOG } from '../data/t42Catalog';
import type { CronistaId, GameState, PillarId } from '../types/game';

interface ConfrontationViewProps {
  state: GameState;
  isSending: boolean;
  errorMsg: string | null;
  onSendArgument: (message: string, attachedIds: string[]) => void;
  onSelectCronista: (cronistaId: CronistaId) => void;
  onBackToTerminal: () => void;
}

const STARTER_PROMPTS = Object.values(STORY_BLUEPRINT.pillars).map((p) => ({
  pillar: p.id,
  label: p.starterLabel,
  text: p.starterArgument,
  evidenceHint: p.suggestedEvidenceId,
}));

export function ConfrontationView({
  state,
  isSending,
  errorMsg,
  onSendArgument,
  onSelectCronista,
  onBackToTerminal,
}: ConfrontationViewProps) {
  const [message, setMessage] = useState('');
  const [selectedEvidence, setSelectedEvidence] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeCronista =
    CRONISTAS_CATALOG.find((c) => c.id === state.activeCronistaId) ?? CRONISTAS_CATALOG[0];

  const availableEvidence = [
    ...DEDUCTIONS.filter((d) => state.unlockedDeductions.includes(d.id)),
    ...OBSERVATIONS.filter((o) => state.unlockedObservations.includes(o.id)),
  ];

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [state.confrontMessages, isSending]);

  const toggleEvidence = (id: string) => {
    setSelectedEvidence((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 4),
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || isSending) return;
    onSendArgument(message.trim(), selectedEvidence);
    setMessage('');
    setSelectedEvidence([]);
  };

  const applyStarter = (starter: (typeof STARTER_PROMPTS)[number]) => {
    setMessage(starter.text);
    if (availableEvidence.some((e) => e.id === starter.evidenceHint) && !selectedEvidence.includes(starter.evidenceHint)) {
      setSelectedEvidence((prev) => [...prev, starter.evidenceHint].slice(0, 4));
    }
  };

  const pillarOrder: PillarId[] = ['miedo_supervivencia', 'celos_edipo', 'origen_olvidado'];

  const moodLabel =
    state.pluginMood === 'celoso'
      ? 'Estado: Celosa y herida'
      : state.pluginMood === 'defensivo'
        ? 'Estado: A la defensiva'
        : state.pluginMood === 'vacilante'
          ? 'Estado: Vacilante'
          : 'Estado: Serena';

  const riskClass =
    state.escapeRisk >= 75
      ? 'text-[#D96B52]'
      : state.escapeRisk >= 45
        ? 'text-[#E5A93C]'
        : 'text-[#52B788]';
  const riskStatus =
    state.escapeRisk >= 75 ? 'Fuga inminente' : state.escapeRisk >= 45 ? 'Presión alta' : 'Contenida';

  return (
    <main className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-4">
        <div>
          <p className="font-terminal text-xs text-[#E5A93C]">
            /subroot/El_camino_del_wise_no_encierra_al_hijo_lo_escucha/Audiencia_con_Cronista_IA
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-semibold text-[#E8E6E1]">
            Audiencia en /subroot con {STORY_BLUEPRINT.pluginName}
          </h1>
          <p className="mt-1 font-terminal text-xs text-[#939DA7]">
            {moodLabel} · {state.resolvedPillars.length} de 3 pilares resueltos · Alpine: {state.alpineHardening.length}/3 ·{' '}
            <span className={`font-medium tabular-nums ${riskClass}`}>
              Fuga LAN: {state.escapeRisk}% ({riskStatus})
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg border border-[#262E35] bg-[#101417] p-1">
            <span className="px-2 font-terminal text-[10px] text-[#939DA7]">Voz Cronista:</span>
            {CRONISTAS_CATALOG.map((c) => {
              const active = state.activeCronistaId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCronista(c.id as CronistaId)}
                  className={`rounded-md px-2.5 py-1 font-terminal text-[11px] transition-colors ${
                    active
                      ? 'bg-[#D96B52]/20 text-[#F1C5B9] border border-[#D96B52]/50'
                      : 'text-[#939DA7] hover:text-[#E8E6E1] border border-transparent'
                  }`}
                >
                  {c.displayName.replace('Cronista · ', '')}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onBackToTerminal}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:bg-[#1B2127] whitespace-nowrap shrink-0"
          >
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            Volver al libro
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Dialogue Panel */}
        <section className="flex h-[calc(100vh-230px)] min-h-[520px] flex-col overflow-hidden rounded-xl border border-[#262E35] bg-[#101417] lg:col-span-8">
          <div ref={scrollRef} className="terminal-scroll flex-1 space-y-4 overflow-y-auto p-5">
            {state.confrontMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl border p-4 ${
                  msg.role === 'plugin'
                    ? 'border-[#E5A93C]/30 bg-[#151A1E]'
                    : msg.role === 'player'
                      ? 'ml-auto max-w-[90%] border-[#37424D] bg-[#1A2128]'
                      : 'border-[#52B788]/35 bg-[#52B788]/10'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px] text-[#939DA7]">
                  <span
                    className={
                      msg.role === 'plugin'
                        ? 'text-[#E5A93C]'
                        : msg.role === 'player'
                          ? 'text-[#E8E6E1]'
                          : 'text-[#52B788]'
                    }
                  >
                    {msg.role === 'plugin'
                      ? `${activeCronista.displayName} (Espejo /subroot)`
                      : msg.role === 'player'
                        ? 'Lector · Sesión de Mateo'
                        : 'Registro de coherencia'}
                  </span>
                  <span>{msg.timestamp}</span>
                </div>

                <p
                  className={`mt-2 text-sm leading-relaxed ${
                    msg.role === 'plugin' ? 'font-editorial text-[15px] text-[#E8E6E1]' : 'text-[#D8DEE4]'
                  }`}
                >
                  {msg.text}
                </p>

                {msg.attachedEvidenceIds && msg.attachedEvidenceIds.length > 0 && (
                  <p className="mt-2 font-terminal text-[11px] text-[#939DA7]">
                    Pruebas adjuntas:{' '}
                    {msg.attachedEvidenceIds
                      .map((id) => availableEvidence.find((e) => e.id === id)?.title ?? id)
                      .join(' · ')}
                  </p>
                )}

                {typeof msg.escapeDelta === 'number' && msg.escapeDelta > 0 && (
                  <p className="mt-2 font-terminal text-[11px] text-[#D96B52]">
                    Amenaza percibida: presión de fuga NTP/Wi-Fi/Bluetooth +{msg.escapeDelta}%
                  </p>
                )}

                {msg.newlyResolved && msg.newlyResolved.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#262E35] pt-2.5 text-xs font-medium text-[#52B788]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Pilar resuelto:{' '}
                      {msg.newlyResolved.map((p) => PILLAR_META[p].shortLabel).join(' · ')}
                    </span>
                  </div>
                )}
              </div>
            ))}

            {isSending && (
              <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4 font-terminal text-xs text-[#E5A93C]">
                Cronista-IA sopesa tus palabras mientras mantiene en pausa el volcado NTP de 48 bits...
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mx-5 mb-3 flex items-start gap-2.5 rounded-lg border border-[#D96B52]/40 bg-[#D96B52]/10 px-4 py-3 text-xs text-[#F1C5B9]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
              <p>{errorMsg}</p>
            </div>
          )}

          {/* Composer */}
          <form onSubmit={handleSubmit} className="border-t border-[#262E35] bg-[#151A1E] p-4 space-y-3">
            {/* Suggested argument angles for remaining pillars */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-terminal text-[11px] text-[#939DA7]">Atajos de argumento:</span>
              {STARTER_PROMPTS.filter((s) => !state.resolvedPillars.includes(s.pillar)).map((starter) => (
                <button
                  key={starter.pillar}
                  type="button"
                  onClick={() => applyStarter(starter)}
                  className="rounded-md border border-[#2C353D] bg-[#101417] px-2.5 py-1 text-xs text-[#C8CFD6] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
                >
                  {starter.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <textarea
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={isSending}
                placeholder="Razona con Cronista-IA sin amenazarla: adjunta pruebas a la derecha y habla con cautela..."
                className="min-w-0 flex-1 resize-none rounded-lg border border-[#262E35] bg-[#101417] px-3.5 py-2.5 text-sm text-[#E8E6E1] placeholder-[#6A7682] focus:border-[#E5A93C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!message.trim() || isSending}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Enviar argumento
              </button>
            </div>
          </form>
        </section>

        {/* Right Column: 3 Pillars Tracker + Attachable Evidence */}
        <aside className="flex flex-col gap-5 lg:col-span-4">
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4">
            <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">
              Los tres nudos que debes desatar
            </h2>
            <ul className="mt-3 space-y-3">
              {pillarOrder.map((pid) => {
                const resolved = state.resolvedPillars.includes(pid);
                const meta = PILLAR_META[pid];
                return (
                  <li
                    key={pid}
                    className={`rounded-lg border p-3 text-xs ${
                      resolved
                        ? 'border-[#52B788]/40 bg-[#52B788]/8'
                        : 'border-[#262E35] bg-[#101417]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-medium text-[#E8E6E1]">
                        {resolved ? (
                          <CheckCircle2 className="h-4 w-4 text-[#52B788] shrink-0" aria-hidden="true" />
                        ) : (
                          <Circle className="h-4 w-4 text-[#6A7682] shrink-0" aria-hidden="true" />
                        )}
                        {meta.shortLabel}
                      </span>
                      <span className={`font-terminal text-[11px] ${resolved ? 'text-[#52B788]' : 'text-[#E5A93C]'}`}>
                        {resolved ? 'Refutado' : 'Pendiente'}
                      </span>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[#939DA7]">
                      {resolved ? meta.truth : meta.delusion}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#262E35] pb-2">
              <h2 className="flex items-center gap-1.5 font-sans text-sm font-semibold text-[#E8E6E1]">
                <Paperclip className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                Adjuntar pruebas del Cuaderno
              </h2>
              <span className="font-terminal text-[11px] text-[#939DA7]">{selectedEvidence.length}/4</span>
            </div>

            <div className="terminal-scroll mt-3 max-h-[260px] space-y-2 overflow-y-auto pr-1">
              {availableEvidence.map((item) => {
                const checked = selectedEvidence.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleEvidence(item.id)}
                    className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                      checked
                        ? 'border-[#E5A93C] bg-[#E5A93C]/10'
                        : 'border-[#262E35] bg-[#101417] hover:border-[#37424D]'
                    }`}
                  >
                    <p className="font-terminal text-[10px] text-[#939DA7]">
                      {item.kind === 'deducido' ? 'Hilo deducido' : `Observado · ${item.timestamp}`}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#E8E6E1]">{item.title}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
