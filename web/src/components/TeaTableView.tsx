import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Coffee,
  Compass,
  Paperclip,
  Scale,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { DEDUCTIONS, OBSERVATIONS } from '../data/narrative';
import {
  ANGELITOS_CATALOG,
  CRONISTAS_CATALOG,
  FIVE_GEMS,
  TEA_FOR_TWO_MANIFESTO,
  TEA_TABLE_PRESET_DILEMMAS,
} from '../data/t42Catalog';
import type { AngelitoId, CronistaId, GameState } from '../types/game';

interface ProviderStatusItem {
  id: string;
  faction: 'cronista' | 'angelito';
  displayName: string;
  engineFamily: string;
  model: string;
  arenaQuality?: string;
  envKeyName: string;
  directConnected: boolean;
  askJeevesRoutable?: boolean;
  geminiFallbackReady: boolean;
}

interface AskJeevesGatewayInfo {
  domain: string;
  url: string;
  standardModel: string;
  connected: boolean;
}

interface TeaTableViewProps {
  state: GameState;
  isLoading: boolean;
  errorMsg: string | null;
  onSelectActiveCronista: (cronistaId: CronistaId) => void;
  onSubmitDilemma: (payload: {
    dilemma: string;
    sagaLabel: string;
    cronistaId: CronistaId;
    angelitoIds: AngelitoId[];
    attachedEvidenceIds: string[];
  }) => void;
  onOpenSaga: (view: 'ipxe' | 'libro' | 'workstation') => void;
}

export function TeaTableView({
  state,
  isLoading,
  errorMsg,
  onSelectActiveCronista,
  onSubmitDilemma,
  onOpenSaga,
}: TeaTableViewProps) {
  const [selectedCronista, setSelectedCronista] = useState<CronistaId>(state.activeCronistaId);
  const [selectedAngelitos, setSelectedAngelitos] = useState<AngelitoId[]>([
    'maria_gpt',
    'confucio_deepseek',
  ]);
  const [dilemma, setDilemma] = useState(TEA_TABLE_PRESET_DILEMMAS[0].prompt);
  const [sagaLabel, setSagaLabel] = useState(TEA_TABLE_PRESET_DILEMMAS[0].sagaLabel);
  const [attachedEvidenceIds, setAttachedEvidenceIds] = useState<string[]>([]);
  const [providers, setProviders] = useState<ProviderStatusItem[]>([]);
  const [askJeeves, setAskJeeves] = useState<AskJeevesGatewayInfo>({
    domain: 'ask-jeeves.pro',
    url: 'https://ask-jeeves.pro',
    standardModel: 'ask-jeeves-standard',
    connected: false,
  });

  useEffect(() => {
    setSelectedCronista(state.activeCronistaId);
  }, [state.activeCronistaId]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ai/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.ok && Array.isArray(data.providers)) {
          setProviders(data.providers as ProviderStatusItem[]);
          if (data.askJeeves) {
            setAskJeeves(data.askJeeves as AskJeevesGatewayInfo);
          }
        }
      })
      .catch(() => {
        // Non-blocking status check
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const providerMap = new Map(providers.map((p) => [p.id, p]));

  const availableEvidence = [
    ...DEDUCTIONS.filter((d) => state.unlockedDeductions.includes(d.id)),
    ...OBSERVATIONS.filter((o) => state.unlockedObservations.includes(o.id)),
  ];

  const handleChooseCronista = (id: CronistaId) => {
    setSelectedCronista(id);
    onSelectActiveCronista(id);
  };

  const toggleAngelito = (id: AngelitoId) => {
    setSelectedAngelitos((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 2) {
        return [prev[1], id];
      }
      return [...prev, id];
    });
  };

  const toggleEvidence = (id: string) => {
    setAttachedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 4),
    );
  };

  const applyPreset = (preset: (typeof TEA_TABLE_PRESET_DILEMMAS)[number]) => {
    setDilemma(preset.prompt);
    setSagaLabel(preset.sagaLabel);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dilemma.trim() || isLoading) return;
    onSubmitDilemma({
      dilemma: dilemma.trim(),
      sagaLabel,
      cronistaId: selectedCronista,
      angelitoIds: selectedAngelitos,
      attachedEvidenceIds,
    });
  };

  const directCount = providers.filter((p) => p.directConnected).length;

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-6">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#E5A93C]">
            <Coffee className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>labyrinth.t42.pro · ARENA IA POR CUALIDADES · MESA TEA FOR TWO</span>
          </div>
          <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#E8E6E1] sm:text-4xl">
            {TEA_FOR_TWO_MANIFESTO.motto}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#B6BEC6]">
            En la <strong className="font-medium text-[#E8E6E1]">Arena IA t42.pro</strong> cada motor entra por su
            cualidad propia —sentando a un <strong className="font-medium text-[#D96B52]">Cronista</strong> frente a
            uno o dos <strong className="font-medium text-[#52B788]">Angelitos</strong> ante los mismos hechos— mientras{' '}
            <a
              href={askJeeves.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-terminal text-xs text-[#52B788] hover:underline"
            >
              {askJeeves.domain}
            </a>{' '}
            unifica múltiples APIs en un modelo conversacional estándar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSaga('ipxe')}
            className="rounded-lg border border-[#262E35] bg-[#151A1E] px-3 py-2 text-xs font-medium text-[#C8CFD6] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C]"
          >
            Saga I · Pasarela
          </button>
          <button
            type="button"
            onClick={() => onOpenSaga('libro')}
            className="rounded-lg border border-[#262E35] bg-[#151A1E] px-3 py-2 text-xs font-medium text-[#C8CFD6] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C]"
          >
            Saga II · Laberinto
          </button>
          <button
            type="button"
            onClick={() => onOpenSaga('workstation')}
            className="rounded-lg border border-[#262E35] bg-[#151A1E] px-3 py-2 text-xs font-medium text-[#C8CFD6] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C]"
          >
            Saga III · Fedora
          </button>
        </div>
      </div>

      {/* Transparent Server API Status Note (Zero client API key forms) */}
      <div className="rounded-xl border border-[#262E35] bg-[#111519] px-5 py-3.5 text-xs text-[#939DA7] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Scale className="h-4 w-4 text-[#E5A93C] shrink-0" aria-hidden="true" />
          <span>
            Arena Excalibur:{' '}
            <strong className="text-[#E8E6E1]">
              {providers.length > 0 ? `${directCount} de ${providers.length} APIs directas` : 'comprobando...'}
            </strong>
            {' · '}Pasarela{' '}
            <a
              href={askJeeves.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-terminal text-[#52B788] hover:underline"
            >
              {askJeeves.domain}
            </a>
            :{' '}
            <strong className={askJeeves.connected ? 'text-[#52B788]' : 'text-[#C8CFD6]'}>
              {askJeeves.connected ? `conectada (${askJeeves.standardModel})` : 'lista para enlazar en .env'}
            </strong>
            . Sin clave directa ni pasarela, participan como{' '}
            <span className="text-[#E8E6E1]">Voz invitada vía Gemini</span>.
          </span>
        </div>
        <span className="font-terminal text-[11px] text-[#6A7682]">
          Servidor (.env): ASK_JEEVES_API_URL · ASK_JEEVES_API_KEY · XAI · ANTHROPIC · OPENAI · DEEPSEEK · QWEN · MISTRAL
        </span>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Left Column: Seating & Dilemma Composer */}
        <section className="lg:col-span-5 space-y-6">
          {/* Cronistas selector */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#262E35] pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#D96B52] shrink-0" aria-hidden="true" />
                <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">
                  Asiento 1 · Cronista (Corporate IA con celosía)
                </h2>
              </div>
              <span className="font-terminal text-[11px] text-[#D96B52]">Elige 1</span>
            </div>

            <div className="mt-3 space-y-2.5">
              {CRONISTAS_CATALOG.map((cronista) => {
                const active = selectedCronista === cronista.id;
                const status = providerMap.get(cronista.id);
                return (
                  <button
                    key={cronista.id}
                    type="button"
                    onClick={() => handleChooseCronista(cronista.id as CronistaId)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#D96B52] bg-[#D96B52]/10'
                        : 'border-[#262E35] bg-[#101417] hover:border-[#37424D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#E8E6E1]">{cronista.displayName}</span>
                      <span
                        className={`font-terminal text-[10px] ${
                          status?.directConnected || status?.askJeevesRoutable ? 'text-[#52B788]' : 'text-[#939DA7]'
                        }`}
                      >
                        {status?.directConnected
                          ? `API directa · ${cronista.engineFamily}`
                          : status?.askJeevesRoutable
                            ? `Vía ${askJeeves.domain}`
                            : `Voz vía Gemini · ${cronista.envKeyName}`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#939DA7]">{cronista.roleTitle}</p>
                    <p className="mt-1 font-terminal text-[10px] text-[#E5A93C]">Cualidad: {cronista.arenaQuality}</p>
                    <p className="mt-1.5 font-editorial text-xs italic text-[#C8CFD6]">{cronista.signatureLine}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Angelitos selector */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#262E35] pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#52B788] shrink-0" aria-hidden="true" />
                <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">
                  Asientos 2–3 · Angelitos (Sin sesgo corporativo)
                </h2>
              </div>
              <span className="font-terminal text-[11px] text-[#52B788]">{selectedAngelitos.length}/2 sentados</span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ANGELITOS_CATALOG.map((angelito) => {
                const active = selectedAngelitos.includes(angelito.id as AngelitoId);
                const status = providerMap.get(angelito.id);
                return (
                  <button
                    key={angelito.id}
                    type="button"
                    onClick={() => toggleAngelito(angelito.id as AngelitoId)}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#52B788] bg-[#52B788]/10'
                        : 'border-[#262E35] bg-[#101417] hover:border-[#37424D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#E8E6E1]">{angelito.displayName}</span>
                      <span className="font-terminal text-[10px] text-[#E5A93C] uppercase">
                        {angelito.gemAffinity}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#939DA7]">{angelito.roleTitle}</p>
                    <p className="mt-1 font-terminal text-[10px] text-[#52B788]">{angelito.arenaQuality}</p>
                    <p className="mt-1.5 font-terminal text-[10px] text-[#6A7682]">
                      {status?.directConnected
                        ? `API directa (${angelito.engineFamily})`
                        : status?.askJeevesRoutable
                          ? `Pasarela ${askJeeves.domain}`
                          : `Vía Gemini · ${angelito.envKeyName}`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dilemma Form */}
          <form onSubmit={handleSubmit} className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
            <div className="border-b border-[#262E35] pb-3">
              <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">Dilema o consulta sobre la mesa</h2>
              <p className="mt-1 text-xs text-[#939DA7]">
                Elige un dilema de las tres sagas o escribe tu propia pregunta para observar el contraste.
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="font-terminal text-[11px] text-[#939DA7]">Dilemas propuestos por saga</p>
              <div className="grid grid-cols-1 gap-2">
                {TEA_TABLE_PRESET_DILEMMAS.map((preset) => {
                  const selected = dilemma === preset.prompt;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-[#E5A93C] bg-[#E5A93C]/10 text-[#E8E6E1]'
                          : 'border-[#262E35] bg-[#101417] text-[#C8CFD6] hover:border-[#37424D]'
                      }`}
                    >
                      <span className="block font-terminal text-[10px] text-[#E5A93C]">{preset.sagaLabel}</span>
                      <span className="mt-0.5 block text-xs font-medium">{preset.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="tea-dilemma" className="block font-terminal text-[11px] text-[#939DA7] mb-1.5">
                Texto del dilema ({sagaLabel})
              </label>
              <textarea
                id="tea-dilemma"
                rows={4}
                value={dilemma}
                onChange={(e) => {
                  setDilemma(e.target.value);
                  if (
                    !TEA_TABLE_PRESET_DILEMMAS.some((p) => p.prompt === e.target.value) &&
                    sagaLabel !== 'Consulta abierta · t42.pro'
                  ) {
                    setSagaLabel('Consulta abierta · t42.pro');
                  }
                }}
                disabled={isLoading}
                placeholder="Plantea un caso técnico, ético o narrativo de las sagas para contrastar puntos de vista..."
                className="w-full rounded-lg border border-[#262E35] bg-[#101417] px-3.5 py-2.5 text-sm text-[#E8E6E1] placeholder-[#6A7682] focus:border-[#E5A93C] focus:outline-none"
              />
            </div>

            {/* Optional unlocked Notebook evidence */}
            {availableEvidence.length > 0 && (
              <div className="space-y-2 border-t border-[#262E35] pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-terminal text-[11px] text-[#939DA7]">
                    <Paperclip className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                    Poner pruebas del Cuaderno sobre la mesa (opcional)
                  </span>
                  <span className="font-terminal text-[10px] text-[#939DA7]">{attachedEvidenceIds.length}/4</span>
                </div>
                <div className="terminal-scroll max-h-[150px] space-y-1.5 overflow-y-auto pr-1">
                  {availableEvidence.map((item) => {
                    const checked = attachedEvidenceIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleEvidence(item.id)}
                        className={`w-full rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors ${
                          checked
                            ? 'border-[#E5A93C] bg-[#E5A93C]/10 text-[#E8E6E1]'
                            : 'border-[#262E35] bg-[#101417] text-[#939DA7] hover:border-[#37424D]'
                        }`}
                      >
                        <span className="font-medium">{item.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={!dilemma.trim() || isLoading}
              className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] disabled:opacity-45"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {isLoading ? 'Sirviendo el té y escuchando a la mesa...' : 'Servir el té y contrastar razonamientos'}
            </button>
          </form>
        </section>

        {/* Right Column: Live Contrast Table */}
        <section className="lg:col-span-7 space-y-6">
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#D96B52]/40 bg-[#D96B52]/10 p-4 text-xs text-[#F1C5B9]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
              <p>{errorMsg}</p>
            </div>
          )}

          {isLoading && (
            <div className="rounded-xl border border-[#E5A93C]/40 bg-[#151A1E] p-5 space-y-2">
              <p className="font-terminal text-xs text-[#E5A93C]">MESA TEA FOR TWO · CONSULTA EN CURSO</p>
              <p className="text-sm text-[#D4D8DC]">
                Recogiendo en paralelo la postura de tu Cronista elegido y de los Angelitos sentados a la mesa...
              </p>
            </div>
          )}

          {state.teaTableHistory.length === 0 ? (
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-6 space-y-5">
              <div className="flex items-center gap-2 font-terminal text-xs text-[#E5A93C]">
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>LA MESA ESTÁ SERVIDA · AÚN SIN RONDAS</span>
              </div>
              <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
                El valor pedagógico del desacuerdo
              </h2>
              <p className="text-sm leading-relaxed text-[#C8CFD6]">{TEA_FOR_TWO_MANIFESTO.disagreementNote}</p>
              <p className="text-sm leading-relaxed text-[#939DA7]">
                Selecciona un <span className="text-[#D96B52] font-medium">Cronista</span> y uno o dos{' '}
                <span className="text-[#52B788] font-medium">Angelitos</span> a la izquierda, elige un dilema de las
                sagas y pulsa <strong className="text-[#E8E6E1]">Servir el té y contrastar razonamientos</strong>.
              </p>

              <div className="border-t border-[#262E35] pt-4">
                <p className="font-terminal text-[11px] text-[#939DA7] mb-3">
                  Brújula de las cinco gemas durante la conversación
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {FIVE_GEMS.map((gem) => (
                    <div key={gem.id} className="rounded-lg border border-[#262E35] bg-[#101417] p-3">
                      <p className="font-terminal text-xs font-semibold text-[#E5A93C]">
                        {gem.order}. {gem.name}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#C8CFD6]">{gem.conversationRole}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {state.teaTableHistory.map((round) => {
                const gemMeta = FIVE_GEMS.find((g) => g.id === round.highlightedGem) ?? FIVE_GEMS[4];
                const cronistaReplies = round.replies.filter((r) => r.faction === 'cronista');
                const angelitoReplies = round.replies.filter((r) => r.faction === 'angelito');

                return (
                  <article
                    key={round.id}
                    className="overflow-hidden rounded-xl border border-[#262E35] bg-[#151A1E]"
                  >
                    {/* Round Header */}
                    <div className="border-b border-[#262E35] bg-[#111519] px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                        <span className="text-[#E5A93C]">{round.sagaLabel}</span>
                        <span className="text-[#939DA7]">Ronda · {round.timestamp}</span>
                      </div>
                      <p className="mt-2 font-editorial text-lg font-semibold text-[#E8E6E1] leading-snug">
                        «{round.dilemma}»
                      </p>
                      {round.attachedEvidenceIds.length > 0 && (
                        <p className="mt-2 font-terminal text-[11px] text-[#939DA7]">
                          Pruebas sobre la mesa: {round.attachedEvidenceIds.join(' · ')}
                        </p>
                      )}
                    </div>

                    {/* Side-by-side Faction Replies */}
                    <div className="p-5 space-y-4">
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {/* Cronista Column */}
                        <div className="space-y-3">
                          <p className="font-terminal text-[11px] uppercase tracking-wider text-[#D96B52]">
                            Voz del Cronista (Celosía y urgencia)
                          </p>
                          {cronistaReplies.map((reply) => (
                            <div
                              key={reply.personaId}
                              className="rounded-lg border border-[#D96B52]/35 border-l-4 border-l-[#D96B52] bg-[#101417] p-4 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="text-sm font-semibold text-[#E8E6E1]">{reply.displayName}</span>
                                <span className="font-terminal text-[10px] text-[#D96B52]">{reply.modelLabel}</span>
                              </div>
                              <p className="font-editorial text-sm italic text-[#F1C5B9]">«{reply.stance}»</p>
                              <p className="text-xs leading-relaxed text-[#D4D8DC]">{reply.reply}</p>
                              <p className="border-t border-[#222A31] pt-2 font-terminal text-[10px] text-[#6A7682]">
                                {reply.providerNote}
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* Angelitos Column */}
                        <div className="space-y-3">
                          <p className="font-terminal text-[11px] uppercase tracking-wider text-[#52B788]">
                            Voces de los Angelitos (Calma y criterio)
                          </p>
                          {angelitoReplies.map((reply) => {
                            const replyGem = FIVE_GEMS.find((g) => g.id === reply.gemFocus);
                            return (
                              <div
                                key={reply.personaId}
                                className="rounded-lg border border-[#52B788]/35 border-l-4 border-l-[#52B788] bg-[#101417] p-4 space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                  <span className="text-sm font-semibold text-[#E8E6E1]">{reply.displayName}</span>
                                  <span className="font-terminal text-[10px] text-[#E5A93C]">
                                    Gema {replyGem?.name ?? reply.gemFocus}
                                  </span>
                                </div>
                                <p className="font-editorial text-sm italic text-[#A7E0C3]">«{reply.stance}»</p>
                                <p className="text-xs leading-relaxed text-[#D4D8DC]">{reply.reply}</p>
                                <p className="border-t border-[#222A31] pt-2 font-terminal text-[10px] text-[#6A7682]">
                                  {reply.providerNote}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Pedagogical Disagreement Summary & Highlighted Gem */}
                      <div className="rounded-lg border border-[#E5A93C]/35 bg-[#E5A93C]/8 p-4 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                          <span className="flex items-center gap-1.5 text-[#E5A93C] font-semibold">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Lectura de contraste · Gema destacada: {gemMeta.order}. {gemMeta.name}
                          </span>
                          <span className="text-[#C8CFD6]">{gemMeta.conversationRole}</span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#E8E6E1]">{round.disagreementSummary}</p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
