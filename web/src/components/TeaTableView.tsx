import { useEffect, useState } from 'react';
import { AlertTriangle, Cpu, Lock, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import { PROVIDER_CATALOG, VOICE_LIST, VOICE_PROFILES } from '../data/t42Catalog';
import { assessDeliriumState } from '../engine/delirium';
import { resolveObservation } from '../engine/worldContent';
import type { GameState, ProviderId, VoiceId } from '../types/game';

interface TeaTableViewProps {
  state: GameState;
  isLoading: boolean;
  serverHasGemini?: boolean;
  errorMsg: string | null;
  onSelectVoice: (voiceId: VoiceId) => void;
  onSelectProvider: (providerId: ProviderId) => void;
  onSubmitQuestion: (prompt: string, evidenceIds: string[]) => void;
}

interface ProviderServerStatus {
  id: ProviderId;
  directConnected: boolean;
}

export function TeaTableView({
  state,
  isLoading,
  serverHasGemini = false,
  errorMsg,
  onSelectVoice,
  onSelectProvider,
  onSubmitQuestion,
}: TeaTableViewProps) {
  const [prompt, setPrompt] = useState('');
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>([]);
  const [serverProviders, setServerProviders] = useState<Record<string, boolean>>({
    guion_local: true,
    excalibur_local: true,
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ai/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { providers?: ProviderServerStatus[] } | null) => {
        if (!data?.providers || cancelled) return;
        const map: Record<string, boolean> = {};
        for (const p of data.providers) {
          map[p.id] = Boolean(p.directConnected);
        }
        setServerProviders(map);
      })
      .catch(() => {
        // Keep local-only default cleanly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeVoice = VOICE_PROFILES[state.activeVoiceId];
  const activeProvider = PROVIDER_CATALOG.find((p) => p.id === state.activeProviderId) ?? PROVIDER_CATALOG[0];
  const mateoLocked = state.activeVoiceId === 'mateo' && !state.phase3.verifiedMateo;

  const delirium = assessDeliriumState(state);
  const discoveredObs = state.discoveredObservationIds
    .map((id) => resolveObservation(id, state.recreatedWorld, delirium.level))
    .filter((o): o is NonNullable<typeof o> => Boolean(o));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;
    onSubmitQuestion(prompt.trim(), selectedEvidenceIds);
    setPrompt('');
  };

  const toggleEvidence = (id: string) => {
    setSelectedEvidenceIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#454d40] pb-5">
        <div>
          <p className="font-terminal text-xs text-[#e1be7a]">
            Mesa de Voces · Rol desacoplado del motor IA · Sin consumo de reloj 42h
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#f3eddc]">
            Contrastar cada voz dentro de su frontera real
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#c6c8b6]">
            Cada personaje conoce únicamente lo que ocurre en su lado del corte. Elige por separado con quién hablas y
            qué motor deseas utilizar: por defecto funciona con <strong className="text-[#f3eddc]">Guion local (sin API)</strong> y
            nunca se desvía en silencio a ningún otro modelo.
          </p>
        </div>

        {/* Transparent Active Contract Readout */}
        <div className="rounded-xl border border-[#454d40] bg-[#1c231b] px-4 py-3 font-terminal text-xs space-y-1">
          <div>
            <span className="text-[#c6c8b6]">Voz activa: </span>
            <span className="font-semibold text-[#f3eddc]">{activeVoice.name}</span>
          </div>
          <div>
            <span className="text-[#c6c8b6]">Motor elegido: </span>
            <span className="font-semibold text-[#a7dca4]">{activeProvider.name}</span>
          </div>
        </div>
      </div>

      {/* Two-zone grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Dialogue Stage (8 cols) */}
        <section className="lg:col-span-8 space-y-5">
          {/* Voice Selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {VOICE_LIST.map((v) => {
              const selected = v.id === state.activeVoiceId;
              const locked = Boolean(v.requiresVerifiedMateo && !state.phase3.verifiedMateo);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVoice(v.id)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    selected ? 'border-[#e1be7a] bg-[#222a20]' : 'border-[#454d40] bg-[#1c231b] hover:border-[#e1be7a]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#f3eddc]">{v.name}</span>
                    {locked ? (
                      <span className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#c6c8b6]">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Requiere Fase III
                      </span>
                    ) : (
                      <span className="font-terminal text-[11px]" style={{ color: v.badgeColor }}>
                        {v.locationLabel}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#f3eddc]/90">{v.roleTitle}</p>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#c6c8b6]">{v.knowledgeBoundary}</p>
                </button>
              );
            })}
          </div>

          {/* Prompt Composer */}
          <form onSubmit={handleSubmit} className="rounded-xl border border-[#454d40] bg-[#1c231b] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#f3eddc]">
                  Preguntar a {activeVoice.name}
                </h2>
              </div>
              <span className="font-terminal text-[11px] text-[#c6c8b6]">
                Elección explícita: {activeProvider.name}
              </span>
            </div>

            {mateoLocked && (
              <div className="rounded-lg border border-[#e1be7a]/40 bg-[#252116] p-3 text-xs text-[#f3eddc]">
                Mateo solo responde una vez verificada la entrega en cari (Fedora) y su acción independiente en Fase III.
              </div>
            )}

            {/* Quick sample prompts */}
            <div className="flex flex-wrap gap-2">
              {activeVoice.samplePrompts.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="rounded-lg border border-[#454d40] bg-[#141914] px-3 py-1.5 text-left text-xs text-[#c6c8b6] hover:border-[#e1be7a] hover:text-[#e1be7a]"
                >
                  {sample}
                </button>
              ))}
            </div>

            {/* Attach evidence from Notebook */}
            {discoveredObs.length > 0 && (
              <div className="space-y-1.5">
                <span className="font-terminal text-[11px] text-[#c6c8b6]">
                  Adjuntar registros del Cuaderno (opcional):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {discoveredObs.map((obs) => {
                    const active = selectedEvidenceIds.includes(obs.id);
                    return (
                      <button
                        key={obs.id}
                        type="button"
                        onClick={() => toggleEvidence(obs.id)}
                        className={`rounded-md border px-2.5 py-1 font-terminal text-[11px] ${
                          active
                            ? 'border-[#a7dca4] bg-[#1a291b] text-[#a7dca4]'
                            : 'border-[#454d40] bg-[#141914] text-[#c6c8b6]'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {obs.code}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={`Escribe tu pregunta para ${activeVoice.name}...`}
              className="w-full rounded-lg border border-[#454d40] bg-[#0f1410] p-3 text-xs text-[#f3eddc] placeholder:text-[#7c8475]"
            />

            {errorMsg && (
              <div className="rounded-xl border border-[#ffa698]/50 bg-[#2a1917] p-3.5 text-xs text-[#ffd7cf] space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ffa698]" aria-hidden="true" />
                  <p>{errorMsg}</p>
                </div>
                {state.activeProviderId !== 'guion_local' && (
                  <button
                    type="button"
                    onClick={() => onSelectProvider('guion_local')}
                    className="font-terminal text-xs font-semibold text-[#e1be7a] underline underline-offset-2"
                  >
                    Cambiar ahora a «Guion local (sin API)» sin perder tu pregunta
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={isLoading || !prompt.trim()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] hover:bg-[#ecd097] disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {isLoading ? 'Consultando...' : 'Enviar a la Mesa de Voces'}
              </button>
            </div>
          </form>

          {/* Conversation History */}
          <div className="space-y-3">
            {state.voiceHistory.length === 0 ? (
              <div className="rounded-xl border border-[#454d40] bg-[#182017] p-5 text-xs text-[#c6c8b6]">
                Todavía no hay intervenciones en esta sesión. Haz una pregunta a la Voz del archivo (bebe), a Puck o a la Voz
                del diario (cari) para comprobar qué sabe cada lado.
              </div>
            ) : (
              state.voiceHistory
                .slice()
                .reverse()
                .map((turn) => {
                  const v = VOICE_PROFILES[turn.voiceId];
                  const pEff = PROVIDER_CATALOG.find((p) => p.id === turn.providerEffective);
                  return (
                    <article key={turn.id} className="rounded-xl border border-[#454d40] bg-[#1c231b] p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3a4236] pb-2.5 font-terminal text-[11px]">
                        <span style={{ color: v.badgeColor }}>
                          {v.name} · {v.locationLabel}
                        </span>
                        <span className="text-[#c6c8b6]">
                          Motor efectivo: {pEff?.name ?? turn.providerEffective} · {turn.createdAt}
                        </span>
                      </div>
                      <p className="text-xs text-[#c6c8b6]">
                        <strong className="text-[#f3eddc]">Tu pregunta:</strong> {turn.prompt}
                      </p>
                      <p className="text-sm leading-relaxed text-[#f3eddc]">{turn.reply}</p>
                      <p className="font-terminal text-[11px] text-[#9fa896]">Frontera: {turn.boundaryNote}</p>
                    </article>
                  );
                })
            )}
          </div>
        </section>

        {/* Right: Explicit Provider Selector (4 cols, ZERO silent fallback) */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-[#454d40] bg-[#1c231b] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
              <h2 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                Motor de respuesta (elección explícita)
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[#c6c8b6]">
              Ningún motor externo se invoca sin que tú lo elijas, y ningún fallo redirige en secreto a Gemini. Toda la
              ronda de ~40 horas funciona al 100% con Guion local.
            </p>

            <div className="space-y-2">
              {PROVIDER_CATALOG.filter((p) => p.id !== 'gemini' || serverHasGemini || Boolean(serverProviders.gemini)).map(
                (p) => {
                  const selected = p.id === state.activeProviderId;
                  const ready =
                    p.id === 'guion_local' || p.id === 'excalibur_local' ? true : Boolean(serverProviders[p.id]);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectProvider(p.id)}
                      className={`block w-full rounded-lg border p-3 text-left transition-colors ${
                        selected ? 'border-[#e1be7a] bg-[#222a20]' : 'border-[#3a4236] bg-[#141914] hover:border-[#e1be7a]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#f3eddc]">{p.name}</span>
                        <span className={`font-terminal text-[10px] ${ready ? 'text-[#a7dca4]' : 'text-[#c6c8b6]'}`}>
                          {p.id === 'guion_local'
                            ? 'Offline listo'
                            : p.id === 'excalibur_local'
                              ? 'Local Excalibur'
                              : ready
                                ? 'Configurado'
                                : 'Sin clave en servidor'}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#c6c8b6]">{p.shortNote}</p>
                    </button>
                  );
                },
              )}
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-[#3a4236] bg-[#141914] p-3 text-[11px] text-[#c6c8b6]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#a7dca4]" aria-hidden="true" />
              <span>
                Las claves de API nunca se piden ni se guardan en el navegador; cualquier proveedor externo se gestiona
                exclusivamente en variables de entorno del servidor.
              </span>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
