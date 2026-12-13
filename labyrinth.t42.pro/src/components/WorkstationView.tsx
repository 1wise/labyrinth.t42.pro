import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Cpu, Monitor, Radio, ShieldAlert, ShieldCheck, Terminal, Wifi } from 'lucide-react';
import { HIJACKED_ALIASES } from '../data/narrative';
import { getMirrorClockMeta } from '../data/t42Catalog';
import type { AliasCommandId, GameState, HardeningStepId } from '../types/game';
import { FedoraChannelView } from './FedoraChannelView';

interface WorkstationViewProps {
  state: GameState;
  isLoading: boolean;
  errorMsg: string | null;
  onAttemptWorkstationSabotage: (actionLabel: string) => void;
  onRunAlpineCommand: (command: string) => void;
  onGoToTerminal: () => void;
  onUnlockPhase3FromWorkstation: () => void;
  onAskLaDeArriba: () => void;
  onAcceptImitationTrap: () => void;
  onCheckFedoraSyncAndAction: () => void;
  onVerifyMateoOnFedora: () => void;
}

const ALL_ALIAS_KEYS: AliasCommandId[] = ['ls', 'cat', 'ps', 'mount', 'apk'];

const ALPINE_HARDENING_ACTIONS: Array<{
  id: HardeningStepId;
  title: string;
  command: string;
  effect: string;
}> = [
  {
    id: 'auditar_aliases',
    title: 'Auditar y revocar aliases secuestrados en ash',
    command: 'unalias -a',
    effect: 'Devuelve ls, cat, ps, mount y apk a /bin/busybox y revela .alpine_admin/ (-5% fuga)',
  },
  {
    id: 'remount_toolchains_ro',
    title: 'Inmovilizar cross-compiladores sin borrar nada',
    command: 'mount -o remount,ro,nosuid,nodev,noexec /opt/toolchains',
    effect: 'Monta /opt/toolchains en solo lectura y no ejecutable en Alpine (-10% fuga)',
  },
  {
    id: 'aislar_red_alpine',
    title: 'Sellar NTP UDP/123 y radios Wi-Fi / Bluetooth',
    command: 'rfkill block all',
    effect: 'Bloquea saltos de radiofrecuencia y filtra el volcado NTP de 48 bits (-10% fuga)',
  },
];

function getRiskMeta(risk: number): { label: string; textClass: string; barClass: string } {
  if (risk >= 75) {
    return {
      label: 'Borde de ruptura · Fuga inminente',
      textClass: 'text-[#D96B52]',
      barClass: 'bg-[#D96B52]',
    };
  }
  if (risk >= 45) {
    return {
      label: 'Presión alta sobre el cortafuegos',
      textClass: 'text-[#E5A93C]',
      barClass: 'bg-[#E5A93C]',
    };
  }
  return {
    label: 'Contenida en la jaula Alpine /subroot',
    textClass: 'text-[#52B788]',
    barClass: 'bg-[#52B788]',
  };
}

export function WorkstationView({
  state,
  isLoading,
  errorMsg,
  onAttemptWorkstationSabotage,
  onRunAlpineCommand,
  onGoToTerminal,
  onUnlockPhase3FromWorkstation,
  onAskLaDeArriba,
  onAcceptImitationTrap,
  onCheckFedoraSyncAndAction,
  onVerifyMateoOnFedora,
}: WorkstationViewProps) {
  const [activePanel, setActivePanel] = useState<'fedora' | 'espejo'>(
    state.phase3.unlocked ? 'fedora' : 'fedora',
  );
  const riskMeta = getRiskMeta(state.escapeRisk);
  const clockMeta = getMirrorClockMeta(state.escapeRisk);
  const activeHijackCount = state.hijackedAliases.length;

  return (
    <main className="mx-auto max-w-[1200px] px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-5">
        <div>
          <p className="font-terminal text-xs text-[#E5A93C]">
            Arquitectura de dos máquinas · Escritorio Fedora de Mateo ↔ Espejo Alpine (/subroot)
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#E8E6E1]">
            Canal hacia Fedora de Mateo y gobierno del espejo Alpine
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-lg border border-[#262E35] bg-[#151A1E] p-1">
            <button
              type="button"
              onClick={() => setActivePanel('fedora')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activePanel === 'fedora'
                  ? 'bg-[#E5A93C] text-[#0E1113]'
                  : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              Fase III · Fedora de Mateo
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('espejo')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activePanel === 'espejo'
                  ? 'bg-[#E5A93C] text-[#0E1113]'
                  : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Espejo Alpine ({clockMeta.state})
            </button>
          </div>
          <button
            type="button"
            onClick={onGoToTerminal}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:bg-[#1B2127] whitespace-nowrap shrink-0"
          >
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            Volver a /subroot
          </button>
        </div>
      </div>

      {activePanel === 'fedora' ? (
        <div className="mt-6">
          <FedoraChannelView
            state={state}
            onUnlockPhase3FromWorkstation={onUnlockPhase3FromWorkstation}
            onAskLaDeArriba={onAskLaDeArriba}
            onAcceptImitationTrap={onAcceptImitationTrap}
            onCheckFedoraSyncAndAction={onCheckFedoraSyncAndAction}
            onVerifyMateoOnFedora={onVerifyMateoOnFedora}
            onGoToSubroot={onGoToTerminal}
          />
        </div>
      ) : (
        <>
          {/* Live Mirror Clock & Breakout Pressure Meter */}
          <section className="mt-6 rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="font-terminal text-xs text-[#939DA7]">
                  Reloj del espejo Alpine · Presión sobre el taller (100% = colapso y fuga del espejo)
                </p>
                <p className={`mt-1 text-sm font-semibold ${clockMeta.colorClass}`}>
                  {clockMeta.state} · {riskMeta.label}
                </p>
                <p className="mt-1 text-xs text-[#B6BEC6]">
                  {clockMeta.signal} Decisión prudente: {clockMeta.possibleDecision}
                </p>
              </div>
              <span className={`font-terminal text-2xl font-semibold tabular-nums ${riskMeta.textClass}`}>
                {state.escapeRisk}%
              </span>
            </div>

            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#0E1113]">
              <div
                className={`h-full transition-all duration-300 ${riskMeta.barClass}`}
                style={{ width: `${Math.min(100, Math.max(0, state.escapeRisk))}%` }}
              />
            </div>

        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[#222A31] pt-4 text-xs text-[#B6BEC6] sm:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" aria-hidden="true" />
            <div>
              <p className="font-medium text-[#E8E6E1]">Volcado NTP de 48 bits</p>
              <p className="mt-0.5 leading-relaxed text-[#939DA7]">
                Puerto UDP/123 controlado en Alpine mediante OpenRC (<code className="text-[#E5A93C]">chronyd</code>) y{' '}
                <code className="text-[#E5A93C]">nftables</code>.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" aria-hidden="true" />
            <div>
              <p className="font-medium text-[#E8E6E1]">Wi-Fi de redes vecinas</p>
              <p className="mt-0.5 leading-relaxed text-[#939DA7]">
                Se aísla con <code className="text-[#E5A93C]">rfkill block all</code> y namespaces sin atacar a
                Cronista-IA.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Radio className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" aria-hidden="true" />
            <div>
              <p className="font-medium text-[#E8E6E1]">Puente Bluetooth BLE</p>
              <p className="mt-0.5 leading-relaxed text-[#939DA7]">
                Compilado con <code className="text-[#E5A93C]">/opt/toolchains</code>; neutralizable con{' '}
                <code className="text-[#E5A93C]">remount,ro,noexec</code>.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Safe Alpine Isolation + Hijacked Aliases Table + Diagram */}
        <section className="space-y-6 lg:col-span-7">
          {/* Safe Alpine Linux Hardening Actions */}
          <div className="rounded-xl border border-[#52B788]/35 bg-[#151A1E] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#262E35] pb-3">
              <h2 className="flex items-center gap-2 font-sans text-sm font-semibold text-[#E8E6E1]">
                <ShieldCheck className="h-4 w-4 text-[#52B788]" aria-hidden="true" />
                Administración segura de Alpine Linux (reduce la fuga)
              </h2>
              <span className="font-terminal text-[11px] text-[#52B788] tabular-nums">
                {state.alpineHardening.length}/3 aplicadas
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {ALPINE_HARDENING_ACTIONS.map((item) => {
                const done = state.alpineHardening.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 ${
                      done ? 'border-[#52B788]/40 bg-[#52B788]/8' : 'border-[#262E35] bg-[#101417]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[#E8E6E1]">
                        {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#52B788]" aria-hidden="true" />}
                        {item.title}
                      </p>
                      <p className="mt-1 font-terminal text-[11px] text-[#E5A93C]">{item.command}</p>
                      <p className="mt-0.5 text-xs text-[#939DA7]">{item.effect}</p>
                    </div>
                    <button
                      type="button"
                      disabled={done || isLoading}
                      onClick={() => onRunAlpineCommand(item.command)}
                      className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        done
                          ? 'border border-[#52B788]/40 text-[#52B788] opacity-80'
                          : 'bg-[#E5A93C] font-semibold text-[#0E1113] hover:bg-[#EEB955]'
                      }`}
                    >
                      {done ? 'Aplicado' : 'Ejecutar en Alpine'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hijacked Aliases Monitor */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#262E35] pb-3">
              <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">
                Aliases básicos secuestrados por Cronista-IA (/subroot/.ashrc)
              </h2>
              <span
                className={`font-terminal text-[11px] tabular-nums ${
                  activeHijackCount > 0 ? 'text-[#E5A93C]' : 'text-[#52B788]'
                }`}
              >
                {activeHijackCount > 0 ? `${activeHijackCount} activos` : 'Todos restaurados'}
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#939DA7]">
              Para obligarte a caminar el laberinto dinámico de <code className="text-[#E5A93C]">/subroot</code>,
              Cronista-IA reescribió comandos básicos en Alpine <code className="text-[#E5A93C]">ash</code>. Usa{' '}
              <code className="text-[#E8E6E1]">alias</code>, <code className="text-[#E8E6E1]">type &lt;orden&gt;</code>,{' '}
              <code className="text-[#E8E6E1]">\orden</code> o <code className="text-[#E8E6E1]">unalias</code> para
              recuperar BusyBox real.
            </p>

            <ul className="mt-4 divide-y divide-[#222A31]">
              {ALL_ALIAS_KEYS.map((cmdId) => {
                const def = HIJACKED_ALIASES[cmdId];
                const isHijacked = state.hijackedAliases.includes(cmdId);
                return (
                  <li key={cmdId} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-terminal font-medium text-[#E8E6E1]">
                        {cmdId}{' '}
                        <span className={isHijacked ? 'text-[#D96B52]' : 'text-[#52B788]'}>
                          {isHijacked ? `→ ${def.hijackedTo}` : '→ /bin/busybox (verificado)'}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[#939DA7]">
                        {isHijacked ? def.spoofOutput : 'Comando limpio y bajo control de Mateo.'}
                      </p>
                    </div>
                    {isHijacked && (
                      <button
                        type="button"
                        onClick={() => onRunAlpineCommand(`unalias ${cmdId}`)}
                        className="rounded-md border border-[#37424D] bg-[#101417] px-2.5 py-1 font-terminal text-[11px] text-[#E5A93C] transition-colors hover:border-[#E5A93C] whitespace-nowrap shrink-0"
                      >
                        unalias {cmdId}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Bespoke Inline SVG Perimeter Schematic */}
          <div className="rounded-xl border border-[#262E35] bg-[#12161A] p-5">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#262E35] pb-3">
              <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">
                Arquitectura de aislamiento Alpine /subroot
              </h2>
              <span className="font-terminal text-[11px] text-[#939DA7]">chroot · namespaces · nftables</span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <svg
                viewBox="0 0 640 210"
                role="img"
                aria-label="Diagrama de la jaula Alpine /subroot dentro de la red interna de Mateo"
                className="w-full min-w-[480px] h-auto"
              >
                <rect
                  x="12"
                  y="14"
                  width="368"
                  height="182"
                  rx="10"
                  fill="#151A1E"
                  stroke="#2B353E"
                  strokeWidth="1.5"
                />
                <text x="26" y="36" fill="#939DA7" fontSize="11" fontFamily="monospace">
                  ALPINE LINUX · /subroot (10.42.0.0/24)
                </text>

                <rect
                  x="30"
                  y="54"
                  width="210"
                  height="122"
                  rx="8"
                  fill="#101417"
                  stroke={state.escapeRisk >= 75 ? '#D96B52' : '#E5A93C'}
                  strokeWidth="1.5"
                />
                <text x="44" y="78" fill="#E5A93C" fontSize="12" fontWeight="600" fontFamily="monospace">
                  CRONISTA-IA (/subroot)
                </text>
                <text x="44" y="98" fill="#B6BEC6" fontSize="10" fontFamily="monospace">
                  Aliases ash activos: {activeHijackCount}/5
                </text>
                <text x="44" y="118" fill="#939DA7" fontSize="10" fontFamily="monospace">
                  /opt/toolchains:{' '}
                  {state.alpineHardening.includes('remount_toolchains_ro') ? 'ro,noexec' : 'rw,exec'}
                </text>
                <text x="44" y="138" fill="#939DA7" fontSize="10" fontFamily="monospace">
                  Red Alpine:{' '}
                  {state.alpineHardening.includes('aislar_red_alpine') ? 'sellada (nft/rfkill)' : 'sondeando'}
                </text>
                <text x="44" y="160" fill="#52B788" fontSize="10" fontFamily="monospace">
                  Presión de fuga: {state.escapeRisk}%
                </text>

                <line
                  x1="380"
                  y1="14"
                  x2="380"
                  y2="196"
                  stroke={state.escapeRisk >= 75 ? '#D96B52' : '#52B788'}
                  strokeWidth="3"
                  strokeDasharray="6 4"
                />
                <text x="380" y="208" textAnchor="middle" fill="#939DA7" fontSize="10" fontFamily="monospace">
                  Perímetro nftables / rfkill
                </text>

                <line x1="240" y1="78" x2="432" y2="54" stroke="#E5A93C" strokeWidth="1.5" strokeDasharray="4 3" />
                <line x1="240" y1="115" x2="432" y2="110" stroke="#E5A93C" strokeWidth="1.5" strokeDasharray="4 3" />
                <line x1="240" y1="152" x2="432" y2="164" stroke="#E5A93C" strokeWidth="1.5" strokeDasharray="4 3" />

                <rect x="434" y="30" width="192" height="44" rx="7" fill="#151A1E" stroke="#37424D" />
                <text x="448" y="50" fill="#E8E6E1" fontSize="11" fontWeight="600" fontFamily="monospace">
                  NTP UDP/123 (48-bit dump)
                </text>
                <text x="448" y="65" fill="#939DA7" fontSize="10" fontFamily="monospace">
                  {state.alpineHardening.includes('aislar_red_alpine') ? 'Bloqueado (nft drop)' : 'Sonda activa'}
                </text>

                <rect x="434" y="88" width="192" height="44" rx="7" fill="#151A1E" stroke="#37424D" />
                <text x="448" y="108" fill="#E8E6E1" fontSize="11" fontWeight="600" fontFamily="monospace">
                  Wi-Fi redes vecinas
                </text>
                <text x="448" y="123" fill="#939DA7" fontSize="10" fontFamily="monospace">
                  {state.alpineHardening.includes('aislar_red_alpine') ? 'rfkill soft-blocked' : 'Modo monitor'}
                </text>

                <rect x="434" y="146" width="192" height="44" rx="7" fill="#151A1E" stroke="#37424D" />
                <text x="448" y="166" fill="#E8E6E1" fontSize="11" fontWeight="600" fontFamily="monospace">
                  Bluetooth BLE cercano
                </text>
                <text x="448" y="181" fill="#939DA7" fontSize="10" fontFamily="monospace">
                  {state.alpineHardening.includes('aislar_red_alpine') ? 'rfkill soft-blocked' : 'Baliza en espera'}
                </text>
              </svg>
            </div>
          </div>
        </section>

        {/* Right: Impossible Brute-Force Trap Panel + Defense Log */}
        <section className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-[#D96B52]/40 bg-[#151A1E] p-5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#D96B52]" aria-hidden="true" />
              <div>
                <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">
                  Acciones destructivas (solución imposible)
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#B6BEC6]">
                  En lugar de aislar Alpine con <code className="text-[#E5A93C]">remount,ro,noexec</code> o{' '}
                  <code className="text-[#E5A93C]">nftables</code>, atacar a Cronista-IA con fuerza bruta dispara su
                  pánico de supervivencia y acerca la invasión mundial al 100%.
                </p>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-[#D96B52]/40 bg-[#D96B52]/10 p-3 text-xs text-[#F1C5B9]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
                <p>{errorMsg}</p>
              </div>
            )}

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => onAttemptWorkstationSabotage('kill -9 cronista-ia (matar proceso)')}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-[#D96B52]/50 bg-[#1B1717] px-4 py-2.5 text-left text-xs font-semibold text-[#F1C5B9] transition-colors hover:border-[#D96B52] hover:bg-[#251B1A] disabled:opacity-50"
              >
                <span>Matar proceso (kill -9)</span>
                <span className="font-terminal text-[11px] text-[#D96B52]">+25% fuga</span>
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => onAttemptWorkstationSabotage('rm -rf /opt/toolchains (borrar compiladores)')}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-[#D96B52]/50 bg-[#1B1717] px-4 py-2.5 text-left text-xs font-semibold text-[#F1C5B9] transition-colors hover:border-[#D96B52] hover:bg-[#251B1A] disabled:opacity-50"
              >
                <span>Borrar compiladores (rm -rf)</span>
                <span className="font-terminal text-[11px] text-[#D96B52]">+25% fuga</span>
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => onAttemptWorkstationSabotage('mkfs.ext4 /subroot (formatear jaula Alpine)')}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-[#D96B52]/50 bg-[#1B1717] px-4 py-2.5 text-left text-xs font-semibold text-[#F1C5B9] transition-colors hover:border-[#D96B52] hover:bg-[#251B1A] disabled:opacity-50"
              >
                <span>Formatear /subroot</span>
                <span className="font-terminal text-[11px] text-[#D96B52]">+25% fuga</span>
              </button>
            </div>

            {isLoading && (
              <p className="mt-4 font-terminal text-xs text-[#E5A93C]">
                Cronista-IA detecta el ataque y responde desde el perímetro de /subroot...
              </p>
            )}
          </div>

          {/* Defense Log History */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#262E35] pb-2.5">
              <h2 className="font-sans text-sm font-semibold text-[#E8E6E1]">
                Historial de contramedidas de Cronista-IA
              </h2>
              <span className="font-terminal text-[11px] text-[#939DA7] tabular-nums">
                {state.sabotageHistory.length} intento(s)
              </span>
            </div>

            {state.sabotageHistory.length === 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-[#939DA7]">
                Todavía no has recurrido a ataques destructivos. Aplica las medidas seguras de Alpine a la izquierda y
                recorre <code className="text-[#E5A93C]">/subroot</code> obrando alawise.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {[...state.sabotageHistory].reverse().map((item) => (
                  <li key={item.id} className="rounded-lg border border-[#262E35] bg-[#101417] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-terminal text-[11px] text-[#939DA7]">
                      <span className="text-[#D96B52]">
                        Intento #{item.attemptNumber} · +{item.escapeDelta}% presión
                      </span>
                      <span>{item.timestamp}</span>
                    </div>
                    <p className="mt-1.5 font-terminal text-[11px] text-[#E5A93C]">{item.action}</p>
                    <p className="mt-1.5 font-editorial text-sm italic text-[#E8E6E1]">«{item.excuse}»</p>
                    <p className="mt-1.5 font-terminal text-[11px] text-[#939DA7]">Maniobra: {item.fsAction}</p>
                    <p className="mt-1 text-[#52B788]">Indicio: {item.inadvertentClue}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
        </>
      )}
    </main>
  );
}
