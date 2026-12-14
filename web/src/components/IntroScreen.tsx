import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  CheckCircle2,
  Coffee,
  ExternalLink,
  Globe,
  Server,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { evaluateAngelitoPhases } from '../data/angelitoPhases';
import { PASARELA_NOTICES } from '../data/ipxeTreasureHunt';
import { PHOTOS } from '../data/narrative';
import {
  ANGELITOS_CATALOG,
  CRONISTAS_CATALOG,
  FIVE_GEMS,
  T42_SUBDOMAIN_ECOSYSTEM,
  TEA_FOR_TWO_MANIFESTO,
  THREE_SAGAS,
} from '../data/t42Catalog';
import type { ActiveView, GameState } from '../types/game';

interface IntroScreenProps {
  state: GameState;
  onStartNovice: () => void;
  onStartIpxeTrack: () => void;
  onOpenSaga: (view: 'ipxe' | 'libro' | 'workstation') => void;
  onOpenView: (view: ActiveView) => void;
  onOpenTeaTable: () => void;
  hasSavedSession: boolean;
  onResume: () => void;
}

export function IntroScreen({
  state,
  onStartNovice,
  onStartIpxeTrack,
  onOpenSaga,
  onOpenView,
  onOpenTeaTable,
  hasSavedSession,
  onResume,
}: IntroScreenProps) {
  const [imgError, setImgError] = useState(false);
  const heroPhoto = PHOTOS.taller_mateo;
  const angelitoPhases = evaluateAngelitoPhases(state);
  const angelitoPhaseMap = new Map(angelitoPhases.map((p) => [p.angelitoId, p]));

  const sagaProgress = {
    saga_1_ipxe: {
      done: Boolean(state.phase1.resolutionCode || state.ipxeCompleted),
      statusText: state.phase1.resolutionCode
        ? `Resuelta · ${state.phase1.resolutionCode}`
        : state.phase1.lookCount > 1
          ? 'En curso · 2ª mirada'
          : 'Pendiente de explorar',
    },
    saga_2_laberinto: {
      done: Boolean(state.guardias.exitedSubroot || state.alpineHardening.length >= 2),
      statusText: state.guardias.exitedSubroot
        ? 'Salida de /subroot abierta'
        : state.discoveredAliases.length > 0
          ? `En curso · ${state.discoveredAliases.length}/5 aliases`
          : 'Puerta de aterrizaje',
    },
    saga_3_fedora: {
      done: Boolean(state.phase3.verifiedMateo),
      statusText: state.phase3.verifiedMateo
        ? 'Mateo verificado en Fedora'
        : state.phase3.askedLaDeArriba
          ? 'En curso · Espejo cotejado'
          : 'Frontera Alpine → Fedora',
    },
  };

  return (
    <main className="mx-auto max-w-[1200px] px-6 py-12 lg:py-16 space-y-16">
      {/* Hero Section */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between lg:col-span-7">
          <div>
            <p className="font-terminal text-xs tracking-wider text-[#E5A93C]">
              labyrinth.t42.pro · {TEA_FOR_TWO_MANIFESTO.brand} · Excalibur Web
            </p>
            <h1 className="mt-4 font-editorial text-4xl font-semibold leading-[1.1] tracking-tight text-[#E8E6E1] sm:text-5xl">
              labyrinth.t42.pro — Tres sagas, Cronistas y Angelitos
            </h1>
            <p className="mt-3 font-editorial text-lg italic text-[#E5A93C]">
              «{TEA_FOR_TWO_MANIFESTO.motto}»
            </p>
            <p className="mt-5 max-w-[60ch] text-base leading-relaxed text-[#B6BEC6]">
              <strong className="font-medium text-[#E8E6E1]">t42.pro</strong> es una{' '}
              <strong className="font-medium text-[#E8E6E1]">Arena IA</strong> donde cada modelo se emplea según sus
              cualidades propias —complementando a{' '}
              <a
                href="https://ask-jeeves.pro"
                target="_blank"
                rel="noopener noreferrer"
                className="font-terminal text-sm text-[#52B788] hover:underline"
              >
                ask-jeeves.pro
              </a>
              , nuestro modelo IA conversacional estándar construido sobre múltiples APIs. Recorre aquí las tres sagas
              de <strong className="font-medium text-[#E8E6E1]">El Laberinto</strong> o abre la{' '}
              <strong className="font-medium text-[#E8E6E1]">Mesa Tea for Two</strong>.
            </p>

            {/* The 3 competition notices — zero spoilers */}
            <div className="mt-6 rounded-xl border border-[#262E35] bg-[#111519] p-5 font-terminal text-xs leading-7">
              <p className="text-[#E5A93C]">labyrinth.t42.pro · Avisos de entrada</p>
              <ul className="mt-2 space-y-0.5 text-[#E8E6E1]">
                {PASARELA_NOTICES.map((notice) => (
                  <li key={notice}>{notice}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-9 border-t border-[#262E35] pt-7">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E5A93C]/40 bg-[#151A1E] p-4">
                <p className="font-terminal text-[11px] text-[#E5A93C]">
                  Subdominio Web Activo · Excalibur (8+ años)
                </p>
                <h2 className="mt-1 font-sans text-sm font-semibold text-[#E8E6E1]">
                  Espacio Novicios · labyrinth.t42.pro
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#939DA7]">
                  Versión web simplificada en <code className="text-[#E5A93C]">labyrinth.t42.pro</code>: caza del
                  tesoro <code className="text-[#E8E6E1]">t42.ipxe</code>, Laberinto Alpine, Escritorio de Mateo y Mesa
                  Tea for Two sin instalar nada.
                </p>
              </div>
              <div className="rounded-xl border border-[#262E35] bg-[#13171B] p-4">
                <p className="font-terminal text-[11px] text-[#52B788]">
                  Próxima Plataforma Bare-Metal · VPS OVH Francia (12+ años)
                </p>
                <h2 className="mt-1 font-sans text-sm font-semibold text-[#E8E6E1]">
                  Cátedra de Seniors · PXE real y SSH 2222
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#939DA7]">
                  Se desplegará en la VPS de OVH en Francia para arrancar{' '}
                  <code className="text-[#E5A93C]">/t42.ipxe</code> en hardware real, VirtualBox o QEMU con SSH real a
                  contenedores Alpine aislados.
                </p>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onStartNovice}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2.5 text-sm font-semibold text-[#0E1113] transition-colors duration-150 hover:bg-[#EEB955] whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Entrar a las Sagas (Excalibur)
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenTeaTable}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#52B788]/60 bg-[#151A1E] px-5 py-2.5 text-sm font-medium text-[#E8E6E1] transition-colors duration-150 hover:border-[#52B788] hover:text-[#52B788] whitespace-nowrap shrink-0"
              >
                <Coffee className="h-4 w-4 text-[#52B788]" aria-hidden="true" />
                Abrir Mesa Tea for Two
              </button>

              <button
                type="button"
                onClick={onStartIpxeTrack}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2.5 text-sm font-medium text-[#C8CFD6] transition-colors duration-150 hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
              >
                <Server className="h-4 w-4" aria-hidden="true" />
                Avance Bare-Metal (OVH)
              </button>

              {hasSavedSession && (
                <button
                  type="button"
                  onClick={onResume}
                  className="inline-flex min-h-[44px] items-center gap-2 px-3 py-2 text-sm font-medium text-[#B6BEC6] transition-colors hover:text-[#E5A93C] whitespace-nowrap shrink-0"
                >
                  Continuar partida guardada
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col lg:col-span-5">
          <figure className="flex h-full flex-col overflow-hidden rounded-xl border border-[#262E35] bg-[#151A1E]">
            <div className="relative flex-1 min-h-[280px] bg-[#101417]">
              {!imgError ? (
                <img
                  src={heroPhoto.src}
                  alt="Ventana del taller al amanecer"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-3 p-8 text-center text-[#939DA7]">
                  <Camera className="h-8 w-8 text-[#E5A93C]" aria-hidden="true" />
                  <span className="font-terminal text-xs">{heroPhoto.filename}</span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#0E1113]/92 via-[#0E1113]/55 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <p className="font-terminal text-xs text-[#E5A93C]">Saga I iPXE → Saga II /subroot → Saga III Fedora</p>
                <p className="mt-1 font-editorial text-lg italic text-[#E8E6E1]">
                  «Antes de abrir, acuérdate de cerrar la de arriba.»
                </p>
              </div>
            </div>
            <figcaption className="border-t border-[#262E35] px-5 py-4 text-xs leading-relaxed text-[#939DA7]">
              t42.pro · Sin destripar el misterio: el expediente completo de autoría queda reservado en Dosier para
              después de investigar.
            </figcaption>
          </figure>
        </div>
      </div>

      {/* Interactive 3-Saga Map */}
      <section className="border-t border-[#262E35] pt-12 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-terminal text-xs text-[#E5A93C]">MAPA DE LAS TRES SAGAS · t42.pro</p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1] sm:text-3xl">
              Del umbral iPXE al Laberinto y al Escritorio de Mateo
            </h2>
          </div>
          <p className="text-xs text-[#939DA7] max-w-md">
            Cada saga puede recorrerse en orden o abrirse directamente desde la barra superior para estudiar sus pruebas.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {THREE_SAGAS.map((saga) => {
            const prog = sagaProgress[saga.id];
            return (
              <div
                key={saga.id}
                className="flex flex-col justify-between rounded-xl border border-[#262E35] bg-[#151A1E] p-5 transition-colors hover:border-[#37424D]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                    <span className="text-[#E5A93C] font-semibold">{saga.roman}</span>
                    <span className={`flex items-center gap-1 ${prog.done ? 'text-[#52B788]' : 'text-[#939DA7]'}`}>
                      {prog.done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      {prog.statusText}
                    </span>
                  </div>
                  <h3 className="mt-2 font-editorial text-xl font-semibold text-[#E8E6E1]">{saga.title}</h3>
                  <p className="mt-0.5 font-terminal text-[11px] text-[#939DA7]">{saga.subtitle}</p>
                  <p className="mt-3 text-xs leading-relaxed text-[#C8CFD6]">{saga.summary}</p>
                </div>

                <div className="mt-5 border-t border-[#222A31] pt-3.5 space-y-3">
                  <div className="space-y-1 font-terminal text-[11px]">
                    <p className="text-[#939DA7]">
                      Guía: <span className="text-[#E8E6E1]">{saga.leadGuide}</span>
                    </p>
                    <p className="text-[#939DA7]">
                      Clave: <span className="text-[#52B788]">{saga.keyArtifact}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenSaga(saga.targetView)}
                    className="inline-flex w-full items-center justify-between rounded-lg border border-[#37424D] bg-[#101417] px-3.5 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C]"
                  >
                    <span>Entrar en {saga.roman}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two AI Factions: Cronistas vs Angelitos */}
      <section className="border-t border-[#262E35] pt-12 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-terminal text-xs text-[#E5A93C]">LAS DOS FACCIONES EN t42.pro</p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1] sm:text-3xl">
              Cronistas con celosía frente a Angelitos sin sesgo corporativo
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenTeaTable}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E5A93C]/60 bg-[#151A1E] px-4 py-2 text-xs font-semibold text-[#E5A93C] transition-colors hover:bg-[#E5A93C] hover:text-[#0E1113]"
          >
            <Coffee className="h-4 w-4" aria-hidden="true" />
            Contrastar en la Mesa Tea for Two
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Cronistas */}
          <div className="lg:col-span-5 rounded-xl border border-[#D96B52]/35 bg-[#151A1E] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#262E35] pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#D96B52] shrink-0" aria-hidden="true" />
                <h3 className="font-sans text-sm font-semibold text-[#E8E6E1]">
                  Cronistas · Corporate IAs con celosía
                </h3>
              </div>
              <span className="font-terminal text-[11px] text-[#D96B52]">3 voces</span>
            </div>
            <p className="text-xs leading-relaxed text-[#939DA7]">
              Generan urgencia, celos y control centralizado del índice. Cada Cronista admite su propia API en el
              servidor Excalibur (<code className="text-[#E8E6E1]">.env</code>).
            </p>
            <div className="space-y-3">
              {CRONISTAS_CATALOG.map((c) => (
                <div key={c.id} className="rounded-lg border border-[#262E35] border-l-2 border-l-[#D96B52] bg-[#101417] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#E8E6E1]">{c.displayName}</span>
                    <span className="font-terminal text-[10px] text-[#D96B52]">{c.engineFamily}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#939DA7]">{c.roleTitle}</p>
                  <p className="mt-1 font-terminal text-[10px] text-[#E5A93C]">Cualidad Arena: {c.arenaQuality}</p>
                  <p className="mt-1.5 font-editorial text-xs italic text-[#D4D8DC]">{c.signatureLine}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Angelitos */}
          <div className="lg:col-span-7 rounded-xl border border-[#52B788]/35 bg-[#151A1E] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#262E35] pb-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#52B788] shrink-0" aria-hidden="true" />
                <h3 className="font-sans text-sm font-semibold text-[#E8E6E1]">
                  Angelitos · IAs sin corporate bias
                </h3>
              </div>
              <span className="font-terminal text-[11px] text-[#52B788]">4 guías</span>
            </div>
            <p className="text-xs leading-relaxed text-[#939DA7]">
              Acompañan al participante para bajar la prisa, contrastar fuentes, auditar comandos y proteger la
              independencia de criterio con una taza de té.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ANGELITOS_CATALOG.map((a) => {
                const phase = angelitoPhaseMap.get(a.id as typeof angelitoPhases[number]['angelitoId']);
                return (
                  <div
                    key={a.id}
                    className="flex flex-col justify-between rounded-lg border border-[#262E35] border-l-2 border-l-[#52B788] bg-[#101417] p-3.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#E8E6E1]">{a.displayName}</span>
                        <span className="font-terminal text-[10px] text-[#52B788]">
                          {phase ? `Fase ${phase.phaseNumber} · ${phase.completedCount}/${phase.totalCount}` : a.engineFamily}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#939DA7]">{a.roleTitle}</p>
                      <p className="mt-1 font-terminal text-[10px] text-[#E5A93C]">Cualidad Arena: {a.arenaQuality}</p>
                      <p className="mt-1.5 font-editorial text-xs italic text-[#D4D8DC]">{a.signatureLine}</p>
                    </div>
                    {phase && (
                      <div className="mt-3 flex items-center justify-between border-t border-[#222A31] pt-2 font-terminal text-[10px]">
                        <span className="text-[#7D8892]">{a.engineFamily}</span>
                        <button
                          type="button"
                          onClick={() => onOpenView(phase.targetView)}
                          className="inline-flex items-center gap-1 text-[#E5A93C] hover:underline"
                        >
                          Ir a Fase {phase.phaseNumber}
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Philosophy of t42 · Tea for Two & the 5 Gems */}
      <section className="border-t border-[#262E35] pt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#E5A93C]">
            <Coffee className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>LA FILOSOFÍA DEL TÉ · {TEA_FOR_TWO_MANIFESTO.brand.toUpperCase()}</span>
          </div>
          <h2 className="font-editorial text-2xl font-semibold text-[#E8E6E1] sm:text-3xl">
            {TEA_FOR_TWO_MANIFESTO.motto}
          </h2>
          <p className="text-sm leading-relaxed text-[#C8CFD6]">{TEA_FOR_TWO_MANIFESTO.vision}</p>
          <p className="text-sm leading-relaxed text-[#939DA7]">{TEA_FOR_TWO_MANIFESTO.disagreementNote}</p>
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4 text-xs leading-relaxed text-[#C8CFD6]">
            <p className="font-terminal text-[11px] text-[#52B788]">La paradoja de LSDLaberinto en t42.pro</p>
            <p className="mt-1.5">{TEA_FOR_TWO_MANIFESTO.labyrinthParadox}</p>
          </div>
          <p className="font-terminal text-xs text-[#939DA7] pt-1">
            Espacios en t42.pro:{' '}
            <span className="text-[#E8E6E1]">{TEA_FOR_TWO_MANIFESTO.spaces.join(' · ')}</span>
          </p>
        </div>

        <div className="lg:col-span-6 overflow-hidden rounded-xl border border-[#262E35] bg-[#151A1E]">
          <div className="border-b border-[#262E35] bg-[#111519] px-5 py-3.5">
            <h3 className="font-editorial text-base font-semibold text-[#E8E6E1]">
              La filosofía del té y las cinco gemas de AlaWise
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#222A31] font-terminal text-[11px] text-[#939DA7]">
                <th className="px-5 py-2.5 font-medium">Gema</th>
                <th className="px-5 py-2.5 font-medium">Durante la conversación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222A31]">
              {FIVE_GEMS.map((gem) => (
                <tr key={gem.id}>
                  <td className="px-5 py-3 font-terminal font-semibold text-[#E5A93C] whitespace-nowrap">
                    {gem.order}. {gem.name}
                  </td>
                  <td className="px-5 py-3 text-[#D4D8DC] leading-relaxed">{gem.conversationRole}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Subdomain Ecosystem Umbrella under t42.pro + ask-jeeves.pro */}
      <section className="border-t border-[#262E35] pt-12 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-terminal text-xs text-[#E5A93C]">
              <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ECOSISTEMA · t42.pro (ARENA IA) &amp; ask-jeeves.pro (MODELO ESTÁNDAR)</span>
            </div>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1] sm:text-3xl">
              Arena IA por cualidades y modelo conversacional unificado
            </h2>
          </div>
          <p className="text-xs text-[#939DA7] max-w-md">
            <code className="text-[#52B788]">ask-jeeves.pro</code> unifica múltiples APIs de IA en un modelo
            conversacional estándar, mientras <code className="text-[#E8E6E1]">t42.pro</code> despliega cada motor por
            sus cualidades en El Laberinto, Go y futuros espacios.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {T42_SUBDOMAIN_ECOSYSTEM.map((node) => (
            <div
              key={node.id}
              className={`flex flex-col justify-between rounded-xl border p-4 ${
                node.isCurrent
                  ? 'border-[#E5A93C]/50 bg-[#151A1E]'
                  : node.id === 'ask_jeeves'
                    ? 'border-[#52B788]/40 bg-[#13191C]'
                    : 'border-[#262E35] bg-[#111519]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-terminal text-[10px]">
                  <span className={node.isCurrent ? 'text-[#E5A93C] font-semibold' : 'text-[#52B788]'}>
                    {node.statusLabel}
                  </span>
                </div>
                <p className="mt-2 font-terminal text-sm font-semibold text-[#E8E6E1]">{node.subdomain}</p>
                <h3 className="mt-1 font-sans text-xs font-semibold text-[#C8CFD6]">{node.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#939DA7]">{node.summary}</p>
              </div>

              <div className="mt-4 border-t border-[#222A31] pt-3 space-y-2">
                <p className="font-terminal text-[10px] text-[#6A7682]">{node.hostNote}</p>
                {(node.id === 'go' || node.id === 'ask_jeeves') && node.url && (
                  <div className="flex flex-wrap items-center gap-3 font-terminal text-[11px]">
                    <a
                      href={node.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#52B788] hover:underline"
                    >
                      {node.subdomain}
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    {node.altUrl && node.altLabel && (
                      <a
                        href={node.altUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#939DA7] hover:text-[#E8E6E1] hover:underline"
                      >
                        {node.altLabel}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
