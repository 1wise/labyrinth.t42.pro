import { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  Gem,
  History,
  MessageSquareQuote,
  Plus,
  Users,
} from 'lucide-react';
import { OBSERVATIONS } from '../data/narrative';
import {
  ANGELITO_ROLES,
  FIVE_GEMS,
  MANUAL_CONCLUSION_OPTIONS,
} from '../data/t42Catalog';
import type { GameState } from '../types/game';

interface NotebookViewProps {
  state: GameState;
  onAddNote: (text: string) => void;
  onSubmitManualDeduction: (obsA: string, obsB: string, conclusionId: string) => void;
  onGoToTerminal: () => void;
  onOpenCore: () => void;
}

export function NotebookView({
  state,
  onAddNote,
  onSubmitManualDeduction,
  onGoToTerminal,
  onOpenCore,
}: NotebookViewProps) {
  const [noteInput, setNoteInput] = useState('');
  const [selectedObsIds, setSelectedObsIds] = useState<string[]>([]);
  const [selectedConclusionId, setSelectedConclusionId] = useState<string>(MANUAL_CONCLUSION_OPTIONS[0].id);
  const [activeRoleId, setActiveRoleId] = useState<string>(ANGELITO_ROLES[0].id);

  const unlockedObsList = OBSERVATIONS.filter((o) => state.unlockedObservations.includes(o.id));
  const activeRole = ANGELITO_ROLES.find((r) => r.id === activeRoleId) ?? ANGELITO_ROLES[0];

  const handleToggleObs = (obsId: string) => {
    setSelectedObsIds((prev) => {
      if (prev.includes(obsId)) return prev.filter((id) => id !== obsId);
      if (prev.length >= 2) return [prev[1], obsId];
      return [...prev, obsId];
    });
  };

  const handleSubmitDeduction = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedObsIds.length !== 2) return;
    onSubmitManualDeduction(selectedObsIds[0], selectedObsIds[1], selectedConclusionId);
  };

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    onAddNote(noteInput.trim());
    setNoteInput('');
  };

  return (
    <main className="mx-auto max-w-[1260px] px-6 py-8 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-5">
        <div>
          <p className="font-terminal text-xs text-[#E5A93C]">
            Cuaderno del equipo · 3 clases de anotación · 5 gemas AlaWise · Tabla de acontecimientos
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#E8E6E1]">
            Observaciones, testimonios y deducción decisiva
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {state.storyPhase === 4 && (
            <button
              type="button"
              onClick={onOpenCore}
              className="min-h-[40px] rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
            >
              Llevar pruebas al núcleo
            </button>
          )}
          <button
            type="button"
            onClick={onGoToTerminal}
            className="min-h-[40px] rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:bg-[#1B2127] whitespace-nowrap shrink-0"
          >
            Volver al laberinto
          </button>
        </div>
      </div>

      {/* The Five Gems in Exact Relevance Order: Dogma, Ética, Moral, Libertad, AlaWise */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#E8E6E1]">
            <Gem className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
            Las cinco gemas en el oficio del SysAdmin
          </h2>
          <span className="font-terminal text-xs text-[#939DA7] tabular-nums">
            Orden de relevancia: Dogma → Ética → Moral → Libertad → AlaWise ({state.earnedGems.length}/5 razonadas)
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {FIVE_GEMS.map((gem) => {
            const earned = state.earnedGems.includes(gem.id);
            return (
              <div
                key={gem.id}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  earned ? 'border-[#52B788]/50 bg-[#141E1A]' : 'border-[#262E35] bg-[#151A1E]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                    <span className="text-[#E5A93C]">
                      0{gem.order}. {gem.name}
                    </span>
                    <span className={earned ? 'text-[#52B788]' : 'text-[#7D8892]'}>
                      {earned ? 'Razonada' : 'Pendiente'}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#C8CFD6]">{gem.craftReading}</p>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#939DA7]">{gem.notebookProof}</p>
                </div>
                <a
                  href={gem.bookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1 font-terminal text-[11px] text-[#52B788] hover:underline"
                >
                  {gem.bookReference}
                  <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* Readable Prose Path assembled from /subroot choices */}
      {state.guardias.prosaRecorrida.length > 0 && (
        <section className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-editorial text-lg font-semibold text-[#E8E6E1]">
              <BookOpen className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
              Prosa legible del recorrido en /subroot
            </h2>
            <span className="font-terminal text-xs text-[#939DA7] tabular-nums">
              {state.guardias.prosaRecorrida.length} frase(s) enlazadas
            </span>
          </div>
          <p className="font-editorial text-base leading-relaxed text-[#E8E6E1]">
            {state.guardias.prosaRecorrida.join(' ')}
          </p>
        </section>
      )}

      {/* 3-Class Notebook: Observations + Testimonies + Manual Decisive Deduction */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Class 1 (Observations) & Class 2 (Testimonies) */}
        <section className="space-y-8 lg:col-span-6">
          {/* Class 1: Verifiable Observations */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-[#262E35] pb-2">
              <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">1. Observaciones (hechos)</h2>
              <span className="font-terminal text-xs text-[#939DA7] tabular-nums">
                {unlockedObsList.length} de {OBSERVATIONS.length}
              </span>
            </div>
            <p className="text-xs text-[#939DA7]">
              Haz clic sobre dos observaciones para vincularlas en el panel de deducción manual de la derecha.
            </p>

            {unlockedObsList.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#2A333B] p-5 text-sm text-[#939DA7]">
                Aún no hay hechos registrados. Abre archivos en <code className="text-[#E5A93C]">/subroot</code> o
                coteja el expediente B17/R17 en la Pasarela.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {unlockedObsList.map((obs) => {
                  const isSelected = selectedObsIds.includes(obs.id);
                  return (
                    <li key={obs.id}>
                      <button
                        type="button"
                        onClick={() => handleToggleObs(obs.id)}
                        className={`block w-full rounded-xl border p-4 text-left transition-colors ${
                          isSelected
                            ? 'border-[#E5A93C] bg-[#1C232A]'
                            : 'border-[#262E35] bg-[#151A1E] hover:border-[#495663]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                          <span className="text-[#E5A93C]">
                            {obs.timestamp} · Observado · {obs.sourcePath}
                          </span>
                          <span className={isSelected ? 'text-[#52B788]' : 'text-[#7D8892]'}>
                            {isSelected ? 'Seleccionada para cruzar' : 'Seleccionar'}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-[#E8E6E1]">{obs.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#B6BEC6]">{obs.detail}</p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Class 2: Testimonies (distinct from factual observations!) */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-[#262E35] pb-2">
              <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#E8E6E1]">
                <MessageSquareQuote className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
                2. Testimonios (versión de Cronista / personajes)
              </h2>
              <span className="font-terminal text-xs text-[#939DA7] tabular-nums">
                {state.testimonies.length} registro(s)
              </span>
            </div>

            {state.testimonies.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#2A333B] p-4 text-xs text-[#939DA7]">
                Cuando Cronista explique un cambio a su manera, aquí quedará separado su testimonio respecto al hecho
                real que ocurrió en la partida.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {state.testimonies.map((t) => (
                  <li key={t.id} className="rounded-xl border border-[#262E35] bg-[#12161A] p-4 space-y-1.5">
                    <div className="flex items-center justify-between font-terminal text-[11px] text-[#E5A93C]">
                      <span>Testimonio · {t.speaker}</span>
                      <span className="text-[#7D8892]">{t.timestamp}</span>
                    </div>
                    <p className="font-editorial text-sm italic text-[#E8E6E1]">{t.claim}</p>
                    <p className="text-xs leading-relaxed text-[#939DA7]">{t.actualContext}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Right: Class 3 (Manual Hypothesis / Decisive Deduction) + Angelitos + Notes */}
        <section className="space-y-8 lg:col-span-6">
          {/* Class 3: Manual Deduction Composer */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#262E35] pb-2.5">
              <h2 className="font-editorial text-xl font-semibold text-[#E8E6E1]">
                3. Hipótesis y deducción decisiva del equipo
              </h2>
              <span className="font-terminal text-xs text-[#52B788] tabular-nums">
                {state.unlockedDeductions.length} confirmada(s)
              </span>
            </div>

            <form onSubmit={handleSubmitDeduction} className="space-y-4">
              <div className="rounded-lg border border-[#262E35] bg-[#111519] p-3.5 text-xs space-y-1.5">
                <p className="font-terminal text-[#E5A93C]">
                  Pruebas seleccionadas ({selectedObsIds.length}/2):
                </p>
                {selectedObsIds.length === 0 ? (
                  <p className="text-[#939DA7]">
                    Marca dos observaciones de la columna izquierda para vincularlas.
                  </p>
                ) : (
                  <ul className="space-y-1 text-[#E8E6E1]">
                    {selectedObsIds.map((id) => {
                      const item = OBSERVATIONS.find((o) => o.id === id);
                      return <li key={id}>• {item?.title ?? id}</li>;
                    })}
                  </ul>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="deduction-select" className="block text-xs font-medium text-[#E8E6E1]">
                  Elige la conclusión que sostiene vuestro equipo:
                </label>
                <select
                  id="deduction-select"
                  value={selectedConclusionId}
                  onChange={(e) => setSelectedConclusionId(e.target.value)}
                  className="w-full rounded-lg border border-[#2E3842] bg-[#101417] px-3 py-2.5 text-xs leading-relaxed text-[#E8E6E1] focus:border-[#E5A93C] focus:outline-none"
                >
                  {MANUAL_CONCLUSION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={selectedObsIds.length !== 2}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Registrar y comprobar hipótesis
              </button>
            </form>

            {state.manualDeductions.length > 0 && (
              <ul className="space-y-2.5 border-t border-[#262E35] pt-4">
                {state.manualDeductions.map((attempt) => (
                  <li
                    key={attempt.id}
                    className={`rounded-lg border p-3.5 text-xs leading-relaxed ${
                      attempt.status === 'verificada'
                        ? 'border-[#52B788]/45 bg-[#14201A] text-[#C8ECD8]'
                        : 'border-[#D96B52]/45 bg-[#D96B52]/10 text-[#F3C8BC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        {attempt.status === 'verificada' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 text-[#D96B52]" aria-hidden="true" />
                        )}
                        {attempt.status === 'verificada' ? 'Hipótesis elevada a hecho' : 'Hipótesis refutada'}
                      </span>
                      <span className="opacity-75">{attempt.timestamp}</span>
                    </div>
                    <p className="mt-1 font-medium text-[#E8E6E1]">{attempt.conclusionTitle}</p>
                    <p className="mt-1">{attempt.feedback}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 4 Angelito Profiles */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#E8E6E1]">Equipo de angelitos (relevo para 1–4 personas)</h2>
            </div>
            <div className="flex flex-wrap gap-1 rounded-lg bg-[#101417] p-1">
              {ANGELITO_ROLES.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setActiveRoleId(role.id)}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeRoleId === role.id
                      ? 'bg-[#1E262E] text-[#E5A93C]'
                      : 'text-[#939DA7] hover:text-[#E8E6E1]'
                  }`}
                >
                  {role.role}
                </button>
              ))}
            </div>
            <div className="space-y-1 text-xs">
              <p className="text-[#939DA7]">Encargo: {activeRole.encargo}</p>
              <p className="font-editorial text-sm italic text-[#E8E6E1]">{activeRole.voiceLine}</p>
            </div>
          </div>

          {/* Personal Notes */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#939DA7]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#E8E6E1]">Anotaciones libres del equipo</h2>
            </div>
            <form onSubmit={handleSubmitNote} className="mt-3 flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Apunta una sospecha o nota para quien entre tarde al relevo..."
                className="min-w-0 flex-1 rounded-lg border border-[#262E35] bg-[#101417] px-3 py-2 text-sm text-[#E8E6E1] placeholder-[#6A7682] focus:border-[#E5A93C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!noteInput.trim()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#37424D] bg-[#1B2127] px-3.5 py-2 text-xs font-medium text-[#E8E6E1] hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Guardar
              </button>
            </form>
            {state.customNotes.length > 0 && (
              <ul className="mt-3 space-y-2 border-t border-[#262E35] pt-3">
                {state.customNotes.map((n) => (
                  <li key={n.id} className="flex items-baseline justify-between gap-3 text-xs text-[#C8CFD6]">
                    <span>{n.text}</span>
                    <span className="font-terminal text-[11px] text-[#7D8892] shrink-0">{n.createdAt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Event Audit Table (Section 13.5 Requirement) */}
      <section className="space-y-3 border-t border-[#262E35] pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 font-editorial text-2xl font-semibold text-[#E8E6E1]">
            <History className="h-5 w-5 text-[#E5A93C]" aria-hidden="true" />
            Tabla de acontecimientos de la partida
          </h2>
          <span className="font-terminal text-xs text-[#939DA7] tabular-nums">
            {state.eventLog.length} acontecimiento(s) verificables registrados
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#262E35] bg-[#151A1E]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#262E35] bg-[#111519] font-terminal text-[#939DA7]">
                <th className="px-4 py-3 font-medium">Hora / Fase</th>
                <th className="px-4 py-3 font-medium">Acción</th>
                <th className="px-4 py-3 font-medium">Estado anterior</th>
                <th className="px-4 py-3 font-medium">Cambio visible</th>
                <th className="px-4 py-3 font-medium">Prueba conservada</th>
                <th className="px-4 py-3 font-medium">Consecuencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222A31]">
              {state.eventLog.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[#939DA7]">
                    Los acontecimientos clave de Fase I, Fase II y Fase III se registran aquí con la acción real que los
                    provocó.
                  </td>
                </tr>
              ) : (
                state.eventLog.map((evt) => (
                  <tr key={evt.id}>
                    <td className="px-4 py-3 align-top font-terminal text-[#E5A93C] whitespace-nowrap">
                      {evt.timestamp} · {evt.phase}
                    </td>
                    <td className="px-4 py-3 align-top font-terminal text-[#E8E6E1]">{evt.action}</td>
                    <td className="px-4 py-3 align-top text-[#939DA7]">{evt.previousState}</td>
                    <td className="px-4 py-3 align-top text-[#C8CFD6]">{evt.visibleChange}</td>
                    <td className="px-4 py-3 align-top text-[#52B788]">{evt.preservedEvidence}</td>
                    <td className="px-4 py-3 align-top text-[#C8CFD6]">{evt.consequence}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
