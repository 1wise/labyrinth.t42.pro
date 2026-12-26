import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  HardDrive,
  Link2,
  Mail,
  Monitor,
  Play,
  RefreshCw,
  Server,
  Sparkles,
  Terminal,
  Upload,
  Users,
} from 'lucide-react';
import {
  FOX_URLS,
  extractFoxBookBundle,
  formatFoxPassportSummary,
} from '../data/foxCoordination';
import {
  AUX_RECIPE_CANDIDATES,
  PLATFORM_RESOURCE_LINKS,
  generateRealIpxeMenu,
  generateVmBootstrapScript,
} from '../data/ipxeTreasureHunt';
import { assessDeliriumState, distortTextForDelirium } from '../engine/delirium';
import { resolvePasarelaContent } from '../engine/worldContent';
import type { EntryTrack, FoxBookBundle, GameState } from '../types/game';
import type { ActiveSquadSelection } from '../types/teams';
import {
  CamelotWsTerminal,
  type CamelotSshStatusPayload,
} from './CamelotWsTerminal';
import { NoviceIpxeVmEmulator } from './NoviceIpxeVmEmulator';
import { SysadminSquadPanel } from './SysadminSquadPanel';

interface IpxeBootViewProps {
  state: GameState;
  isReinventingScene?: boolean;
  foxError?: string | null;
  onReinventScene?: (context: 'laberinto' | 'alpine', playerNote?: string, generateImage?: boolean) => void;
  onUpdateFoxBookBundle?: (bundle: FoxBookBundle, syncServer?: boolean) => Promise<void> | void;
  onSelectEntryTrack: (track: EntryTrack) => void;
  onInspectPasarelaDoc: (docId: 'B17' | 'R17' | 'P22' | 'FICHA_TALLER') => void;
  onLookAgainPasarela: () => void;
  onValidatePasarela: (recipeId: string, proofIds: string[]) => void;
  onUnlockRecipeFromEmulator: () => void;
  onConnectSshToSubroot: () => void;
  onEnterNoviceWeb: () => void;
  activeSquad?: ActiveSquadSelection | null;
  onAttachSquad?: (squad: ActiveSquadSelection) => void;
  onLaunchSquadRoom?: (squad: ActiveSquadSelection) => void;
}

type PasarelaTab = 'emulador' | 'ws_ssh' | 'pasarela' | 'recetas' | 'script' | 'vm_ssh';
type EditionMode = 'excalibur_sim' | 'camelot_ws' | 'full_baremetal';

const SSH_BOOT_SEQUENCE = [
  'AUX / iPXE 1.21.1+ -- t42 / LSDLaberinto -- La pasarela',
  'DHCP (net0 52:54:00:42:00:1a)... ok (10.42.0.54/24)',
  'Receta validada: AUX-R2 (Alpine Linux 3.20 Virt Netboot · x86_64 · musl/ash)',
  'https://dl-cdn.alpinelinux.org/alpine/v3.20/releases/x86_64/netboot/vmlinuz-virt... ok',
  'https://dl-cdn.alpinelinux.org/alpine/v3.20/releases/x86_64/netboot/initramfs-virt... ok',
  '[    0.82] Alpine Linux 3.20 (virt x86_64 · 512 MB RAM · BusyBox ash)',
  'localhost:~# apk add --no-cache openssh-client',
  'localhost:~# ssh -p 2222 angelito@pasarela.t42.vps',
  'Authenticated · Pasarela SSH abierta -> Montando espejo Alpine de Cronista en /subroot...',
  'Cuaderno sincronizado. Accediendo a la Fase II...',
];

export function IpxeBootView({
  state,
  isReinventingScene = false,
  foxError = null,
  onReinventScene,
  onUpdateFoxBookBundle,
  onSelectEntryTrack,
  onInspectPasarelaDoc,
  onLookAgainPasarela,
  onValidatePasarela,
  onUnlockRecipeFromEmulator,
  onConnectSshToSubroot,
  onEnterNoviceWeb,
  activeSquad = null,
  onAttachSquad,
  onLaunchSquadRoom,
}: IpxeBootViewProps) {
  const isNoviceTrack = state.entryTrack === 'novice';
  const delirium = useMemo(() => assessDeliriumState(state), [state]);
  const pasarelaData = useMemo(
    () => resolvePasarelaContent(state.recreatedWorld, delirium.level),
    [state.recreatedWorld, delirium.level],
  );
  const [editionMode, setEditionMode] = useState<EditionMode>(
    isNoviceTrack ? 'excalibur_sim' : 'full_baremetal',
  );
  const [userChoseEdition, setUserChoseEdition] = useState(false);
  const [camelotSshStatus, setCamelotSshStatus] = useState<CamelotSshStatusPayload | null>(null);
  const [camelotSshLoading, setCamelotSshLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<PasarelaTab>(isNoviceTrack ? 'emulador' : 'vm_ssh');
  const [openedDocId, setOpenedDocId] = useState<'B17' | 'R17' | 'P22' | 'FICHA_TALLER' | null>(null);
  const [chosenRecipeId, setChosenRecipeId] = useState<string>(state.phase1.selectedRecipeId ?? '');
  const [chosenProofs, setChosenProofs] = useState<string[]>(state.phase1.selectedProofIds);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isBootingSsh, setIsBootingSsh] = useState(false);
  const [bootLinesShown, setBootLinesShown] = useState<string[]>([]);
  const [mariaHintLevel, setMariaHintLevel] = useState<number>(0);

  // Paquete t42-fox-handoff-v2 (libro completo + equipo + datos extensibles)
  const existingBundle = state.foxAccess.fullBook;
  const [showBookBundleEditor, setShowBookBundleEditor] = useState(false);
  const [showRecruitingBoard, setShowRecruitingBoard] = useState(false);
  const [bundleTitle, setBundleTitle] = useState(existingBundle?.bookTitle || '');
  const [bundleTeamName, setBundleTeamName] = useState(existingBundle?.teamName || '');
  const [bundleTeamMembersText, setBundleTeamMembersText] = useState(
    (existingBundle?.teamMembers || []).join(', '),
  );
  const [bundleBookText, setBundleBookText] = useState(existingBundle?.bookFullText || '');
  const [bundleExtraNotes, setBundleExtraNotes] = useState(
    existingBundle?.extraData ? JSON.stringify(existingBundle.extraData, null, 2) : '',
  );
  const [bundleSavedNotice, setBundleSavedNotice] = useState<string | null>(null);
  const [isSyncingBundle, setIsSyncingBundle] = useState(false);

  useEffect(() => {
    if (!existingBundle) return;
    setBundleTitle(existingBundle.bookTitle || '');
    setBundleTeamName(existingBundle.teamName || '');
    setBundleTeamMembersText((existingBundle.teamMembers || []).join(', '));
    setBundleBookText(existingBundle.bookFullText || '');
    if (existingBundle.extraData) {
      setBundleExtraNotes(JSON.stringify(existingBundle.extraData, null, 2));
    }
  }, [existingBundle]);

  const handleUploadBookFile = async (file: File | null) => {
    if (!file) return;
    try {
      const rawText = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(rawText) as Record<string, unknown>;
          const extracted = extractFoxBookBundle(parsed);
          if (extracted) {
            setBundleTitle(extracted.bookTitle || file.name.replace(/\.json$/i, ''));
            if (extracted.teamName) setBundleTeamName(extracted.teamName);
            if (extracted.teamMembers?.length) setBundleTeamMembersText(extracted.teamMembers.join(', '));
            setBundleBookText(extracted.bookFullText || rawText.slice(0, 200_000));
            if (extracted.extraData) setBundleExtraNotes(JSON.stringify(extracted.extraData, null, 2));
            setBundleSavedNotice(`JSON cargado (${file.name}). Pulsa «Guardar paquete» para sincronizarlo.`);
            return;
          }
        } catch {
          // Fall back to plain text
        }
      }
      setBundleTitle((prev) => prev || file.name.replace(/\.(md|txt|json)$/i, ''));
      setBundleBookText(rawText.slice(0, 250_000));
      setBundleSavedNotice(`Libro cargado desde ${file.name} (${rawText.length.toLocaleString('es-ES')} caracteres). Pulsa «Guardar paquete».`);
    } catch {
      setBundleSavedNotice('No se pudo leer el archivo seleccionado.');
    }
  };

  const handleSaveBookBundle = async () => {
    if (!onUpdateFoxBookBundle) return;
    setIsSyncingBundle(true);
    setBundleSavedNotice(null);
    let parsedExtra: Record<string, unknown> | undefined = existingBundle?.extraData;
    const trimmedExtra = bundleExtraNotes.trim();
    if (trimmedExtra) {
      try {
        const obj = JSON.parse(trimmedExtra);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
          parsedExtra = obj as Record<string, unknown>;
        } else {
          parsedExtra = { notasEquipo: trimmedExtra };
        }
      } catch {
        parsedExtra = { notasEquipo: trimmedExtra };
      }
    } else {
      parsedExtra = undefined;
    }

    const members = bundleTeamMembersText
      .split(/[,;\n]/)
      .map((m) => m.trim())
      .filter(Boolean)
      .slice(0, 20);

    const nextBundle: FoxBookBundle = {
      schemaVersion: 't42-fox-handoff-v2',
      handoffId: existingBundle?.handoffId || state.foxAccess.handoffId || undefined,
      sourceServer: existingBundle?.sourceServer || 'pasarela-web',
      receivedAt: new Date().toISOString(),
      bookTitle: bundleTitle.trim() || undefined,
      bookEdition: existingBundle?.bookEdition,
      bookFullText: bundleBookText.trim() || undefined,
      bookChapters: existingBundle?.bookChapters,
      bookChoices: existingBundle?.bookChoices,
      teamName: bundleTeamName.trim() || undefined,
      teamMembers: members.length > 0 ? members : undefined,
      extraData: parsedExtra,
    };

    try {
      await onUpdateFoxBookBundle(nextBundle, true);
      setBundleSavedNotice(
        'Paquete t42-fox-handoff-v2 guardado y sincronizado con el servidor. Al cruzar a /subroot se forjará un guion adaptado a este libro y equipo.',
      );
    } finally {
      setIsSyncingBundle(false);
    }
  };

  const fetchCamelotSshStatus = async (allowAutoSwitch = false) => {
    setCamelotSshLoading(true);
    try {
      const res = await fetch('/api/camelot/ssh-status');
      if (!res.ok) return;
      const data = (await res.json()) as CamelotSshStatusPayload;
      if (data && data.ok) {
        setCamelotSshStatus(data);
        if (allowAutoSwitch && !userChoseEdition) {
          if (data.wsSshEnabled) {
            setEditionMode('camelot_ws');
            setActiveTab('ws_ssh');
            onSelectEntryTrack('ipxe_vm');
          } else if (data.platformMode === 'ovh_baremetal' || data.platformMode === 'camelot_ws_ssh') {
            setEditionMode('camelot_ws');
            setActiveTab('ws_ssh');
            onSelectEntryTrack('ipxe_vm');
          }
        }
      }
    } catch {
      // Ignore network hiccup when checking Camelot bridge status
    } finally {
      setCamelotSshLoading(false);
    }
  };

  useEffect(() => {
    void fetchCamelotSshStatus(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectEdition = (mode: EditionMode) => {
    setUserChoseEdition(true);
    setEditionMode(mode);
    if (mode === 'excalibur_sim') {
      onSelectEntryTrack('novice');
      setActiveTab('emulador');
    } else if (mode === 'camelot_ws') {
      onSelectEntryTrack('ipxe_vm');
      setActiveTab('ws_ssh');
    } else {
      onSelectEntryTrack('ipxe_vm');
      setActiveTab('vm_ssh');
    }
  };

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://t42.local';
  const ipxeScriptText = useMemo(() => generateRealIpxeMenu(originUrl), [originUrl]);
  const vmScriptText = useMemo(() => generateVmBootstrapScript(originUrl), [originUrl]);

  const { phase1 } = state;
  const hasLookedTwice = phase1.lookCount >= 2;

  useEffect(() => {
    if (!isBootingSsh) return;
    if (bootLinesShown.length >= SSH_BOOT_SEQUENCE.length) {
      const doneTimer = window.setTimeout(() => {
        setIsBootingSsh(false);
        onConnectSshToSubroot();
      }, 600);
      return () => window.clearTimeout(doneTimer);
    }
    const timer = window.setTimeout(() => {
      setBootLinesShown((prev) => [...prev, SSH_BOOT_SEQUENCE[prev.length]]);
    }, 145);
    return () => window.clearTimeout(timer);
  }, [isBootingSsh, bootLinesShown.length, onConnectSshToSubroot]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard restricted
    }
  };

  const handleOpenDoc = (docId: 'B17' | 'R17' | 'P22' | 'FICHA_TALLER') => {
    setOpenedDocId(docId);
    onInspectPasarelaDoc(docId);
  };

  const toggleProof = (code: string) => {
    setChosenProofs((prev) => (prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code]));
  };

  const handleLaunchVmSsh = () => {
    setActiveTab('vm_ssh');
    setBootLinesShown([SSH_BOOT_SEQUENCE[0]]);
    setIsBootingSsh(true);
  };

  const mariaHints = [
    'Antes de señalar una receta, dime qué has observado: ¿cambia algo cuando pulsas «Volver a mirar»?',
    'Fíjate en las horas exactas: el acuse R17 es de las 07:39, pero la publicación P22 es de las 07:42. ¿Qué documento llegó realmente a las 07:39?',
    'Coteja el Borrador B17 (07:36) con la Ficha de taller T-02: una de las recetas AUX fue retirada a las 07:41. Presenta B17 + R17 junto con la receta vigente (musl + ash + Virt en RAM).',
  ];

  const groupedLinks: Array<{ title: string; category: 'plataforma' | 'ipxe' | 'alpine_vm' | 'ssh_cultura' }> = [
    { title: 'Endpoints reales servidos por t42', category: 'plataforma' },
    { title: 'iPXE y menú AUX', category: 'ipxe' },
    { title: 'Alpine Netboot y contenedores VPS', category: 'alpine_vm' },
    { title: 'Autocompletado y lectura en AlaWise', category: 'ssh_cultura' },
  ];

  return (
    <main className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 space-y-6">
      {/* Header strip + Dual Platform Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#262E35] pb-5">
        <div>
          <p className="font-terminal text-xs text-[#E5A93C]">
            Fase I · t42 / LSDLaberinto ·{' '}
            {editionMode === 'excalibur_sim'
              ? 'Edición 1 · Excalibur Web (SSH simulado)'
              : editionMode === 'camelot_ws'
                ? 'Edición 2 · Camelot Bare-Metal (WebSocket SSH · 2 VMs KVM)'
                : 'Edición 3 · Full Bare-Metal (Solo SSH nativo · sin proxy web)'}
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#E8E6E1]">
            {pasarelaData.caseHeading}
          </h1>
          {pasarelaData.editionLabel && (
            <p className="mt-1 font-terminal text-[11px] text-[#52B788]">
              Pasarela, laberinto y pruebas recreados · {pasarelaData.editionLabel}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {onReinventScene && (
            <button
              type="button"
              disabled={isReinventingScene}
              onClick={() => onReinventScene('laberinto', 'recrear desde la pasarela Fase I', true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3.5 py-2 font-terminal text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {isReinventingScene ? 'Recreando pasarela, laberinto y pruebas...' : '✦ Recrear pasarela, laberinto y pruebas'}
            </button>
          )}

          {/* 3-Edition Segmented Platform Control */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#262E35] bg-[#151A1E] p-1">
            <button
              type="button"
              onClick={() => handleSelectEdition('excalibur_sim')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                editionMode === 'excalibur_sim'
                  ? 'bg-[#E5A93C] text-[#0E1113]'
                  : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              Excalibur · Simulado
            </button>
            <button
              type="button"
              onClick={() => handleSelectEdition('camelot_ws')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                editionMode === 'camelot_ws'
                  ? 'bg-[#52B788] text-[#0E1113]'
                  : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              <Server className="h-3.5 w-3.5" aria-hidden="true" />
              Camelot · WebSocket SSH
              {camelotSshStatus?.wsSshEnabled && (
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleSelectEdition('full_baremetal')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                editionMode === 'full_baremetal'
                  ? 'bg-[#E5A93C] text-[#0E1113]'
                  : 'text-[#939DA7] hover:text-[#E8E6E1]'
              }`}
            >
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              Full Bare-Metal · Solo SSH
            </button>
          </div>

          <button
            type="button"
            onClick={onEnterNoviceWeb}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
          >
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            Entrar en /subroot
          </button>
        </div>
      </div>

      {foxError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#D96B52]/45 bg-[#D96B52]/10 px-4 py-3 text-xs text-[#F3C8BC]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
          <p>{foxError}</p>
        </div>
      )}

      {delirium.level >= 1 && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            delirium.level >= 3
              ? 'border-[#d946ef]/70 bg-[#20102a] text-[#f5d0fe]'
              : delirium.level >= 2
                ? 'border-[#f59e0b]/60 bg-[#231910] text-[#fde68a]'
                : 'border-[#e5a93c]/45 bg-[#1b1a12] text-[#f3dfb0]'
          }`}
        >
          <div className="flex items-center gap-2 font-terminal">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>{delirium.label}</strong> · Integridad {delirium.integrity}% · Deriva {delirium.driftScore}/85
            </span>
          </div>
          <span className="font-terminal text-[11px] opacity-90">
            {delirium.level >= 3
              ? 'La lógica verificable se ha desactivado: cada fallo adicional precipita la derrota (0%).'
              : 'Cada error en la pasarela drena integridad y acelera el delirio IA.'}
          </span>
        </div>
      )}

      {/* Verified Fox Continuity & Direct SSH Gateway into miniyo.v2 + t42-fox-handoff-v2 Full Book Packet */}
      {state.foxAccess.verified && (
        <div className="rounded-xl border border-[#52B788]/45 bg-[#121C18] px-5 py-4 text-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 text-[#C8D5CE]">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#52B788]" aria-hidden="true" />
                <span className="font-semibold text-[#E8E6E1]">
                  Tomo I acreditado ({formatFoxPassportSummary(state.foxAccess)})
                </span>
                <span className="font-terminal text-[#52B788]">· miniyo.v2:/subroot</span>
              </div>
              <p className="text-[#9AA8A0]">
                {existingBundle?.bookFullText
                  ? `Libro completo cargado (${existingBundle.bookFullText.length.toLocaleString('es-ES')} chars${existingBundle.bookChapters?.length ? ` · ${existingBundle.bookChapters.length} caps` : ''}${existingBundle.teamName ? ` · equipo «${existingBundle.teamName}»` : ''}). Al cruzar a /subroot se forjará un guion nuevo y auténtico adaptado a vosotros.`
                  : 'Solo llegó la clave desde la pasarela: puedes entrar ya o adjuntar el libro completo y los datos de tu equipo (t42-fox-handoff-v2) para forjar un guion adaptado al cruzar al laberinto.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowRecruitingBoard((v) => !v)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#52B788]/55 bg-[#15241D] px-3 py-1.5 text-xs font-medium text-[#A7DCA4] transition-colors hover:bg-[#1C3026] whitespace-nowrap shrink-0"
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {activeSquad ? `Equipo: ${activeSquad.teamName}` : 'Equipos reclutando'}
                  {showRecruitingBoard ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              {onUpdateFoxBookBundle && (
                <button
                  type="button"
                  onClick={() => setShowBookBundleEditor((v) => !v)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5A93C]/50 bg-[#1B221D] px-3 py-1.5 text-xs font-medium text-[#E5A93C] transition-colors hover:bg-[#242D26] whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  {existingBundle?.bookFullText ? 'Libro y equipo (v2)' : 'Adjuntar libro y equipo (v2)'}
                  {showBookBundleEditor ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={onEnterNoviceWeb}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#52B788] px-3.5 py-1.5 text-xs font-semibold text-[#0B120E] transition-colors hover:bg-[#66C799] whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Cruzar a /subroot y forjar guion
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <a
                href={FOX_URLS.home}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#939DA7] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
              >
                fox.t42.pro
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>

          {showBookBundleEditor && onUpdateFoxBookBundle && (
            <div className="border-t border-[#2A3A31] pt-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-terminal text-[11px] text-[#E5A93C]">
                  Paquete extensible t42-fox-handoff-v2 · Transferencia servidor-a-servidor (POST /api/fox-handoff/transfer)
                </p>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#3B4B41] bg-[#0F1713] px-2.5 py-1.5 font-terminal text-[11px] text-[#E8E6E1] hover:border-[#E5A93C]">
                  <Upload className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                  <span>Cargar archivo (.json / .md / .txt)</span>
                  <input
                    type="file"
                    accept=".json,.md,.txt,text/plain,application/json"
                    className="sr-only"
                    onChange={(e) => {
                      void handleUploadBookFile(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="space-y-1">
                  <label htmlFor="v2-book-title" className="block text-[11px] text-[#9AA8A0]">
                    Título del libro transmitido
                  </label>
                  <input
                    id="v2-book-title"
                    type="text"
                    value={bundleTitle}
                    onChange={(e) => setBundleTitle(e.target.value)}
                    placeholder="Ej. La caza del zorro · Edición personal"
                    className="w-full rounded-lg border border-[#2F3F36] bg-[#0B120E] px-3 py-2 text-xs text-[#E8E6E1] placeholder:text-[#66736C] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="v2-team-name" className="flex items-center gap-1 text-[11px] text-[#9AA8A0]">
                    <Users className="h-3 w-3 text-[#52B788]" aria-hidden="true" />
                    Nombre del equipo
                  </label>
                  <input
                    id="v2-team-name"
                    type="text"
                    value={bundleTeamName}
                    onChange={(e) => setBundleTeamName(e.target.value)}
                    placeholder="Ej. Escuadra Norte"
                    className="w-full rounded-lg border border-[#2F3F36] bg-[#0B120E] px-3 py-2 text-xs text-[#E8E6E1] placeholder:text-[#66736C] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="v2-team-members" className="block text-[11px] text-[#9AA8A0]">
                    Integrantes (separados por coma)
                  </label>
                  <input
                    id="v2-team-members"
                    type="text"
                    value={bundleTeamMembersText}
                    onChange={(e) => setBundleTeamMembersText(e.target.value)}
                    placeholder="Ana, Luis, Marta"
                    className="w-full rounded-lg border border-[#2F3F36] bg-[#0B120E] px-3 py-2 text-xs text-[#E8E6E1] placeholder:text-[#66736C] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="md:col-span-8 space-y-1">
                  <label htmlFor="v2-book-fulltext" className="block text-[11px] text-[#9AA8A0]">
                    Texto completo del libro ({bundleBookText.length.toLocaleString('es-ES')} caracteres)
                  </label>
                  <textarea
                    id="v2-book-fulltext"
                    rows={4}
                    value={bundleBookText}
                    onChange={(e) => setBundleBookText(e.target.value)}
                    placeholder="Pega aquí el libro entero generado en fox.t42.pro o carga el archivo arriba..."
                    className="w-full rounded-lg border border-[#2F3F36] bg-[#0B120E] px-3 py-2 font-terminal text-[11px] leading-relaxed text-[#E8E6E1] placeholder:text-[#66736C] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
                <div className="md:col-span-4 space-y-1">
                  <label htmlFor="v2-extra-data" className="block text-[11px] text-[#9AA8A0]">
                    Datos extra / futuras versiones (JSON o notas)
                  </label>
                  <textarea
                    id="v2-extra-data"
                    rows={4}
                    value={bundleExtraNotes}
                    onChange={(e) => setBundleExtraNotes(e.target.value)}
                    placeholder='{"nivelEquipo":"avanzado","objetivo":"auditoria"}'
                    className="w-full rounded-lg border border-[#2F3F36] bg-[#0B120E] px-3 py-2 font-terminal text-[11px] leading-relaxed text-[#E8E6E1] placeholder:text-[#66736C] focus:border-[#E5A93C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] text-[#9AA8A0]">
                  {bundleSavedNotice ||
                    (state.foxAccess.handoffId
                      ? `ID de transferencia en servidor: ${state.foxAccess.handoffId}`
                      : 'Al guardar se registra en el servidor para alimentar a Gemma 3 12B (Mariane), GPT-OSS (Puck) y DeepSeek R1 7B (Miniyo.v2) al entrar al laberinto.')}
                </p>
                <button
                  type="button"
                  disabled={isSyncingBundle}
                  onClick={() => void handleSaveBookBundle()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-3.5 py-1.5 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#F1BF63] disabled:opacity-60"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSyncingBundle ? 'Sincronizando...' : 'Guardar paquete v2'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {showRecruitingBoard && (
        <SysadminSquadPanel
          originSource="ipxe_bridge"
          compact
          defaultAlias={state.foxAccess.travelerAlias || ''}
          defaultTeamName={bundleTeamName || existingBundle?.teamName || ''}
          activeSquad={activeSquad}
          onAttachSquad={(squad) => {
            if (squad.teamName) setBundleTeamName(squad.teamName);
            if (squad.members.length > 0) {
              setBundleTeamMembersText(squad.members.map((m) => m.alias).join(', '));
            }
            onAttachSquad?.(squad);
          }}
          onLaunchSquadRoom={onLaunchSquadRoom}
        />
      )}

      {/* Platform Banner (3 Editions) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#262E35] bg-[#151A1E] px-5 py-3.5 text-xs">
        {editionMode === 'excalibur_sim' && (
          <p className="text-[#C8CFD6] leading-relaxed">
            <span className="font-semibold text-[#E5A93C]">Edición 1 · Excalibur Web (SSH simulado):</span>{' '}
            juega la caza interactiva de <code className="text-[#E8E6E1]">t42.ipxe</code> contra{' '}
            <code className="text-[#E5A93C]">aux-pasarela-d</code> y{' '}
            <code className="text-[#52B788]">cronista-espejo-d</code> con la VM Alpine Virt simulada en navegador y
            entra en <code className="text-[#E8E6E1]">/subroot</code> sin tocar servidores remotos.
          </p>
        )}
        {editionMode === 'camelot_ws' && (
          <p className="text-[#C8CFD6] leading-relaxed">
            <span className="font-semibold text-[#52B788]">
              Edición 2 · Camelot Bare-Metal (WebSocket SSH · camelot.t42.pro · Fedora 45):
            </span>{' '}
            terminal PTY real en el navegador sobre <code className="text-[#E8E6E1]">wss://camelot.t42.pro/ws/camelot-ssh</code>{' '}
            conectada a tus 2 VMs aisladas (<code className="text-[#52B788]">t42-psicodelica · Alpine 3.25.1</code> y{' '}
            <code className="text-[#E5A93C]">t42-fedora · Taller Fedora 45</code>), con la tríada IA servida desde
            Excalibur vía WireGuard (<code className="text-[#E8E6E1]">10.42.6.2 → 10.42.6.1</code>).
          </p>
        )}
        {editionMode === 'full_baremetal' && (
          <p className="text-[#C8CFD6] leading-relaxed">
            <span className="font-semibold text-[#E5A93C]">
              Edición 3 · Full Bare-Metal · Solo SSH (sin proxy de navegador):
            </span>{' '}
            conéctate desde tu terminal nativa por SSH hacia las 2 VMs aisladas de{' '}
            <code className="text-[#E8E6E1]">camelot.t42.pro</code> (<code className="text-[#52B788]">t42-psicodelica :2222</code>{' '}
            y <code className="text-[#E5A93C]">t42-fedora Taller :2223</code>) o por <code className="text-[#E8E6E1]">ProxyJump</code>{' '}
            directo hacia <code className="text-[#E8E6E1]">172.31.42.2</code> / <code className="text-[#E8E6E1]">172.31.43.2</code>.
          </p>
        )}
      </div>

      {/* Two-zone interactive sandbox */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Main Interactive Stage (8 cols) */}
        <section className="lg:col-span-8 space-y-5">
          {/* Segmented Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#262E35] bg-[#111519] p-1">
              {(editionMode === 'excalibur_sim'
                ? [
                    { id: 'emulador' as const, label: 'Emulador SSH simulado + 2 daemons' },
                    { id: 'pasarela' as const, label: 'Expediente (B17 / R17 / P22)' },
                    { id: 'recetas' as const, label: 'Recetas AUX y código' },
                    { id: 'script' as const, label: 't42.ipxe real' },
                  ]
                : editionMode === 'camelot_ws'
                  ? [
                      { id: 'ws_ssh' as const, label: 'Terminal WebSocket SSH (2 VMs)' },
                      { id: 'vm_ssh' as const, label: 'Solo SSH / PXE' },
                      { id: 'pasarela' as const, label: 'Expediente (B17 / R17 / P22)' },
                      { id: 'recetas' as const, label: 'Recetas AUX y código' },
                      { id: 'script' as const, label: 't42.ipxe real' },
                    ]
                  : [
                      { id: 'vm_ssh' as const, label: 'Full Bare-Metal · Solo SSH' },
                      { id: 'ws_ssh' as const, label: 'WebSocket SSH (Navegador)' },
                      { id: 'script' as const, label: 't42.ipxe real' },
                      { id: 'pasarela' as const, label: 'Expediente (B17 / R17 / P22)' },
                      { id: 'recetas' as const, label: 'Recetas AUX y código' },
                    ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.id
                      ? 'bg-[#1D242B] text-[#E5A93C]'
                      : 'text-[#939DA7] hover:text-[#E8E6E1]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="font-terminal text-xs text-[#939DA7] tabular-nums">
              Miradas: <span className="text-[#E8E6E1]">{phase1.lookCount}</span>
              <span aria-hidden="true" className="mx-2">
                ·
              </span>
              <span className={phase1.resolutionCode ? 'text-[#52B788]' : 'text-[#E5A93C]'}>
                {phase1.resolutionCode ? `Código ${phase1.resolutionCode}` : 'Pendiente de cotejo'}
              </span>
            </div>
          </div>

          {activeTab === 'emulador' && (
            <NoviceIpxeVmEmulator
              sessionId={state.sessionId}
              resolutionCode={phase1.resolutionCode}
              onOpenExpediente={() => setActiveTab('pasarela')}
              onUnlockRecipeFromEmulator={onUnlockRecipeFromEmulator}
              onSshConnectedToSubroot={onConnectSshToSubroot}
            />
          )}

          {activeTab === 'ws_ssh' && (
            <CamelotWsTerminal
              status={camelotSshStatus}
              statusLoading={camelotSshLoading}
              onRefreshStatus={() => void fetchCamelotSshStatus(false)}
              onSwitchToSimulated={() => handleSelectEdition('excalibur_sim')}
              onSwitchToFullSsh={() => handleSelectEdition('full_baremetal')}
            />
          )}

          {activeTab === 'pasarela' && (
            <div
              className={`overflow-hidden rounded-xl border bg-[#111519] ${
                delirium.level >= 3
                  ? 'border-[#d946ef]/70 shadow-[0_0_24px_rgba(217,70,239,0.16)]'
                  : delirium.level >= 2
                    ? 'border-[#f59e0b]/55'
                    : 'border-[#262E35]'
              }`}
            >
              {/* Authentic AUX / iPXE Console Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262E35] bg-[#151A1E] px-5 py-3 font-terminal text-xs">
                <div className="flex items-center gap-2 text-[#E8E6E1]">
                  <Server className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                  <span>t42 / LSDLaberinto · La pasarela (AUX/PXE)</span>
                </div>
                <button
                  type="button"
                  onClick={onLookAgainPasarela}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#E5A93C]/50 bg-[#1B2026] px-3 py-1 text-xs font-medium text-[#E5A93C] transition-colors hover:bg-[#232A32] whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Volver a mirar ({hasLookedTwice ? '07:42 · P22' : 'ahora 07:36'})
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* The 3 Classic Notices from Section 4 */}
                <div className="rounded-lg border border-[#262E35] bg-[#0B0E11] p-5 font-terminal text-xs leading-7">
                  <p className="text-[#E5A93C]">t42 / LSDLaberinto — La pasarela</p>
                  <div className="mt-2 space-y-0.5 text-[#E8E6E1]">
                    {pasarelaData.notices.map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>

                  {/* Live State of the Window Blind Case */}
                  <div className="mt-4 border-t border-[#222A31] pt-4 space-y-2">
                    <p className="text-[#939DA7]">
                      Estado visible del pie de fotografía ({hasLookedTwice ? '07:42 · Publicación P22' : '07:36 · Primera lectura'}):
                    </p>
                    {!hasLookedTwice ? (
                      <div className="space-y-1.5">
                        <p className="text-[#52B788]">{pasarelaData.firstLookCaption}</p>
                        <p className="text-[#939DA7]">
                          Entradas visibles: <span className="text-[#E8E6E1]">Salida_directa/</span> ·{' '}
                          <span className="text-[#E8E6E1]">Pendientes/</span> ·{' '}
                          <span className="text-[#E8E6E1]">Acuse_R17</span>
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <p className="text-[#E5A93C]">{pasarelaData.secondLookCaption}</p>
                        <p className="text-[#D96B52]">{pasarelaData.secondLookChangeNote}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Case Documents Grid */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-editorial text-lg font-semibold text-[#E8E6E1]">
                      Expediente activo de la pasarela
                    </h2>
                    <span className="font-terminal text-[11px] text-[#939DA7]">
                      Abre cada documento para cotejar horas y palabras exactas
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {(['B17', 'R17', 'P22', 'FICHA_TALLER'] as const).map((docId) => {
                      const doc = pasarelaData.docs[docId];
                      const lockedUntilSecondLook = docId === 'P22' && !hasLookedTwice;
                      const isInspected =
                        (docId === 'B17' && phase1.b17Recovered) ||
                        (docId === 'R17' && phase1.r17Inspected) ||
                        (docId === 'P22' && phase1.p22Inspected) ||
                        (docId === 'FICHA_TALLER' && phase1.workshopSheetInspected);
                      const isActive = openedDocId === docId;

                      return (
                        <button
                          key={docId}
                          type="button"
                          disabled={lockedUntilSecondLook}
                          onClick={() => handleOpenDoc(docId)}
                          className={`rounded-xl border p-4 text-left transition-colors disabled:opacity-45 ${
                            isActive
                              ? 'border-[#E5A93C] bg-[#1A2128]'
                              : isInspected
                                ? 'border-[#52B788]/40 bg-[#141B19] hover:border-[#52B788]'
                                : 'border-[#262E35] bg-[#151A1E] hover:border-[#E5A93C]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                            <span className="text-[#E5A93C]">
                              {doc.time} · {doc.code}
                            </span>
                            <span className={isInspected ? 'text-[#52B788]' : 'text-[#939DA7]'}>
                              {lockedUntilSecondLook ? 'Pulsa «Volver a mirar»' : isInspected ? 'Cotejado' : 'Abrir'}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-[#E8E6E1]">{doc.title}</p>
                          <p className="mt-1 text-xs leading-relaxed text-[#939DA7]">{doc.summary}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Opened Document Viewer */}
                {openedDocId && (
                  <div className="rounded-xl border border-[#262E35] bg-[#0B0E11] p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 font-terminal text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#E5A93C]">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        {pasarelaData.docs[openedDocId].title}
                      </span>
                      <span className="text-[#939DA7]">{pasarelaData.docs[openedDocId].time}</span>
                    </div>
                    <pre className="whitespace-pre-wrap break-words font-terminal text-xs leading-6 text-[#D4D8DC]">
                      {pasarelaData.docs[openedDocId].content}
                    </pre>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222A31] pt-4">
                  <button
                    type="button"
                    onClick={onLookAgainPasarela}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Volver a mirar
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('recetas')}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] whitespace-nowrap shrink-0"
                  >
                    Comparar recetas AUX y validar
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'recetas' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-6 space-y-5">
                <div>
                  <p className="font-terminal text-xs text-[#E5A93C]">
                    Catálogo AUX · Fichas verificables (títulos neutrales)
                  </p>
                  <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1]">
                    Deduce la receta de VM básica y presenta los indicios
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#B6BEC6]">
                    El título no revela la receta correcta. Cruza el Borrador <code className="text-[#E8E6E1]">B17</code>{' '}
                    (07:36), el Acuse <code className="text-[#E8E6E1]">R17</code> (07:39) y la Ficha de taller{' '}
                    <code className="text-[#E8E6E1]">T-02</code> para elegir la receta que usó Mateo y justificar qué llegó
                    a las 07:39.
                  </p>
                </div>

                {/* Neutral Verifiable Recipe Cards */}
                <div className="space-y-3">
                  {AUX_RECIPE_CANDIDATES.map((recipe) => {
                    const selected = chosenRecipeId === recipe.id;
                    return (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => setChosenRecipeId(recipe.id)}
                        className={`block w-full rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? 'border-[#E5A93C] bg-[#1B222A]'
                            : 'border-[#262E35] bg-[#111519] hover:border-[#495663]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#E8E6E1]">
                            {delirium.level >= 2
                              ? distortTextForDelirium(recipe.title, delirium.level, `rec:${recipe.id}`)
                              : recipe.title}
                          </span>
                          <span className="font-terminal text-xs text-[#939DA7]">{recipe.catalogRevision}</span>
                        </div>
                        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 font-terminal text-xs sm:grid-cols-3">
                          <div>
                            <dt className="text-[#7D8892]">Distribución / Edición</dt>
                            <dd className="text-[#C8CFD6]">
                              {delirium.level >= 3
                                ? distortTextForDelirium(
                                    `${recipe.distribution} · ${recipe.edition}`,
                                    delirium.level,
                                    `dist:${recipe.id}`,
                                  )
                                : `${recipe.distribution} · ${recipe.edition}`}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[#7D8892]">Entorno / Libc</dt>
                            <dd className="text-[#C8CFD6]">
                              {delirium.level >= 3
                                ? distortTextForDelirium(recipe.shellLibc, delirium.level, `libc:${recipe.id}`)
                                : recipe.shellLibc}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[#7D8892]">Arranque / Memoria</dt>
                            <dd className="text-[#C8CFD6]">{recipe.ramProfile}</dd>
                          </div>
                        </dl>
                      </button>
                    );
                  })}
                </div>

                {/* Supporting Proofs Selector */}
                <div className="border-t border-[#262E35] pt-4 space-y-3">
                  <p className="text-xs font-medium text-[#E8E6E1]">
                    Selecciona las pruebas que explican qué recibió la instalación a las 07:39:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { code: 'B17', label: 'B17 (07:36 · Borrador «Mañana»)' },
                      { code: 'R17', label: 'R17 (07:39 · Acuse recepción campo pie)' },
                      { code: 'P22', label: 'P22 (07:42 · Publicación «El lunes»)' },
                      { code: 'T-02', label: 'T-02 (Ficha configuraciones superpuestas)' },
                    ].map((proof) => {
                      const active = chosenProofs.includes(proof.code);
                      return (
                        <button
                          key={proof.code}
                          type="button"
                          onClick={() => toggleProof(proof.code)}
                          className={`min-h-[38px] rounded-lg border px-3 py-1.5 font-terminal text-xs transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'border-[#E5A93C] bg-[#E5A93C]/15 text-[#F6D58E]'
                              : 'border-[#262E35] bg-[#111519] text-[#939DA7] hover:text-[#E8E6E1]'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {proof.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!chosenRecipeId}
                    onClick={() => onValidatePasarela(chosenRecipeId, chosenProofs)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5A93C] px-5 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    Validar receta e indicios
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pasarela')}
                    className="font-terminal text-xs text-[#939DA7] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
                  >
                    Revisar expediente B17 / R17 / P22
                  </button>
                </div>

                {/* Validation Feedback (Error allows continuing & reviewing!) */}
                {phase1.validationFeedback && phase1.validationStatus === 'error' && (
                  <div className="rounded-xl border border-[#D96B52]/45 bg-[#D96B52]/10 p-4 text-xs leading-relaxed text-[#F3C8BC]">
                    <div className="flex items-center gap-2 font-terminal font-semibold text-[#D96B52]">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Cotejo incompleto · Puedes revisar las fichas y volver a intentarlo</span>
                    </div>
                    <p className="mt-1.5">{phase1.validationFeedback}</p>
                  </div>
                )}

                {/* Deterministic Resolution Code & Contest Prize Box */}
                {phase1.resolutionCode && (
                  <div className="rounded-xl border border-[#52B788]/50 bg-[#14201A] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-terminal text-xs font-semibold text-[#52B788]">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>FASE I RESUELTA · CÓDIGO ÚNICO RECUPERABLE POR PARTIDA</span>
                      </div>
                      <span className="font-terminal text-[11px] text-[#939DA7]">
                        Aviso a organización: registrado 1 sola vez (sin duplicados)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border border-[#262E35] bg-[#0B0E11] p-3.5">
                        <p className="font-terminal text-[11px] text-[#939DA7]">Código de resolución de esta partida</p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <code className="font-terminal text-base font-semibold text-[#E5A93C]">
                            {phase1.resolutionCode}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopy('res_code', phase1.resolutionCode ?? '')}
                            className="inline-flex items-center gap-1 font-terminal text-xs text-[#52B788] hover:underline whitespace-nowrap shrink-0"
                          >
                            {copiedId === 'res_code' ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {copiedId === 'res_code' ? 'Copiado' : 'Copiar'}
                          </button>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#262E35] bg-[#0B0E11] p-3.5">
                        <p className="font-terminal text-[11px] text-[#939DA7]">Buzón del concurso (premio: acceso SSH)</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 font-terminal text-xs text-[#E8E6E1]">
                          <Mail className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                          pasarela@alawise.es
                        </p>
                        <p className="mt-1 text-[11px] text-[#939DA7]">
                          Si vuelves a validar, se recupera exactamente este código sin duplicar avisos.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleLaunchVmSsh}
                        disabled={isBootingSsh}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#52B788] px-5 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#65C798] whitespace-nowrap shrink-0"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Arrancar VM AUX-R2 y entrar por SSH a Fase II
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'script' && (
            <div className="overflow-hidden rounded-xl border border-[#262E35] bg-[#111519]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262E35] bg-[#151A1E] px-5 py-3">
                <span className="font-terminal text-xs text-[#E8E6E1]">
                  GET /t42.ipxe · text/plain dinámico · aux-pasarela-d ↔ cronista-espejo-d
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('ipxe_script', ipxeScriptText)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#37424D] bg-[#111519] px-3 py-1.5 text-xs font-medium text-[#E8E6E1] hover:border-[#E5A93C] whitespace-nowrap shrink-0"
                  >
                    {copiedId === 'ipxe_script' ? (
                      <Check className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copiedId === 'ipxe_script' ? 'Copiado' : 'Copiar script'}
                  </button>
                  <a
                    href="/t42.ipxe"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955] whitespace-nowrap shrink-0"
                  >
                    Abrir /t42.ipxe
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
              <pre className="max-h-[520px] overflow-auto p-5 font-terminal text-xs leading-relaxed text-[#C8CFD6]">
                {ipxeScriptText}
              </pre>
            </div>
          )}

          {activeTab === 'vm_ssh' && (
            <div className="space-y-5">
              <div className="overflow-hidden rounded-xl border border-[#262E35] bg-[#0B0E11]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262E35] bg-[#151A1E] px-5 py-3">
                  <div className="flex items-center gap-2 font-terminal text-xs text-[#E8E6E1]">
                    <HardDrive className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                    <span>Simulación de cliente VirtualBox/QEMU → Pasarela SSH → /subroot</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleLaunchVmSsh}
                    disabled={isBootingSsh}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#52B788] px-3.5 py-1.5 text-xs font-semibold text-[#0E1113] hover:bg-[#65C798] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    {isBootingSsh ? 'Conectando...' : 'Lanzar pasarela SSH'}
                  </button>
                </div>
                <div className="min-h-[210px] p-5 font-terminal text-xs leading-relaxed">
                  {bootLinesShown.length === 0 ? (
                    <p className="text-[#939DA7]">
                      La VM básica del participante actúa como cliente limpio. Al otro lado de la pasarela SSH espera el
                      entorno Alpine de Cronista en <code className="text-[#E5A93C]">/subroot</code>.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {bootLinesShown.map((line, idx) => (
                        <p
                          key={idx}
                          className={
                            line.includes('Authenticated') || line.includes('Cuaderno sincronizado')
                              ? 'text-[#52B788]'
                              : line.startsWith('localhost:~#')
                                ? 'text-[#E5A93C]'
                                : 'text-[#C8CFD6]'
                          }
                        >
                          {line}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-terminal text-[11px] uppercase tracking-wider text-[#E5A93C]">
                      Edición 3 · Full Bare-Metal · Solo SSH (sin navegador)
                    </p>
                    <h2 className="mt-0.5 text-sm font-semibold text-[#E8E6E1]">
                      Acceso SSH directo a las 2 VMs KVM de Camelot (OVH BHS2)
                    </h2>
                  </div>
                  <span className="font-terminal text-[11px] text-[#52B788]">camelot.t42.pro · 192.99.35.15</span>
                </div>
                <p className="text-xs leading-relaxed text-[#939DA7]">
                  Para sysadmins que prefieren trabajar 100 % desde su terminal nativa (OpenSSH, tmux, mosh) sin proxy
                  WebSocket. El hipervisor{' '}
                  <strong className="text-[#E8E6E1]">Camelot (Xeon-D 1520 · Fedora 45 testing · cero Docker)</strong>{' '}
                  expone ambas VMs KVM sobre SSD y sirve <code className="text-[#E5A93C]">/t42.ipxe</code> por HTTP/HTTPS.
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(
                    camelotSshStatus?.vms ?? [
                      {
                        id: 'psicodelica' as const,
                        label: 'VM Psicodélica · Alpine 3.25.1',
                        subtitle: 't42-psicodelica · 2 vCPU / 2 GiB · clean-tea-zero · aislada sin Internet',
                        user: 'angelito',
                        publicPort: 2222,
                        wsReady: false,
                        directSshCmd: 'ssh -p 2222 angelito@camelot.t42.pro',
                      },
                      {
                        id: 'taller' as const,
                        label: 'VM Taller · Fedora 45',
                        subtitle: 't42-fedora · 2 vCPU / 4 GiB · red aislada separada de Psicodélica',
                        user: 't42admin',
                        publicPort: 2223,
                        wsReady: false,
                        directSshCmd: 'ssh -p 2223 t42admin@camelot.t42.pro',
                      },
                    ]
                  ).map((vm) => (
                    <div key={vm.id} className="rounded-lg border border-[#262E35] bg-[#111519] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#E8E6E1]">{vm.label}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(`direct_${vm.id}`, vm.directSshCmd)}
                          className="inline-flex items-center gap-1 font-terminal text-xs text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
                        >
                          {copiedId === `direct_${vm.id}` ? 'Copiado' : 'Copiar'}
                        </button>
                      </div>
                      <p className="text-[11px] text-[#939DA7]">{vm.subtitle}</p>
                      <pre className="overflow-x-auto rounded bg-[#0B0E11] px-2.5 py-2 font-terminal text-xs text-[#52B788]">
                        {vm.directSshCmd}
                      </pre>
                    </div>
                  ))}
                </div>

                {[
                  {
                    id: 'cmd_proxyjump_psico',
                    label: 'ProxyJump directo a t42-psicodelica (Alpine 3.25.1 · 172.31.42.2 aislada, sin abrir 2222)',
                    cmd: 'ssh -J root@camelot.t42.pro angelito@172.31.42.2',
                  },
                  {
                    id: 'cmd_proxyjump_taller',
                    label: 'ProxyJump directo a t42-fedora · Taller (Fedora 45 · 172.31.43.2 aislada, sin abrir 2223)',
                    cmd: 'ssh -J root@camelot.t42.pro t42admin@172.31.43.2',
                  },
                  {
                    id: 'cmd_qemu',
                    label: 'Arranque local QEMU con ipxe.iso (512 MB RAM, sin disco local)',
                    cmd: 'qemu-system-x86_64 -m 512M -cdrom ipxe.iso -net nic -net user',
                  },
                  {
                    id: 'cmd_chain',
                    label: 'Bare-Metal PXE / consola iPXE: encadenar t42.ipxe desde Camelot',
                    cmd: 'dhcp && chain http://camelot.t42.pro/t42.ipxe',
                  },
                  {
                    id: 'cmd_wget',
                    label: 'Dentro de Alpine Virt (bare-metal o VM): instalar SSH y cruzar puerto 2222',
                    cmd: `wget -qO- ${originUrl}/scripts/vm-bootstrap-ssh.sh | sh`,
                  },
                ].map((item) => (
                  <div key={item.id} className="rounded-lg border border-[#262E35] bg-[#111519] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[#C8CFD6]">{item.label}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.id, item.cmd)}
                        className="inline-flex items-center gap-1 font-terminal text-xs text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
                      >
                        {copiedId === item.id ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <pre className="mt-1.5 overflow-x-auto font-terminal text-xs text-[#E8E6E1]">{item.cmd}</pre>
                  </div>
                ))}
                <details className="rounded-lg border border-[#262E35] bg-[#111519] p-3">
                  <summary className="cursor-pointer font-terminal text-xs text-[#E5A93C]">
                    Ver /scripts/vm-bootstrap-ssh.sh
                  </summary>
                  <pre className="mt-2 overflow-x-auto font-terminal text-xs text-[#C8CFD6]">{vmScriptText}</pre>
                </details>
              </div>
            </div>
          )}
        </section>

        {/* Right Deck (4 cols): María Comodín + Links */}
        <aside className="lg:col-span-4 space-y-5">
          {/* María Wildcard Progressive Hints */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#E8E6E1]">María · Comodín del umbral</h2>
              <span className="font-terminal text-[11px] text-[#E5A93C]">
                Pista {mariaHintLevel + 1}/3
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#D4D8DC]">
              «
              {delirium.level >= 2
                ? distortTextForDelirium(mariaHints[mariaHintLevel], delirium.level, `maria:${mariaHintLevel}`)
                : mariaHints[mariaHintLevel]}
              »
            </p>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMariaHintLevel((prev) => (prev + 1) % mariaHints.length)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#37424D] bg-[#111519] px-3 py-1.5 text-xs font-medium text-[#E8E6E1] hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
              >
                {mariaHintLevel < 2 ? 'Pedir siguiente pista' : 'Volver a la primera pregunta'}
              </button>
            </div>
          </div>

          {/* Curated Links */}
          <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#E5A93C]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#E8E6E1]">Enlaces y documentación</h2>
            </div>

            {groupedLinks.map((group) => {
              const links = PLATFORM_RESOURCE_LINKS.filter((l) => l.category === group.category);
              return (
                <div
                  key={group.category}
                  className="space-y-2 border-t border-[#222A31] pt-3 first:border-t-0 first:pt-0"
                >
                  <h3 className="font-terminal text-xs text-[#E5A93C]">{group.title}</h3>
                  <ul className="space-y-2">
                    {links.map((item) => (
                      <li key={item.id}>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group block rounded-lg border border-[#242C33] bg-[#111519] p-3 transition-colors hover:border-[#E5A93C]/60"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-medium text-[#E8E6E1] group-hover:text-[#E5A93C]">
                              {item.title}
                            </span>
                            <ExternalLink
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7C8792] group-hover:text-[#E5A93C]"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#939DA7]">{item.description}</p>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </main>
  );
}
