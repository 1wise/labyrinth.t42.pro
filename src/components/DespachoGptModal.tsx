import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileJson,
  FileText,
  FolderOpen,
  Play,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BRANCH_META,
  INVARIANT_BRANCHES,
  validateAndNormalizeStoryTree,
  type CaseTimingDefenseProfile,
  type GoBoardSize,
  type InvariantBranch,
  type StoryTreeSpec,
} from '../engine/phase2Engine';

export interface DespachoExpedienteEntry {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  focusBranch: InvariantBranch;
  boardSize: GoBoardSize;
  opBudget: number;
  authorEngine: string;
  respondingModel: string;
  fallbackUsed: boolean;
  fallbackReason?: string;
  paidApiCalled: boolean;
  createdAt: string;
  publicJsonUrl?: string;
  publicMdUrl?: string;
  publicAliasJsonUrl?: string;
  privateJsonUrl?: string;
  privateMdUrl?: string;
  visibility?: 'private_draft' | 'public_reviewed';
  sourceContext: string;
}

const DRAFT_TOKEN_STORAGE_KEY = 't42_despacho_private_draft_token_v1';

interface DespachoGptModalProps {
  open: boolean;
  onClose: () => void;
  sourceTreeTitle: string;
  timingDefenseProfile: CaseTimingDefenseProfile;
  onExpedienteLoaded: (tree: StoryTreeSpec, recommendedBoardSize: GoBoardSize) => void;
}

export const DespachoGptModal: React.FC<DespachoGptModalProps> = ({
  open,
  onClose,
  sourceTreeTitle,
  timingDefenseProfile,
  onExpedienteLoaded,
}) => {
  const [expedientes, setExpedientes] = useState<DespachoExpedienteEntry[]>([]);
  const [privateDrafts, setPrivateDrafts] = useState<DespachoExpedienteEntry[]>([]);
  const [draftToken, setDraftToken] = useState<string>(() => {
    try {
      return window.localStorage.getItem(DRAFT_TOKEN_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [loadingList, setLoadingList] = useState(false);
  const [building, setBuilding] = useState(false);
  const [openingSlug, setOpeningSlug] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [titleInput, setTitleInput] = useState('');
  const [briefInput, setBriefInput] = useState('');
  const [focusBranch, setFocusBranch] = useState<InvariantBranch>(timingDefenseProfile.weakestBranch);
  const [boardSize, setBoardSize] = useState<GoBoardSize>(timingDefenseProfile.recommendedBoardSize);

  const fetchExpedientes = async (tokenOverride?: string) => {
    setLoadingList(true);
    setErrorMsg(null);
    const activeToken = (tokenOverride ?? draftToken).trim();
    try {
      const [pubResp, privResp] = await Promise.all([
        fetch('/api/despacho/expedientes'),
        activeToken
          ? fetch('/api/despacho/borradores', {
              headers: { 'X-T42-Draft-Token': activeToken },
            })
          : Promise.resolve(null),
      ]);
      if (!pubResp.ok) throw new Error('No se pudo leer el índice de expedientes revisados.');
      const data = (await pubResp.json()) as {
        ok?: boolean;
        expedientes?: DespachoExpedienteEntry[];
      };
      if (data.ok && Array.isArray(data.expedientes)) {
        setExpedientes(data.expedientes);
      }
      if (privResp && privResp.ok) {
        const privData = (await privResp.json()) as {
          ok?: boolean;
          drafts?: DespachoExpedienteEntry[];
        };
        if (privData.ok && Array.isArray(privData.drafts)) {
          setPrivateDrafts(privData.drafts);
        }
      }
    } catch {
      setErrorMsg('No se pudo conectar con /api/despacho/expedientes.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setFocusBranch(timingDefenseProfile.weakestBranch);
    setBoardSize(timingDefenseProfile.recommendedBoardSize);
    void fetchExpedientes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, timingDefenseProfile.weakestBranch, timingDefenseProfile.recommendedBoardSize]);

  if (!open) return null;

  const handleCopyPath = async (key: string, relativePath: string) => {
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${relativePath}` : relativePath;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleBuildExpediente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (building) return;
    setBuilding(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (draftToken.trim()) {
        headers['X-T42-Draft-Token'] = draftToken.trim();
      }
      const resp = await fetch('/api/despacho/construir', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: titleInput.trim(),
          brief: briefInput.trim(),
          focusBranch,
          sourceTreeTitle,
          totalActiveSec: timingDefenseProfile.totalActiveSec,
          perfectDefense: timingDefenseProfile.perfectDefense,
          faultsCount: timingDefenseProfile.faultsCount,
          recommendedBoardSize: boardSize,
          opBudget: timingDefenseProfile.calibratedOpBudget,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        draftToken?: string;
        expediente?: DespachoExpedienteEntry;
        tree?: unknown;
        telemetry?: { respondingModel?: string; fallbackUsed?: boolean; fallbackNotice?: string | null };
      };
      if (!resp.ok || !data.ok || !data.expediente) {
        setErrorMsg(data.error || 'No se pudo construir el borrador.');
        return;
      }

      if (data.draftToken && data.draftToken !== draftToken) {
        setDraftToken(data.draftToken);
        try {
          window.localStorage.setItem(DRAFT_TOKEN_STORAGE_KEY, data.draftToken);
        } catch {
          // ignore storage quota
        }
      }

      setPrivateDrafts((prev) => [data.expediente!, ...prev.filter((item) => item.slug !== data.expediente!.slug)]);
      setTitleInput('');
      setBriefInput('');
      setStatusNotice(
        `Borrador privado «${data.expediente.title}» guardado fuera de /expedientes (no visible para navegadores anónimos). ${
          data.telemetry?.fallbackUsed
            ? data.telemetry?.fallbackNotice || 'Respaldo de motor activo: Guion local.'
            : `Motor: ${data.telemetry?.respondingModel || 'Puck · GPT-OSS 20B'}.`
        }`,
      );
    } catch {
      setErrorMsg('Error al contactar con el Despacho en el servidor.');
    } finally {
      setBuilding(false);
    }
  };

  const handleOpenAsPlayableCase = async (entry: DespachoExpedienteEntry) => {
    setOpeningSlug(entry.slug);
    setErrorMsg(null);
    try {
      const isPrivate = entry.visibility === 'private_draft' || Boolean(entry.privateJsonUrl);
      const targetUrl = isPrivate ? entry.privateJsonUrl : entry.publicJsonUrl;
      if (!targetUrl) throw new Error('Ruta del expediente no disponible.');
      const resp = await fetch(
        targetUrl,
        isPrivate && draftToken.trim() ? { headers: { 'X-T42-Draft-Token': draftToken.trim() } } : undefined,
      );
      if (!resp.ok) throw new Error('No se encontró el archivo JSON del expediente.');
      const raw = (await resp.json()) as unknown;
      const validated = validateAndNormalizeStoryTree(raw);
      if (!validated.ok || !validated.tree) {
        setErrorMsg(validated.error || 'El expediente JSON no cumple el formato t42-story-tree-v1.');
        return;
      }
      onExpedienteLoaded(validated.tree, entry.boardSize);
      onClose();
    } catch {
      setErrorMsg('No se pudo cargar el expediente seleccionado.');
    } finally {
      setOpeningSlug(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Despacho de Expedientes GPT-OSS"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-900/35 bg-[#f7f2e7] text-stone-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-stone-300 bg-[#efe7d6] px-6 py-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Despacho de Expedientes · Motor GPT-OSS 20B (:17005 · Puck)</span>
            </div>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-stone-900">
              Borradores privados del Despacho y biblioteca revisada
            </h2>
            <p className="mt-0.5 text-xs text-stone-700">
              Los borradores que encargas se guardan en almacenamiento privado persistente (nunca expuestos en{' '}
              <code className="font-mono">/expedientes</code>). Solo los expedientes revisados se publican en{' '}
              <a
                href="/expedientes/index.json"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono font-semibold text-amber-900 underline"
              >
                /expedientes/index.json
              </a>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 bg-white p-1.5 text-stone-600 transition hover:bg-stone-100"
            aria-label="Cerrar Despacho GPT"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Mama Story & World Contract Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-800/30 bg-amber-50/75 px-4 py-3 text-xs text-stone-800">
            <div>
              <div className="font-mono text-[11px] font-semibold text-amber-900">
                Contrato para Mama · t42-mama-story-contract-v1 (4 ramas invariantes)
              </div>
              <p className="mt-0.5 text-[11px] text-stone-700">
                Estructura pública lista para que Mama valide y publique nuevos árboles de historias y mundos en{' '}
                <code className="font-mono">POST /api/contracts/mama/publish</code>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href="/contracts/mama-story-world-contract.json"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-900/30 bg-white px-2.5 py-1.5 font-mono text-[11px] font-semibold text-stone-900 hover:border-amber-800"
              >
                <FileJson className="h-3.5 w-3.5 text-amber-800" />
                <span>Contrato JSON</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
              <a
                href="/contracts/mama-story-world-template.json"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-900/30 bg-white px-2.5 py-1.5 font-mono text-[11px] font-semibold text-stone-900 hover:border-amber-800"
              >
                <FileText className="h-3.5 w-3.5 text-stone-700" />
                <span>Plantilla Mundo</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
              <button
                type="button"
                onClick={() => handleCopyPath('mama_contract', '/contracts/mama-story-world-contract.json')}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-[11px] text-stone-700 hover:bg-stone-50"
                title="Copiar URL pública del contrato para Mama"
              >
                {copiedKey === 'mama_contract' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Build Form */}
          <form
            onSubmit={handleBuildExpediente}
            className="space-y-3 rounded-xl border border-stone-300 bg-white/85 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-base font-semibold text-stone-900">
                Nuevo encargo al Despacho GPT-OSS
              </h3>
              <span className="font-mono text-[11px] text-stone-600">
                Contexto actual: {timingDefenseProfile.totalActiveSec}s activos ·{' '}
                {timingDefenseProfile.perfectDefense
                  ? 'Defensa perfecta'
                  : `${timingDefenseProfile.faultsCount} falta(s)`}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-stone-700">Título opcional del expediente</span>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Ej. El telegrama nocturno de la Linde..."
                  maxLength={120}
                  className="w-full rounded-lg border border-stone-300 bg-[#fbf8f1] px-3 py-2 text-xs text-stone-900 focus:border-amber-800 focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-stone-700">Rama prioritaria</span>
                  <select
                    value={focusBranch}
                    onChange={(e) => setFocusBranch(e.target.value as InvariantBranch)}
                    className="w-full rounded-lg border border-stone-300 bg-[#fbf8f1] px-2.5 py-2 text-xs text-stone-900"
                  >
                    {INVARIANT_BRANCHES.map((b) => (
                      <option key={b} value={b}>
                        {BRANCH_META[b].shortCode} · {BRANCH_META[b].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-stone-700">Escala lógica</span>
                  <select
                    value={boardSize}
                    onChange={(e) => setBoardSize(Number(e.target.value) as GoBoardSize)}
                    className="w-full rounded-lg border border-stone-300 bg-[#fbf8f1] px-2.5 py-2 font-mono text-xs text-stone-900"
                  >
                    {([5, 9, 13, 19] as GoBoardSize[]).map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}×{sz}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-stone-700">
                Instrucción o hipótesis para GPT-OSS 20B (opcional; respeta siempre las 4 ramas invariantes)
              </span>
              <textarea
                rows={2}
                value={briefInput}
                onChange={(e) => setBriefInput(e.target.value)}
                maxLength={420}
                placeholder="Ej. Investiga un falso recibo en /subroot durante la guardia de medianoche con eco mimético en monitorización..."
                className="w-full rounded-lg border border-stone-300 bg-[#fbf8f1] px-3 py-2 text-xs text-stone-900 focus:border-amber-800 focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-stone-600">
                Ruta local Excalibur: <code className="font-mono">http://127.0.10.1:17005/v1</code> (sin nube de pago)
              </span>
              <button
                type="submit"
                disabled={building}
                className="inline-flex items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-amber-50 transition hover:bg-stone-800 disabled:opacity-55 whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>{building ? 'Construyendo expediente...' : 'Encargar expediente a GPT-OSS'}</span>
              </button>
            </div>
          </form>

          {statusNotice && (
            <div className="rounded-xl border border-emerald-700/35 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950">
              {statusNotice}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl border border-rose-700/35 bg-rose-50 px-4 py-2.5 text-xs text-rose-950">
              {errorMsg}
            </div>
          )}

          {/* Private Drafts Section (never served via /expedientes or /public/expedientes) */}
          {privateDrafts.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-amber-800/35 bg-amber-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-base font-semibold text-stone-900">
                  Tus borradores privados del Despacho ({privateDrafts.length})
                </h3>
                <span className="font-mono text-[11px] text-amber-900">
                  Privado · no expuesto en /expedientes
                </span>
              </div>
              <div className="space-y-2">
                {privateDrafts.map((entry) => (
                  <div
                    key={entry.slug}
                    className="rounded-xl border border-amber-900/25 bg-white/95 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-stone-600">
                          <span className="font-semibold text-amber-900">{entry.slug}</span>
                          <span>·</span>
                          <span>{BRANCH_META[entry.focusBranch]?.shortCode || entry.focusBranch}</span>
                          <span>·</span>
                          <span>{entry.authorEngine}</span>
                        </div>
                        <h4 className="mt-1 font-serif text-sm font-semibold text-stone-900">{entry.title}</h4>
                        <p className="mt-0.5 text-xs text-stone-700">{entry.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        disabled={openingSlug === entry.slug}
                        onClick={() => void handleOpenAsPlayableCase(entry)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 transition hover:bg-stone-800 disabled:opacity-55 whitespace-nowrap shrink-0"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>{openingSlug === entry.slug ? 'Abriendo...' : 'Jugar borrador'}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Published Expedientes Directory in public/expedientes */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-amber-800" />
                <h3 className="font-serif text-base font-semibold text-stone-900">
                  Expedientes revisados en <code className="font-mono text-sm">public/expedientes</code> (
                  {expedientes.length})
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyPath('index', '/expedientes/index.json')}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  {copiedKey === 'index' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'index' ? 'Índice copiado' : 'Copiar index.json'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void fetchExpedientes()}
                  disabled={loadingList}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  <span>Actualizar</span>
                </button>
              </div>
            </div>

            {expedientes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 p-6 text-center text-xs text-stone-600">
                Todavía no hay expedientes revisados en la biblioteca pública.
              </div>
            ) : (
              <div className="space-y-2.5">
                {expedientes.map((entry) => (
                  <div
                    key={entry.slug}
                    className="rounded-xl border border-stone-300 bg-white/90 p-4 transition hover:border-amber-800/50"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-stone-600">
                          <span className="font-semibold text-amber-900">{entry.slug}</span>
                          <span>·</span>
                          <span>{BRANCH_META[entry.focusBranch]?.shortCode || entry.focusBranch}</span>
                          <span>·</span>
                          <span>
                            {entry.boardSize}×{entry.boardSize} · {entry.opBudget} ops
                          </span>
                          <span>·</span>
                          <span>{entry.authorEngine}</span>
                        </div>
                        <h4 className="mt-1 font-serif text-base font-semibold text-stone-900">{entry.title}</h4>
                        <p className="mt-0.5 text-xs text-stone-700">{entry.subtitle}</p>
                        <p className="mt-1 text-[11px] text-stone-500">{entry.sourceContext}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={openingSlug === entry.slug}
                          onClick={() => void handleOpenAsPlayableCase(entry)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 transition hover:bg-stone-800 disabled:opacity-55 whitespace-nowrap shrink-0"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>{openingSlug === entry.slug ? 'Abriendo...' : 'Jugar en Mesa'}</span>
                        </button>

                        {entry.publicJsonUrl && (
                          <a
                            href={entry.publicJsonUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-[#fbf8f1] px-2.5 py-1.5 font-mono text-[11px] font-medium text-stone-800 hover:border-amber-800"
                            title={`Abrir ${entry.publicJsonUrl}`}
                          >
                            <FileJson className="h-3.5 w-3.5 text-amber-800" />
                            <span>JSON</span>
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </a>
                        )}

                        {entry.publicMdUrl && (
                          <a
                            href={entry.publicMdUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-[#fbf8f1] px-2.5 py-1.5 font-mono text-[11px] font-medium text-stone-800 hover:border-amber-800"
                            title={`Abrir ${entry.publicMdUrl}`}
                          >
                            <FileText className="h-3.5 w-3.5 text-stone-700" />
                            <span>MD</span>
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </a>
                        )}

                        {entry.publicJsonUrl && (
                          <button
                            type="button"
                            onClick={() => handleCopyPath(entry.slug, entry.publicJsonUrl!)}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-[11px] text-stone-700 hover:bg-stone-50"
                            title="Copiar URL pública del expediente JSON"
                          >
                            {copiedKey === entry.slug ? (
                              <Check className="h-3.5 w-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
