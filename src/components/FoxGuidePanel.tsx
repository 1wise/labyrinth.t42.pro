import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Compass,
  Cpu,
  ExternalLink,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  BookRewriteVoice,
  FoxGuideEngine,
  GameState,
  LocalLlmModelId,
  QwenGuideRagMode,
} from '../types/game';

interface FoxGuidePanelProps {
  state: GameState;
  context: 'laberinto' | 'alpine';
  isLoading: boolean;
  isRewritingBook?: boolean;
  isReinventingScene?: boolean;
  isGeneratingImage?: boolean;
  serverHasGemini?: boolean;
  errorMsg: string | null;
  onSelectEngine: (engine: FoxGuideEngine) => void;
  onSelectLocalModel?: (model: LocalLlmModelId) => void;
  onSendGuidance: (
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
  onConfirmCommand: (cmd: string) => void;
}

const ENGINE_OPTIONS: Array<{ id: FoxGuideEngine; label: string; hint: string }> = [
  { id: 'gemma_local', label: 'Excalibur 8K', hint: 'Tríada activa Excalibur (:17001 Gemma · :17003 DeepSeek · :17005 GPT-OSS · ≤8000 tok)' },
  { id: 'gemini_api', label: 'Gemini API', hint: 'Proxy seguro en servidor · Protocolo v2' },
  { id: 'guion_local', label: 'Guion local', hint: 'Sin conexión · Protocolo v2' },
];

const LOCAL_MODEL_OPTIONS: Array<{ id: LocalLlmModelId; label: string }> = [
  { id: 'local_gemma', label: 'Gemma 3 12B (:17001) · Motor de Historias (Mariane + RAG completo)' },
  { id: 'local_deepseek', label: 'DeepSeek R1 7B (:17003) · Miniyo.v2 (Laberinto /subroot · mimético)' },
  { id: 'local_gpt_oss', label: 'GPT-OSS 20B (:17005) · Puck (el Ángel · Pruebas)' },
  { id: 'local_ministral', label: 'Ministral 3 8B (:17004) · Margen' },
  { id: 'local_llama', label: 'Llama 3.1 8B (:17006) · Contraste' },
];

export function FoxGuidePanel({
  state,
  context,
  isLoading,
  isRewritingBook = false,
  isReinventingScene = false,
  isGeneratingImage = false,
  serverHasGemini = false,
  errorMsg,
  onSelectEngine,
  onSelectLocalModel,
  onSendGuidance,
  onRewriteBookWithAi,
  onReinventScene,
  onRegenerateSceneImage,
  onConfirmCommand,
}: FoxGuidePanelProps) {
  const [guidanceInput, setGuidanceInput] = useState('');
  const [ragMod, setRagMod] = useState<QwenGuideRagMode>('story');
  const [comFlt, setComFlt] = useState<0 | 1>(1);
  const [incCor, setIncCor] = useState<0 | 1>(0);
  const visibleEngineOptions = serverHasGemini
    ? ENGINE_OPTIONS
    : ENGINE_OPTIONS.filter((opt) => opt.id !== 'gemini_api');
  const { foxCompanion, expedition } = state;
  const lastTurn = foxCompanion.history[foxCompanion.history.length - 1] ?? null;
  const lsAliasActive = !state.neutralizedAliases.includes('ls');
  const activeLocalModel: LocalLlmModelId =
    !foxCompanion.localModel || (foxCompanion.localModel as string) === 'local_qwen'
      ? 'local_gemma'
      : foxCompanion.localModel;

  const quickPrompts =
    ragMod === 'qwen_triage'
      ? [
          'Aplica ACH de Heuer al caso B17/P22',
          'Clasifica severidad SEV-1/2/3 según Belmont y Menlo',
          '¿Qué sesgos cognitivos operan bajo fatiga (NASA-TLX)?',
        ]
      : ragMod === 'qwen_formacion'
        ? [
            'Explica los 5 dominios vigentes de LFCS',
            'Práctica OpenSSF: SBOM, FIDO2 y firmas SHA-256',
            'Cita literal CC-BY-ND-4.0 de informes LF Research',
          ]
        : ragMod === 'core_alawise'
          ? [
              '¿Qué es la Ley del Menor Asombro en The Tao of Programming?',
              'Contrasta los cinco ejes de AlaWise: Dogma, Ética, Moralidad, Libertad y Cautela',
              '¿Qué aportan Hammurabi, Sun Tzu y Maquiavelo al canon estratégico?',
            ]
          : context === 'alpine'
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
    onSendGuidance(text, context, ragMod, comFlt, incCor);
    setGuidanceInput('');
  };

  return (
    <section
      aria-label="Guía a Mariane (Motor de Historias Gemma 3 12B) · Protocolo v2"
      className="rounded-xl border border-[#454d40] bg-[#1c231b] p-4 sm:p-5 space-y-3.5"
    >
      {/* Top Row: Fox identity + Engine segmented selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#343c30] pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#e1be7a]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Mariane · Motor de Historias (Gemma 3 12B + RAG) · ≤8000 tok</span>
          </div>
          <p className="font-terminal text-[11px] text-[#c6c8b6] tabular-nums">
            Pasos guiados: {foxCompanion.guidedMovesCount} · Sala: {state.cwd} · Libro vivo #{state.livingBook.rewriteCount}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-0.5 rounded-lg border border-[#454d40] bg-[#141914] p-0.5"
          role="group"
          aria-label="Motor de Mariane"
        >
          {visibleEngineOptions.map((opt) => {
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

      {/* Local 8K LLM model picker (aligned with Fox 0.7.1 / Excalibur) */}
      {foxCompanion.engine === 'gemma_local' && onSelectLocalModel && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#363f32] bg-[#141914] px-3 py-2">
          <label htmlFor="local-llm-model-select" className="font-terminal text-[11px] text-[#c6c8b6]">
            Modelo local (ventana ≤8000 tok):
          </label>
          <select
            id="local-llm-model-select"
            value={activeLocalModel}
            onChange={(e) => onSelectLocalModel(e.target.value as LocalLlmModelId)}
            className="rounded-md border border-[#454d40] bg-[#1c231b] px-2.5 py-1 font-terminal text-[11px] text-[#e1be7a] focus:border-[#e1be7a] focus:outline-none"
          >
            {LOCAL_MODEL_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Mariane 3-Corpus RAG Selector (Historia / Triaje / Formación / Core Alawise) + com_flt + inc_cor */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#363f32] bg-[#141914] px-3 py-2">
        <div className="inline-flex flex-wrap items-center gap-1" role="group" aria-label="Corpus RAG de Mariane">
          {(
            [
              { id: 'story', label: 'Historia (RAG Mariane)' },
              { id: 'qwen_triage', label: 'Mariane Triaje (Human Research)' },
              { id: 'qwen_formacion', label: 'Mariane Formación (Linux Foundation)' },
              { id: 'core_alawise', label: 'Core (Biblioteca Alawise)' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setRagMod(m.id)}
              className={`rounded-md px-2 py-1 font-terminal text-[10px] transition-colors ${
                ragMod === m.id
                  ? m.id === 'qwen_formacion'
                    ? 'bg-[#a7dca4] text-[#141914] font-semibold'
                    : m.id === 'core_alawise'
                      ? 'bg-[#8ecae6] text-[#141914] font-semibold'
                      : 'bg-[#e1be7a] text-[#141914] font-semibold'
                  : 'text-[#c6c8b6] hover:text-[#f3eddc]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(ragMod === 'qwen_triage' || ragMod === 'qwen_formacion') && (
            <button
              type="button"
              onClick={() => setIncCor((prev) => (prev === 1 ? 0 : 1))}
              title="Adjunta hasta 2 fragmentos aparte de core.db (Biblioteca Alawise) para contraste dialéctico sin mezclar índices"
              className={`rounded border px-2 py-0.5 font-terminal text-[10px] transition-colors ${
                incCor === 1
                  ? 'border-[#8ecae6]/70 bg-[#17232c] text-[#8ecae6] font-semibold'
                  : 'border-[#3a4336] text-[#9fa392] hover:text-[#f3eddc]'
              }`}
            >
              Contraste AlaWise (inc_cor={incCor})
            </button>
          )}
          {ragMod !== 'story' && (
            <button
              type="button"
              onClick={() => setComFlt((prev) => (prev === 1 ? 0 : 1))}
              title="Filtro comercial SPDX (com_flt=1 oculta fuentes NC/Académicas)"
              className={`rounded border px-2 py-0.5 font-terminal text-[10px] ${
                comFlt === 1
                  ? 'border-[#a7dca4]/50 text-[#a7dca4]'
                  : 'border-[#e1be7a]/50 text-[#e1be7a]'
              }`}
            >
              com_flt={comFlt}
            </button>
          )}
        </div>
      </div>

      {/* Fox's latest spoken response & observation */}
      <div className="rounded-lg border border-[#363f32] bg-[#141914] p-3.5 space-y-2">
        {lastTurn ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px] text-[#a7dca4]">
              <span>Mariane dice ({lastTurn.modelLabel})</span>
              <span className="text-[#9fa392] tabular-nums">
                {lastTurn.tokenBudget
                  ? `~${lastTurn.tokenBudget.totalTokens} / ${lastTurn.tokenBudget.limit} tok · `
                  : ''}
                {lastTurn.timestamp}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#f3eddc]">«{lastTurn.reply}»</p>
            <p className="font-terminal text-[11px] text-[#c6c8b6]">
              Observación: {lastTurn.observation}
            </p>

            {/* Dual-RAG SPDX Citations, Verbatim Blockquotes (CC-BY-ND-4.0) & Forced Abstention */}
            {lastTurn.ragCitations && (
              <div className="mt-2 space-y-2 border-t border-[#293126] pt-2.5">
                {lastTurn.ragCitations.shouldAbstain ? (
                  <div className="rounded-md border border-[#e1be7a]/45 bg-[#241f14] p-2.5 text-[11px] text-[#e1be7a] space-y-1.5">
                    <div className="flex items-start gap-1.5">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{lastTurn.ragCitations.abstentionReason}</span>
                    </div>
                    {lastTurn.ragCitations.suggestedSwitchMode && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = lastTurn.ragCitations!.suggestedSwitchMode!;
                          setRagMod(target);
                          onSendGuidance(lastTurn.guidance, context, target, comFlt, incCor);
                        }}
                        className="rounded bg-[#a7dca4] px-2 py-0.5 font-terminal text-[10px] font-semibold text-[#141914]"
                      >
                        Conmutar a {lastTurn.ragCitations.suggestedSwitchMode}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1 font-terminal text-[10px]">
                      <span className="uppercase tracking-wider text-[#9fa392]">
                        Citas verificables ({lastTurn.ragCitations.rag_crp} · com_flt={lastTurn.ragCitations.com_flt}
                        {lastTurn.ragCitations.inc_cor ? ' · inc_cor=1' : ''})
                      </span>
                      {(lastTurn.ragCitations.rag_crp === 'core' || lastTurn.ragCitations.attribution) && (
                        <a
                          href="https://www.alawise.es/1-s"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#8ecae6] hover:underline"
                        >
                          alawise.es/1-s · CC-BY-NC-SA-4.0
                          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    {lastTurn.ragCitations.chunks.map((hit) => (
                      <div
                        key={hit.id}
                        className="rounded border border-[#2d352a] bg-[#192018] p-2 text-[11px] space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1 font-terminal text-[10px]">
                          <span className="text-[#f3eddc] font-semibold">{hit.heading_path}</span>
                          <span className={hit.license_spdx === 'CC-BY-NC-SA-4.0' ? 'text-[#8ecae6]' : 'text-[#a7dca4]'}>
                            {hit.license_spdx}
                            {hit.verbatim_required ? ' · cita literal' : ''}
                          </span>
                        </div>
                        {hit.verbatim_required && (
                          <blockquote className="border-l-2 border-[#e1be7a] pl-2 italic text-[#f3eddc]">
                            {hit.text}
                          </blockquote>
                        )}
                        {hit.source_url && (
                          <a
                            href={hit.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-terminal text-[10px] text-[#8ecae6] hover:underline"
                          >
                            {hit.source_url.replace(/^https?:\/\//, '').slice(0, 54)}
                            <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    ))}
                    {lastTurn.ragCitations.core_chunks && lastTurn.ragCitations.core_chunks.length > 0 && (
                      <div className="space-y-1 border-t border-[#27343e] pt-1.5">
                        <p className="font-terminal text-[10px] uppercase tracking-wider text-[#8ecae6]">
                          Contraste AlaWise (core.db · inc_cor=1 · CC-BY-NC-SA-4.0)
                        </p>
                        {lastTurn.ragCitations.core_chunks.map((hit) => (
                          <div
                            key={hit.id}
                            className="rounded border border-[#2c404e] bg-[#152028] p-2 text-[11px] space-y-1"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1 font-terminal text-[10px]">
                              <span className="text-[#f3eddc] font-semibold">{hit.heading_path}</span>
                              <span className="text-[#8ecae6]">{hit.license_spdx}</span>
                            </div>
                            <p className="text-[11px] text-[#d3e2ea]">{hit.text.slice(0, 180)}…</p>
                            <a
                              href={hit.source_url || 'https://www.alawise.es/1-s'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-terminal text-[10px] text-[#8ecae6] hover:underline"
                            >
                              https://www.alawise.es/1-s
                              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 font-terminal text-[11px] text-[#a7dca4]">
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mariane (Gemma 3 12B :17001 · Historias + 3-RAG) · Miniyo.v2 (DeepSeek :17003 · Laberinto) · Puck (GPT-OSS :17005 · Pruebas)</span>
            </div>
            <p className="text-xs leading-relaxed text-[#f3eddc]">
              «Soy Mariane; con Gemma 3 12B como Motor de Historias y los tres corpus aislados (Triaje Humano, Formación Linux y Core Alawise)
              desvelo la trama sobre tu libro de <code className="text-[#e1be7a]">fox.t42.pro</code>. Indícame qué revisar o elige corpus arriba.»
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

      {/* Quick guidance chips */}
      <div className="flex flex-wrap gap-1.5">
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isLoading}
            onClick={() => onSendGuidance(prompt, context, ragMod, comFlt, incCor)}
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

      {/* Protocol v2/v3: Triad, Full Reinvention (3 engines + image) & living-book rewrite bar */}
      {(onRewriteBookWithAi || onReinventScene) && (
        <div className="space-y-2 border-t border-[#343c30] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-terminal text-[11px] text-[#c6c8b6]">
              <BookOpen className="h-3.5 w-3.5 text-[#a7dca4] shrink-0" aria-hidden="true" />
              <span>Recrear pasarela, laberinto y pruebas ({state.trainingProfile.toUpperCase()}):</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {onReinventScene && (
                <button
                  type="button"
                  disabled={isReinventingScene || isGeneratingImage || isLoading}
                  onClick={() => onReinventScene(context, guidanceInput, true)}
                  title="Orquesta los 3 motores para recrear la pasarela (B17/R17/P22/T-02), el laberinto (/subroot) y las pruebas (F31/A31/R31 y Cuaderno)"
                  className="rounded-md bg-[#e1be7a] px-2.5 py-1 font-terminal text-[11px] font-semibold text-[#141914] transition-colors hover:bg-[#edd096] disabled:opacity-45"
                >
                  {isReinventingScene ? 'Recreando...' : '✦ Recrear todo (3 motores)'}
                </button>
              )}
              {onRegenerateSceneImage && (
                <button
                  type="button"
                  disabled={isGeneratingImage || isReinventingScene || isLoading}
                  onClick={() => onRegenerateSceneImage(context)}
                  className="rounded-md border border-[#a7dca4]/60 bg-[#182419] px-2.5 py-1 font-terminal text-[11px] font-semibold text-[#a7dca4] transition-colors hover:bg-[#a7dca4] hover:text-[#141914] disabled:opacity-45"
                >
                  {isGeneratingImage ? 'Imagen...' : 'Nueva imagen'}
                </button>
              )}
              {onRewriteBookWithAi && (
                <button
                  type="button"
                  disabled={isRewritingBook || isLoading}
                  onClick={() => onRewriteBookWithAi('Conjunto', context, guidanceInput)}
                  title="Combina en paralelo Mariane (Gemma 3 12B :17001 · Historias + RAG), Puck (GPT-OSS :17005 · Pruebas) y Miniyo.v2 (DeepSeek :17003 · Laberinto)"
                  className="rounded-md border border-[#e1be7a]/70 bg-[#262e23] px-2.5 py-1 font-terminal text-[11px] font-semibold text-[#e1be7a] transition-colors hover:bg-[#e1be7a] hover:text-[#141914] disabled:opacity-45"
                >
                  {isRewritingBook ? 'Reescribiendo...' : 'Conjunto (3 voces)'}
                </button>
              )}
            </div>
          </div>
          {onRewriteBookWithAi && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { voice: 'Mariane', label: '+ Mariane (Gemma 3 12B :17001 · Historias)', title: 'Motor de Historias con RAG completo' },
                  { voice: 'Puck', label: '+ Puck · Ángel (GPT-OSS :17005)', title: 'El Ángel · pruebas y entrenamiento específico' },
                  { voice: 'Miniyo.v2', label: '+ Miniyo.v2 · Laberinto (DeepSeek :17003)', title: 'Laberinto /subroot, reacción mimética y libertad del usuario' },
                ] as const
              ).map((item) => (
                <button
                  key={item.voice}
                  type="button"
                  title={item.title}
                  disabled={isRewritingBook || isLoading}
                  onClick={() => onRewriteBookWithAi(item.voice, context, guidanceInput)}
                  className="rounded-md border border-[#454d40] bg-[#141914] px-2.5 py-1 font-terminal text-[11px] text-[#f3eddc] transition-colors hover:border-[#a7dca4] hover:text-[#a7dca4] disabled:opacity-45"
                >
                  {isRewritingBook ? '...' : item.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
