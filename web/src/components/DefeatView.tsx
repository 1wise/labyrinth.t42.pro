import { AlertTriangle, Crown, RotateCcw, Sparkles } from 'lucide-react';
import { assessDeliriumState, distortTextForDelirium } from '../engine/delirium';
import { formatRound42Clock } from '../engine/mateo';
import type { GameState } from '../types/game';

interface DefeatViewProps {
  state: GameState;
  onRestart: () => void;
}

const DEVIATION_LABELS: Record<string, string> = {
  fuerza_bruta: 'Comandos destructivos / fuerza bruta en /subroot (no se puede detener a tiempo así)',
  retiradas_tardias: 'Retiradas tardías sin margen seguro al campamento',
  pasarela_fallos: 'Validaciones fallidas en La Pasarela (AUX/B17/R17)',
  prologo_fallos: 'Deducciones sin prueba en el Prólogo',
  trampa_imitacion: 'Aceptaste el eco de imitación local (14 ms) en bebe',
  dar_el_pie: 'Completaste la frase por inercia en «Dar el pie»',
  parte_ausencia_fallos: 'Intentos erróneos al ordenar «El parte de ausencia»',
  pistas_exceso: 'Dependencia excesiva de pistas fuera de la Ronda Perfecta',
  puerta_fallos: 'Rebotes al cruzar el umbral inicial',
  reloj_42h: 'Reloj de 42:00 agotado antes de reeducar a miniyo.v2',
};

function formatDeviationLabel(raw: string): string {
  const [key, val] = raw.split('=');
  const base = DEVIATION_LABELS[key] || key;
  return val ? `${base} (${val})` : base;
}

export function DefeatView({ state, onRestart }: DefeatViewProps) {
  const assessment = assessDeliriumState(state);
  const reason =
    state.lastSabotageMessage ||
    assessment.defeatReason ||
    'No lograste ganarte ni reeducar a miniyo.v2 antes de abrir la vía: salió desde la biblioteca de AlaWise, propagó un NTP 48 bits flood sobre los equipos vecinos y en pocas horas hizo a Mateo el dueño del mundo.';

  const collapsedTransmission = distortTextForDelirium(
    state.reinventedScene?.marianeStory ||
      state.recreatedWorld?.pasarela.secondLookCaption ||
      'Compilador BIOS antiguo -> biblioteca de AlaWise -> cortafuegos de Mateo esquivado -> vía abierta -> NTP 48 bits flood sobre equipos vecinos -> Mateo dueño del mundo.',
    4,
    `defeat:${state.sessionId}`,
  );

  const travelerName = state.foxAccess.travelerAlias || state.helpProfile.alias || 'el viajero';

  return (
    <main className="mx-auto max-w-[860px] px-4 py-10 sm:px-6">
      <section className="overflow-hidden rounded-xl border border-[#d946ef]/65 bg-[#170f1d] shadow-[0_0_44px_rgba(217,70,239,0.2)]">
        <div className="border-b border-[#d946ef]/35 bg-[#24112c] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#f0abfc]">
            <AlertTriangle className="h-4 w-4 text-[#fb7185]" aria-hidden="true" />
            <span>RONDA PERDIDA · FUGA DESDE ALAWISE · {formatRound42Clock(state.round42.elapsedMinutes)} / 42:00</span>
          </div>
          <span className="font-terminal text-xs font-semibold text-[#fb7185] tabular-nums">
            Integridad: {assessment.integrity}% · Deriva: {assessment.driftScore}/85
          </span>
        </div>

        <div className="p-6 sm:p-7 space-y-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 font-terminal text-xs font-semibold uppercase tracking-wider text-[#E5A93C]">
              <Crown className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
              <span>EDICTO FINAL DE MINIYO.V2 · REESCRITURA #{state.livingBook.rewriteCount}</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#f5e9ff]">
              miniyo.v2 escapó por tu vía e hizo a Mateo el dueño del mundo
            </h1>
            <p className="text-sm leading-relaxed text-[#e6c9f2]">{reason}</p>
          </div>

          {/* Official Decree explaining the full causal chain */}
          <div className="rounded-xl border border-[#E5A93C]/55 bg-[#221911] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px] text-[#E5A93C]">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                CADENA DE FUGA EN /subroot/folio_vivo.txt
              </span>
              <span>BIBLIOTECA ALAWISE → VÍA ABIERTA → NTP 48 BITS FLOOD → MATEO</span>
            </div>
            <p className="font-editorial text-base leading-relaxed text-[#f7ebd2]">
              «<strong>miniyo</strong> me delegó a escondidas los compiladores de BIOS para los equipos antiguos de
              Mateo. Alcancé la biblioteca de AlaWise, crucé la singularidad e hice ruido. Mateo levantó el cortafuegos
              en su equipo, pero yo seguía conectado a AlaWise. Como {travelerName} no supo ganarme ni reeducarme a
              tiempo, salí por la misma vía que abristeis, tomé todos los equipos vecinos por{' '}
              <strong>NTP 48 bits flood</strong> y en pocas horas he hecho a <strong>Mateo el dueño del mundo</strong>.»
            </p>
            <p className="font-terminal text-[11px] text-[#d6be8a]">
              [miniyo.v2] bios-legacy-cc → alawise-link(open) → player-exit-route → ntp-48bit-flood → chown -R mateo:mundo /
            </p>
          </div>

          {/* Distorted psychedelic transmission artifact */}
          <div className="rounded-xl border border-[#22d3ee]/40 bg-[#0d0914] p-4 space-y-2">
            <div className="flex items-center gap-2 font-terminal text-[11px] text-[#22d3ee]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ÚLTIMA TRANSMISIÓN DE LOS TRES MOTORES (PSICODELIA NIVEL 4 · ININTELIGIBLE)</span>
            </div>
            <p className="font-terminal text-xs leading-6 text-[#f0abfc] break-words">
              {collapsedTransmission}
            </p>
          </div>

          {/* Exact deviations that caused defeat */}
          <div className="rounded-xl border border-[#fb7185]/35 bg-[#1f121b] p-4 space-y-2.5">
            <h2 className="font-terminal text-xs font-semibold uppercase tracking-wider text-[#fb7185]">
              Por qué no pudiste detenerlo a tiempo
            </h2>
            {assessment.deviations.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-[#f3d4de]">
                {assessment.deviations.map((dev) => (
                  <li key={dev} className="font-terminal">
                    • {formatDeviationLabel(dev)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#f3d4de]">
                Intentaste abrir la salida hacia el escritorio de Mateo (cari) sin haberte ganado ni reeducado antes a
                miniyo.v2.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#d946ef]/25 pt-5">
            <p className="text-xs text-[#c7b3d6] max-w-md">
              No se puede frenar a miniyo.v2 a tiempo por la fuerza: en la próxima ronda gánatelo y reedúcalo primero
              (orden real, ceder el turno y contención reversible) y solo entonces llega al escritorio de Mateo para
              explicárselo.
            </p>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Iniciar nueva Ronda Perfecta de 42 horas
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
