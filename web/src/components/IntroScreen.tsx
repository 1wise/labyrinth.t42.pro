import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  HelpCircle,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  Ticket,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FOX_CUERVO_DEMO_KEY,
  FOX_DEMO_KEY,
  FOX_TAZAS_OPTIONS,
  FOX_TICKET_SEALS,
  FOX_URLS,
  extractFoxBookBundle,
  formatFoxPassportSummary,
  isDemoFoxKey,
  validateFoxBookKey,
  validateFoxGardenTicket,
  type FoxTazasAnswerId,
} from '../data/foxCoordination';
import {
  PROLOGUE_NOTICE,
  PROLOGUE_PUCK_HINTS,
  PROLOGUE_TESTIMONIES,
} from '../data/prologueData';
import {
  TRAINING_PROFILE_LIST,
  summarizePhase1Hesitations,
} from '../data/trainingProfiles';
import { TRAINING_BASE_STORY_IMAGES } from '../data/trainingStoryImages';
import type {
  FoxBookBundle,
  FoxTicketSeal,
  GameState,
  Phase1HesitationState,
  TrainingProfileId,
} from '../types/game';

export interface FoxManualVerificationPayload {
  method: 'clave_libro' | 'clave_demo' | 'billete_jardin';
  bookKeyGrouped: string | null;
  bookPagesCount: number;
  ticketSeal: FoxTicketSeal | null;
  stationName: string;
  travelerAlias: string;
  fullBook?: FoxBookBundle | null;
}

interface IntroScreenProps {
  state: GameState;
  hasSavedSession: boolean;
  handoffNotice: string | null;
  onMarkNoticeRead: () => void;
  onInspectTestimony: (id: 'ines' | 'pau' | 'luz' | 'guillermo') => void;
  onAnswerIndependentSources: (answer: 1 | 2 | 3) => void;
  onAnswerTimeline: (choice: 'antes' | 'despues' | 'no_se_sabe') => void;
  onTogglePuckSilent: () => void;
  onRequestPuckHint: () => void;
  onSelectTrainingProfile: (profileId: TrainingProfileId) => void;
  onRecordPhase1Hesitation: (
    patch: Partial<Omit<Phase1HesitationState, 'hesitationLog'>>,
    note?: string,
  ) => void;
  onVerifyFoxAccess: (payload: FoxManualVerificationPayload) => void;
  onEnterFromPrologue: (target: 'ipxe' | 'libro') => void;
  onOpenImportGuide: () => void;
  onContinueSaved: () => void;
  onResetGame: () => void;
}

function formatRoundClock(elapsedMinutes: number): string {
  const safe = Math.max(0, Math.min(42 * 60, elapsedMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function IntroScreen({
  state,
  hasSavedSession,
  handoffNotice,
  onMarkNoticeRead,
  onInspectTestimony,
  onAnswerIndependentSources,
  onAnswerTimeline,
  onTogglePuckSilent,
  onRequestPuckHint,
  onSelectTrainingProfile,
  onRecordPhase1Hesitation,
  onVerifyFoxAccess,
  onEnterFromPrologue,
  onOpenImportGuide,
  onContinueSaved,
  onResetGame,
}: IntroScreenProps) {
  const { prologue, round42, foxAccess, livingBook } = state;
  const inspectedCount = prologue.inspectedTestimonies.length;
  const canContinueSaved = hasSavedSession && foxAccess.verified;
  const hesitationSummary = summarizePhase1Hesitations(state.phase1Hesitations);

  const [foxTab, setFoxTab] = useState<'clave' | 'billete'>('clave');
  const [bookKeyInput, setBookKeyInput] = useState('');
  const [aliasInput, setAliasInput] = useState(foxAccess.travelerAlias || '');
  const [selectedSeal, setSelectedSeal] = useState<FoxTicketSeal | null>(foxAccess.ticketSeal);
  const [selectedRecipe, setSelectedRecipe] = useState<string>('');
  const [tazasAnswer, setTazasAnswer] = useState<FoxTazasAnswerId | ''>('');
  const [stationInput, setStationInput] = useState(foxAccess.stationName || '');
  const [gateError, setGateError] = useState<string | null>(null);
  const [showPrologueWarmup, setShowPrologueWarmup] = useState(false);
  const [showFullBookAttach, setShowFullBookAttach] = useState(false);
  const [attachedBookTitle, setAttachedBookTitle] = useState(foxAccess.fullBook?.bookTitle || '');
  const [attachedTeamName, setAttachedTeamName] = useState(foxAccess.fullBook?.teamName || '');
  const [attachedTeamMembers, setAttachedTeamMembers] = useState(
    (foxAccess.fullBook?.teamMembers || []).join(', '),
  );
  const [attachedBookText, setAttachedBookText] = useState(foxAccess.fullBook?.bookFullText || '');
  const [attachedExtraData, setAttachedExtraData] = useState<Record<string, unknown> | undefined>(
    foxAccess.fullBook?.extraData,
  );
  const [attachedFileNote, setAttachedFileNote] = useState<string | null>(null);

  const buildAttachedBundle = (): FoxBookBundle | null => {
    const title = attachedBookTitle.trim();
    const teamName = attachedTeamName.trim();
    const members = attachedTeamMembers
      .split(/[,;\n]/)
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 20);
    const fullText = attachedBookText.trim();
    if (!title && !teamName && members.length === 0 && !fullText && !attachedExtraData) {
      return foxAccess.fullBook || null;
    }
    return {
      schemaVersion: 't42-fox-handoff-v2',
      handoffId: foxAccess.handoffId || undefined,
      sourceServer: 'manual-intro',
      receivedAt: new Date().toISOString(),
      bookTitle: title || undefined,
      bookFullText: fullText || undefined,
      teamName: teamName || undefined,
      teamMembers: members.length > 0 ? members : undefined,
      extraData: attachedExtraData,
    };
  };

  const handleAttachIntroBookFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(text) as Record<string, unknown>;
          const extracted = extractFoxBookBundle(parsed);
          if (extracted) {
            setAttachedBookTitle(extracted.bookTitle || file.name.replace(/\.json$/i, ''));
            if (extracted.teamName) setAttachedTeamName(extracted.teamName);
            if (extracted.teamMembers?.length) setAttachedTeamMembers(extracted.teamMembers.join(', '));
            setAttachedBookText(extracted.bookFullText || text.slice(0, 200_000));
            if (extracted.extraData) setAttachedExtraData(extracted.extraData);
            if (typeof parsed.clave === 'string' && !bookKeyInput.trim()) {
              setBookKeyInput(parsed.clave);
            }
            setAttachedFileNote(`Paquete JSON cargado (${file.name}).`);
            return;
          }
        } catch {
          // Fall back to raw text
        }
      }
      setAttachedBookTitle((prev) => prev || file.name.replace(/\.(md|txt|json)$/i, ''));
      setAttachedBookText(text.slice(0, 250_000));
      setAttachedFileNote(`Libro cargado (${file.name} · ${text.length.toLocaleString('es-ES')} chars).`);
    } catch {
      setAttachedFileNote('No se pudo leer el archivo del libro.');
    }
  };

  const handleUseDemoKey = () => {
    const check = validateFoxBookKey(FOX_DEMO_KEY);
    if (!check.ok) return;
    setBookKeyInput(FOX_DEMO_KEY);
    setGateError(null);
    onVerifyFoxAccess({
      method: 'clave_demo',
      bookKeyGrouped: check.grouped,
      bookPagesCount: check.pagesCount,
      ticketSeal: 'mano',
      stationName: 'Estación Demo · 4.3',
      travelerAlias: aliasInput.trim().slice(0, 36) || 'Viajero Demo',
      fullBook: buildAttachedBundle(),
    });
  };

  const handleSubmitBookKey = (e: FormEvent) => {
    e.preventDefault();
    const check = validateFoxBookKey(bookKeyInput);
    if (!check.ok) {
      setGateError(check.error || 'Clave no válida.');
      onRecordPhase1Hesitation({ gateFailures: 1 }, 'Clave de libro rechazada en la puerta Fox');
      return;
    }
    const demoUsed = isDemoFoxKey(bookKeyInput);
    setGateError(null);
    onVerifyFoxAccess({
      method: demoUsed ? 'clave_demo' : 'clave_libro',
      bookKeyGrouped: check.grouped,
      bookPagesCount: check.pagesCount,
      ticketSeal: demoUsed ? 'mano' : null,
      stationName: demoUsed ? 'Estación Demo · 4.3' : '',
      travelerAlias: aliasInput.trim().slice(0, 36) || (demoUsed ? 'Viajero Demo' : ''),
      fullBook: buildAttachedBundle(),
    });
  };

  const handleSubmitTicket = (e: FormEvent) => {
    e.preventDefault();
    const check = validateFoxGardenTicket({
      seal: selectedSeal,
      recipeId: selectedRecipe,
      tazasAnswer,
      stationName: stationInput,
      alias: aliasInput,
    });
    if (!check.ok) {
      setGateError(check.error || 'Revisa los datos del billete y del expediente del 4.3.');
      onRecordPhase1Hesitation({ gateFailures: 1 }, 'Billete o acta del 4.3 incompleto en Fase 1');
      return;
    }
    setGateError(null);
    onVerifyFoxAccess({
      method: 'billete_jardin',
      bookKeyGrouped: null,
      bookPagesCount: 0,
      ticketSeal: selectedSeal,
      stationName: stationInput.trim().slice(0, 48),
      travelerAlias: aliasInput.trim().slice(0, 36),
    });
  };

  const methodLabel =
    foxAccess.method === 'clave_demo'
      ? 'Clave de demostración (Tomo I · acceso rápido)'
      : foxAccess.method === 'clave_libro'
        ? 'Clave portable del libro / iPXE'
        : foxAccess.method === 'billete_jardin'
          ? 'Billete de La Marmota y Acta del 4.3'
          : foxAccess.method === 'handoff_url' || foxAccess.method === 'handoff_postmessage'
            ? 'Traspaso automático desde fox.t42.pro'
            : foxAccess.method === 'sesion_importada'
              ? 'Cuaderno restaurado'
              : 'Tomo I acreditado';

  return (
    <div className="min-h-screen bg-[#141914] text-[#f3eddc]">
      {/* Minimal Header Strip (suppressed when embedded inside fox.t42.pro/jugar.html) */}
      {!foxAccess.embeddedInFox ? (
        <header className="border-b border-[#454d40] bg-[#141914]">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="text-lg leading-none text-[#e1be7a]" aria-hidden="true">
                ◎
              </span>
              <span className="font-editorial text-lg font-semibold tracking-tight text-[#f3eddc]">
                La saga del Laberinto
              </span>
              <span className="font-terminal text-xs text-[#e1be7a]">v2.9.0 · Protocolo v2</span>
              <span className="hidden font-terminal text-xs text-[#c6c8b6] lg:inline">
                · Mariane (Qwen · Historias + RAG) · Puck (GPT-OSS · Ángel) · Miniyo.v2 (Gemma · Laberinto)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 font-terminal text-xs text-[#c6c8b6] tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#e1be7a]" aria-hidden="true" />
                <span>Ronda ~40h:</span>
                <span className="font-semibold text-[#e1be7a]">
                  {formatRoundClock(round42.elapsedMinutes)} / 42:00
                </span>
              </div>

              {canContinueSaved && (
                <button
                  type="button"
                  onClick={onContinueSaved}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#454d40] bg-[#1c231b] px-3.5 py-1.5 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Continuar en miniyo.v2
                </button>
              )}
            </div>
          </div>
        </header>
      ) : (
        <div className="border-b border-[#454d40] bg-[#182017]">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-xs">
            <span className="font-terminal text-[#c6c8b6]">
              labyrinth.t42.pro <strong className="text-[#e1be7a]">v2.9.0</strong> · Protocolo v2 →{' '}
              <strong className="text-[#f3eddc]">miniyo.v2</strong> · Ronda{' '}
              <span className="text-[#e1be7a]">{formatRoundClock(round42.elapsedMinutes)}/42:00</span>
            </span>
            <div className="flex items-center gap-3">
              {canContinueSaved && (
                <button
                  type="button"
                  onClick={onContinueSaved}
                  className="inline-flex items-center gap-1 font-terminal text-xs text-[#e1be7a] hover:underline"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Continuar
                </button>
              )}
              <a
                href="https://labyrinth.t42.pro/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#c6c8b6] hover:text-[#e1be7a]"
              >
                Abrir en pestaña nueva
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1320px] px-5 py-8 space-y-8">
        {/* Three-Volume Arc Strip */}
        <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            {
              num: 'Tomo I · Origen',
              title: 'fox.t42.pro (La caza del zorro)',
              desc: 'Libro del jardín, tablero del 4.3, billete de La Marmota y clave portable.',
              active: !foxAccess.verified,
              done: foxAccess.verified,
            },
            {
              num: 'Tomo II · Protocolo v2 · Tríada Excalibur (≤8K tok)',
              title: 'Mariane (Qwen · Historias) · Puck (GPT-OSS) · Miniyo.v2 (Gemma)',
              desc: 'Qwen actúa como Motor de Historias con RAG completo para Mariane y la Pasarela, Puck guarda el margen y las pruebas como el Ángel, y Gemma muta el Laberinto /subroot de Miniyo.v2.',
              active: foxAccess.verified && livingBook.rewriteCount > 0,
              done: state.parteAusencia.verified || state.guardias.exitedSubroot,
            },
            {
              num: 'Tomo III · Resto de las ~40 h · Salir del Alpine',
              title: 'Entrar y salir con Puck y Mariane hasta escapar de Alpine',
              desc: 'Salir de /subroot os deja en Alpine: entrad y salid en ciclos hasta llegar a cari y cerrar los Tres Tomos con vuestro Perfil.',
              active: state.phase3.unlocked,
              done: state.phase3.verifiedMateo || state.mode === 'VICTORY',
            },
          ].map((tome) => (
            <div
              key={tome.num}
              className={`rounded-xl border p-4 space-y-1.5 ${
                tome.done
                  ? 'border-[#a7dca4]/45 bg-[#192419]'
                  : tome.active
                    ? 'border-[#e1be7a]/55 bg-[#1c231b]'
                    : 'border-[#3a4236] bg-[#182017]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                <span className={tome.done ? 'text-[#a7dca4]' : 'text-[#e1be7a]'}>{tome.num}</span>
                {tome.done && <CheckCircle2 className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />}
              </div>
              <p className="font-editorial text-base font-semibold text-[#f3eddc]">{tome.title}</p>
              <p className="text-xs leading-relaxed text-[#c6c8b6]">{tome.desc}</p>
            </div>
          ))}
        </section>

        {/* 4 Specific Training Profiles & 4 Base Stories */}
        <section
          aria-labelledby="training-profiles-title"
          className="rounded-xl border border-[#454d40] bg-[#182017] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#343c30] pb-3.5">
            <div className="space-y-1 max-w-3xl">
              <p className="font-terminal text-xs text-[#e1be7a]">
                Entrenamiento específico · 4 perfiles · 4 historias base + 3 motores que reinventan texto e imagen
              </p>
              <h2
                id="training-profiles-title"
                className="font-editorial text-xl sm:text-2xl font-semibold text-[#f3eddc]"
              >
                Elige tu perfil de partida y su historia base
              </h2>
              <p className="text-xs leading-relaxed text-[#c6c8b6]">
                Partimos de 4 historias base (Data, Systems, Monitor y Penetration). Durante la partida, los 3 motores
                reflejan tus dudas y vacilaciones reales de Fase 1 y reinventan la escena y sus ilustraciones.
              </p>
            </div>
            <div className="font-terminal text-[11px] text-[#c6c8b6]">
              <span>Espejo Fase 1: </span>
              <strong className="text-[#a7dca4]">
                {hesitationSummary.totalSignals > 0
                  ? `${hesitationSummary.totalSignals} vacilación(es) registradas`
                  : 'Pulso inicial sereno'}
              </strong>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRAINING_PROFILE_LIST.map((profile) => {
              const selected = state.trainingProfile === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onSelectTrainingProfile(profile.id)}
                  className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors ${
                    selected
                      ? 'border-[#e1be7a] bg-[#21291f]'
                      : 'border-[#3a4236] bg-[#141914] hover:border-[#e1be7a]/60'
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden border-b border-[#343c30] bg-[#0f1410]">
                    <img
                      src={TRAINING_BASE_STORY_IMAGES[profile.id]}
                      alt={`${profile.shortLabel} — ${profile.baseStoryTitle}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#141914] via-transparent to-transparent" />
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
                      <span
                        className="font-terminal text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: profile.accentHex }}
                      >
                        {profile.shortLabel}
                      </span>
                      {selected && (
                        <span className="inline-flex items-center gap-1 font-terminal text-[10px] font-semibold text-[#a7dca4]">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Activa
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3.5 space-y-2">
                    <div className="space-y-1">
                      <p className="font-editorial text-base font-semibold leading-snug text-[#f3eddc]">
                        {profile.baseStoryTitle}
                      </p>
                      <p className="text-[11px] leading-relaxed text-[#c6c8b6]">{profile.baseStoryTagline}</p>
                    </div>
                    <p className="border-t border-[#2d352a] pt-2 font-terminal text-[10px] leading-relaxed text-[#9fa392]">
                      {profile.specificTrainingAim}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Mandatory Prerequisite Gate: fox.t42.pro -> SSH Gateway into miniyo.v2 */}
        <section
          id="fox-gate"
          aria-labelledby="fox-gate-title"
          className={`rounded-xl border p-6 space-y-5 ${
            foxAccess.verified
              ? 'border-[#a7dca4]/50 bg-[#192419]'
              : 'border-[#e1be7a]/45 bg-[#1c231b]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#454d40] pb-4">
            <div className="max-w-3xl space-y-1.5">
              <p className="font-terminal text-xs text-[#e1be7a]">
                {foxAccess.verified
                  ? 'Tomo I acreditado · Puerta SSH 2222 abierta hacia miniyo.v2 (/subroot)'
                  : 'Pasarela SSH hacia miniyo.v2 · Acredita tu Tomo I de fox.t42.pro (o usa la clave demo)'}
              </p>
              <h1
                id="fox-gate-title"
                className="font-editorial text-2xl font-semibold leading-tight text-[#f3eddc] sm:text-3xl"
              >
                {foxAccess.verified
                  ? 'Mariane aguarda al otro lado de la pasarela SSH'
                  : 'Cruza desde fox.t42.pro para guiar a Mariane en miniyo.v2'}
              </h1>
              <p className="text-sm leading-relaxed text-[#c6c8b6]">
                {foxAccess.verified
                  ? 'Entra a /subroot: Mariane (Qwen :17002 · Motor de Historias + RAG completo), Puck el Ángel (GPT-OSS :17005 · Pruebas) y Miniyo.v2 (Gemma :17001 · Laberinto) recrean la pasarela, las salas y las pruebas sobre tu clave de fox.t42.pro.'
                  : 'Protocolo v2 (Jefa de Protocolo · Fox Malapinta Guild): Qwen (:17002, Motor de Historias con RAG completo), Puck (GPT-OSS :17005, el Ángel) y Miniyo.v2 (Gemma :17001, Laberinto /subroot) reescriben el caso en cada jugada dentro del límite de 8.000 tokens.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 font-terminal text-xs font-semibold ${
                  foxAccess.verified ? 'text-[#a7dca4]' : 'text-[#e1be7a]'
                }`}
              >
                {foxAccess.verified ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    SSH 2222 desbloqueado
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Requiere clave Tomo I o demo
                  </>
                )}
              </span>
            </div>
          </div>

          {handoffNotice && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#e1be7a]/45 bg-[#231f14] px-4 py-3 text-xs leading-relaxed text-[#f3eddc]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#e1be7a]" aria-hidden="true" />
              <p>{handoffNotice}</p>
            </div>
          )}

          {foxAccess.verified ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 rounded-lg border border-[#3a4a37] bg-[#141914] p-4 space-y-2">
                <p className="font-terminal text-[11px] text-[#a7dca4]">{methodLabel}</p>
                <p className="text-sm font-semibold text-[#f3eddc]">
                  {formatFoxPassportSummary(foxAccess)}
                  {foxAccess.travelerAlias ? ` · Ex libris: ${foxAccess.travelerAlias}` : ''}
                </p>
                <p className="font-terminal text-xs text-[#c6c8b6]">
                  Destino SSH: <code className="text-[#f3eddc]">ssh -p 2222 angelito@labyrinth.t42.pro</code> →{' '}
                  <code className="text-[#a7dca4]">miniyo.v2:/subroot</code> ({livingBook.rewriteCount} reescrituras)
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-wrap items-center justify-start lg:justify-end gap-3">
                <button
                  type="button"
                  onClick={() => onEnterFromPrologue('libro')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2.5 text-sm font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
                >
                  <Terminal className="h-4 w-4" aria-hidden="true" />
                  Guiar a Mariane en miniyo.v2
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onEnterFromPrologue('ipxe')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#454d40] bg-[#1c231b] px-4 py-2.5 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
                >
                  Pasarela SSH / iPXE
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              {/* Left 5 cols: Demo Key Quick Access + Links to fox.t42.pro */}
              <div className="lg:col-span-5 space-y-4">
                {/* Clave de demostración destacada */}
                <div className="rounded-lg border border-[#a7dca4]/45 bg-[#182419] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-terminal text-[11px] font-semibold text-[#a7dca4]">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Acceso rápido · Clave de demo
                    </span>
                    <code className="font-terminal text-xs font-semibold text-[#f3eddc]">{FOX_DEMO_KEY}</code>
                  </div>
                  <p className="text-xs leading-relaxed text-[#d7e6d5]">
                    ¿Quieres guiar ahora mismo a Mariane por <code className="text-[#f3eddc]">miniyo.v2</code> y ver cómo se reescribe el libro vivo? Usa la clave demo oficial del Tomo I:
                  </p>
                  <button
                    type="button"
                    onClick={handleUseDemoKey}
                    className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#a7dca4] px-4 py-2 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#bce8b9] whitespace-nowrap"
                  >
                    <Terminal className="h-4 w-4" aria-hidden="true" />
                    Entrar con clave demo ({FOX_DEMO_KEY}) → miniyo.v2
                  </button>
                </div>

                {/* Links to complete Tomo I on fox.t42.pro (v0.7.0) */}
                <div className="rounded-lg border border-[#454d40] bg-[#161c15] p-4 space-y-3">
                  <p className="font-terminal text-[11px] text-[#e1be7a]">
                    Fase I en 1wise/fox.t42.pro (v0.7.0 · claves F7, G y clásicas)
                  </p>
                  <div className="flex flex-col gap-2">
                    <a
                      href={FOX_URLS.libro}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center justify-between gap-2 rounded-lg border border-[#454d40] bg-[#1c231b] px-3.5 py-2 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        fox.t42.pro · La caza del zorro 0.7.0 (clave F7)
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                    <a
                      href={FOX_URLS.cuervo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center justify-between gap-2 rounded-lg border border-[#454d40] bg-[#1c231b] px-3.5 py-2 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#a7d3f6] hover:text-[#a7d3f6]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        La hora del cuervo · Gemma y Puck (clave G)
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                    <a
                      href={FOX_URLS.caza}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center justify-between gap-2 rounded-lg border border-[#454d40] bg-[#1c231b] px-3.5 py-2 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#a7dca4] hover:text-[#a7dca4]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        fox.t42.pro · El tablero compartido del 4.3
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                    <a
                      href={FOX_URLS.gemmaIpxe}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[34px] items-center justify-between gap-2 rounded-lg border border-[#3a4236] bg-[#141914] px-3.5 py-1.5 font-terminal text-[11px] text-[#c6c8b6] transition-colors hover:border-[#e1be7a] hover:text-[#f3eddc]"
                    >
                      <span>iPXE · gemma.ipxe / zorro.ipxe</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  </div>

                  {foxAccess.embeddedInFox && (
                    <p className="border-t border-[#3a4236] pt-2 text-[11px] leading-relaxed text-[#c6c8b6]">
                      Incrustado en <code className="text-[#f3eddc]">fox.t42.pro/jugar.html</code>: los enlaces abren pestaña nueva para no perder esta sesión.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#c6c8b6]">
                  <span>¿Traes un cuaderno exportado?</span>
                  <button
                    type="button"
                    onClick={onOpenImportGuide}
                    className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#e1be7a] hover:underline whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Importar cuaderno (.json)
                  </button>
                </div>
              </div>

              {/* Right 7 cols: Real verification form (Book key OR Garden ticket + Acta 4.3) */}
              <div className="lg:col-span-7 rounded-lg border border-[#454d40] bg-[#161c15] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-terminal text-[11px] text-[#e1be7a]">
                    Acreditar tu propia salida de fox.t42.pro
                  </p>
                  <div className="inline-flex items-center rounded-lg border border-[#454d40] bg-[#141914] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (foxTab !== 'clave') {
                          onRecordPhase1Hesitation({ tabSwitches: 1 });
                        }
                        setFoxTab('clave');
                        setGateError(null);
                      }}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        foxTab === 'clave' ? 'bg-[#e1be7a] text-[#141914]' : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                      }`}
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      Clave del libro / demo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (foxTab !== 'billete') {
                          onRecordPhase1Hesitation({ tabSwitches: 1 });
                        }
                        setFoxTab('billete');
                        setGateError(null);
                      }}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        foxTab === 'billete' ? 'bg-[#e1be7a] text-[#141914]' : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                      }`}
                    >
                      <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                      Billete y Acta del 4.3
                    </button>
                  </div>
                </div>

                {gateError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-[#D96B52]/45 bg-[#D96B52]/10 p-3 text-xs leading-relaxed text-[#F1C5B9]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
                    <p>{gateError}</p>
                  </div>
                )}

                {foxTab === 'clave' ? (
                  <form onSubmit={handleSubmitBookKey} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="fox-book-key" className="block text-xs font-medium text-[#f3eddc]">
                        Clave portable de Fox 0.7.0 (<code className="text-[#e1be7a]">F7-...</code>), La hora del cuervo (<code className="text-[#a7d3f6]">{FOX_CUERVO_DEMO_KEY}</code>) o El domingo robado (<code className="text-[#a7dca4]">{FOX_DEMO_KEY}</code>)
                      </label>
                      <input
                        id="fox-book-key"
                        type="text"
                        value={bookKeyInput}
                        onChange={(e) => setBookKeyInput(e.target.value)}
                        placeholder={`Ej. F7-4A2B1C3D-12431234 · ${FOX_CUERVO_DEMO_KEY} · ${FOX_DEMO_KEY}`}
                        autoComplete="off"
                        spellCheck={false}
                        className="w-full rounded-lg border border-[#454d40] bg-[#0f1410] px-3.5 py-2.5 font-terminal text-sm text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                      />
                      <p className="text-[11px] leading-relaxed text-[#c6c8b6]">
                        Acepta las tres ediciones de <code className="text-[#f3eddc]">1wise/fox.t42.pro</code> y abre la pasarela SSH hacia <code className="text-[#f3eddc]">miniyo.v2:/subroot</code>.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="fox-alias-key" className="block text-xs font-medium text-[#c6c8b6]">
                        Ex libris / firma para tus Tres Tomos (opcional)
                      </label>
                      <input
                        id="fox-alias-key"
                        type="text"
                        value={aliasInput}
                        onChange={(e) => setAliasInput(e.target.value)}
                        placeholder="Tu nombre o alias de viajero"
                        maxLength={36}
                        className="w-full rounded-lg border border-[#454d40] bg-[#0f1410] px-3.5 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                      />
                    </div>

                    {/* Optional Full Book + Team attachment (t42-fox-handoff-v2) */}
                    <div className="rounded-lg border border-[#3a4236] bg-[#121812] p-3 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setShowFullBookAttach((v) => !v)}
                        className="flex w-full items-center justify-between gap-2 text-left text-xs font-medium text-[#e1be7a]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          Adjuntar libro completo y equipo (t42-fox-handoff-v2 · opcional)
                        </span>
                        {showFullBookAttach ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      {showFullBookAttach && (
                        <div className="space-y-2.5 border-t border-[#2c342a] pt-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-[#c6c8b6]">
                              Si solo llegó la clave, puedes cargar aquí el libro entero (.json / .md / .txt) y tu equipo.
                            </span>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#454d40] bg-[#182017] px-2.5 py-1 font-terminal text-[11px] text-[#f3eddc] hover:border-[#e1be7a]">
                              <Upload className="h-3 w-3 text-[#e1be7a]" aria-hidden="true" />
                              Cargar libro
                              <input
                                type="file"
                                accept=".json,.md,.txt,text/plain,application/json"
                                className="sr-only"
                                onChange={(e) => {
                                  void handleAttachIntroBookFile(e.target.files?.[0] || null);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                          {attachedFileNote && (
                            <p className="font-terminal text-[11px] text-[#a7dca4]">{attachedFileNote}</p>
                          )}
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={attachedTeamName}
                              onChange={(e) => setAttachedTeamName(e.target.value)}
                              placeholder="Nombre del equipo (opcional)"
                              className="w-full rounded-lg border border-[#3a4236] bg-[#0f1410] px-3 py-1.5 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                            />
                            <input
                              type="text"
                              value={attachedTeamMembers}
                              onChange={(e) => setAttachedTeamMembers(e.target.value)}
                              placeholder="Integrantes (Ana, Luis...)"
                              className="w-full rounded-lg border border-[#3a4236] bg-[#0f1410] px-3 py-1.5 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                            />
                          </div>
                          <textarea
                            rows={3}
                            value={attachedBookText}
                            onChange={(e) => setAttachedBookText(e.target.value)}
                            placeholder="Texto íntegro del libro (o súbelo con «Cargar libro»)"
                            className="w-full rounded-lg border border-[#3a4236] bg-[#0f1410] px-3 py-1.5 font-terminal text-[11px] text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
                      >
                        <Terminal className="h-4 w-4" aria-hidden="true" />
                        Validar clave y abrir miniyo.v2
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookKeyInput(FOX_DEMO_KEY)}
                        className="font-terminal text-xs text-[#a7dca4] hover:underline whitespace-nowrap shrink-0"
                      >
                        Rellenar clave demo
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleSubmitTicket} className="space-y-4">
                    <div className="space-y-2">
                      <span className="block text-xs font-medium text-[#f3eddc]">
                        1. Sello del billete de La Marmota (Serie 43)
                      </span>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {FOX_TICKET_SEALS.map((seal) => {
                          const active = selectedSeal === seal.id;
                          return (
                            <button
                              key={seal.id}
                              type="button"
                              onClick={() => setSelectedSeal(seal.id)}
                              className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                                active
                                  ? 'border-[#e1be7a] bg-[#252116] text-[#e1be7a]'
                                  : 'border-[#454d40] bg-[#0f1410] text-[#c6c8b6] hover:border-[#e1be7a]/60'
                              }`}
                            >
                              <p className="font-terminal text-xs font-semibold">{seal.label}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs font-medium text-[#f3eddc]">
                        2. Receta que superó la Ficha T-02 en el expediente del 4.3
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(['AUX-R1', 'AUX-R2', 'AUX-R3'] as const).map((recipe) => {
                          const active = selectedRecipe === recipe;
                          return (
                            <button
                              key={recipe}
                              type="button"
                              onClick={() => setSelectedRecipe(recipe)}
                              className={`min-h-[38px] rounded-lg border px-3 py-1.5 font-terminal text-xs font-semibold transition-colors ${
                                active
                                  ? 'border-[#e1be7a] bg-[#252116] text-[#e1be7a]'
                                  : 'border-[#454d40] bg-[#0f1410] text-[#c6c8b6] hover:border-[#e1be7a]/60'
                              }`}
                            >
                              {recipe}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs font-medium text-[#f3eddc]">
                        3. ¿Qué anota el Libro de guardia en «La taza del ausente»?
                      </span>
                      <div className="space-y-1.5">
                        {FOX_TAZAS_OPTIONS.map((opt) => {
                          const active = tazasAnswer === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setTazasAnswer(opt.id)}
                              className={`block w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                                active
                                  ? 'border-[#e1be7a] bg-[#252116] text-[#e1be7a]'
                                  : 'border-[#454d40] bg-[#0f1410] text-[#c6c8b6] hover:border-[#e1be7a]/60'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor="fox-station" className="block text-[11px] text-[#c6c8b6]">
                          Destino escrito en el billete (opcional)
                        </label>
                        <input
                          id="fox-station"
                          type="text"
                          value={stationInput}
                          onChange={(e) => setStationInput(e.target.value)}
                          placeholder="Ej. Estación del 4.3"
                          maxLength={48}
                          className="w-full rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="fox-alias-ticket" className="block text-[11px] text-[#c6c8b6]">
                          Ex libris / firma (opcional)
                        </label>
                        <input
                          id="fox-alias-ticket"
                          type="text"
                          value={aliasInput}
                          onChange={(e) => setAliasInput(e.target.value)}
                          placeholder="Opcional"
                          maxLength={36}
                          className="w-full rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
                    >
                      <Terminal className="h-4 w-4" aria-hidden="true" />
                      Acreditar billete y entrar en miniyo.v2
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Optional Collapsible Method Warm-up: «La hora del cuarto» */}
        <section className="rounded-xl border border-[#454d40] bg-[#182017]">
          <button
            type="button"
            onClick={() => setShowPrologueWarmup((v) => !v)}
            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#1c231b]"
          >
            <div className="space-y-0.5">
              <p className="font-terminal text-[11px] text-[#c6c8b6]">
                Práctica opcional sin spoilers · {PROLOGUE_NOTICE.boardTitle}
              </p>
              <p className="text-sm font-medium text-[#f3eddc]">
                Tablón de la escalera: entrena cómo contar fuentes independientes antes de entrar ({inspectedCount}/4 vecinos revisados)
              </p>
            </div>
            <span className="inline-flex items-center gap-1 font-terminal text-xs text-[#e1be7a] shrink-0">
              {showPrologueWarmup ? (
                <>
                  Ocultar
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                </>
              ) : (
                <>
                  Abrir práctica
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </>
              )}
            </span>
          </button>

          {showPrologueWarmup && (
            <div className="border-t border-[#222A31] p-5">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
                <div className="lg:col-span-8 space-y-5">
                  <article className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222A31] pb-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
                        <h3 className="font-editorial text-lg font-semibold text-[#E8E6E1]">
                          {PROLOGUE_NOTICE.heading}
                        </h3>
                      </div>
                      <span className="font-terminal text-xs text-[#939DA7]">
                        {PROLOGUE_NOTICE.postedBy} · {PROLOGUE_NOTICE.monthLabel}
                      </span>
                    </div>
                    <div className="space-y-2.5 text-sm leading-relaxed text-[#D4D8DC]">
                      {PROLOGUE_NOTICE.body.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222A31] pt-3">
                      <p className="text-xs text-[#939DA7]">{PROLOGUE_NOTICE.postscript}</p>
                      {!prologue.noticeRead ? (
                        <button
                          type="button"
                          onClick={onMarkNoticeRead}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#1B2127] px-3 py-1 text-xs font-medium text-[#E5A93C] hover:bg-[#222932] whitespace-nowrap shrink-0"
                        >
                          Marcar aviso leído
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#52B788]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Aviso anotado
                        </span>
                      )}
                    </div>
                  </article>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {PROLOGUE_TESTIMONIES.map((item) => {
                      const inspected = prologue.inspectedTestimonies.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onInspectTestimony(item.id)}
                          className={`rounded-xl border p-4 text-left transition-colors ${
                            inspected
                              ? 'border-[#52B788]/50 bg-[#141D1A]'
                              : 'border-[#262E35] bg-[#151A1E] hover:border-[#E5A93C]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="text-sm font-semibold text-[#E8E6E1]">{item.name}</span>
                              <span className="ml-2 text-xs text-[#939DA7]">{item.role}</span>
                            </div>
                            <span className="font-terminal text-xs text-[#E5A93C]">{item.claimedTime}</span>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-[#D4D8DC]">{item.quote}</p>
                          {inspected ? (
                            <div className="mt-2.5 border-t border-[#222E29] pt-2 space-y-1">
                              <p className="font-terminal text-[11px] text-[#52B788]">Origen: {item.sourceOrigin}</p>
                              <p className="text-xs leading-relaxed text-[#B8C0C8]">{item.methodNote}</p>
                            </div>
                          ) : (
                            <p className="mt-2.5 font-terminal text-[11px] text-[#939DA7]">
                              Pulsa para revisar de dónde saca esta hora
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <aside className="lg:col-span-4 space-y-4">
                  <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4 space-y-3">
                    <span className="font-terminal text-xs text-[#E5A93C]">Decisión 1 · Fuentes</span>
                    <p className="text-xs font-semibold text-[#E8E6E1]">
                      ¿Cuántas fuentes independientes sostienen las 07:39?
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {([1, 2, 3] as const).map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => onAnswerIndependentSources(num)}
                          className={`min-h-[38px] rounded-lg border px-2 py-1.5 font-terminal text-xs font-semibold ${
                            prologue.independentSourceAnswer === num
                              ? prologue.independentSourceSolved && num === 1
                                ? 'border-[#52B788] bg-[#14241C] text-[#52B788]'
                                : 'border-[#E5A93C] bg-[#211C12] text-[#E5A93C]'
                              : 'border-[#262E35] bg-[#111519] text-[#C8CFD6]'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                    {prologue.independentSourceFeedback && (
                      <p className={`text-xs leading-relaxed ${prologue.independentSourceSolved ? 'text-[#52B788]' : 'text-[#E5A93C]'}`}>
                        {prologue.independentSourceFeedback}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4 space-y-3">
                    <span className="font-terminal text-xs text-[#E5A93C]">Decisión 2 · Orden demostrable</span>
                    <p className="text-xs font-semibold text-[#E8E6E1]">
                      ¿El altavoz que oyó Luz se desconectó antes o después de la foto de Guillermo (07:42)?
                    </p>
                    <div className="space-y-1.5">
                      {(
                        [
                          { id: 'antes', label: 'Antes de la foto (07:39)' },
                          { id: 'despues', label: 'Después de la foto' },
                          { id: 'no_se_sabe', label: 'Todavía no se sabe' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onAnswerTimeline(opt.id)}
                          className={`block w-full rounded-lg border px-3 py-2 text-left text-xs ${
                            prologue.timelineChoice === opt.id
                              ? prologue.timelineSolved && opt.id === 'no_se_sabe'
                                ? 'border-[#52B788] bg-[#14241C] text-[#52B788]'
                                : 'border-[#E5A93C] bg-[#211C12] text-[#E5A93C]'
                              : 'border-[#262E35] bg-[#111519] text-[#C8CFD6]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {prologue.timelineFeedback && (
                      <p className={`text-xs leading-relaxed ${prologue.timelineSolved ? 'text-[#52B788]' : 'text-[#E5A93C]'}`}>
                        {prologue.timelineFeedback}
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8E6E1]">
                        <HelpCircle className="h-3.5 w-3.5 text-[#5FA8D3]" aria-hidden="true" />
                        Ayuda constante (Puck)
                      </span>
                      <button
                        type="button"
                        onClick={onTogglePuckSilent}
                        className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#939DA7] hover:text-[#E5A93C]"
                      >
                        {prologue.puckSilent ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-[#E5A93C]" />}
                        {prologue.puckSilent ? 'Silencio' : 'Activa'}
                      </button>
                    </div>
                    {!prologue.puckSilent && (
                      <div className="space-y-2">
                        <p className="text-xs leading-relaxed text-[#D4D8DC]">
                          «{PROLOGUE_PUCK_HINTS[Math.min(prologue.puckHintsShown, PROLOGUE_PUCK_HINTS.length - 1)]}»
                        </p>
                        <button
                          type="button"
                          onClick={onRequestPuckHint}
                          className="font-terminal text-[11px] text-[#E5A93C] hover:underline"
                        >
                          Otra pregunta guía
                        </button>
                      </div>
                    )}
                  </div>

                  {hasSavedSession && (
                    <button
                      type="button"
                      onClick={onResetGame}
                      className="inline-flex items-center gap-1 font-terminal text-xs text-[#939DA7] hover:text-[#D96B52]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Reiniciar saga
                    </button>
                  )}
                </aside>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
