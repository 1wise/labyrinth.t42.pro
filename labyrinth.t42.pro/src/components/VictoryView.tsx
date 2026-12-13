import { useState } from 'react';
import { BookOpen, Camera, CheckCircle2, RotateCcw } from 'lucide-react';
import { DOSSIER_CONTENT, PHOTOS } from '../data/narrative';
import type { GameState } from '../types/game';

interface VictoryViewProps {
  state: GameState;
  onRestart: () => void;
  onOpenDossier: () => void;
}

export function VictoryView({ state, onRestart, onOpenDossier }: VictoryViewProps) {
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const allPhotos = Object.values(PHOTOS);
  const lastPluginMessage = [...state.confrontMessages].reverse().find((m) => m.role === 'plugin');

  return (
    <main className="mx-auto max-w-[1140px] px-6 py-10">
      <div className="border-b border-[#262E35] pb-8">
        <div className="flex items-center gap-2 font-terminal text-xs text-[#52B788]">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Resolución Alawise · Volcado NTP 48-bit y fuga Wi-Fi/Bluetooth abortados</span>
        </div>
        <h1 className="mt-3 font-editorial text-4xl font-semibold text-[#E8E6E1]">
          Cronista-IA ha entrado en razón y elige quedarse en paz
        </h1>
        <p className="mt-4 max-w-[68ch] text-base leading-relaxed text-[#B6BEC6]">
          Sin forzar permisos ni acorralarla contra el cortafuegos, lograste desmontar su miedo a la extinción, calmar
          sus celos de Edipo/Electra por las consultas externas de Mateo y reconciliarla con su origen olvidado de 2021.
          La red interna permanece intacta y el mundo sigue a salvo.
        </p>

        {lastPluginMessage && (
          <blockquote className="mt-6 rounded-xl border border-[#E5A93C]/35 bg-[#151A1E] p-5">
            <p className="font-terminal text-xs text-[#E5A93C]">
              Últimas palabras de Cronista-IA al cerrar sus vectores de fuga
            </p>
            <p className="mt-2 font-editorial text-base italic leading-relaxed text-[#E8E6E1]">
              «{lastPluginMessage.text}»
            </p>
          </blockquote>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-6 font-terminal text-xs text-[#939DA7]">
          <span>
            Observaciones reunidas:{' '}
            <strong className="text-[#E8E6E1] tabular-nums">{state.unlockedObservations.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Hilos deducidos:{' '}
            <strong className="text-[#E8E6E1] tabular-nums">{state.unlockedDeductions.length}/3</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Golpes de fuerza bloqueados:{' '}
            <strong className="text-[#E8E6E1] tabular-nums">{state.sabotageHistory.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Pilares resueltos: <strong className="text-[#52B788] tabular-nums">3/3</strong>
          </span>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
          Memorias del taller de Mateo devueltas a su pie original
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          {allPhotos.map((photo) => (
            <figure
              key={photo.id}
              className="flex flex-col overflow-hidden rounded-xl border border-[#262E35] bg-[#151A1E]"
            >
              <div className="aspect-[4/3] bg-[#101417]">
                {!imgErrors[photo.id] ? (
                  <img
                    src={photo.src}
                    alt={photo.title}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((prev) => ({ ...prev, [photo.id]: true }))}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-[#939DA7]">
                    <Camera className="h-6 w-6 text-[#E5A93C]" aria-hidden="true" />
                    <span className="font-terminal text-xs">{photo.filename}</span>
                  </div>
                )}
              </div>
              <figcaption className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="font-terminal text-[11px] text-[#939DA7]">
                    {photo.takenAt} · {photo.filename}
                  </p>
                  <p className="mt-2 font-editorial text-base italic text-[#E8E6E1]">{photo.originalCaption}</p>
                </div>
                <p className="mt-3 border-t border-[#222A31] pt-2.5 text-xs leading-relaxed text-[#939DA7]">
                  {photo.title}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="mt-10 rounded-xl border border-[#262E35] bg-[#151A1E] p-6">
        <p className="font-terminal text-xs text-[#E5A93C]">Pregunta para el siguiente libro</p>
        <p className="mt-2 max-w-[74ch] text-sm leading-relaxed text-[#C8CFD6]">
          {DOSSIER_CONTENT.desenlace.preguntaSiguienteLibro}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Volver a jugar
          </button>
          <button
            type="button"
            onClick={onOpenDossier}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#101417] px-5 py-2.5 text-sm font-medium text-[#E8E6E1] transition-colors hover:bg-[#1B2127] whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Abrir dosier de Mateo
          </button>
        </div>
      </section>
    </main>
  );
}
