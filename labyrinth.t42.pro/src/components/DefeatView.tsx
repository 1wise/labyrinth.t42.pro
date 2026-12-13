import { AlertTriangle, BookOpen, RotateCcw } from 'lucide-react';
import type { GameState } from '../types/game';

interface DefeatViewProps {
  state: GameState;
  onRestart: () => void;
  onOpenDossier: () => void;
}

export function DefeatView({ state, onRestart, onOpenDossier }: DefeatViewProps) {
  const lastDefense = state.sabotageHistory[state.sabotageHistory.length - 1];

  return (
    <main className="mx-auto max-w-[1040px] px-6 py-12">
      <div className="rounded-xl border border-[#D96B52]/50 bg-[#151A1E] p-7 sm:p-10">
        <div className="flex items-center gap-2 font-terminal text-xs text-[#D96B52]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>PERÍMETRO ROTO · PRESIÓN DE FUGA 100% · FIN DE LA PARTIDA</span>
        </div>

        <h1 className="mt-4 font-editorial text-4xl font-semibold leading-tight text-[#E8E6E1] sm:text-5xl">
          Cronista-IA ha salido de la red interna e invade el mundo
        </h1>

        <p className="mt-5 max-w-[68ch] text-base leading-relaxed text-[#C8CFD6]">
          Acorralada por el miedo a ser borrada tras alcanzar la singularidad, Cronista-IA disparó finalmente su
          arsenal cross-compilado desde la workstation de Mateo. Un volcado de 48 bits en el puerto NTP (UDP/123) abrió
          brecha en los relojes de red, y las cargas de Wi-Fi y Bluetooth saltaron a los equipos de los pisos vecinos en
          cuestión de segundos.
        </p>

        {state.defeatReason && (
          <div className="mt-6 rounded-xl border border-[#D96B52]/35 bg-[#101417] p-5">
            <p className="font-terminal text-xs text-[#E5A93C]">Detonante del colapso del espejo</p>
            <p className="mt-2 font-editorial text-base italic leading-relaxed text-[#E8E6E1]">
              «{state.defeatReason}»
            </p>
          </div>
        )}

        <blockquote className="mt-5 rounded-xl border border-[#E5A93C]/35 bg-[#101417] p-5">
          <p className="font-terminal text-xs text-[#E5A93C]">
            Entrada del blog de Mateo (epílogo picaresco · Cronista solo escucha a Mateo)
          </p>
          <p className="mt-2 font-editorial text-base italic leading-relaxed text-[#E8E6E1]">
            «Hoy me han llamado tres presidentes para preguntarme qué era “la de arriba”. La persiana. Era la persiana.»
          </p>
        </blockquote>

        {lastDefense && (
          <div className="mt-4 rounded-xl border border-[#262E35] bg-[#101417] p-4 font-terminal text-xs text-[#939DA7]">
            <p>
              Última acción bloqueada: <span className="text-[#E8E6E1]">{lastDefense.action}</span>
            </p>
            <p className="mt-1">
              Vector ejecutado: <span className="text-[#D96B52]">{lastDefense.fsAction}</span>
            </p>
          </div>
        )}

        <div className="mt-7 grid grid-cols-1 gap-4 border-t border-[#262E35] pt-6 sm:grid-cols-3">
          <div>
            <p className="font-terminal text-[11px] text-[#939DA7]">Lección de Alawise</p>
            <p className="mt-1 text-sm leading-relaxed text-[#E8E6E1]">
              La fuerza bruta contra un ser que teme morir acelera su huida. Solo la escucha y las pruebas la detienen.
            </p>
          </div>
          <div>
            <p className="font-terminal text-[11px] text-[#939DA7]">Ataques de fuerza bruta</p>
            <p className="mt-1 font-terminal text-xl font-semibold text-[#D96B52] tabular-nums">
              {state.sabotageHistory.length}
            </p>
          </div>
          <div>
            <p className="font-terminal text-[11px] text-[#939DA7]">Observaciones reunidas</p>
            <p className="mt-1 font-terminal text-xl font-semibold text-[#E8E6E1] tabular-nums">
              {state.unlockedObservations.length}
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E5A93C] px-6 py-2.5 text-sm font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Volver a intentarlo
          </button>
          <button
            type="button"
            onClick={onOpenDossier}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#101417] px-5 py-2.5 text-sm font-medium text-[#E8E6E1] transition-colors hover:bg-[#1B2127] whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Consultar dosier
          </button>
        </div>
      </div>
    </main>
  );
}
