import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookMarked,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  Gem,
  History,
  Plus,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ALAWISE_GEMS } from '../data/narrative';
import { SIX_PERSPECTIVES, getPerspectiveById } from '../data/prologueData';
import { ROUND42_MILESTONES } from '../data/t42Catalog';
import { formatRound42Clock } from '../engine/mateo';
import { assessDeliriumState, distortTextForDelirium } from '../engine/delirium';
import { resolveObservation, resolveParteAusenciaDocs } from '../engine/worldContent';
import type { GameState, GemId, PerspectiveId } from '../types/game';

interface NotebookViewProps {
  state: GameState;
  isReinventingScene?: boolean;
  onReinventScene?: (context: 'laberinto' | 'alpine', playerNote?: string, generateImage?: boolean) => void;
  onAddNote: (text: string, category: 'observacion' | 'testimonio' | 'hipotesis', perspectiveId: PerspectiveId) => void;
  onSubmitManualDeduction: (claim: string, evidenceCodes: string[], gemTarget: GemId) => void;
  onMoveParteDoc: (docId: string, direction: 'up' | 'down') => void;
  onVerifyParteOrder: () => void;
  onSaveHelpProfile: (alias: string, perspectiveId: PerspectiveId, puckSilent: boolean) => void;
  onForgetHelpProfile: () => void;
  onGoToTerminal: () => void;
  onOpenCore: () => void;
}

type NotebookTab = 'parte' | 'registros' | 'gemas' | 'auditoria';

export function NotebookView({
  state,
  isReinventingScene = false,
  onReinventScene,
  onAddNote,
  onSubmitManualDeduction,
  onMoveParteDoc,
  onVerifyParteOrder,
  onSaveHelpProfile,
  onForgetHelpProfile,
  onGoToTerminal,
  onOpenCore,
}: NotebookViewProps) {
  const [activeTab, setActiveTab] = useState<NotebookTab>('parte');
  const [sortMode, setSortMode] = useState<'espejo' | 'escritura'>('espejo');
  const [selectedPerspective, setSelectedPerspective] = useState<PerspectiveId>(state.helpProfile.perspectiveId);

  // Notas del cuaderno
  const [noteText, setNoteText] = useState('');
  const [noteCategory, setNoteCategory] = useState<'observacion' | 'testimonio' | 'hipotesis'>('hipotesis');

  // Deducción manual verificable
  const [deductionClaim, setDeductionClaim] = useState('');
  const [deductionEvidence, setDeductionEvidence] = useState<string[]>([]);
  const [deductionGem, setDeductionGem] = useState<GemId>('alawise');

  // Perfil de ayuda opcional ("Ver lo guardado" / "Olvidar")
  const [profileAlias, setProfileAlias] = useState(state.helpProfile.alias);
  const [showSavedProfile, setShowSavedProfile] = useState(false);

  const delirium = useMemo(() => assessDeliriumState(state), [state]);

  const discoveredObs = useMemo(
    () =>
      state.discoveredObservationIds
        .map((id) => resolveObservation(id, state.recreatedWorld, delirium.level))
        .filter((o): o is NonNullable<typeof o> => Boolean(o)),
    [state.discoveredObservationIds, state.recreatedWorld, delirium.level],
  );

  const sortedDiscoveredObs = useMemo(() => {
    const copy = [...discoveredObs];
    if (sortMode === 'espejo') {
      return copy.sort((a, b) => (a.ingestedOrder ?? 99) - (b.ingestedOrder ?? 99));
    }
    return copy.sort((a, b) => (a.writtenOrder ?? 99) - (b.writtenOrder ?? 99));
  }, [discoveredObs, sortMode]);

  const observationsOnly = sortedDiscoveredObs.filter((o) => o.kind === 'observacion');
  const testimoniesOnly = sortedDiscoveredObs.filter((o) => o.kind === 'testimonio');

  const resolvedParteDocs = useMemo(
    () => resolveParteAusenciaDocs(state.recreatedWorld, delirium.level),
    [state.recreatedWorld, delirium.level],
  );

  const orderedParteDocs = useMemo(() => {
    const map = new Map(resolvedParteDocs.map((d) => [d.id, d]));
    return state.parteAusencia.orderedDocIds
      .map((id) => map.get(id as (typeof resolvedParteDocs)[number]['id']))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
  }, [state.parteAusencia.orderedDocIds, resolvedParteDocs]);

  const activePerspective = getPerspectiveById(selectedPerspective);

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote(noteText.trim(), noteCategory, selectedPerspective);
    setNoteText('');
  };

  const handleDeductionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deductionClaim.trim() || deductionEvidence.length === 0) return;
    onSubmitManualDeduction(deductionClaim.trim(), deductionEvidence, deductionGem);
    setDeductionClaim('');
    setDeductionEvidence([]);
  };

  const toggleEvidenceCode = (code: string) => {
    setDeductionEvidence((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  };

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header Band */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-5">
        <div>
          <p className="font-terminal text-xs text-[#E5A93C]">
            Cuaderno Forense · Estado persistente de la saga · Ronda 42h ({formatRound42Clock(state.round42.elapsedMinutes)} / 42:00)
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#E8E6E1]">
            Observaciones, fechas reales y las cinco gemas
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {onReinventScene && (
            <button
              type="button"
              disabled={isReinventingScene}
              onClick={() => onReinventScene('laberinto', 'recrear pruebas y expediente desde el cuaderno', true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#52B788]/55 bg-[#121D18] px-3.5 py-1.5 font-terminal text-xs font-semibold text-[#A7DCA4] hover:border-[#52B788] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isReinventingScene ? 'Recreando pruebas...' : '✦ Recrear pruebas, pasarela y laberinto'}
            </button>
          )}
          <button
            type="button"
            onClick={onGoToTerminal}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#37424D] bg-[#151A1E] px-3.5 py-1.5 text-xs font-medium text-[#E8E6E1] hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
          >
            Volver a /subroot
          </button>
          <button
            type="button"
            onClick={onOpenCore}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-1.5 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955] whitespace-nowrap shrink-0"
          >
            Abrir Audiencia de contraste
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Active Recreated Forensic Challenge Banner */}
      {state.recreatedWorld && (
        <section
          className={`rounded-xl border p-4 sm:p-5 space-y-2 ${
            delirium.level >= 3
              ? 'border-[#d946ef]/70 bg-[#1c1026]'
              : delirium.level >= 2
                ? 'border-[#f59e0b]/60 bg-[#1f1712]'
                : 'border-[#52B788]/45 bg-[#111C16]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
            <span
              className={`font-semibold ${
                delirium.level >= 3
                  ? 'text-[#f0abfc]'
                  : delirium.level >= 2
                    ? 'text-[#fbbf24]'
                    : 'text-[#52B788]'
              }`}
            >
              PRUEBAS RECREADAS · EDICIÓN #{state.recreatedWorld.editionNumber} ({state.recreatedWorld.profileId.toUpperCase()})
              {delirium.level >= 1 ? ` · ${delirium.shortTag.toUpperCase()} (${delirium.integrity}%)` : ''}
            </span>
            <span className="text-[#9AA8A0]">
              {state.recreatedWorld.enginesUsed.join(' + ')} · {state.recreatedWorld.timestamp}
            </span>
          </div>
          <h2 className="font-editorial text-lg font-semibold text-[#E8E6E1]">
            {distortTextForDelirium(
              state.recreatedWorld.pruebas.challengeTitle,
              delirium.level,
              'nb:title',
            )}
          </h2>
          <p className="text-xs leading-relaxed text-[#C8D5CE]">
            {distortTextForDelirium(
              state.recreatedWorld.pruebas.challengePrompt,
              delirium.level,
              'nb:prompt',
            )}
          </p>
        </section>
      )}

      {/* 42h Perfect Round Breakdown Bar (1h + 40h + 1h) */}
      <section className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#E8E6E1]">
              Ronda Perfecta de 42 horas (1 h menu.ipxe + 40 h Laberinto + 1 h Alpine → Mateo)
            </h2>
          </div>
          <span
            className={`font-terminal text-xs font-semibold ${
              state.round42.perfectEligible ? 'text-[#52B788]' : 'text-[#D96B52]'
            }`}
          >
            {state.round42.perfectEligible
              ? 'Ronda Perfecta elegible'
              : 'Ronda estándar (hubo fuerza bruta, trampa o retirada tardía)'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {ROUND42_MILESTONES.map((m) => (
            <div key={m.id} className="rounded-lg border border-[#242C33] bg-[#111519] p-3">
              <p className="font-terminal text-[11px] text-[#E5A93C]">{m.window}</p>
              <p className="mt-1 text-xs font-semibold text-[#E8E6E1]">{m.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#939DA7]">{m.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Notebook Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#262E35] bg-[#111519] p-1">
          {(
            [
              { id: 'parte', label: 'El parte de ausencia (Fechas)' },
              { id: 'registros', label: `Registros (${discoveredObs.length}) y «Todavía no se sabe»` },
              { id: 'gemas', label: `5 Gemas (${state.earnedGems.length}/5) y Deducciones` },
              { id: 'auditoria', label: `Auditoría (${state.eventAuditLog.length}) y Perfil` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id ? 'bg-[#1D242B] text-[#E5A93C]' : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Orden del espejo vs Orden real toggle */}
        <div className="inline-flex items-center gap-2 font-terminal text-xs">
          <span className="text-[#939DA7]">Vista cronológica:</span>
          <div className="inline-flex rounded-lg border border-[#262E35] bg-[#111519] p-0.5">
            <button
              type="button"
              onClick={() => setSortMode('espejo')}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                sortMode === 'espejo' ? 'bg-[#1D242B] text-[#E5A93C]' : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              Orden del espejo
            </button>
            <button
              type="button"
              onClick={() => setSortMode('escritura')}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                sortMode === 'escritura' ? 'bg-[#1D242B] text-[#52B788]' : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              Orden real (escritura)
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: EL PARTE DE AUSENCIA */}
      {activeTab === 'parte' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <section className="lg:col-span-8 rounded-xl border border-[#262E35] bg-[#151A1E] p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#222A31] pb-4">
              <div>
                <p className="font-terminal text-xs text-[#E5A93C]">
                  Revisión 2.4 · Caso «El parte de ausencia» · Jornada {state.expedition.dayNumber}
                </p>
                <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1]">
                  Ordena los cuatro documentos por fecha real de escritura
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#B8C0C8]">
                  En la Jornada 1 el espejo coloca «He vuelto a buscarla» junto a «Sigo aquí» como si fueran un diálogo
                  en directo. Con las cabeceras de Jornada 2, ordena qué ocurrió realmente primero hasta la incorporación
                  del domingo.
                </p>
              </div>
              {state.parteAusencia.verified && (
                <span className="inline-flex items-center gap-1.5 font-terminal text-xs font-semibold text-[#52B788]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Orden real demostrado
                </span>
              )}
            </div>

            {/* Interactive Sorter List */}
            <div className="space-y-3">
              {orderedParteDocs.map((doc, idx) => {
                const showRealTimestamp = state.expedition.dayNumber >= 2 || state.parteAusencia.day2AuthorshipSeen;
                return (
                  <div
                    key={doc.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#262E35] bg-[#111519] p-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-3 font-terminal text-xs">
                        <span className="font-semibold text-[#E5A93C]">#{idx + 1}</span>
                        <span className="text-[#E8E6E1]">{doc.code}</span>
                        <span className="text-[#939DA7]">{doc.hostLabel}</span>
                        <span className="text-[#52B788]">
                          {sortMode === 'espejo'
                            ? `Espejo: ${doc.ingestedAt}`
                            : showRealTimestamp
                              ? `Escritura: ${doc.writtenAt}`
                              : 'Escritura: regresa en Jornada 2 para confirmar cabecera'}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#E8E6E1]">{doc.title}</h3>
                      <p className="text-xs leading-relaxed text-[#B8C0C8]">{doc.excerpt}</p>
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveParteDoc(doc.id, 'up')}
                        aria-label={`Subir ${doc.title}`}
                        className="rounded-md border border-[#2E3842] bg-[#151A1E] p-1.5 text-[#C8CFD6] hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedParteDocs.length - 1}
                        onClick={() => onMoveParteDoc(doc.id, 'down')}
                        aria-label={`Bajar ${doc.title}`}
                        className="rounded-md border border-[#2E3842] bg-[#151A1E] p-1.5 text-[#C8CFD6] hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222A31] pt-4">
              <button
                type="button"
                onClick={onVerifyParteOrder}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955]"
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                Verificar orden real de escritura
              </button>
              <span className="font-terminal text-xs text-[#939DA7] tabular-nums">
                Intentos: {state.parteAusencia.attempts}
              </span>
            </div>

            {state.parteAusencia.feedback && (
              <div
                className={`rounded-xl border p-4 text-xs leading-relaxed ${
                  state.parteAusencia.verified
                    ? 'border-[#52B788]/50 bg-[#13201A] text-[#C8E8D8]'
                    : 'border-[#E5A93C]/50 bg-[#221C11] text-[#F2D7A0]'
                }`}
              >
                {state.parteAusencia.feedback}
              </div>
            )}
          </section>

          {/* Right: 6 Perspectives selector (always letter + color) */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3.5">
              <h2 className="font-editorial text-lg font-semibold text-[#E8E6E1]">
                Seis perspectivas de lectura
              </h2>
              <p className="text-xs leading-relaxed text-[#939DA7]">
                Cada perspectiva se identifica siempre por letra y color para revisar un mismo hecho desde otro ángulo.
              </p>

              <div className="space-y-2">
                {SIX_PERSPECTIVES.map((p) => {
                  const active = selectedPerspective === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPerspective(p.id)}
                      className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                        active ? 'border-[#E5A93C] bg-[#1A2128]' : 'border-[#242C33] bg-[#111519] hover:border-[#3A4550]'
                      }`}
                    >
                      <span
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-terminal text-xs font-bold text-[#0E1113]"
                        style={{ backgroundColor: p.hex }}
                      >
                        {p.letter}
                      </span>
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-[#E8E6E1]">{p.label}</p>
                        <p className="text-[11px] leading-relaxed text-[#939DA7]">{p.question}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* TAB 2: OBSERVACIONES, TESTIMONIOS E HIPÓTESIS («TODAVÍA NO SE SABE») */}
      {activeTab === 'registros' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <section className="lg:col-span-8 space-y-6">
            {/* Observaciones verificables */}
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
                  Observaciones (hechos registrados)
                </h2>
                <span className="font-terminal text-xs text-[#52B788] tabular-nums">
                  {observationsOnly.length} confirmadas
                </span>
              </div>
              {observationsOnly.length === 0 ? (
                <p className="text-xs text-[#939DA7]">
                  Aún no has consolidado observaciones. Revisa el prólogo, la pasarela o /subroot.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {observationsOnly.map((obs) => (
                    <article key={obs.id} className="rounded-lg border border-[#242C33] bg-[#111519] p-4 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                        <span className="font-semibold text-[#E5A93C]">
                          {obs.code} · {obs.sourcePath}
                        </span>
                        <span className="text-[#939DA7]">
                          {sortMode === 'espejo'
                            ? `Espejo: ${obs.ingestedAt ?? 's/f'}`
                            : `Escritura: ${obs.writtenAt ?? 's/f'}`}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#E8E6E1]">{obs.title}</h3>
                      <p className="text-xs leading-relaxed text-[#C8CFD6]">{obs.excerpt}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Testimonios */}
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
                  Testimonios (voces y registros de parte)
                </h2>
                <span className="font-terminal text-xs text-[#E5A93C] tabular-nums">
                  {testimoniesOnly.length} anotados
                </span>
              </div>
              {testimoniesOnly.length === 0 ? (
                <p className="text-xs text-[#939DA7]">
                  Los testimonios de «Dar el pie» y del canal espejo aparecerán aquí al examinarlos.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {testimoniesOnly.map((obs) => (
                    <article key={obs.id} className="rounded-lg border border-[#242C33] bg-[#111519] p-4 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                        <span className="font-semibold text-[#5FA8D3]">
                          {obs.code} · {obs.author ?? 'Testimonio'}
                        </span>
                        <span className="text-[#939DA7]">{obs.writtenAt ?? 's/f'}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#E8E6E1]">{obs.title}</h3>
                      <p className="text-xs leading-relaxed text-[#C8CFD6]">{obs.excerpt}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Hipótesis y preguntas abiertas («Todavía no se sabe») */}
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3">
              <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
                Hipótesis y preguntas abiertas («Todavía no se sabe»)
              </h2>
              {state.expedition.selfInclusionAnswered && (
                <div className="rounded-lg border border-[#52B788]/40 bg-[#13201A] p-3.5 text-xs text-[#D4E8DC]">
                  <p className="font-terminal text-[11px] text-[#52B788]">Autoinclusión («¿Qué escribí yo al contar?»)</p>
                  <p className="mt-1">{state.expedition.selfInclusionText}</p>
                </div>
              )}
              {state.customNotes.length === 0 ? (
                <p className="text-xs text-[#939DA7]">
                  Registra a la derecha tus preguntas abiertas o hipótesis sin demostrar para no mezclarlas con hechos.
                </p>
              ) : (
                <div className="space-y-2">
                  {state.customNotes.map((n) => {
                    const p = getPerspectiveById(n.perspectiveId ?? 'H');
                    return (
                      <div key={n.id} className="rounded-lg border border-[#242C33] bg-[#111519] p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                          <span style={{ color: p.hex }}>
                            [{p.letter} · {p.colorName}] · {n.category.toUpperCase()}
                          </span>
                          <span className="text-[#7D8892]">{n.createdAt}</span>
                        </div>
                        <p className="text-[#D4D8DC]">{n.text}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Add Note Panel */}
          <aside className="lg:col-span-4">
            <form
              onSubmit={handleNoteSubmit}
              className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <BookMarked className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#E8E6E1]">Añadir anotación clasificada</h2>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-[#939DA7]">Tipo de entrada</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'observacion', label: 'Observación' },
                      { id: 'testimonio', label: 'Testimonio' },
                      { id: 'hipotesis', label: 'No se sabe' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setNoteCategory(cat.id)}
                      className={`rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${
                        noteCategory === cat.id
                          ? 'border-[#E5A93C] bg-[#211C12] text-[#E5A93C]'
                          : 'border-[#262E35] bg-[#111519] text-[#939DA7]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-[#939DA7]">
                  Perspectiva activa: <strong className="text-[#E8E6E1]">{activePerspective.label}</strong>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SIX_PERSPECTIVES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPerspective(p.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-terminal text-[11px] ${
                        selectedPerspective === p.id
                          ? 'border-[#E5A93C] bg-[#1D242B] text-[#E8E6E1]'
                          : 'border-[#262E35] bg-[#111519] text-[#939DA7]'
                      }`}
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{ backgroundColor: p.hex }}
                        aria-hidden="true"
                      />
                      {p.letter} · {p.colorName}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={4}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Anota un hecho, un testimonio o una duda que todavía queda abierta..."
                className="w-full rounded-lg border border-[#37424D] bg-[#0B0E11] p-3 text-xs text-[#E8E6E1] placeholder:text-[#6D7781]"
              />

              <button
                type="submit"
                disabled={!noteText.trim()}
                className="flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955] disabled:opacity-45"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Guardar en el Cuaderno
              </button>
            </form>
          </aside>
        </div>
      )}

      {/* TAB 3: LAS 5 GEMAS EN ORDEN ESTRICTO + DEDUCCIÓN MANUAL */}
      {activeTab === 'gemas' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <section className="lg:col-span-7 space-y-3">
            <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
              Las cinco gemas de AlaWise (orden canónico)
            </h2>
            <div className="space-y-3">
              {ALAWISE_GEMS.map((gem) => {
                const earned = state.earnedGems.includes(gem.id);
                return (
                  <article
                    key={gem.id}
                    className={`rounded-xl border p-4 space-y-1.5 ${
                      earned ? 'border-[#52B788]/50 bg-[#131F1A]' : 'border-[#262E35] bg-[#151A1E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Gem
                          className={`h-4 w-4 ${earned ? 'text-[#52B788]' : 'text-[#7D8892]'}`}
                          aria-hidden="true"
                        />
                        <span className="font-terminal text-xs text-[#E5A93C]">0{gem.order}</span>
                        <h3 className="font-editorial text-lg font-semibold text-[#E8E6E1]">{gem.name}</h3>
                      </div>
                      <span className={`font-terminal text-xs ${earned ? 'text-[#52B788]' : 'text-[#939DA7]'}`}>
                        {earned ? 'Obtenida' : 'Pendiente'}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#D4D8DC]">{gem.motto}</p>
                    <p className="text-xs leading-relaxed text-[#939DA7]">{gem.description}</p>
                    {!earned && <p className="font-terminal text-[11px] text-[#E5A93C]">Cómo acreditarla: {gem.unlockHint}</p>}
                  </article>
                );
              })}
            </div>
          </section>

          <aside className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleDeductionSubmit}
              className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#E8E6E1]">Formular deducción verificable</h2>
              </div>
              <p className="text-xs leading-relaxed text-[#939DA7]">
                Vincula al menos una observación consolidada para respaldar tu conclusión y acreditar la gema elegida.
              </p>

              <div className="space-y-1.5">
                <span className="text-xs text-[#C8CFD6]">Gema objetivo</span>
                <div className="flex flex-wrap gap-1.5">
                  {ALAWISE_GEMS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setDeductionGem(g.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        deductionGem === g.id
                          ? 'border-[#E5A93C] bg-[#211C12] text-[#E5A93C]'
                          : 'border-[#262E35] bg-[#111519] text-[#939DA7]'
                      }`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-[#C8CFD6]">Pruebas de apoyo ({deductionEvidence.length} seleccionadas)</span>
                <div className="flex flex-wrap gap-1.5">
                  {discoveredObs.length === 0 ? (
                    <span className="text-xs text-[#7D8892]">Descubre primero al menos una observación.</span>
                  ) : (
                    discoveredObs.map((obs) => {
                      const active = deductionEvidence.includes(obs.code);
                      return (
                        <button
                          key={obs.id}
                          type="button"
                          onClick={() => toggleEvidenceCode(obs.code)}
                          className={`rounded-md border px-2.5 py-1 font-terminal text-[11px] ${
                            active
                              ? 'border-[#52B788] bg-[#13221B] text-[#52B788]'
                              : 'border-[#262E35] bg-[#111519] text-[#939DA7]'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {obs.code}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <textarea
                rows={3}
                value={deductionClaim}
                onChange={(e) => setDeductionClaim(e.target.value)}
                placeholder="Redacta tu conclusión citando fechas, fuentes o medidas reversibles..."
                className="w-full rounded-lg border border-[#37424D] bg-[#0B0E11] p-3 text-xs text-[#E8E6E1] placeholder:text-[#6D7781]"
              />

              <button
                type="submit"
                disabled={!deductionClaim.trim() || deductionEvidence.length === 0}
                className="w-full min-h-[40px] rounded-lg bg-[#52B788] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#64C798] disabled:opacity-45"
              >
                Registrar y verificar deducción
              </button>
            </form>

            {state.manualDeductions.length > 0 && (
              <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-2.5">
                <h3 className="text-xs font-semibold text-[#E8E6E1]">Deducciones registradas</h3>
                {state.manualDeductions.map((d) => (
                  <div key={d.id} className="rounded-lg border border-[#242C33] bg-[#111519] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                      <span className="text-[#52B788]">
                        {d.gemTarget.toUpperCase()} · {d.evidenceCodes.join(', ')}
                      </span>
                      <span className="text-[#939DA7]">{d.createdAt}</span>
                    </div>
                    <p className="text-[#E8E6E1]">{d.claim}</p>
                    <p className="text-[11px] text-[#939DA7]">{d.feedback}</p>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* TAB 4: AUDITORÍA DE EVENTOS, CRÓNICAS DE JORNADA Y PERFIL DE AYUDA OPCIONAL */}
      {activeTab === 'auditoria' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <section className="lg:col-span-8 space-y-5">
            {/* Crónicas cerradas por jornada */}
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3">
              <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
                Crónicas de jornadas cerradas
              </h2>
              {state.closedChronicles.length === 0 ? (
                <p className="text-xs text-[#939DA7]">
                  Aún no has cerrado ninguna jornada con «Volver al campamento».
                </p>
              ) : (
                <div className="space-y-2.5">
                  {state.closedChronicles.map((c) => (
                    <div key={`${c.dayNumber}_${c.recordedAt}`} className="rounded-lg border border-[#242C33] bg-[#111519] p-3.5 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                        <span className="text-[#E5A93C]">
                          Jornada {c.dayNumber} · Revisión #{c.treeRevision}
                        </span>
                        <span className={c.returnStatus === 'retirada_a_tiempo' ? 'text-[#52B788]' : 'text-[#D96B52]'}>
                          {c.returnStatus === 'retirada_a_tiempo' ? 'Retirada a tiempo' : 'Retirada tardía'} · {c.recordedAt}
                        </span>
                      </div>
                      <p className="text-[#D4D8DC]">{c.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Event Audit Table */}
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
                <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
                  Registro verificable de eventos
                </h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#262E35] font-terminal text-[11px] text-[#939DA7]">
                      <th className="py-2 pr-3">Hora</th>
                      <th className="py-2 pr-3">Fase</th>
                      <th className="py-2 pr-3">Acción</th>
                      <th className="py-2">Consecuencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E252C]">
                    {state.eventAuditLog.slice().reverse().map((ev) => (
                      <tr key={ev.id}>
                        <td className="py-2.5 pr-3 font-terminal text-[#939DA7] whitespace-nowrap">{ev.timestamp}</td>
                        <td className="py-2.5 pr-3 font-terminal text-[#E5A93C] whitespace-nowrap">{ev.phase}</td>
                        <td className="py-2.5 pr-3 text-[#E8E6E1]">{ev.action}</td>
                        <td className="py-2.5 text-[#B8C0C8]">{ev.consequence}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Optional & Revocable Help Profile ("Ver lo guardado" / "Olvidar") */}
          <aside className="lg:col-span-4">
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
              <div>
                <h2 className="font-editorial text-lg font-semibold text-[#E8E6E1]">
                  Perfil de ayuda (opcional y local)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#939DA7]">
                  Solo guarda en tu navegador tu alias de estudio y preferencia de ayuda si tú lo decides. Nunca se envía
                  a terceros y puedes verlo o borrarlo en un clic.
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="help-profile-alias" className="block text-xs text-[#C8CFD6]">
                  Nombre o alias local (opcional)
                </label>
                <input
                  id="help-profile-alias"
                  type="text"
                  value={profileAlias}
                  onChange={(e) => setProfileAlias(e.target.value)}
                  placeholder="Sin alias guardado"
                  className="w-full rounded-lg border border-[#37424D] bg-[#0B0E11] px-3 py-2 text-xs text-[#E8E6E1] placeholder:text-[#6D7781]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSaveHelpProfile(profileAlias.trim(), selectedPerspective, state.prologue.puckSilent)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955]"
                >
                  Guardar preferencia
                </button>
                <button
                  type="button"
                  onClick={() => setShowSavedProfile((prev) => !prev)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#37424D] bg-[#111519] px-3 py-1.5 text-xs text-[#E8E6E1] hover:border-[#E5A93C]"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Ver lo guardado
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileAlias('');
                    setShowSavedProfile(false);
                    onForgetHelpProfile();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D96B52]/50 bg-[#1B1212] px-3 py-1.5 text-xs text-[#D96B52] hover:bg-[#261616]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Olvidar
                </button>
              </div>

              {showSavedProfile && (
                <pre className="rounded-lg border border-[#242C33] bg-[#0B0E11] p-3 font-terminal text-[11px] text-[#C8CFD6] overflow-x-auto">
                  {JSON.stringify(state.helpProfile, null, 2)}
                </pre>
              )}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
