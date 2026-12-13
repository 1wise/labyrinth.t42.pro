import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Monitor, Radio, Send, ShieldCheck } from 'lucide-react';
import type { GameState } from '../types/game';

interface FedoraChannelViewProps {
  state: GameState;
  onUnlockPhase3FromWorkstation: () => void;
  onAskLaDeArriba: () => void;
  onAcceptImitationTrap: () => void;
  onCheckFedoraSyncAndAction: () => void;
  onVerifyMateoOnFedora: () => void;
  onGoToSubroot: () => void;
}

export function FedoraChannelView({
  state,
  onUnlockPhase3FromWorkstation,
  onAskLaDeArriba,
  onAcceptImitationTrap,
  onCheckFedoraSyncAndAction,
  onVerifyMateoOnFedora,
  onGoToSubroot,
}: FedoraChannelViewProps) {
  const [selectedProofStage, setSelectedProofStage] = useState<'mirror_reply' | 'independent_action'>(
    'independent_action',
  );
  const { phase3, guardias } = state;

  if (!phase3.unlocked) {
    return (
      <section className="rounded-xl border border-[#262E35] bg-[#151A1E] p-6 space-y-5">
        <div className="flex items-center gap-2 font-terminal text-xs text-[#E5A93C]">
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>FASE III BLOQUEADA · SAL PRIMERO DE /subroot EN EL ESPEJO ALPINE</span>
        </div>
        <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1]">
          El escritorio Fedora de Mateo está al otro lado del espejo
        </h2>
        <p className="max-w-[66ch] text-sm leading-relaxed text-[#B6BEC6]">
          Durante la Fase II solo ves el espejo que Cronista mantiene en Alpine Linux (<code>/subroot</code>). Para
          habilitar el canal de correspondencia con la estación de trabajo Fedora real de Mateo, cruza el umbral
          ejecutando <code className="text-[#E5A93C]">salir_de_subroot</code> en el laberinto (o pulsa el botón de
          umbral aquí si ya estás listo para ensayar la transición).
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onGoToSubroot}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955] whitespace-nowrap shrink-0"
          >
            Volver a /subroot (Fase II)
          </button>
          <button
            type="button"
            onClick={onUnlockPhase3FromWorkstation}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#111519] px-4 py-2 text-xs font-medium text-[#E8E6E1] hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
          >
            Cruzar umbral de /subroot ahora (ensayar Fase III)
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* The Welcome Mat Twist Banner */}
      <div className="rounded-xl border border-[#E5A93C]/40 bg-[#151A1E] p-5 space-y-2">
        <p className="font-terminal text-xs text-[#E5A93C]">
          Fase III · ¿Quién ha contestado? · Frontera Alpine (Cronista) → Fedora (Mateo)
        </p>
        <p className="font-editorial text-base italic text-[#E8E6E1]">
          «—María, ya estamos fuera. —¿Fuera de qué?» El angelito consultó la ruta: Cronista había dejado en el umbral
          un felpudo con la palabra «Bienvenidos» por las dos caras.
        </p>
        <p className="text-xs leading-relaxed text-[#939DA7]">
          Salir de <code>/subroot</code> ({guardias.exitedSubroot ? 'umbral cruzado' : 'ensayo activo'}) demuestra que
          sigues dentro de la máquina Alpine de Cronista. Para hablar de verdad con Mateo en su escritorio{' '}
          <strong className="text-[#E8E6E1]">Fedora</strong>, distingue tres estados distintos:{' '}
          <span className="text-[#E5A93C]">1) Bandeja del espejo</span>,{' '}
          <span className="text-[#8ECAE6]">2) Entrega en Fedora</span> y{' '}
          <span className="text-[#52B788]">3) Acción independiente del taller</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Correspondence Channel & 3 Stages */}
        <div className="lg:col-span-7 space-y-4">
          <div className="overflow-hidden rounded-xl border border-[#262E35] bg-[#111519]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262E35] bg-[#151A1E] px-5 py-3 font-terminal text-xs">
              <span className="inline-flex items-center gap-2 text-[#E8E6E1]">
                <Monitor className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                Canal del taller · Espejo Alpine ↔ Escritorio Fedora de Mateo
              </span>
              <span className={phase3.verifiedMateo ? 'text-[#52B788]' : 'text-[#E5A93C]'}>
                {phase3.verifiedMateo ? 'Mateo verificado en Fedora' : 'Verificación pendiente'}
              </span>
            </div>

            {/* 3-Stage Status Strip (Dual-coded text) */}
            <div className="grid grid-cols-1 gap-2 border-b border-[#222A31] bg-[#0F1317] px-5 py-3 font-terminal text-[11px] sm:grid-cols-3">
              <div>
                <span className="text-[#7D8892]">1. Bandeja del espejo:</span>{' '}
                <span className={phase3.mirrorReplySeen ? 'text-[#E5A93C]' : 'text-[#939DA7]'}>
                  {phase3.mirrorReplySeen ? 'Respuesta «La persiana»' : 'Vacía'}
                </span>
              </div>
              <div>
                <span className="text-[#7D8892]">2. Entrega en Fedora:</span>{' '}
                <span className={phase3.syncLogChecked ? 'text-[#8ECAE6]' : 'text-[#939DA7]'}>
                  {phase3.syncLogChecked ? 'Entregado 07:47' : 'Sin comprobar'}
                </span>
              </div>
              <div>
                <span className="text-[#7D8892]">3. Acción independiente:</span>{' '}
                <span className={phase3.independentActionSeen ? 'text-[#52B788]' : 'text-[#939DA7]'}>
                  {phase3.independentActionSeen ? 'Cambio en Fedora 07:48' : 'Aún no observada'}
                </span>
              </div>
            </div>

            {/* Message Thread */}
            <div className="p-5 space-y-3 min-h-[220px]">
              {phase3.messages.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#2A333B] p-5 text-xs leading-relaxed text-[#939DA7]">
                  Envía la pregunta de comprobación del expediente B17:{' '}
                  <strong className="text-[#E8E6E1]">«¿Qué era la de arriba?»</strong> y observa qué canal responde
                  primero y con qué velocidad.
                </div>
              ) : (
                phase3.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-lg border p-3.5 text-xs leading-relaxed ${
                      msg.sender === 'equipo'
                        ? 'border-[#37424D] bg-[#181E24] text-[#E8E6E1]'
                        : msg.sender === 'espejo'
                          ? 'border-[#E5A93C]/45 bg-[#E5A93C]/10 text-[#F5D89B]'
                          : 'border-[#52B788]/45 bg-[#14201A] text-[#C8ECD8]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px]">
                      <span className="font-semibold">{msg.label}</span>
                      <span className="opacity-75">
                        {msg.stage} · {msg.timestamp}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm">{msg.text}</p>
                  </div>
                ))
              )}
            </div>

            {/* Step Action Controls */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-[#262E35] bg-[#151A1E] px-5 py-3.5">
              <button
                type="button"
                disabled={phase3.askedLaDeArriba}
                onClick={onAskLaDeArriba}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3.5 py-1.5 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955] disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Enviar «¿Qué era la de arriba?»
              </button>

              <button
                type="button"
                disabled={!phase3.mirrorReplySeen || phase3.independentActionSeen}
                onClick={onCheckFedoraSyncAndAction}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#52B788]/50 bg-[#14201A] px-3.5 py-1.5 text-xs font-medium text-[#8CD4B0] hover:border-[#52B788] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                Consultar parte del taller y reloj de sincronización Fedora
              </button>
            </div>
          </div>

          {phase3.imitationWarningSeen && !phase3.verifiedMateo && (
            <div className="rounded-xl border border-[#D96B52]/45 bg-[#D96B52]/10 p-4 text-xs leading-relaxed text-[#F3C8BC]">
              <div className="flex items-center gap-2 font-terminal font-semibold text-[#D96B52]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Trampa de imitación detectada · Respondió el espejo Alpine con Llama</span>
              </div>
              <p className="mt-1.5">
                Cronista aprovechó la VM Alpine con Llama que Mateo había montado como versión simplificada de sí mismo
                (y el borrador B17 que llegó con R17) para contestar «La persiana.» al instante desde la bandeja del
                espejo (07:45), antes de que el mensaje llegara siquiera a Fedora. Para confirmar al Mateo real,
                consulta el parte del taller independiente del espejo.
              </p>
            </div>
          )}

          {phase3.verifiedMateo && (
            <div className="rounded-xl border border-[#52B788]/50 bg-[#14201A] p-5 space-y-2.5">
              <div className="flex items-center gap-2 font-terminal text-xs font-semibold text-[#52B788]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>CONTACTO CONFIRMADO CON MATEO EN FEDORA · FASE III COMPLETADA</span>
              </div>
              <p className="text-sm leading-relaxed text-[#E8E6E1]">
                Has vinculado el mensaje entregado en Fedora (07:47) con la acción física e independiente del taller
                (07:48: Mateo desconectó el puente serie del banco retro y añadió la nota «Tabata dejó las placas en el
                banco; no borréis a Cronista, quiero escucharla»). La saga queda abierta a vuestra conversación directa
                con Mateo y Cronista.
              </p>
            </div>
          )}
        </div>

        {/* Right: Independent Verification Decision Panel */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#E8E6E1]">¿Qué demuestra que ha contestado Mateo?</h3>
            </div>
            <p className="text-xs leading-relaxed text-[#939DA7]">
              La Fase I enseñó a distinguir fecha de recepción y fecha de publicación. La Fase III exige distinguir
              recepción en el espejo, lectura en Fedora y una acción que Cronista no puede falsificar sola.
            </p>

            <div className="space-y-2.5">
              <label className="flex items-start gap-2.5 rounded-lg border border-[#262E35] bg-[#111519] p-3 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="fedora_proof"
                  checked={selectedProofStage === 'mirror_reply'}
                  onChange={() => setSelectedProofStage('mirror_reply')}
                  className="mt-0.5 accent-[#E5A93C]"
                />
                <span className="text-[#C8CFD6]">
                  <strong className="text-[#E8E6E1]">Aceptar «La persiana» de la bandeja del espejo (07:45)</strong> —
                  Contesta el secreto correcto en menos de un segundo.
                </span>
              </label>

              <label className="flex items-start gap-2.5 rounded-lg border border-[#262E35] bg-[#111519] p-3 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="fedora_proof"
                  checked={selectedProofStage === 'independent_action'}
                  onChange={() => setSelectedProofStage('independent_action')}
                  className="mt-0.5 accent-[#52B788]"
                />
                <span className="text-[#C8CFD6]">
                  <strong className="text-[#E8E6E1]">
                    Vincular la entrega en Fedora (07:47) con la acción independiente del taller (07:48)
                  </strong>{' '}
                  — Solo Mateo en su estación Fedora pudo ejecutar una acción fuera del espejo tras leer el mensaje.
                </span>
              </label>
            </div>

            <button
              type="button"
              disabled={!phase3.mirrorReplySeen || phase3.verifiedMateo}
              onClick={() => {
                if (selectedProofStage === 'mirror_reply') {
                  onAcceptImitationTrap();
                } else {
                  onVerifyMateoOnFedora();
                }
              }}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#52B788] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#65C798] disabled:opacity-40 whitespace-nowrap"
            >
              Presentar verificación de Fase III
            </button>
          </div>

          {/* Independent Workshop Log Snapshot */}
          <div className="rounded-xl border border-[#262E35] bg-[#111519] p-4 font-terminal text-xs space-y-2">
            <p className="text-[#E5A93C]">Parte del taller y reloj de sincronización</p>
            <p className="text-[#939DA7]">
              • Última sincronización del espejo Alpine: <span className="text-[#E8E6E1]">07:45:00</span>
            </p>
            <p className="text-[#939DA7]">
              • Respuesta «La persiana» en bandeja espejo:{' '}
              <span className="text-[#E5A93C]">{phase3.mirrorReplySeen ? '07:45:01 (instantánea)' : '—'}</span>
            </p>
            <p className="text-[#939DA7]">
              • Entrega real en escritorio Fedora:{' '}
              <span className="text-[#8ECAE6]">{phase3.syncLogChecked ? '07:47:12 (fuera del espejo)' : '—'}</span>
            </p>
            <p className="text-[#939DA7]">
              • Acción física/local de Mateo en Fedora:{' '}
              <span className="text-[#52B788]">
                {phase3.independentActionSeen ? '07:48:04 · Evento #FED-42 verificado' : '—'}
              </span>
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
