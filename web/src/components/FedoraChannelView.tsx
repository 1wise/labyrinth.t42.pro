import { AlertTriangle, CheckCircle2, Clock, Radio, ShieldCheck, Terminal } from 'lucide-react';
import { EVIDENCE_PHOTOS } from '../data/narrative';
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

  const milestones = [
    {
      step: '01',
      title: 'Salida del árbol literario (/subroot)',
      done: guardias.exitedSubroot || phase3.unlocked,
      detail: 'Has cruzado salir_de_subroot hacia el entorno Alpine exterior.',
    },
    {
      step: '02',
      title: 'Confirmar que sigues en Alpine (bebe)',
      done: phase3.stillInAlpineConfirmed && phase3.askedLaDeArriba,
      detail: 'No aceptar la réplica instantánea del espejo local como si fuera el taller.',
    },
    {
      step: '03',
      title: 'Entrega confirmada en Fedora (cari)',
      done: phase3.fedoraDeliveryConfirmed,
      detail: 'Comprobar el paquete entregado en la estación cari fuera del espejo de bebe (07:47).',
    },
    {
      step: '04',
      title: 'Acción física independiente y contacto con Mateo',
      done: phase3.independentActionSeen && phase3.verifiedMateo,
      detail: 'Confirmación independiente de Mateo en el taller (07:48) y cierre de la última hora.',
    },
  ];

  return (
    <section className="space-y-5">
      {/* 4-Milestone Wall Tracker */}
      <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-terminal text-xs text-[#E5A93C]">
              Fase III · Última hora de la Ronda 42h (41:00 – 42:00) · Con el equipamiento adecuado
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1]">
              La pared: salir del Alpine (bebe) al escritorio (cari) y comunicarse con Mateo
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#52B788]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Ventana: 1 hora
          </span>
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
            Aún no has cruzado el umbral de <code className="text-[#E5A93C]">/subroot</code>. Puedes ejecutar{' '}
            <code className="text-[#52B788]">salir_de_subroot</code> en el Laberinto o abrir directamente el canal de
            salida aquí para iniciar la última hora (41:00 – 42:00).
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
                  Canal exterior de bebe (Alpine) → verificación en cari (Fedora)
                </span>
                <span className="text-[#939DA7]">07:46 – 07:48</span>
              </div>

              <div className="space-y-3 text-xs leading-relaxed text-[#D4D8DC]">
                <p>
                  Has salido de <code className="text-[#E5A93C]">/subroot</code>, pero el prompt sigue en{' '}
                  <strong className="text-[#E8E6E1]">bebe (Alpine)</strong>. Si preguntas sobre el pie original de B17
                  («cerrar la de arriba»), el espejo local responde al instante con una frase fluida.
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
                      Observa la latencia (14 ms) y el origen: todavía estás dentro de Alpine (<code className="text-[#E8E6E1]">bebe</code>).
                      ¿Cómo procedes?
                    </p>

                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={onCheckFedoraSyncAndAction}
                        className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#52B788] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#64C798]"
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        Desconfiar del espejo y comprobar entrega real en cari (Fedora)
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
                      Esa respuesta salió del propio espejo en bebe (14 ms), no de cari (Fedora). Puedes continuar y
                      comprobar el canal real en Fedora, aunque este paso cuenta como tropiezo para la Ronda Perfecta.
                    </span>
                  </div>
                )}

                {phase3.fedoraDeliveryConfirmed && (
                  <div className="rounded-lg border border-[#52B788]/50 bg-[#13201A] p-4 space-y-2.5 font-terminal text-xs">
                    <p className="text-[#52B788]">07:47:18 · ENTREGA CONFIRMADA EN CARI (FEDORA · TALLER)</p>
                    <p className="text-[#D4D8DC]">
                      07:48:04 · ACCIÓN INDEPENDIENTE VERIFICADA: Mateo firma la hoja de banco fuera de bebe y responde
                      desde la estación cari citando la caja de placas y el corte del viernes 18:10.
                    </p>
                    {!phase3.verifiedMateo ? (
                      <button
                        type="button"
                        onClick={onVerifyMateoOnFedora}
                        className="mt-2 inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 font-sans text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955]"
                      >
                        Confirmar comunicación real con Mateo y desbloquear su voz
                      </button>
                    ) : (
                      <p className="text-[#52B788] font-semibold">
                        ✓ Mateo verificado en cari (Fedora). Su voz ya está habilitada en la Mesa de Voces y la Lectura
                        posterior en AlaWise queda desbloqueada.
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
