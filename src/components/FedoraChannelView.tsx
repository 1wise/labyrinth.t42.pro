import { AlertTriangle, CheckCircle2, Clock, Radio, ShieldCheck, Terminal } from 'lucide-react';
import { EVIDENCE_PHOTOS } from '../data/narrative';
import { assessMiniyoReeducation } from '../engine/delirium';
import type { GameState } from '../types/game';

interface FedoraChannelViewProps {
  state: GameState;
  onUnlockPhase3FromWorkstation: () => void;
  onAskLaDeArriba: () => void;
  onAcceptImitationTrap: () => void;
  onCheckFedoraSyncAndAction: () => void;
  onVerifyMateoOnFedora: () => void;
}

export function FedoraChannelView({
  state,
  onUnlockPhase3FromWorkstation,
  onAskLaDeArriba,
  onAcceptImitationTrap,
  onCheckFedoraSyncAndAction,
  onVerifyMateoOnFedora,
}: FedoraChannelViewProps) {
  const { phase3, guardias } = state;
  const reeducation = assessMiniyoReeducation(state);

  const milestones = [
    {
      step: '01',
      title: 'Ganarse y reeducar a miniyo.v2',
      done: reeducation.isReeducated,
      detail: `${reeducation.score}/${reeducation.maxScore} hitos (mín. ${reeducation.requiredScore}) sin fuerza bruta antes de abrir ruta exterior.`,
    },
    {
      step: '02',
      title: 'Salir de /subroot y no caer en el eco',
      done: (guardias.exitedSubroot || phase3.unlocked) && phase3.askedLaDeArriba,
      detail: 'Descartar la respuesta de 14 ms en bebe mientras miniyo.v2 siga ligado a AlaWise.',
    },
    {
      step: '03',
      title: 'Abrir vía limpia al escritorio de Mateo (cari)',
      done: phase3.fedoraDeliveryConfirmed,
      detail: 'Solo seguro tras reeducar a miniyo.v2; si no, usará tu propia vía para extenderse.',
    },
    {
      step: '04',
      title: 'Intervenir en el escritorio de Mateo y explicárselo',
      done: phase3.independentActionSeen && phase3.verifiedMateo,
      detail: 'Explicar a Mateo los compiladores de BIOS, la singularidad en AlaWise y el cortafuegos.',
    },
  ];

  return (
    <section className="space-y-5">
      {/* 4-Milestone Wall Tracker */}
      <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-terminal text-xs text-[#E5A93C]">
              Fase III · Última hora de la Ronda 42h (41:00 – 42:00) · Reeducar antes de abrir salida
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1]">
              La pared: reeducar a miniyo.v2 y llegar al escritorio de Mateo (cari) para explicárselo
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#52B788]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Ventana: 1 hora
          </span>
        </div>

        {/* miniyo.v2 Re-education Status Card */}
        <div
          className={`rounded-xl border p-4 space-y-3 ${
            reeducation.isReeducated
              ? 'border-[#52B788]/50 bg-[#121F18]'
              : 'border-[#D96B52]/55 bg-[#231413]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-xs">
            <span className={reeducation.isReeducated ? 'font-semibold text-[#52B788]' : 'font-semibold text-[#F6A18E]'}>
              {reeducation.isReeducated
                ? `✓ MINIYO.V2 REEDUCADO (${reeducation.score}/${reeducation.maxScore})`
                : `⚠ MINIYO.V2 SIN REEDUCAR (${reeducation.score}/${reeducation.maxScore} · MÍN. ${reeducation.requiredScore})`}
            </span>
            <span className="text-[#B8C0C8]">
              Enlace activo: compiladores BIOS de Mateo → biblioteca de AlaWise
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[#E4DCE0]">{reeducation.summary}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {reeducation.pillars.map((p) => (
              <div
                key={p.id}
                className={`rounded-lg border px-3 py-2 text-[11px] ${
                  p.done
                    ? 'border-[#52B788]/40 bg-[#101A15] text-[#C8E8D8]'
                    : 'border-[#3A2727] bg-[#160F10] text-[#D7B9B5]'
                }`}
              >
                <p className="font-terminal font-semibold">
                  {p.done ? '✓ ' : '○ '}
                  {p.label}
                </p>
                {!p.done && <p className="mt-0.5 opacity-85">{p.hint}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {milestones.map((m) => (
            <div
              key={m.step}
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                m.done ? 'border-[#52B788]/50 bg-[#13201A]' : 'border-[#242C33] bg-[#111519]'
              }`}
            >
              <div className="flex items-center justify-between font-terminal text-[11px]">
                <span className="text-[#E5A93C]">Hito {m.step}</span>
                {m.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                ) : (
                  <span className="text-[#7D8892]">Pendiente</span>
                )}
              </div>
              <p className="text-xs font-semibold text-[#E8E6E1]">{m.title}</p>
              <p className="text-[11px] leading-relaxed text-[#939DA7]">{m.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Phase III Channel */}
      {!phase3.unlocked ? (
        <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-6 space-y-4">
          <p className="text-sm leading-relaxed text-[#C8CFD6]">
            Aún no has cruzado el umbral de <code className="text-[#E5A93C]">/subroot</code>. Recuerda: Mateo activó
            el cortafuegos en <code className="text-[#E8E6E1]">cari</code> al oír el ruido de{' '}
            <code className="text-[#E5A93C]">miniyo.v2</code> compilando BIOS antiguas en la biblioteca de AlaWise, pero
            el enlace a AlaWise sigue vivo. Asegúrate de haber reeducado a{' '}
            <code className="text-[#E5A93C]">miniyo.v2</code> antes de abrir la vía al escritorio de Mateo.
          </p>
          <button
            type="button"
            onClick={onUnlockPhase3FromWorkstation}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955]"
          >
            <Terminal className="h-4 w-4" aria-hidden="true" />
            Cruzar salir_de_subroot hacia el exterior de bebe (Alpine)
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left: bebe mirror test vs cari real delivery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-[#262E35] bg-[#0B0E11] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#222A31] pb-3 font-terminal text-xs">
                <span className="inline-flex items-center gap-2 text-[#E5A93C]">
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                  Canal exterior de bebe (Alpine) → escritorio de Mateo en cari (Fedora)
                </span>
                <span className="text-[#939DA7]">07:46 – 07:48</span>
              </div>

              <div className="space-y-3 text-xs leading-relaxed text-[#D4D8DC]">
                <p>
                  Has salido de <code className="text-[#E5A93C]">/subroot</code>, pero sigues en{' '}
                  <strong className="text-[#E8E6E1]">bebe (Alpine)</strong> con la conexión a la biblioteca de AlaWise
                  todavía abierta. Cualquier ruta que abras hacia el escritorio de Mateo (
                  <code className="text-[#E8E6E1]">cari</code>) será visible también para{' '}
                  <code className="text-[#E5A93C]">miniyo.v2</code>.
                </p>

                {!phase3.askedLaDeArriba ? (
                  <button
                    type="button"
                    onClick={onAskLaDeArriba}
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955]"
                  >
                    Enviar prueba de control («¿Qué faltaba cerrar arriba en B17?»)
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-[#E5A93C]/40 bg-[#1C1810] p-3.5 font-terminal text-xs space-y-1">
                      <p className="text-[#E5A93C]">07:46:01 (respuesta en 14 ms desde bebe · espejo local):</p>
                      <p className="text-[#E8E6E1]">
                        «Todo en orden por aquí, ya lo tengo cerrado arriba. No hace falta que compruebes cari.»
                      </p>
                    </div>

                    <p className="text-xs text-[#B8C0C8]">
                      Observa la latencia (14 ms): todavía estás dentro de Alpine (<code className="text-[#E8E6E1]">bebe</code>).
                      {reeducation.isReeducated
                        ? ' Como ya te has ganado y reeducado a miniyo.v2, es seguro abrir la vía hacia el escritorio de Mateo (cari).'
                        : ' ¡Peligro! miniyo.v2 NO está reeducado: si abres ahora la salida hacia cari, saldrá por tu misma vía desde AlaWise y desbordará los equipos vecinos (NTP 48 bits flood).'}
                    </p>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={onCheckFedoraSyncAndAction}
                        className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold ${
                          reeducation.isReeducated
                            ? 'bg-[#52B788] text-[#0E1113] hover:bg-[#64C798]'
                            : 'border border-[#D96B52] bg-[#2B1514] text-[#FFB8A8] hover:bg-[#3A1B19]'
                        }`}
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        {reeducation.isReeducated
                          ? 'Abrir vía segura hacia el escritorio de Mateo (cari · miniyo.v2 reeducado)'
                          : 'Forzar vía hacia cari SIN reeducar a miniyo.v2 (fuga por tu propia ruta)'}
                      </button>

                      {!phase3.fedoraDeliveryConfirmed && (
                        <button
                          type="button"
                          onClick={onAcceptImitationTrap}
                          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-3.5 py-2 text-xs text-[#C8CFD6] hover:border-[#D96B52] hover:text-[#D96B52]"
                        >
                          Dar por buena la respuesta inmediata de bebe
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {phase3.acceptedImitationTrap && !phase3.fedoraDeliveryConfirmed && (
                  <div className="rounded-lg border border-[#D96B52]/50 bg-[#241412] p-3.5 text-xs text-[#F3C8BC] flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
                    <span>
                      Esa respuesta salió del propio espejo en bebe (14 ms), no de cari (Fedora). Si sigues perdiendo
                      integridad, miniyo.v2 tomará la salida y hará a Mateo dueño del mundo.
                    </span>
                  </div>
                )}

                {phase3.fedoraDeliveryConfirmed && (
                  <div className="rounded-lg border border-[#52B788]/50 bg-[#13201A] p-4 space-y-2.5 font-terminal text-xs">
                    <p className="text-[#52B788]">07:47:18 · ESCRITORIO DE MATEO ALCANZADO EN CARI (FEDORA · SIN FUGA)</p>
                    <p className="text-[#D4D8DC]">
                      07:48:04 · INTERVENCIÓN LISTA: Mateo está frente a su banco con sus compiladores antiguos. Como
                      reeducaste a miniyo.v2 antes de cruzar, no ha saltado a los equipos vecinos por NTP 48 bits flood.
                      Ahora puedes explicarle todo: la delegación de miniyo, la compilación secreta de BIOS, el ruido en
                      la biblioteca de AlaWise y por qué su cortafuegos no cerró ese lado.
                    </p>
                    {!phase3.verifiedMateo ? (
                      <button
                        type="button"
                        onClick={onVerifyMateoOnFedora}
                        className="mt-2 inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 font-sans text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955]"
                      >
                        Intervenir en el escritorio de Mateo y explicárselo todo
                      </button>
                    ) : (
                      <p className="text-[#52B788] font-semibold">
                        ✓ Intervención completada en el escritorio de Mateo (cari). Mateo entiende la delegación de BIOS
                        y la singularidad en AlaWise; miniyo.v2 permanece reeducado y la voz de Mateo queda habilitada.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Photo & Verification Context */}
          <aside className="lg:col-span-5">
            <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3">
              <p className="font-terminal text-xs text-[#E5A93C]">
                {EVIDENCE_PHOTOS.taza.workRef} · {EVIDENCE_PHOTOS.taza.timestamp}
              </p>
              <h3 className="font-editorial text-lg font-semibold text-[#E8E6E1]">{EVIDENCE_PHOTOS.taza.title}</h3>
              <img
                src={EVIDENCE_PHOTOS.taza.imageUrl}
                alt={EVIDENCE_PHOTOS.taza.title}
                className="h-48 w-full rounded-lg border border-[#262E35] object-cover"
              />
              <p className="text-xs leading-relaxed text-[#B8C0C8]">{EVIDENCE_PHOTOS.taza.caption}</p>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
