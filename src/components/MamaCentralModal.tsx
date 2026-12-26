import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  FileJson,
  FileText,
  Lock,
  Play,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BRANCH_META,
  INVARIANT_BRANCHES,
  type GoBoardSize,
  type InvariantBranch,
  type StoryTreeSpec,
} from '../engine/phase2Engine';
import {
  CENTRAL_EJEMPLO_PLANTILLA,
  CENTRAL_FORMATO,
  CENTRAL_NIVELES,
  CENTRAL_TEMAS,
  CENTRAL_TEMA_DESCRIPCIONES,
  CENTRAL_USOS,
  MAMA_OFFICE_CATALOG,
  OFFICIAL_AGENCY_REFERENCES,
  SOLICITUD_ANC_AD_TEXT,
  SOLICITUD_CCN_CERT_TEXT,
  compararCentral,
  crearSimulacroDesdeCentral,
  formatearFechaES,
  formatearPrioridad,
  isOfficialProtectedCentralId,
  loadCentralesFromStorage,
  mintGuardiaSeed,
  saveCentralesToStorage,
  validarCentral,
  type CentralAlertasSpec,
  type CentralAviso,
  type CentralDiffResult,
  type CentralPrioridad,
  type CentralTema,
  type CentralUso,
} from '../engine/mamaOfficeCentral';
import { FoxTop144PuckTab } from './FoxTop144PuckTab';
import type {
  PlayerProfileAxes,
  PuckTrainingChoiceRecord,
  TrainingProfileId,
} from '../types/game';

interface MamaCentralModalProps {
  open: boolean;
  onClose: () => void;
  existingTrees: Record<string, StoryTreeSpec>;
  playerAxes?: PlayerProfileAxes;
  trainingProfile?: TrainingProfileId;
  recordedPuckChoices?: PuckTrainingChoiceRecord[];
  onOpenTreeInConsole: (
    tree: StoryTreeSpec,
    recommendedBoardSize?: GoBoardSize,
    notice?: string,
  ) => void;
}

type ModalTab = 'central' | 'editor' | 'tomo1' | 'top144';

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 45_000);
}

function getPriorityTone(p: CentralPrioridad): string {
  switch (p) {
    case 'critica':
      return 'border-rose-700/40 bg-rose-50 text-rose-900';
    case 'alta':
      return 'border-amber-700/40 bg-amber-50 text-amber-900';
    case 'media':
      return 'border-stone-400/50 bg-stone-100 text-stone-800';
    default:
      return 'border-emerald-700/35 bg-emerald-50 text-emerald-900';
  }
}

export const MamaCentralModal: React.FC<MamaCentralModalProps> = ({
  open,
  onClose,
  existingTrees,
  playerAxes,
  trainingProfile,
  recordedPuckChoices = [],
  onOpenTreeInConsole,
}) => {
  const initialStore = useMemo(() => loadCentralesFromStorage(), []);
  const [fuentes, setFuentes] = useState<Record<string, CentralAlertasSpec>>(initialStore.fuentes);
  const [activeCentralId, setActiveCentralId] = useState<string>(initialStore.activa);
  const [storageBlocked, setStorageBlocked] = useState<boolean>(initialStore.storageBlocked);

  const [tab, setTab] = useState<ModalTab>('central');
  const [searchCode, setSearchCode] = useState('');
  const [temaFilter, setTemaFilter] = useState<CentralTema | ''>('');
  const [selectedAvisoId, setSelectedAvisoId] = useState<string>('');
  const [tomoBranchFilter, setTomoBranchFilter] = useState<InvariantBranch | 'all'>('all');

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Editor & Snapshot Review state
  const [editingPrevCentral, setEditingPrevCentral] = useState<CentralAlertasSpec | null>(null);
  const [edId, setEdId] = useState('');
  const [edNombre, setEdNombre] = useState('');
  const [edTerritorio, setEdTerritorio] = useState('AD');
  const [edUso, setEdUso] = useState<CentralUso>('propia');
  const [edLicencia, setEdLicencia] = useState('');
  const [edAvisos, setEdAvisos] = useState<CentralAviso[]>([]);
  const [newFichaCode, setNewFichaCode] = useState('');
  const [newFichaFecha, setNewFichaFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [newFichaTema, setNewFichaTema] = useState<CentralTema>('acceso');
  const [newFichaPrioridad, setNewFichaPrioridad] = useState<CentralPrioridad>('media');

  const [pendingDiff, setPendingDiff] = useState<{
    diff: CentralDiffResult;
    prev: CentralAlertasSpec | null;
    fromEditor: boolean;
  } | null>(null);
  const [confirmCheckbox, setConfirmCheckbox] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCentral = fuentes[activeCentralId] || fuentes.t42;
  const isConsulta = activeCentral.uso === 'consulta';
  const officialMeta = isOfficialProtectedCentralId(activeCentral.id)
    ? OFFICIAL_AGENCY_REFERENCES[activeCentral.id]
    : null;

  const filteredAvisos = useMemo(() => {
    const q = searchCode.trim().toUpperCase();
    return activeCentral.avisos.filter(
      (a) => (!temaFilter || a.tema === temaFilter) && (!q || a.id.includes(q)),
    );
  }, [activeCentral.avisos, searchCode, temaFilter]);

  const currentAviso = useMemo(
    () => filteredAvisos.find((a) => a.id === selectedAvisoId) || filteredAvisos[0] || null,
    [filteredAvisos, selectedAvisoId],
  );

  const filteredTomo1 = useMemo(() => {
    if (tomoBranchFilter === 'all') return MAMA_OFFICE_CATALOG;
    return MAMA_OFFICE_CATALOG.filter(
      (t) => (t.despachoMeta?.focusBranch || t.scenes[0]?.branch) === tomoBranchFilter,
    );
  }, [tomoBranchFilter]);

  if (!open) return null;

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      setErrorMsg('No se pudo copiar al portapapeles en este navegador.');
    }
  };

  const handleSwitchCentral = (nextId: string) => {
    setActiveCentralId(nextId);
    setSelectedAvisoId('');
    setSearchCode('');
    setTemaFilter('');
    setErrorMsg(null);
    setNotice(null);
    const ok = saveCentralesToStorage(fuentes, nextId);
    if (!ok) setStorageBlocked(true);
  };

  const handleStartEditor = (centralToEdit: CentralAlertasSpec | null) => {
    setErrorMsg(null);
    setNotice(null);
    setPendingDiff(null);
    setConfirmCheckbox(false);
    setEditingPrevCentral(centralToEdit);
    setEdId(centralToEdit?.id || '');
    setEdNombre(centralToEdit?.nombre || '');
    setEdTerritorio(centralToEdit?.territorio || 'AD');
    setEdUso(
      centralToEdit?.uso || (centralToEdit && isOfficialProtectedCentralId(centralToEdit.id) ? 'consulta' : 'propia'),
    );
    setEdLicencia(centralToEdit?.licencia || '');
    setEdAvisos(centralToEdit ? [...centralToEdit.avisos] : []);
    setNewFichaCode('');
    setNewFichaFecha(new Date().toISOString().slice(0, 10));
    setNewFichaTema('acceso');
    setNewFichaPrioridad('media');
    setTab('editor');
  };

  const handleAddDraftFicha = (): CentralAviso[] | null => {
    setErrorMsg(null);
    const candidate: CentralAviso = {
      id: newFichaCode.trim().toUpperCase(),
      fecha: newFichaFecha,
      tema: newFichaTema,
      prioridad: newFichaPrioridad,
    };
    try {
      validarCentral({ ...CENTRAL_EJEMPLO_PLANTILLA, avisos: [...edAvisos, candidate] });
      const next = [candidate, ...edAvisos];
      setEdAvisos(next);
      setNewFichaCode('');
      return next;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Ficha inválida.');
      return null;
    }
  };

  const handleSubmitEditorToReview = () => {
    setErrorMsg(null);
    let workingAvisos = edAvisos;
    if (newFichaCode.trim()) {
      const updated = handleAddDraftFicha();
      if (!updated) return;
      workingAvisos = updated;
    }
    try {
      const clave = edId.trim().toLowerCase();
      if (!editingPrevCentral && Object.prototype.hasOwnProperty.call(fuentes, clave)) {
        throw new Error('Ese código de central ya existe. Ábrela y pulsa «Editar esta central».');
      }
      const prev = Object.prototype.hasOwnProperty.call(fuentes, clave) ? fuentes[clave] : null;
      const candidate = {
        formato: CENTRAL_FORMATO,
        id: clave,
        nombre: edNombre.trim(),
        territorio: edTerritorio.trim().toUpperCase(),
        revision: (prev?.revision || 0) + 1,
        uso: edUso,
        licencia: edLicencia.trim(),
        avisos: workingAvisos,
      };
      const diff = compararCentral(prev, candidate);
      setPendingDiff({ diff, prev, fromEditor: true });
      setConfirmCheckbox(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo validar la central.');
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setNotice(null);
    try {
      if (file.size > 1_500_000) {
        throw new Error('El archivo supera 1,5 MB.');
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const valid = validarCentral(parsed);
      const prev = Object.prototype.hasOwnProperty.call(fuentes, valid.id) ? fuentes[valid.id] : null;
      const diff = compararCentral(prev, valid);
      setPendingDiff({ diff, prev, fromEditor: false });
      setConfirmCheckbox(false);
      setTab('editor');
    } catch (err) {
      setErrorMsg(
        err instanceof SyntaxError
          ? 'JSON incorrecto. La central activa se conserva sin cambios.'
          : err instanceof Error
            ? err.message
            : 'No se pudo importar el archivo JSON.',
      );
    }
  };

  const handleCommitReviewedCentral = () => {
    if (!pendingDiff || !confirmCheckbox) return;
    const committed = pendingDiff.diff.c;
    const nextFuentes = { ...fuentes, [committed.id]: committed };
    const saved = saveCentralesToStorage(nextFuentes, committed.id);
    setFuentes(nextFuentes);
    setActiveCentralId(committed.id);
    setSelectedAvisoId('');
    setPendingDiff(null);
    setConfirmCheckbox(false);
    setTab('central');
    setErrorMsg(null);
    if (!saved) {
      setStorageBlocked(true);
      setNotice('Central cargada temporalmente (sin guardado local). Exporta el JSON antes de cerrar.');
    } else {
      setNotice(
        `Central «${committed.nombre} (${committed.territorio})» · revisión ${committed.revision} guardada. Se conservan las historias y partidas previas.`,
      );
    }
  };

  const handleGenerateSimulacro = (aviso: CentralAviso) => {
    setErrorMsg(null);
    setNotice(null);
    try {
      if (activeCentral.uso === 'consulta') {
        throw new Error('Fuente en modo solo consulta. Falta autorización escrita para adaptar fichas.');
      }
      const nextEdicion = Object.values(existingTrees).reduce((acc, t) => {
        const f = t.despachoMeta?.ficha;
        if (f && f.central === activeCentral.id && f.id === aviso.id && Number.isSafeInteger(f.edicion)) {
          return Math.max(acc, f.edicion + 1);
        }
        return acc;
      }, 0);
      const sem = mintGuardiaSeed();
      const tree = crearSimulacroDesdeCentral(activeCentral, aviso.id, sem, nextEdicion);
      onOpenTreeInConsole(
        tree,
        (tree.despachoMeta?.boardSize as GoBoardSize) || 9,
        `Simulacro generado desde «${activeCentral.nombre} (${activeCentral.territorio})» · Ficha ${aviso.id} · Edición ${nextEdicion + 1} · Semilla ${sem}.`,
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo generar el simulacro.');
    }
  };

  const handleOpenCatalogTree = (tree: StoryTreeSpec) => {
    const boardSize = (tree.despachoMeta?.boardSize as GoBoardSize) || 9;
    onOpenTreeInConsole(
      tree,
      boardSize,
      `Expediente de Mama Office · Tomo I abierto en Consola Unificada: «${tree.title}» (/subroot hidratado).`,
    );
    onClose();
  };

  const matchingPreviousEditions = currentAviso
    ? Object.values(existingTrees).filter(
        (t) =>
          t.despachoMeta?.ficha?.central === activeCentral.id &&
          t.despachoMeta?.ficha?.id === currentAviso.id,
      )
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mama-central-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#D4C5AA] bg-[#FAF7F0] text-[#1F2421] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD3C0] bg-[#F1ECE1] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-amber-900">
              <Shield className="h-3.5 w-3.5" />
              <span>Mama Office · Guardia de los Angelitos · t42-central-v1</span>
            </div>
            <h2 id="mama-central-modal-title" className="mt-0.5 font-serif text-xl font-bold tracking-tight">
              Central de Alertas (AD / ES) y Biblioteca Tomo I
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9B99B] bg-[#FAF7F0] px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-amber-50"
            >
              <Upload className="h-3.5 w-3.5 text-amber-800" />
              <span>Importar central JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Central de Alertas y Mama Office"
              className="rounded-lg border border-[#D5C9B4] bg-[#FAF7F0] p-1.5 text-stone-700 hover:bg-stone-200/70"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3D9C6] bg-[#F5F0E4] px-6 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPendingDiff(null);
                setTab('central');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                tab === 'central'
                  ? 'bg-stone-900 text-amber-50 shadow-sm'
                  : 'text-stone-700 hover:bg-[#EAE1CE]'
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Central de Alertas ({Object.keys(fuentes).length})</span>
            </button>
            <button
              type="button"
              onClick={() => handleStartEditor(null)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                tab === 'editor'
                  ? 'bg-stone-900 text-amber-50 shadow-sm'
                  : 'text-stone-700 hover:bg-[#EAE1CE]'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{pendingDiff ? 'Revisión de cambios' : 'Nueva / Editar central'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingDiff(null);
                setTab('tomo1');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                tab === 'tomo1'
                  ? 'bg-stone-900 text-amber-50 shadow-sm'
                  : 'text-stone-700 hover:bg-[#EAE1CE]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Biblioteca Mama Office · Tomo I ({MAMA_OFFICE_CATALOG.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingDiff(null);
                setTab('top144');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                tab === 'top144'
                  ? 'bg-stone-900 text-amber-50 shadow-sm'
                  : 'text-stone-700 hover:bg-[#EAE1CE]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Matriz 144×144 · Árbol de Puck</span>
            </button>
          </div>

          <span className="font-mono text-[11px] text-stone-600">
            Solo etiquetas editoriales · Cero datos personales · 100% IA-less
          </span>
        </div>

        {/* Feedback banners */}
        {(errorMsg || notice || storageBlocked) && (
          <div className="space-y-1.5 border-b border-[#E3D9C6] bg-[#FCFBF7] px-6 py-2.5 text-xs">
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-700/30 bg-rose-50 px-3 py-2 text-rose-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {notice && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-700/30 bg-emerald-50 px-3 py-2 text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{notice}</span>
              </div>
            )}
            {storageBlocked && (
              <div className="text-[11px] text-amber-900">
                El almacenamiento local de centrales no está disponible en esta sesión. Exporta la central en JSON antes de cerrar.
              </div>
            )}
          </div>
        )}

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* TAB 1: CENTRAL DE ALERTAS */}
          {tab === 'central' && (
            <div className="space-y-5">
              {/* Central Selector Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD3C0] bg-[#F3EDE0] p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                    Central activa:
                  </span>
                  {Object.values(fuentes).map((c) => {
                    const active = c.id === activeCentral.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSwitchCentral(c.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-stone-900 bg-stone-900 text-amber-50'
                            : 'border-[#CFC2AA] bg-[#FAF7F0] text-stone-800 hover:border-amber-800/60'
                        }`}
                      >
                        {c.uso === 'consulta' && <Lock className="h-3 w-3 opacity-80" />}
                        <span>
                          {c.nombre} · {c.territorio}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        'plantilla-central.json',
                        JSON.stringify(CENTRAL_EJEMPLO_PLANTILLA, null, 2),
                        'application/json',
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-2.5 py-1 text-[11px] font-semibold text-stone-800 hover:bg-amber-50"
                  >
                    <FileJson className="h-3.5 w-3.5 text-amber-800" />
                    <span>Plantilla JSON</span>
                  </button>

                  {activeCentral.id !== 't42' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEditor(activeCentral)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-2.5 py-1 text-[11px] font-semibold text-stone-800 hover:bg-amber-50"
                      >
                        <span>Editar esta central</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            `${activeCentral.id}-r${activeCentral.revision}.json`,
                            JSON.stringify(activeCentral, null, 2),
                            'application/json',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-2.5 py-1 text-[11px] font-semibold text-stone-800 hover:bg-amber-50"
                      >
                        <Download className="h-3.5 w-3.5 text-amber-800" />
                        <span>Exportar central</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Active Central Metadata Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3D9C6] pb-3 text-xs text-stone-700">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-amber-800/30 bg-amber-50 px-2 py-0.5 font-semibold text-amber-950">
                    {CENTRAL_USOS[activeCentral.uso]}
                  </span>
                  <span className="font-mono">Revisión {activeCentral.revision}</span>
                  <span>·</span>
                  <span>{activeCentral.licencia}</span>
                </div>
                <span className="font-mono text-[11px] text-stone-500">
                  {activeCentral.avisos.length} ficha(s)
                </span>
              </div>

              {/* Official Agency Consultation & Compliance Panel (ANC-AD / CCN-CERT) */}
              {officialMeta && (
                <div className="space-y-4 rounded-xl border border-amber-800/30 bg-[#F4ECE0] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-widest text-amber-900">
                        {officialMeta.shortName} · {officialMeta.territoryLabel}
                      </div>
                      <h3 className="mt-0.5 font-serif text-lg font-bold text-stone-900">
                        {isConsulta
                          ? `Consulta de fuentes públicas (${officialMeta.fullName})`
                          : `Fichas autorizadas importadas · ${officialMeta.shortName}`}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-700">
                        {isConsulta
                          ? 'La adaptación está bloqueada hasta disponer de autorización escrita expresa. La consulta de índices y boletines públicos se realiza directamente en el portal oficial, fuera del juego.'
                          : 'Se aplica la referencia de permiso declarada al importar. Este simulacro educativo es completamente independiente del organismo.'}
                      </p>
                      <p className="mt-1 text-[11px] text-stone-600">{officialMeta.scopeSummary}</p>
                    </div>

                    {isConsulta && (
                      <button
                        type="button"
                        onClick={() => handleSwitchCentral('t42')}
                        className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 hover:bg-stone-800 whitespace-nowrap"
                      >
                        Volver a Guardia de la Finca (AD)
                      </button>
                    )}
                  </div>

                  {/* Copyable Official Reference URLs (no hotlinking / no scraping) */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                      Direcciones oficiales de referencia (copiar en el navegador):
                    </div>
                    <div className="grid gap-1.5">
                      {officialMeta.referenceUrls.map((ref) => {
                        const copyId = `${officialMeta.centralId}-${ref.url}`;
                        return (
                          <div
                            key={ref.url}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D8CEBC] bg-[#FAF7F0] px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-stone-800">{ref.label}: </span>
                              <code className="break-all font-mono text-[11px] text-amber-950">{ref.url}</code>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyText(copyId, ref.url)}
                              className="inline-flex items-center gap-1 rounded border border-[#CFC2AA] px-2 py-0.5 text-[11px] font-semibold text-stone-700 hover:bg-amber-50 shrink-0"
                            >
                              {copiedKey === copyId ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-700" />
                                  <span>Copiado</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copiar</span>
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Formal Written Authorization Request Letter */}
                  <details className="rounded-lg border border-[#D8CEBC] bg-[#FAF7F0] p-3">
                    <summary className="cursor-pointer select-none text-xs font-semibold text-stone-900">
                      {officialMeta.letterTitle}
                    </summary>
                    <pre className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#E6DCCB] bg-[#FCFBF7] p-3 font-sans text-xs leading-relaxed text-stone-800">
                      {officialMeta.letterBody}
                    </pre>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadTextFile(officialMeta.letterFileName, officialMeta.letterBody)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 hover:bg-stone-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Descargar {officialMeta.letterFileName}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyText(`letter-${officialMeta.centralId}`, officialMeta.letterBody)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-amber-50"
                      >
                        {copiedKey === `letter-${officialMeta.centralId}` ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                            <span>Carta copiada</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copiar texto</span>
                          </>
                        )}
                      </button>
                      {officialMeta.staticAssetHref && (
                        <a
                          href={officialMeta.staticAssetHref}
                          download="Solicitud-CCN-CERT.txt"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#CFC2AA] px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-amber-50"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>Adjunto original (.txt)</span>
                        </a>
                      )}
                    </div>
                  </details>
                </div>
              )}

              {/* Alert Cards Browser + Detail Generator */}
              {activeCentral.avisos.length > 0 ? (
                <div className="grid gap-4 lg:grid-cols-12">
                  {/* Left: Search, theme filter & cards list */}
                  <div className="space-y-2.5 lg:col-span-5">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-500" />
                        <input
                          type="text"
                          value={searchCode}
                          onChange={(e) => setSearchCode(e.target.value)}
                          placeholder="Buscar código..."
                          aria-label="Buscar ficha por código"
                          className="w-full rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] py-1.5 pl-8 pr-2.5 font-mono text-xs"
                        />
                      </div>
                      <select
                        value={temaFilter}
                        onChange={(e) => setTemaFilter(e.target.value as CentralTema | '')}
                        aria-label="Filtrar por tema"
                        className="rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Todos los temas</option>
                        {(Object.keys(CENTRAL_TEMAS) as CentralTema[]).map((t) => (
                          <option key={t} value={t}>
                            {CENTRAL_TEMAS[t]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                      {filteredAvisos.length === 0 ? (
                        <div className="rounded-xl border border-[#DDD3C0] bg-[#FCFBF7] p-4 text-xs text-stone-600">
                          No hay coincidencias. Prueba otro código o cambia el tema.
                        </div>
                      ) : (
                        filteredAvisos.map((a) => {
                          const selected = currentAviso?.id === a.id;
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => setSelectedAvisoId(a.id)}
                              className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                                selected
                                  ? 'border-stone-900 bg-amber-50/90'
                                  : 'border-[#DDD3C0] bg-[#FCFBF7] hover:border-amber-800/50'
                              }`}
                            >
                              <div>
                                <div className="font-mono text-[11px] text-stone-600">
                                  {a.id} · {formatearFechaES(a.fecha)}
                                </div>
                                <div className="mt-0.5 text-xs font-semibold text-stone-900">
                                  {CENTRAL_TEMAS[a.tema]}
                                </div>
                              </div>
                              <span
                                className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${getPriorityTone(
                                  a.prioridad,
                                )}`}
                              >
                                {formatearPrioridad(a.prioridad)}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Right: Selected Card Detail + Generate Button */}
                  <div className="rounded-xl border border-[#DDD3C0] bg-[#FCFBF7] p-5 lg:col-span-7">
                    {currentAviso ? (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-amber-900">
                            {currentAviso.id} / {formatearFechaES(currentAviso.fecha)}
                          </span>
                          <span
                            className={`rounded border px-2.5 py-0.5 text-[11px] font-bold uppercase ${getPriorityTone(
                              currentAviso.prioridad,
                            )}`}
                          >
                            Prioridad {formatearPrioridad(currentAviso.prioridad)}
                          </span>
                        </div>

                        <div>
                          <h3 className="font-serif text-2xl font-bold text-stone-900">
                            {CENTRAL_TEMAS[currentAviso.tema]}
                          </h3>
                          <p className="mt-2 font-serif text-sm leading-relaxed text-stone-700">
                            {CENTRAL_TEMA_DESCRIPCIONES[currentAviso.tema]}
                          </p>
                        </div>

                        {isConsulta ? (
                          <div className="rounded-lg border border-amber-700/30 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                            Solo consulta. La generación de simulacros está desactivada para esta fuente hasta disponer de autorización expresa.
                          </div>
                        ) : (
                          <div className="space-y-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleGenerateSimulacro(currentAviso)}
                              className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-amber-50 transition hover:bg-stone-800"
                            >
                              <Sparkles className="h-4 w-4 text-amber-300" />
                              <span>
                                {matchingPreviousEditions.length > 0
                                  ? 'Generar otra historia y abrir en Consola →'
                                  : 'Generar historia y abrir en Consola →'}
                              </span>
                            </button>
                            <p className="text-[11px] leading-relaxed text-stone-600">
                              Puck redacta un simulacro original de ficción con semilla propia, /subroot hidratado y ficha de procedencia no personal. La prioridad del aviso y la saturación de /subroot son independientes.
                            </p>
                          </div>
                        )}

                        {matchingPreviousEditions.length > 0 && (
                          <div className="border-t border-[#E3D9C6] pt-3">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                              Ediciones ya cargadas en esta sesión ({matchingPreviousEditions.length})
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {matchingPreviousEditions.slice(-4).reverse().map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => handleOpenCatalogTree(t)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4C5AA] bg-[#F5F0E4] px-2.5 py-1 text-xs font-medium text-stone-800 hover:bg-amber-50"
                                >
                                  <Play className="h-3 w-3 text-amber-800" />
                                  <span>{t.title}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-xs text-stone-600">Selecciona una ficha para inspeccionarla.</div>
                    )}
                  </div>
                </div>
              ) : (
                !officialMeta && (
                  <div className="rounded-xl border border-[#DDD3C0] bg-[#FCFBF7] p-5 text-xs text-stone-600">
                    Esta central no contiene fichas activas en la revisión {activeCentral.revision}.
                  </div>
                )
              )}

              {/* Editorial Boundary Note */}
              <details className="rounded-xl border border-[#DDD3C0] bg-[#F5F0E4] p-3.5 text-xs text-stone-700">
                <summary className="cursor-pointer font-semibold text-stone-900">
                  Cómo incorporar una central propia o autorizada (t42-central-v1)
                </summary>
                <div className="mt-2 space-y-1.5 leading-relaxed">
                  <p>
                    Importa una instantánea JSON con la plantilla de T42. Cada ficha admite únicamente código público o ficticio, fecha (AAAA-MM-DD), tema y prioridad. Evita nombres de personas, ubicaciones internas, credenciales y boletines literales.
                  </p>
                  <p>
                    Para actualizar, conserva el identificador de la central, incrementa el número de revisión e incluye todas las fichas vigentes: la aplicación mostrará altas, cambios y bajas antes de guardar. Los relatos y partidas creados previamente se conservan intactos.
                  </p>
                  <p className="font-mono text-[11px] text-stone-600">
                    Temas válidos: {Object.keys(CENTRAL_TEMAS).join(', ')} · Prioridades: {CENTRAL_NIVELES.join(', ')} · Modalidades: propia, autorizada, consulta.
                  </p>
                </div>
              </details>
            </div>
          )}

          {/* TAB 2: EDITOR + SNAPSHOT DIFF REVIEW */}
          {tab === 'editor' && (
            <div className="space-y-5">
              {pendingDiff ? (
                <div className="space-y-4 rounded-xl border border-[#D4C5AA] bg-[#FCFBF7] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-900">
                        Revisión obligatoria · Revisión {pendingDiff.diff.c.revision} · {pendingDiff.diff.c.territorio}
                      </span>
                      <h3 className="mt-0.5 font-serif text-xl font-bold text-stone-900">
                        {pendingDiff.diff.c.nombre}
                      </h3>
                      <p className="text-xs text-stone-600">
                        {CENTRAL_USOS[pendingDiff.diff.c.uso]} · {pendingDiff.diff.c.licencia}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className="rounded border border-emerald-700/30 bg-emerald-50 px-2 py-1 font-semibold text-emerald-900">
                        +{pendingDiff.diff.nuevas} alta(s)
                      </span>
                      <span className="rounded border border-amber-700/30 bg-amber-50 px-2 py-1 font-semibold text-amber-900">
                        ~{pendingDiff.diff.cambios} cambio(s)
                      </span>
                      <span className="rounded border border-rose-700/30 bg-rose-50 px-2 py-1 font-semibold text-rose-900">
                        -{pendingDiff.diff.bajas} baja(s)
                      </span>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-stone-600">
                    Esta revisión sustituirá la lista activa de la central «{pendingDiff.diff.c.id}». Cada relato ya generado conserva la referencia y el permiso declarados en su creación. La aplicación no certifica cumplimiento legal.
                  </p>

                  <details open className="rounded-lg border border-[#E3D9C6] bg-[#F7F3EA] p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-stone-900">
                      Revisar fichas vigentes ({pendingDiff.diff.c.avisos.length}) y bajas ({pendingDiff.diff.bajas})
                    </summary>
                    <div className="mt-2 max-h-48 space-y-1 overflow-y-auto font-mono text-[11px]">
                      {pendingDiff.diff.c.avisos.map((f) => (
                        <div key={f.id} className="text-stone-800">
                          {f.id} · {f.fecha} · {CENTRAL_TEMAS[f.tema]} · {formatearPrioridad(f.prioridad)}
                        </div>
                      ))}
                      {pendingDiff.diff.bajaIds.map((id) => (
                        <div key={`baja-${id}`} className="font-semibold text-rose-800">
                          Baja · {id}
                        </div>
                      ))}
                    </div>
                  </details>

                  <label className="flex items-start gap-2.5 rounded-lg border border-amber-800/30 bg-amber-50/70 p-3 text-xs text-stone-900">
                    <input
                      type="checkbox"
                      checked={confirmCheckbox}
                      onChange={(e) => setConfirmCheckbox(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      {pendingDiff.diff.c.uso === 'consulta'
                        ? 'Confirmo que estas fichas pueden almacenarse localmente solo para consulta.'
                        : 'Confirmo que puedo usar estas fichas para generar simulacros de ficción y guardar su referencia editorial. He revisado las condiciones aplicables en mi territorio.'}
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!confirmCheckbox}
                      onClick={handleCommitReviewedCentral}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-amber-50 transition hover:bg-stone-800 disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Guardar central</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const backToEditor = pendingDiff.fromEditor;
                        setPendingDiff(null);
                        setConfirmCheckbox(false);
                        if (!backToEditor) setTab('central');
                      }}
                      className="rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-stone-900">
                        {editingPrevCentral
                          ? `Actualizar central · ${editingPrevCentral.nombre} (revisión ${editingPrevCentral.revision + 1})`
                          : 'Nueva central de alertas (t42-central-v1)'}
                      </h3>
                      <p className="text-xs text-stone-600">
                        Solo datos ficticios o autorizados. Código en minúsculas sin espacios; territorio en 2 letras (ej. AD o ES).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('central')}
                      className="rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      Volver a Centrales
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-stone-700">Código de central</span>
                      <input
                        type="text"
                        value={edId}
                        disabled={Boolean(editingPrevCentral)}
                        onChange={(e) => setEdId(e.target.value)}
                        placeholder="ej. finca-andorra"
                        maxLength={40}
                        className="w-full rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-3 py-1.5 font-mono text-xs disabled:opacity-60"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-stone-700">Nombre</span>
                      <input
                        type="text"
                        value={edNombre}
                        disabled={Boolean(editingPrevCentral && isOfficialProtectedCentralId(editingPrevCentral.id))}
                        onChange={(e) => setEdNombre(e.target.value)}
                        placeholder="Nombre breve de la central"
                        maxLength={62}
                        className="w-full rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-3 py-1.5 text-xs disabled:opacity-60"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-stone-700">Territorio (ISO-2)</span>
                      <input
                        type="text"
                        value={edTerritorio}
                        disabled={Boolean(editingPrevCentral)}
                        onChange={(e) => setEdTerritorio(e.target.value.toUpperCase())}
                        placeholder="AD"
                        maxLength={2}
                        className="w-full rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-3 py-1.5 font-mono text-xs disabled:opacity-60"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-stone-700">Modalidad de uso</span>
                      <select
                        value={edUso}
                        onChange={(e) => setEdUso(e.target.value as CentralUso)}
                        className="w-full rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-3 py-1.5 text-xs"
                      >
                        {(Object.keys(CENTRAL_USOS) as CentralUso[]).map((u) => (
                          <option
                            key={u}
                            value={u}
                            disabled={
                              u === 'propia' &&
                              Boolean(editingPrevCentral && isOfficialProtectedCentralId(editingPrevCentral.id))
                            }
                          >
                            {CENTRAL_USOS[u]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-xs sm:col-span-2">
                      <span className="font-semibold text-stone-700">Referencia de licencia / permiso</span>
                      <input
                        type="text"
                        value={edLicencia}
                        onChange={(e) => setEdLicencia(e.target.value)}
                        placeholder="Ej. Ficción propia para uso local · o referencia escrita de autorización"
                        maxLength={160}
                        className="w-full rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-3 py-1.5 text-xs"
                      />
                    </label>
                  </div>

                  {/* Add Alert Card Row */}
                  <div className="rounded-xl border border-[#DDD3C0] bg-[#F3EDE0] p-4">
                    <div className="text-xs font-semibold text-stone-800">
                      Añadir ficha a la revisión {(editingPrevCentral?.revision || 0) + 1}
                    </div>
                    <div className="mt-2.5 grid gap-2.5 sm:grid-cols-5">
                      <input
                        type="text"
                        value={newFichaCode}
                        onChange={(e) => setNewFichaCode(e.target.value.toUpperCase())}
                        placeholder="Código (ej. AD-01)"
                        maxLength={40}
                        className="rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-2.5 py-1.5 font-mono text-xs"
                      />
                      <input
                        type="date"
                        value={newFichaFecha}
                        onChange={(e) => setNewFichaFecha(e.target.value)}
                        className="rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-2.5 py-1.5 font-mono text-xs"
                      />
                      <select
                        value={newFichaTema}
                        onChange={(e) => setNewFichaTema(e.target.value as CentralTema)}
                        className="rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-2.5 py-1.5 text-xs"
                      >
                        {(Object.keys(CENTRAL_TEMAS) as CentralTema[]).map((t) => (
                          <option key={t} value={t}>
                            {CENTRAL_TEMAS[t]}
                          </option>
                        ))}
                      </select>
                      <select
                        value={newFichaPrioridad}
                        onChange={(e) => setNewFichaPrioridad(e.target.value as CentralPrioridad)}
                        className="rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] px-2.5 py-1.5 text-xs"
                      >
                        {CENTRAL_NIVELES.map((p) => (
                          <option key={p} value={p}>
                            {formatearPrioridad(p)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddDraftFicha}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-900 bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 hover:bg-stone-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Añadir</span>
                      </button>
                    </div>

                    {edAvisos.length > 0 && (
                      <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto">
                        {edAvisos.map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#D8CEBC] bg-[#FAF7F0] px-3 py-1.5 text-xs"
                          >
                            <span className="font-mono text-[11px]">
                              {a.id} · {formatearFechaES(a.fecha)} · {CENTRAL_TEMAS[a.tema]} ·{' '}
                              {formatearPrioridad(a.prioridad)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEdAvisos((prev) => prev.filter((item) => item.id !== a.id))}
                              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-rose-800 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Quitar</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSubmitEditorToReview}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-amber-50 hover:bg-stone-800"
                    >
                      <span>Revisar cambios (altas / cambios / bajas) →</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: BIBLIOTECA MAMA OFFICE TOMO I (002–010) */}
          {tab === 'tomo1' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-stone-900">
                    El curso de las cosas perdidas · Tomo I (Expedientes 002–010)
                  </h3>
                  <p className="text-xs text-stone-600">
                    Todos los expedientes se abren en la Consola Unificada con archivos de solo lectura hidratados en /subroot.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setTomoBranchFilter('all')}
                    className={`rounded-lg border px-2.5 py-1 font-medium ${
                      tomoBranchFilter === 'all'
                        ? 'border-stone-900 bg-stone-900 text-amber-50'
                        : 'border-[#D4C5AA] bg-[#FCFBF7] text-stone-700'
                    }`}
                  >
                    Todas ({MAMA_OFFICE_CATALOG.length})
                  </button>
                  {INVARIANT_BRANCHES.map((branch) => (
                    <button
                      key={branch}
                      type="button"
                      onClick={() => setTomoBranchFilter(branch)}
                      className={`rounded-lg border px-2.5 py-1 font-medium ${
                        tomoBranchFilter === branch
                          ? 'border-stone-900 bg-stone-900 text-amber-50'
                          : 'border-[#D4C5AA] bg-[#FCFBF7] text-stone-700'
                      }`}
                    >
                      {BRANCH_META[branch].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {filteredTomo1.map((tree) => {
                  const focus = tree.despachoMeta?.focusBranch || tree.scenes[0]?.branch || 'data';
                  const evCount = Object.keys(tree.evidences).length;
                  return (
                    <div
                      key={tree.id}
                      className="flex flex-col justify-between rounded-xl border border-[#DDD3C0] bg-[#FCFBF7] p-4 transition hover:border-amber-800/50"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono font-semibold text-amber-900">
                            {tree.caseBadge || 'Mama Office'}
                          </span>
                          <span className="rounded border border-[#D8CEBC] bg-[#F3EDE0] px-2 py-0.5 font-medium text-stone-700">
                            {BRANCH_META[focus].label}
                          </span>
                        </div>
                        <h4 className="mt-1.5 font-serif text-base font-bold text-stone-900">{tree.title}</h4>
                        <p className="mt-1 text-xs leading-relaxed text-stone-600">{tree.subtitle}</p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DCCB] pt-3">
                        <span className="font-mono text-[11px] text-stone-500">
                          {evCount} piezas en /subroot · {tree.opBudget ?? 18} ops
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenCatalogTree(tree)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-amber-50 hover:bg-stone-800"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>Abrir en Consola</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Direct Document & Offline Bundle Downloads */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DDD3C0] bg-[#F3EDE0] px-4 py-3 text-xs">
                <span className="text-stone-700">
                  Documentos de referencia y edición HTML autónoma sin conexión:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadTextFile('Solicitud-ANC-AD.txt', SOLICITUD_ANC_AD_TEXT)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C9B99B] bg-[#FAF7F0] px-2.5 py-1 font-semibold text-stone-800 hover:bg-amber-50"
                  >
                    <FileText className="h-3.5 w-3.5 text-amber-800" />
                    <span>Solicitud ANC-AD (.txt)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTextFile('Solicitud-CCN-CERT.txt', SOLICITUD_CCN_CERT_TEXT)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C9B99B] bg-[#FAF7F0] px-2.5 py-1 font-semibold text-stone-800 hover:bg-amber-50"
                  >
                    <FileText className="h-3.5 w-3.5 text-amber-800" />
                    <span>Solicitud CCN-CERT (.txt)</span>
                  </button>
                  <a
                    href="/assets/aistudio/Mama-Office_948173e3.html"
                    download="Mama-Office.html"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C9B99B] bg-[#FAF7F0] px-2.5 py-1 font-semibold text-stone-800 hover:bg-amber-50"
                  >
                    <Download className="h-3.5 w-3.5 text-amber-800" />
                    <span>Mama-Office.html (offline)</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MATRIZ 144×144 · ÁRBOL FORMATIVO DIRIGIDO DE PUCK */}
          {tab === 'top144' && (
            <FoxTop144PuckTab
              playerAxes={playerAxes}
              trainingProfile={trainingProfile}
              recordedPuckChoices={recordedPuckChoices}
              onOpenTreeInConsole={(tree, recommendedBoardSize, customNotice) => {
                onOpenTreeInConsole(tree, recommendedBoardSize, customNotice);
                onClose();
              }}
              onDownloadTextFile={downloadTextFile}
            />
          )}
        </div>
      </div>
    </div>
  );
};
