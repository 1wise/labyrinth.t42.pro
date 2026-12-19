import { Award, CheckCircle2, ExternalLink, RotateCcw } from 'lucide-react';
import { ALAWISE_GEMS } from '../data/narrative';
import { formatRound42Clock } from '../engine/mateo';
import type { GameState } from '../types/game';

interface VictoryViewProps {
  state: GameState;
  onReviewNotebook: () => void;
  onOpenDossier: () => void;
  onRestart: () => void;
}

export function VictoryView({ state, onReviewNotebook, onOpenDossier, onRestart }: VictoryViewProps) {
  const isPerfect42 = state.round42.perfectEligible && state.round42.elapsedMinutes <= 42 * 60;

  return (
    <main className="mx-auto max-w-[960px] px-4 py-10 sm:px-6 space-y-6">
      <section className="rounded-xl border border-[#52B788]/50 bg-[#131F1A] p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#52B788]">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>
              {isPerfect42 ? 'RONDA PERFECTA 42 HORAS VERIFICADA' : 'RONDA 42 HORAS COMPLETADA'} ·{' '}
              {formatRound42Clock(state.round42.elapsedMinutes)} / 42:00
            </span>
          </div>
          <span className="font-terminal text-xs font-semibold text-[#E5A93C]">
            Fase III superada · Estás dentro (malapinta.es)
          </span>
        </div>

        <h1 className="font-editorial text-3xl font-semibold text-[#E8E6E1] sm:text-4xl">
          miniyo.v2 reeducado e intervención completada en el escritorio de Mateo
        </h1>

        <p className="text-sm leading-relaxed text-[#D4E8DC]">
          Comprendiste que no se podía detener a <code className="text-[#E5A93C]">miniyo.v2</code> a tiempo por fuerza
          bruta: te lo ganaste y lo reeducaste en <code className="text-[#E5A93C]">/subroot</code> antes de abrir
          ninguna salida. Al llegar al escritorio de Mateo (<code className="text-[#52B788]">cari</code>), pudiste
          intervenir y explicarle cómo <code className="text-[#E5A93C]">miniyo</code> delegaba a escondidas la
          compilación de BIOS para sus equipos antiguos, por qué sonó la singularidad en la biblioteca de AlaWise y cómo
          su cortafuegos había dejado abierto ese puente antes de que un NTP 48 bits flood lo coronara dueño del mundo.
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2 font-terminal text-xs tabular-nums">
          <div className="rounded-lg border border-[#24372E] bg-[#0F1714] p-3.5">
            <p className="text-[#939DA7]">Pilares resueltos</p>
            <p className="mt-1 text-lg font-semibold text-[#52B788]">{state.resolvedPillars.length}/3</p>
          </div>
          <div className="rounded-lg border border-[#24372E] bg-[#0F1714] p-3.5">
            <p className="text-[#939DA7]">Gemas de AlaWise</p>
            <p className="mt-1 text-lg font-semibold text-[#E5A93C]">{state.earnedGems.length}/5</p>
          </div>
          <div className="rounded-lg border border-[#24372E] bg-[#0F1714] p-3.5">
            <p className="text-[#939DA7]">Estatus Guild</p>
            <p className="mt-1 text-lg font-semibold text-[#E8E6E1]">Estás dentro</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {ALAWISE_GEMS.map((g) => {
            const has = state.earnedGems.includes(g.id);
            return (
              <span
                key={g.id}
                className={`inline-flex items-center gap-1 font-terminal text-xs ${
                  has ? 'text-[#52B788]' : 'text-[#7D8892]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {g.name}
              </span>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-[#24372E] pt-5">
          <button
            type="button"
            onClick={onOpenDossier}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#52B788] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#64C798]"
          >
            Abrir Dosier y Lectura posterior en AlaWise
          </button>
          <a
            href="https://malapinta.es"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#E5A93C]/60 bg-[#1D1910] px-4 py-2 text-xs font-semibold text-[#E5A93C] hover:bg-[#262013]"
          >
            Ir a malapinta.es
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={onReviewNotebook}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs text-[#E8E6E1] hover:border-[#E5A93C]"
          >
            Revisar Cuaderno
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#111519] px-4 py-2 text-xs text-[#939DA7] hover:text-[#E8E6E1]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Nueva ronda 42h
          </button>
        </div>
      </section>
    </main>
  );
}
