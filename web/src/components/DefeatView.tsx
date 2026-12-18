import { AlertTriangle, RotateCcw } from 'lucide-react';
import { formatRound42Clock } from '../engine/mateo';
import type { GameState } from '../types/game';

interface DefeatViewProps {
  state: GameState;
  onRestart: () => void;
}

export function DefeatView({ state, onRestart }: DefeatViewProps) {
  return (
    <main className="mx-auto max-w-[820px] px-4 py-12 sm:px-6">
      <section className="rounded-xl border border-[#D96B52]/50 bg-[#1B1312] p-7 space-y-5">
        <div className="flex items-center gap-2 font-terminal text-xs text-[#D96B52]">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <span>Ronda interrumpida · {formatRound42Clock(state.round42.elapsedMinutes)} / 42:00</span>
        </div>

        <h1 className="font-editorial text-3xl font-semibold text-[#E8E6E1]">
          La cadena de custodia quedó comprometida
        </h1>

        <p className="text-sm leading-relaxed text-[#E2C9C2]">
          La ronda de 42 horas exige medidas reversibles, respeto al margen de regreso al campamento y verificación
          independiente entre bebe (Alpine) y cari (Fedora). Puedes iniciar una nueva ronda limpia conservando todo lo
          aprendido.
        </p>

        <button
          type="button"
          onClick={onRestart}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Iniciar una nueva ronda de 42 horas
        </button>
      </section>
    </main>
  );
}
