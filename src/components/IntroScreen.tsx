import { useState, type DragEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  FileJson,
  FileText,
  HelpCircle,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Terminal,
  Ticket,
  Upload,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FOX_CUERVO_DEMO_KEY,
  FOX_DEMO_KEY,
  FOX_TAZAS_OPTIONS,
  FOX_TICKET_SEALS,
  FOX_URLS,
  createDemoFoxBookBundle,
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
  FoxBookChapter,
  FoxTicketSeal,
  GameState,
  Phase1HesitationState,
  TrainingProfileId,
} from '../types/game';
import type { ActiveSquadSelection } from '../types/teams';
import { SysadminSquadPanel } from './SysadminSquadPanel';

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
  onOpenEiGo1?: (mode: 'solo_all_branches' | 'multiplayer_tab') => void;
  onOpenMamaOffice?: () => void;
  onOpenEquipos?: () => void;
  activeSquad?: ActiveSquadSelection | null;
  onAttachSquad?: (squad: ActiveSquadSelection) => void;
  onLaunchSquadRoom?: (squad: ActiveSquadSelection) => void;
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
  onOpenEiGo1,
  onOpenMamaOffice,
  onOpenEquipos,
  activeSquad = null,
  onAttachSquad,
  onLaunchSquadRoom,
  onContinueSaved,
  onResetGame,
}: IntroScreenProps) {
  const { prologue, round42, foxAccess, livingBook } = state;
  const inspectedCount = prologue.inspectedTestimonies.length;
  const canContinueSaved = hasSavedSession && foxAccess.verified;
  const hesitationSummary = summarizePhase1Hesitations(state.phase1Hesitations);

  // Step 1: Confirmación de nombre de usuario y nombre de equipo (si aplica)
  const [aliasInput, setAliasInput] = useState(foxAccess.travelerAlias || '');
  const [usernameConfirmed, setUsernameConfirmed] = useState(Boolean(foxAccess.travelerAlias?.trim()));
  const [attachedTeamName, setAttachedTeamName] = useState(foxAccess.fullBook?.teamName || '');
  const [attachedTeamMembers, setAttachedTeamMembers] = useState(
    (foxAccess.fullBook?.teamMembers || []).join(', '),
  );
  const [showTeamMembersInput, setShowTeamMembersInput] = useState(
    Boolean(foxAccess.fullBook?.teamMembers?.length),
  );

  // Step 2: Clave de acceso u opción Demo (o Billete del 4.3)
  const [accessMode, setAccessMode] = useState<'clave' | 'demo' | 'billete'>(
    foxAccess.method === 'clave_demo' ? 'demo' : foxAccess.method === 'billete_jardin' ? 'billete' : 'clave',
  );
  const [bookKeyInput, setBookKeyInput] = useState(foxAccess.bookKeyGrouped || '');
  const [demoKeyChoice, setDemoKeyChoice] = useState<string>(FOX_DEMO_KEY);
  const [selectedSeal, setSelectedSeal] = useState<FoxTicketSeal | null>(foxAccess.ticketSeal);
  const [selectedRecipe, setSelectedRecipe] = useState<string>('');
  const [tazasAnswer, setTazasAnswer] = useState<FoxTazasAnswerId | ''>('');
  const [stationInput, setStationInput] = useState(foxAccess.stationName || '');

  // Step 3: Importación del libro u opción Demo
  const [bookMode, setBookMode] = useState<'importar' | 'demo'>(
    foxAccess.fullBook?.sourceServer === 'demo-local' ? 'demo' : 'importar',
  );
  const [attachedBookTitle, setAttachedBookTitle] = useState(foxAccess.fullBook?.bookTitle || '');
  const [attachedBookEdition, setAttachedBookEdition] = useState(foxAccess.fullBook?.bookEdition || '');
  const [attachedBookText, setAttachedBookText] = useState(foxAccess.fullBook?.bookFullText || '');
  const [attachedBookChapters, setAttachedBookChapters] = useState<FoxBookChapter[]>(
    foxAccess.fullBook?.bookChapters || [],
  );
  const [attachedBookChoices, setAttachedBookChoices] = useState<string[]>(
    foxAccess.fullBook?.bookChoices || [],
  );
  const [attachedExtraData, setAttachedExtraData] = useState<Record<string, unknown> | undefined>(
    foxAccess.fullBook?.extraData,
  );
  const [attachedFileName, setAttachedFileName] = useState<string | null>(
    foxAccess.fullBook?.bookFullText ? foxAccess.fullBook.bookTitle || 'Libro precargado' : null,
  );
  const [attachedFileNote, setAttachedFileNote] = useState<string | null>(null);
  const [showManualTextPaste, setShowManualTextPaste] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [gateError, setGateError] = useState<string | null>(null);
  const [showPrologueWarmup, setShowPrologueWarmup] = useState(false);

  const trimmedAlias = aliasInput.trim().slice(0, 36);
  const step1Ready = trimmedAlias.length >= 2 && usernameConfirmed;

  const keyValidation =
    accessMode === 'demo'
      ? validateFoxBookKey(demoKeyChoice)
      : accessMode === 'clave'
        ? validateFoxBookKey(bookKeyInput)
        : null;
  const ticketValidation =
    accessMode === 'billete'
      ? validateFoxGardenTicket({
          seal: selectedSeal,
          recipeId: selectedRecipe,
          tazasAnswer,
          stationName: stationInput,
          alias: trimmedAlias,
        })
      : null;
  const step2Ready =
    accessMode === 'demo'
      ? true
      : accessMode === 'clave'
        ? Boolean(keyValidation?.ok)
        : Boolean(ticketValidation?.ok);

  const hasImportedBook = attachedBookText.trim().length >= 24 || attachedBookChapters.length > 0;
  const step3Ready = bookMode === 'demo' || hasImportedBook;

  const buildSelectedBookBundle = (resolvedAlias: string): FoxBookBundle | null => {
    const teamName = attachedTeamName.trim();
    const members = attachedTeamMembers
      .split(/[,;\n]/)
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 20);

    if (bookMode === 'demo') {
      const demoBundle = createDemoFoxBookBundle(resolvedAlias);
      return {
        ...demoBundle,
        teamName: teamName || demoBundle.teamName,
        teamMembers: members.length > 0 ? members : demoBundle.teamMembers,
      };
    }

    const title = attachedBookTitle.trim();
    const fullText = attachedBookText.trim();
    if (!title && !fullText && attachedBookChapters.length === 0) {
      return null;
    }
    return {
      schemaVersion: 't42-fox-handoff-v2',
      handoffId: foxAccess.handoffId || undefined,
      sourceServer: 'local-file-import',
      receivedAt: new Date().toISOString(),
      bookTitle: title || 'Libro importado de fox.t42.pro',
      bookEdition: attachedBookEdition || undefined,
      bookFullText: fullText || undefined,
      bookChapters: attachedBookChapters.length > 0 ? attachedBookChapters : undefined,
      bookChoices: attachedBookChoices.length > 0 ? attachedBookChoices : undefined,
      teamName: teamName || undefined,
      teamMembers: members.length > 0 ? members : undefined,
      extraData: attachedExtraData,
    };
  };

  const handleAttachIntroBookFile = async (file: File | null) => {
    if (!file) return;
    setGateError(null);
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(text) as Record<string, unknown>;
          const extracted = extractFoxBookBundle(parsed);
          if (extracted) {
            setBookMode('importar');
            setAttachedBookTitle(extracted.bookTitle || file.name.replace(/\.json$/i, ''));
            setAttachedBookEdition(extracted.bookEdition || '');
            if (extracted.teamName) {
              setAttachedTeamName(extracted.teamName);
            }
            if (extracted.teamMembers?.length) {
              setAttachedTeamMembers(extracted.teamMembers.join(', '));
              setShowTeamMembersInput(true);
            }
            setAttachedBookText(extracted.bookFullText || text.slice(0, 200_000));
            setAttachedBookChapters(extracted.bookChapters || []);
            setAttachedBookChoices(extracted.bookChoices || []);
            if (extracted.extraData) setAttachedExtraData(extracted.extraData);

            // Auto-fill access key and username if present in the downloaded JSON
            const jsonKey =
              typeof parsed.clave === 'string'
                ? parsed.clave
                : typeof parsed.bookKey === 'string'
                  ? parsed.bookKey
                  : '';
            if (jsonKey.trim() && !bookKeyInput.trim()) {
              setBookKeyInput(jsonKey.trim());
              setAccessMode('clave');
            }
            const jsonAlias =
              typeof parsed.alias === 'string'
                ? parsed.alias
                : typeof parsed.usuario === 'string'
                  ? parsed.usuario
                  : typeof parsed.nombre_usuario === 'string'
                    ? parsed.nombre_usuario
                    : typeof parsed.username === 'string'
                      ? parsed.username
                      : '';
            if (jsonAlias.trim() && !aliasInput.trim()) {
              setAliasInput(jsonAlias.trim().slice(0, 36));
              setUsernameConfirmed(false);
            }

            setAttachedFileName(file.name);
            setAttachedFileNote(
              `Paquete JSON verificado en local (${file.name} · ${(extracted.bookFullText?.length || 0).toLocaleString('es-ES')} chars${extracted.bookChapters?.length ? ` · ${extracted.bookChapters.length} capítulos` : ''}).`,
            );
            return;
          }
        } catch {
          // Fall back to plain text below
        }
      }
      const cleanText = text.trim().slice(0, 250_000);
      if (cleanText.length < 24) {
        setGateError('El archivo seleccionado está vacío o es demasiado corto (mínimo 24 caracteres).');
        return;
      }
      setBookMode('importar');
      setAttachedBookTitle((prev) => prev || file.name.replace(/\.(md|txt|json)$/i, ''));
      setAttachedBookText(cleanText);
      setAttachedBookChapters([]);
      setAttachedBookChoices([]);
      setAttachedFileName(file.name);
      setAttachedFileNote(
        `Libro cargado en tu navegador (${file.name} · ${cleanText.length.toLocaleString('es-ES')} caracteres).`,
      );
    } catch {
      setGateError('No se pudo leer el archivo del libro. Comprueba que sea .json, .md o .txt.');
    }
  };

  const handleFileDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0] || null;
    if (file) void handleAttachIntroBookFile(file);
  };

  const handleFullDemoEntry = () => {
    const check = validateFoxBookKey(demoKeyChoice);
    if (!check.ok) return;
    const resolvedAlias = trimmedAlias || 'Viajero Demo';
    const baseDemoBook = createDemoFoxBookBundle(resolvedAlias);
    const customTeam = attachedTeamName.trim();
    const customMembers = attachedTeamMembers
      .split(/[,;\n]/)
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 20);
    setAliasInput(resolvedAlias);
    setUsernameConfirmed(true);
    setAccessMode('demo');
    setBookMode('demo');
    setGateError(null);
    onVerifyFoxAccess({
      method: 'clave_demo',
      bookKeyGrouped: check.grouped,
      bookPagesCount: check.pagesCount,
      ticketSeal: 'mano',
      stationName: 'Estación Demo · 4.3',
      travelerAlias: resolvedAlias,
      fullBook: {
        ...baseDemoBook,
        teamName: customTeam || baseDemoBook.teamName,
        teamMembers: customMembers.length > 0 ? customMembers : baseDemoBook.teamMembers,
      },
    });
  };

  const handleSubmitEntry = (e: FormEvent) => {
    e.preventDefault();

    // 1) Confirmación de nombre de usuario
    if (trimmedAlias.length < 2) {
      setGateError('Paso 1 pendiente: escribe tu nombre de usuario (al menos 2 caracteres) antes de entrar.');
      return;
    }
    if (!usernameConfirmed) {
      setGateError('Paso 1 pendiente: pulsa «Confirmar nombre» para sellar tu nombre de usuario en la partida.');
      return;
    }

    // 2) Clave de acceso u opción Demo (o Billete 4.3)
    let method: FoxManualVerificationPayload['method'] = 'clave_libro';
    let bookKeyGrouped: string | null = null;
    let bookPagesCount = 0;
    let ticketSeal: FoxTicketSeal | null = null;
    let stationName = '';

    if (accessMode === 'demo') {
      const check = validateFoxBookKey(demoKeyChoice);
      if (!check.ok) {
        setGateError('No se pudo validar la clave de demostración.');
        return;
      }
      method = 'clave_demo';
      bookKeyGrouped = check.grouped;
      bookPagesCount = check.pagesCount;
      ticketSeal = 'mano';
      stationName = 'Estación Demo · 4.3';
    } else if (accessMode === 'clave') {
      const check = validateFoxBookKey(bookKeyInput);
      if (!check.ok) {
        setGateError(`Paso 2 pendiente: ${check.error || 'Introduce una clave de acceso válida o selecciona la opción Demo.'}`);
        onRecordPhase1Hesitation({ gateFailures: 1 }, 'Clave de acceso rechazada en la pantalla de ingreso');
        return;
      }
      const demoUsed = isDemoFoxKey(bookKeyInput);
      method = demoUsed ? 'clave_demo' : 'clave_libro';
      bookKeyGrouped = check.grouped;
      bookPagesCount = check.pagesCount;
      ticketSeal = demoUsed ? 'mano' : null;
      stationName = demoUsed ? 'Estación Demo · 4.3' : '';
    } else {
      const check = validateFoxGardenTicket({
        seal: selectedSeal,
        recipeId: selectedRecipe,
        tazasAnswer,
        stationName: stationInput,
        alias: trimmedAlias,
      });
      if (!check.ok) {
        setGateError(`Paso 2 pendiente: ${check.error || 'Completa los datos del billete y del acta del 4.3.'}`);
        onRecordPhase1Hesitation({ gateFailures: 1 }, 'Billete o acta del 4.3 incompleto en pantalla de ingreso');
        return;
      }
      method = 'billete_jardin';
      ticketSeal = selectedSeal;
      stationName = stationInput.trim().slice(0, 48);
    }

    // 3) Importación del libro u opción Demo
    const selectedBundle = buildSelectedBookBundle(trimmedAlias);
    if (!selectedBundle) {
      setGateError(
        'Paso 3 pendiente: importa tu libro descargado de fox.t42.pro (.json, .md o .txt) o elige «Libro Demo».',
      );
      return;
    }

    setGateError(null);
    onVerifyFoxAccess({
      method,
      bookKeyGrouped,
      bookPagesCount,
      ticketSeal,
      stationName,
      travelerAlias: trimmedAlias,
      fullBook: selectedBundle,
    });
  };

  const methodLabel =
    foxAccess.method === 'clave_demo'
      ? 'Acceso Demo (Tomo I)'
      : foxAccess.method === 'clave_libro'
        ? 'Clave portable del libro / iPXE'
        : foxAccess.method === 'billete_jardin'
          ? 'Billete de La Marmota y Acta del 4.3'
          : foxAccess.method === 'handoff_url' || foxAccess.method === 'handoff_postmessage'
            ? 'Traspaso desde fox.t42.pro'
            : foxAccess.method === 'sesion_importada'
              ? 'Cuaderno restaurado'
              : 'Tomo I acreditado';

  return (
    <div className="min-h-screen bg-[#141914] text-[#f3eddc]">
      {/* Clean Top Bar Contract (suppressed when embedded inside fox.t42.pro/jugar.html) */}
      {!foxAccess.embeddedInFox ? (
        <header className="border-b border-[#3a4236] bg-[#141914]">
          <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-6 py-4">
            <span className="font-editorial text-lg font-semibold tracking-tight text-[#f3eddc] whitespace-nowrap shrink-0">
              La saga del Laberinto
            </span>

            <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-[#c6c8b6]">
              <a href="#fox-gate" className="hover:text-[#f3eddc] transition-colors whitespace-nowrap shrink-0">
                Ingreso
              </a>
              {onOpenMamaOffice && (
                <button
                  type="button"
                  onClick={onOpenMamaOffice}
                  className="inline-flex items-center gap-1.5 text-[#e1be7a] hover:text-[#f3eddc] transition-colors whitespace-nowrap shrink-0"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Mama Office
                </button>
              )}
              {onOpenEquipos ? (
                <button
                  type="button"
                  onClick={onOpenEquipos}
                  className="inline-flex items-center gap-1.5 text-[#a7dca4] hover:text-[#f3eddc] transition-colors whitespace-nowrap shrink-0"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {activeSquad ? `Equipo · ${activeSquad.teamName}` : 'Gestión de Equipos'}
                </button>
              ) : (
                <a
                  href="#equipos-reclutamiento"
                  className="hover:text-[#f3eddc] transition-colors whitespace-nowrap shrink-0"
                >
                  Equipos
                </a>
              )}
              <a href="#training-profiles" className="hover:text-[#f3eddc] transition-colors whitespace-nowrap shrink-0">
                Perfiles
              </a>
              <a
                href={FOX_URLS.libro}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#f3eddc] transition-colors whitespace-nowrap shrink-0"
              >
                fox.t42.pro
              </a>
              <span className="font-terminal text-xs text-[#e1be7a] tabular-nums whitespace-nowrap shrink-0">
                Ronda {formatRoundClock(round42.elapsedMinutes)} / 42:00
              </span>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {canContinueSaved ? (
                <button
                  type="button"
                  onClick={onContinueSaved}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Continuar partida
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenImportGuide}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#454d40] bg-[#1c231b] px-4 py-2 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Importar cuaderno
                </button>
              )}
            </div>
          </div>
        </header>
      ) : (
        <div className="border-b border-[#3a4236] bg-[#182017]">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-xs">
            <span className="font-terminal text-[#c6c8b6] tabular-nums">
              labyrinth.t42.pro · Ronda {formatRoundClock(round42.elapsedMinutes)} / 42:00
            </span>
            <div className="flex items-center gap-4">
              {canContinueSaved && (
                <button
                  type="button"
                  onClick={onContinueSaved}
                  className="inline-flex items-center gap-1 font-terminal text-xs text-[#e1be7a] hover:underline whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Continuar
                </button>
              )}
              <a
                href="https://labyrinth.t42.pro/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#c6c8b6] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
              >
                Abrir en pestaña nueva
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1320px] px-5 sm:px-6 py-8 space-y-10">
        {/* DIRECT ENTRY BANNER: Versión Ei-go-1 (Mesa de Cerco y Desacreditación · 4 Ramas) */}
        {onOpenEiGo1 && (
          <section className="overflow-hidden rounded-2xl border border-[#c9a86a]/45 bg-gradient-to-br from-[#211c16] via-[#1c231b] to-[#151a15] p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div className="max-w-2xl space-y-2">
                <div className="flex flex-wrap items-center gap-2 font-terminal text-xs text-[#e1be7a]">
                  <span className="rounded border border-[#e1be7a]/45 bg-[#e1be7a]/15 px-2 py-0.5 font-semibold">
                    Versión Ei-go-1
                  </span>
                  <span>· Fase 2 Belle Époque · 4 Ramas Invariantes (data · sys · monitor · risk_analysis)</span>
                </div>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#f3eddc]">
                  Mesa de Cerco y Desacreditación de Falsos Hechos
                </h2>
                <p className="text-sm leading-relaxed text-[#c6c8b6]">
                  Sin tablero literal de Go: la escala N×N regula el presupuesto de variables generables y la reacción
                  mimética de Miniyo.v2. Rodea y desacredita alucinaciones con Mariane, recolecta árboles e imágenes
                  para sesiones IA-less y exporta la pasarela portátil offline.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenEiGo1('solo_all_branches')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] transition hover:bg-[#edd096]"
                >
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  <span>Entrar · 1 Usuario (4 Ramas)</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenEiGo1('multiplayer_tab')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#e1be7a]/55 bg-[#141914]/80 px-4 py-2 text-xs font-semibold text-[#f3eddc] transition hover:border-[#e1be7a] hover:text-[#e1be7a]"
                >
                  <Sparkles className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
                  <span>Multijugador por Pestaña</span>
                </button>
                {onOpenMamaOffice && (
                  <button
                    type="button"
                    onClick={onOpenMamaOffice}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#e1be7a]/45 bg-[#241d14] px-4 py-2 text-xs font-semibold text-[#f3eddc] transition hover:border-[#e1be7a] hover:text-[#e1be7a]"
                    title="Abrir Central de Alertas (ANC-AD · CCN-CERT) y Biblioteca Mama Office Tomo I"
                  >
                    <Shield className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
                    <span>Mama Office · Alertas</span>
                  </button>
                )}
                {onOpenEquipos && (
                  <button
                    type="button"
                    onClick={onOpenEquipos}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[#a7dca4]/45 bg-[#162318] px-4 py-2 text-xs font-semibold text-[#d6f5d5] transition hover:border-[#a7dca4] hover:text-[#ffffff]"
                    title="Crear equipo, abrir/pausar reclutamiento o unirte a una escuadra sysadmin"
                  >
                    <Users className="h-4 w-4 text-[#a7dca4]" aria-hidden="true" />
                    <span>{activeSquad ? `Equipo · ${activeSquad.teamName}` : 'Gestión de Equipos'}</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* PRIMARY FOCAL ANCHOR: Pantalla de Ingreso en 3 pasos */}
        <section
          id="fox-gate"
          aria-labelledby="fox-gate-title"
          className={`rounded-xl border p-6 sm:p-7 space-y-6 ${
            foxAccess.verified
              ? 'border-[#a7dca4]/50 bg-[#192419]'
              : 'border-[#454d40] bg-[#182017]'
          }`}
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#343c30] pb-5">
            <div className="max-w-3xl space-y-1.5">
              <p className="font-terminal text-xs text-[#e1be7a]">
                Pantalla de ingreso · Privacidad local · Tres pasos para abrir la pasarela
              </p>
              <h1
                id="fox-gate-title"
                className="font-editorial text-2xl sm:text-3xl font-semibold leading-tight text-[#f3eddc] text-balance"
              >
                {foxAccess.verified
                  ? 'Ingreso acreditado · La pasarela hacia miniyo.v2 está abierta'
                  : 'Confirma tu usuario, tu clave de acceso y tu libro para empezar'}
              </h1>
              <p className="text-sm leading-relaxed text-[#c6c8b6]">
                {foxAccess.verified
                  ? 'Tu usuario, tu clave del Tomo I y tu libro están cargados en local. Al entrar, Mariane (Gemma 3 12B) mantiene el hilo lúcido con sus RAGs mientras Miniyo.v2 (DeepSeek) y Puck (GPT-OSS) juegan con selecciones del Core RAG.'
                  : 'Por privacidad, el libro descargado en fox.t42.pro se importa directamente en tu navegador al comenzar la partida. Si solo quieres probar el recorrido, puedes usar la opción Demo en la clave y en el libro.'}
              </p>
            </div>

            <div className="flex items-center gap-2 font-terminal text-xs shrink-0">
              {foxAccess.verified ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#a7dca4]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Acceso verificado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#e1be7a]">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  3 pasos requeridos
                </span>
              )}
            </div>
          </div>

          {handoffNotice && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#e1be7a]/45 bg-[#231f14] px-4 py-3 text-xs leading-relaxed text-[#f3eddc]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#e1be7a]" aria-hidden="true" />
              <p>{handoffNotice}</p>
            </div>
          )}

          {foxAccess.verified ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 space-y-2 border border-[#3a4a37] rounded-lg bg-[#141914] p-5">
                <div className="flex flex-wrap items-center gap-2 font-terminal text-xs text-[#a7dca4]">
                  <span>{methodLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>Usuario: {foxAccess.travelerAlias || 'Viajero'}</span>
                  {foxAccess.fullBook?.teamName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Equipo: {foxAccess.fullBook.teamName}</span>
                    </>
                  )}
                </div>
                <p className="text-sm font-semibold text-[#f3eddc]">
                  {formatFoxPassportSummary(foxAccess)}
                </p>
                <p className="font-terminal text-xs text-[#c6c8b6]">
                  Libro activo:{' '}
                  <span className="text-[#f3eddc]">
                    {foxAccess.fullBook?.bookTitle || 'Edición del Tomo I'}
                  </span>
                  {foxAccess.fullBook?.bookFullText
                    ? ` (${foxAccess.fullBook.bookFullText.length.toLocaleString('es-ES')} chars)`
                    : ''}
                  {' · '}
                  {livingBook.rewriteCount} reescritura(s)
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-wrap items-center justify-start lg:justify-end gap-3">
                <button
                  type="button"
                  onClick={() => onEnterFromPrologue('ipxe')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#e1be7a] px-5 py-2.5 text-sm font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
                >
                  <Terminal className="h-4 w-4" aria-hidden="true" />
                  Abrir pasarela SSH / iPXE
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onEnterFromPrologue('libro')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#454d40] bg-[#1c231b] px-4 py-2.5 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
                >
                  Ir directo al Laberinto
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitEntry} className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              {/* Left 8 cols: The 3 Required Entry Steps */}
              <div className="lg:col-span-8 space-y-6">
                {gateError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-[#D96B52]/55 bg-[#291916] p-3.5 text-xs leading-relaxed text-[#F5CFC5]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
                    <p>{gateError}</p>
                  </div>
                )}

                {/* STEP 01: Confirmación de nombre de usuario y equipo (si aplica) */}
                <div className="space-y-3.5 border-b border-[#343c30] pb-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                      01. Nombre de usuario y equipo (si aplica)
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1.5 font-terminal text-xs ${
                        step1Ready ? 'text-[#a7dca4]' : 'text-[#c6c8b6]'
                      }`}
                    >
                      {step1Ready ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Confirmado: {trimmedAlias}
                          {attachedTeamName.trim() ? ` · Equipo: ${attachedTeamName.trim()}` : ''}
                        </>
                      ) : (
                        <>
                          <UserCheck className="h-3.5 w-3.5 text-[#e1be7a]" aria-hidden="true" />
                          Pendiente de confirmar
                        </>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-5 space-y-1">
                      <label htmlFor="entry-username" className="block text-xs font-medium text-[#f3eddc]">
                        Nombre de usuario *
                      </label>
                      <input
                        id="entry-username"
                        type="text"
                        value={aliasInput}
                        onChange={(e) => {
                          setAliasInput(e.target.value);
                          setUsernameConfirmed(false);
                          setGateError(null);
                        }}
                        placeholder="Tu nombre o alias (ej. Ana, Viajero42)"
                        maxLength={36}
                        autoComplete="username"
                        className="w-full min-h-[44px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3.5 py-2 text-sm text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-4 space-y-1">
                      <label htmlFor="entry-team-name" className="block text-xs font-medium text-[#c6c8b6]">
                        Nombre de equipo (si aplica)
                      </label>
                      <input
                        id="entry-team-name"
                        type="text"
                        value={attachedTeamName}
                        onChange={(e) => setAttachedTeamName(e.target.value)}
                        placeholder="Ej. Escuadra Norte (opcional)"
                        maxLength={64}
                        className="w-full min-h-[44px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3.5 py-2 text-sm text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (trimmedAlias.length < 2) {
                            setGateError('Escribe un nombre de usuario de al menos 2 caracteres para confirmarlo.');
                            return;
                          }
                          setUsernameConfirmed(true);
                          setGateError(null);
                        }}
                        className={`inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          step1Ready
                            ? 'border border-[#a7dca4]/55 bg-[#19281a] text-[#a7dca4]'
                            : 'border border-[#e1be7a] bg-[#242116] text-[#e1be7a] hover:bg-[#e1be7a] hover:text-[#141914]'
                        }`}
                      >
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                        {step1Ready ? 'Confirmado' : 'Confirmar'}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9fa392]">
                    <span>Tu usuario y equipo (si juegas en grupo) firman el cuaderno y personalizan el guion.</span>
                    <button
                      type="button"
                      onClick={() => setShowTeamMembersInput((v) => !v)}
                      className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#e1be7a] hover:underline whitespace-nowrap shrink-0"
                    >
                      {showTeamMembersInput ? 'Ocultar integrantes' : 'Añadir integrantes del equipo'}
                      {showTeamMembersInput ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {showTeamMembersInput && (
                    <div className="pt-0.5">
                      <label htmlFor="entry-team-members" className="sr-only">
                        Integrantes del equipo
                      </label>
                      <input
                        id="entry-team-members"
                        type="text"
                        value={attachedTeamMembers}
                        onChange={(e) => setAttachedTeamMembers(e.target.value)}
                        placeholder="Integrantes del equipo separados por coma (ej. Ana, Luis, Marta)"
                        className="w-full min-h-[40px] rounded-lg border border-[#3a4236] bg-[#0f1410] px-3.5 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* STEP 02: Clave de acceso u opción Demo */}
                <div className="space-y-3.5 border-b border-[#343c30] pb-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                      02. Clave de acceso u opción Demo
                    </h2>
                    <div className="inline-flex items-center gap-1 rounded-lg border border-[#3a4236] bg-[#121712] p-1">
                      {(
                        [
                          { id: 'clave', label: 'Clave de acceso', icon: KeyRound },
                          { id: 'demo', label: 'Opción Demo', icon: Sparkles },
                          { id: 'billete', label: 'Billete 4.3', icon: Ticket },
                        ] as const
                      ).map((tab) => {
                        const Icon = tab.icon;
                        const active = accessMode === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              if (accessMode !== tab.id) {
                                onRecordPhase1Hesitation({ tabSwitches: 1 });
                              }
                              setAccessMode(tab.id);
                              setGateError(null);
                            }}
                            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-[#e1be7a] text-[#141914]'
                                : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {accessMode === 'clave' && (
                    <div className="space-y-2">
                      <label htmlFor="fox-book-key" className="block text-xs text-[#c6c8b6]">
                        Introduce tu clave de <code className="text-[#f3eddc]">fox.t42.pro</code> (formato{' '}
                        <code className="text-[#e1be7a]">F7-...</code>,{' '}
                        <code className="text-[#a7d3f6]">{FOX_CUERVO_DEMO_KEY}</code> o bloques de dígitos 1–4)
                      </label>
                      <input
                        id="fox-book-key"
                        type="text"
                        value={bookKeyInput}
                        onChange={(e) => {
                          setBookKeyInput(e.target.value);
                          setGateError(null);
                        }}
                        placeholder={`Ej. F7-4A2B1C3D-12431234 · ${FOX_CUERVO_DEMO_KEY} · ${FOX_DEMO_KEY}`}
                        autoComplete="off"
                        spellCheck={false}
                        className="w-full min-h-[44px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3.5 py-2.5 font-terminal text-sm text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        {keyValidation?.ok ? (
                          <span className="inline-flex items-center gap-1.5 font-terminal text-[#a7dca4]">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Clave válida: {keyValidation.grouped} ({keyValidation.pagesCount} pasos)
                          </span>
                        ) : (
                          <span className="text-[#9fa392]">
                            Si importas un archivo .json en el paso 03 que incluya clave, se rellena sola.
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {accessMode === 'demo' && (
                    <div className="rounded-lg border border-[#a7dca4]/35 bg-[#152016] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-terminal text-xs font-semibold text-[#a7dca4]">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Clave Demo activada
                        </span>
                        <span className="font-terminal text-xs text-[#c6c8b6]">Sin registro previo en fox.t42.pro</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {[
                          { key: FOX_DEMO_KEY, label: 'Demo clásica · El domingo robado' },
                          { key: FOX_CUERVO_DEMO_KEY, label: 'Demo Cuervo · Gemma y Puck' },
                        ].map((opt) => {
                          const selected = demoKeyChoice === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setDemoKeyChoice(opt.key)}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                                selected
                                  ? 'border-[#a7dca4] bg-[#1c2d1e] text-[#f3eddc]'
                                  : 'border-[#3a4236] bg-[#101610] text-[#c6c8b6] hover:border-[#a7dca4]/60'
                              }`}
                            >
                              <span className="text-xs font-medium">{opt.label}</span>
                              <code className="font-terminal text-xs text-[#a7dca4] shrink-0">{opt.key}</code>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {accessMode === 'billete' && (
                    <div className="space-y-3.5 rounded-lg border border-[#3a4236] bg-[#141914] p-4">
                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-[#f3eddc]">
                          Sello del billete de La Marmota (Serie 43)
                        </span>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {FOX_TICKET_SEALS.map((seal) => {
                            const active = selectedSeal === seal.id;
                            return (
                              <button
                                key={seal.id}
                                type="button"
                                onClick={() => setSelectedSeal(seal.id)}
                                className={`min-h-[40px] rounded-lg border px-3 py-2 text-left font-terminal text-xs transition-colors ${
                                  active
                                    ? 'border-[#e1be7a] bg-[#252116] text-[#e1be7a]'
                                    : 'border-[#3a4236] bg-[#0f1410] text-[#c6c8b6] hover:border-[#e1be7a]/60'
                                }`}
                              >
                                {seal.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-[#f3eddc]">
                          Receta que superó la Ficha T-02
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
                                    : 'border-[#3a4236] bg-[#0f1410] text-[#c6c8b6] hover:border-[#e1be7a]/60'
                                }`}
                              >
                                {recipe}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-[#f3eddc]">
                          Anotación en «La taza del ausente»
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
                                    : 'border-[#3a4236] bg-[#0f1410] text-[#c6c8b6] hover:border-[#e1be7a]/60'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={stationInput}
                        onChange={(e) => setStationInput(e.target.value)}
                        placeholder="Estación del billete (opcional · ej. Estación del 4.3)"
                        maxLength={48}
                        className="w-full min-h-[40px] rounded-lg border border-[#3a4236] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* STEP 03: Importación del libro u opción Demo */}
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                      03. Importación del libro u opción Demo
                    </h2>
                    <div className="inline-flex items-center gap-1 rounded-lg border border-[#3a4236] bg-[#121712] p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setBookMode('importar');
                          setGateError(null);
                        }}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          bookMode === 'importar'
                            ? 'bg-[#e1be7a] text-[#141914]'
                            : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                        }`}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        Importar libro
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBookMode('demo');
                          setGateError(null);
                        }}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          bookMode === 'demo'
                            ? 'bg-[#e1be7a] text-[#141914]'
                            : 'text-[#c6c8b6] hover:text-[#f3eddc]'
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        Libro Demo
                      </button>
                    </div>
                  </div>

                  {bookMode === 'importar' ? (
                    <div className="space-y-3">
                      <label
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingFile(true);
                        }}
                        onDragLeave={() => setIsDraggingFile(false)}
                        onDrop={handleFileDrop}
                        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-5 text-center transition-colors ${
                          isDraggingFile
                            ? 'border-[#e1be7a] bg-[#222417]'
                            : hasImportedBook
                              ? 'border-[#a7dca4]/55 bg-[#152016]'
                              : 'border-[#454d40] bg-[#121712] hover:border-[#e1be7a]/70'
                        }`}
                      >
                        <input
                          type="file"
                          accept=".json,.md,.txt,text/plain,application/json"
                          className="sr-only"
                          onChange={(e) => {
                            void handleAttachIntroBookFile(e.target.files?.[0] || null);
                            e.target.value = '';
                          }}
                        />
                        {hasImportedBook ? (
                          <>
                            <CheckCircle2 className="h-5 w-5 text-[#a7dca4]" aria-hidden="true" />
                            <p className="text-sm font-medium text-[#f3eddc]">
                              {attachedBookTitle || attachedFileName || 'Libro importado'}
                            </p>
                            <p className="font-terminal text-xs text-[#a7dca4] tabular-nums">
                              {attachedBookText.length.toLocaleString('es-ES')} caracteres
                              {attachedBookChapters.length > 0 ? ` · ${attachedBookChapters.length} capítulos` : ''}
                              {attachedTeamName ? ` · Equipo: ${attachedTeamName}` : ''}
                            </p>
                            <span className="font-terminal text-[11px] text-[#c6c8b6] underline">
                              Pulsa o arrastra otro archivo para sustituirlo
                            </span>
                          </>
                        ) : (
                          <>
                            <FileJson className="h-5 w-5 text-[#e1be7a]" aria-hidden="true" />
                            <p className="text-sm font-medium text-[#f3eddc]">
                              Selecciona o arrastra tu libro descargado de fox.t42.pro
                            </p>
                            <p className="text-xs text-[#9fa392]">
                              Formatos admitidos: .json (paquete completo con clave y equipo), .md o .txt
                            </p>
                          </>
                        )}
                      </label>

                      {attachedFileNote && (
                        <p className="font-terminal text-xs text-[#a7dca4]">{attachedFileNote}</p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9fa392]">
                        <span className="inline-flex items-center gap-1.5">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />
                          El archivo se procesa en tu navegador; no se sube a servidores externos.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowManualTextPaste((v) => !v)}
                          className="font-terminal text-[11px] text-[#e1be7a] hover:underline whitespace-nowrap shrink-0"
                        >
                          {showManualTextPaste ? 'Ocultar pegado manual' : 'O pegar texto manualmente'}
                        </button>
                      </div>

                      {showManualTextPaste && (
                        <div className="space-y-2 pt-1">
                          <input
                            type="text"
                            value={attachedBookTitle}
                            onChange={(e) => setAttachedBookTitle(e.target.value)}
                            placeholder="Título del libro (opcional)"
                            className="w-full min-h-[38px] rounded-lg border border-[#3a4236] bg-[#0f1410] px-3 py-1.5 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                          />
                          <textarea
                            rows={4}
                            value={attachedBookText}
                            onChange={(e) => setAttachedBookText(e.target.value)}
                            placeholder="Pega aquí el contenido del libro exportado de fox.t42.pro..."
                            className="w-full rounded-lg border border-[#3a4236] bg-[#0f1410] px-3 py-2 font-terminal text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-[#a7dca4]/35 bg-[#152016] p-4 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-terminal text-xs font-semibold text-[#a7dca4]">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Libro Demo seleccionado · La caza del zorro (Edición 4.3)
                        </span>
                        <span className="font-terminal text-xs text-[#c6c8b6]">3 capítulos · listo para forjar</span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#d7e6d5]">
                        Incluye los tres capítulos base del Tomo I (La persiana del 4.3, El billete de La Marmota y La
                        taza del ausente) para que Mariane y los motores locales generen tu guion sin necesidad de
                        descargar archivo previo.
                      </p>
                    </div>
                  )}
                </div>

                {/* Unified Submit Bar + Live 3-Step Checklist */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#343c30] pt-5">
                  <div className="flex flex-wrap items-center gap-3 font-terminal text-xs">
                    <span className={step1Ready ? 'text-[#a7dca4]' : 'text-[#9fa392]'}>
                      {step1Ready ? '✓' : '○'} 01. Usuario
                    </span>
                    <span className="text-[#454d40]" aria-hidden="true">
                      ·
                    </span>
                    <span className={step2Ready ? 'text-[#a7dca4]' : 'text-[#9fa392]'}>
                      {step2Ready ? '✓' : '○'} 02. Clave
                    </span>
                    <span className="text-[#454d40]" aria-hidden="true">
                      ·
                    </span>
                    <span className={step3Ready ? 'text-[#a7dca4]' : 'text-[#9fa392]'}>
                      {step3Ready ? '✓' : '○'} 03. Libro
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#e1be7a] px-5 py-2.5 text-sm font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
                    >
                      <Terminal className="h-4 w-4" aria-hidden="true" />
                      Confirmar ingreso y empezar
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Right 4 cols: Fast Demo Shortcut + Where to get the book on fox.t42.pro */}
              <aside className="lg:col-span-4 space-y-5 lg:border-l lg:border-[#343c30] lg:pl-6">
                <div className="space-y-2.5">
                  <p className="font-terminal text-xs text-[#a7dca4]">Acceso directo de prueba</p>
                  <p className="text-xs leading-relaxed text-[#c6c8b6]">
                    ¿Quieres probar el laberinto ahora mismo con usuario, clave demo y libro demo preconfigurados?
                  </p>
                  <button
                    type="button"
                    onClick={handleFullDemoEntry}
                    className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#a7dca4]/55 bg-[#18261a] px-4 py-2 text-xs font-semibold text-[#a7dca4] transition-colors hover:bg-[#a7dca4] hover:text-[#141914] whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Entrar con Demo completa
                  </button>
                </div>

                <div className="space-y-2.5 border-t border-[#343c30] pt-5">
                  <p className="font-terminal text-xs text-[#e1be7a]">
                    ¿Aún no tienes tu libro descargado?
                  </p>
                  <p className="text-xs leading-relaxed text-[#c6c8b6]">
                    Completa el Tomo I en <code className="text-[#f3eddc]">fox.t42.pro</code>, descarga tu paquete{' '}
                    <code className="text-[#f3eddc]">.json</code> en local y vuelve aquí para importarlo.
                  </p>
                  <div className="flex flex-col gap-2 pt-1">
                    <a
                      href={FOX_URLS.libro}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center justify-between gap-2 rounded-lg border border-[#3a4236] bg-[#141914] px-3.5 py-2 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a]"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        La caza del zorro · fox.t42.pro
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                    <a
                      href={FOX_URLS.cuervo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center justify-between gap-2 rounded-lg border border-[#3a4236] bg-[#141914] px-3.5 py-2 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#a7d3f6] hover:text-[#a7d3f6]"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        La hora del cuervo (clave G)
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                    <a
                      href={FOX_URLS.caza}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center justify-between gap-2 rounded-lg border border-[#3a4236] bg-[#141914] px-3.5 py-2 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#a7dca4] hover:text-[#a7dca4]"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Tablero compartido del 4.3
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="border-t border-[#343c30] pt-4 flex items-center justify-between gap-2 text-xs text-[#9fa392]">
                  <span>¿Retomas una partida guardada?</span>
                  <button
                    type="button"
                    onClick={onOpenImportGuide}
                    className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#e1be7a] hover:underline whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Importar cuaderno
                  </button>
                </div>
              </aside>
            </form>
          )}
        </section>

        {/* Bridge between Fox Pasarela & Labyrinth: Teams Open to Recruiting */}
        <SysadminSquadPanel
          originSource={foxAccess.verified ? 'fox_pasarela' : 'labyrinth_gate'}
          defaultAlias={trimmedAlias || foxAccess.travelerAlias || ''}
          defaultTeamName={attachedTeamName || foxAccess.fullBook?.teamName || ''}
          activeSquad={activeSquad}
          onAttachSquad={(squad) => {
            if (squad.alias) {
              setAliasInput(squad.alias);
              setUsernameConfirmed(true);
            }
            if (squad.teamName) {
              setAttachedTeamName(squad.teamName);
            }
            if (squad.members.length > 0) {
              setAttachedTeamMembers(squad.members.map((m) => m.alias).join(', '));
              setShowTeamMembersInput(true);
            }
            onAttachSquad?.(squad);
          }}
          onLaunchSquadRoom={onLaunchSquadRoom}
        />

        {/* 4 Specific Training Profiles & 4 Base Stories */}
        <section
          id="training-profiles"
          aria-labelledby="training-profiles-title"
          className="rounded-xl border border-[#3a4236] bg-[#182017] p-6 space-y-5"
        >
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#343c30] pb-4">
            <div className="space-y-1 max-w-3xl">
              <p className="font-terminal text-xs text-[#e1be7a]">
                Entrenamiento específico · 4 perfiles · 4 historias base
              </p>
              <h2
                id="training-profiles-title"
                className="font-editorial text-xl sm:text-2xl font-semibold text-[#f3eddc]"
              >
                Elige tu perfil de partida y su historia base
              </h2>
              <p className="text-xs leading-relaxed text-[#c6c8b6]">
                Mariane (Gemma 3 12B) sostiene el hilo lúcido con sus RAGs completos mientras Miniyo.v2 (DeepSeek) y Puck (GPT-OSS)
                reciben selecciones del Core RAG (Biblioteca Alawise) para jugar con el contraste narrativo.
              </p>
            </div>
            <div className="font-terminal text-xs text-[#c6c8b6]">
              <span>Espejo Fase 1: </span>
              <strong className="text-[#a7dca4]">
                {hesitationSummary.totalSignals > 0
                  ? `${hesitationSummary.totalSignals} vacilación(es)`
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
                  <div className="flex flex-1 flex-col justify-between p-4 space-y-2">
                    <div className="space-y-1">
                      <p className="font-editorial text-base font-semibold leading-snug text-[#f3eddc]">
                        {profile.baseStoryTitle}
                      </p>
                      <p className="text-xs leading-relaxed text-[#c6c8b6]">{profile.baseStoryTagline}</p>
                    </div>
                    <p className="border-t border-[#2d352a] pt-2 font-terminal text-[11px] leading-relaxed text-[#9fa392]">
                      {profile.specificTrainingAim}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Three-Volume Arc Overview */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              num: 'Tomo I · Origen',
              title: 'fox.t42.pro · Libro descargado',
              desc: 'Clave portable, libro exportado en local (.json / .md) y billete de La Marmota.',
              done: foxAccess.verified,
            },
            {
              num: 'Tomo II · Tríada Excalibur',
              title: 'Mariane (Gemma 3 12B) · Miniyo.v2 (DeepSeek R1 7B) · Puck (GPT-OSS)',
              desc: 'Mariane en Gemma guía la crónica lúcida con sus RAGs; Miniyo.v2 (DeepSeek) y Puck reciben selecciones del Core RAG.',
              done: state.parteAusencia.verified || state.guardias.exitedSubroot,
            },
            {
              num: 'Tomo III · Escape de Alpine',
              title: 'Salir de /subroot hasta cari',
              desc: 'Cierra los Tres Tomos en ciclos verificables con tu cuaderno y perfil técnico.',
              done: state.phase3.verifiedMateo || state.mode === 'VICTORY',
            },
          ].map((tome) => (
            <div
              key={tome.num}
              className={`rounded-xl border p-4 space-y-1.5 ${
                tome.done
                  ? 'border-[#a7dca4]/45 bg-[#192419]'
                  : 'border-[#3a4236] bg-[#182017]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-terminal text-xs">
                <span className={tome.done ? 'text-[#a7dca4]' : 'text-[#e1be7a]'}>{tome.num}</span>
                {tome.done && <CheckCircle2 className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />}
              </div>
              <p className="font-editorial text-base font-semibold text-[#f3eddc]">{tome.title}</p>
              <p className="text-xs leading-relaxed text-[#c6c8b6]">{tome.desc}</p>
            </div>
          ))}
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
