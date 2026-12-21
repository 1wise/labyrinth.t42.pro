import React, { useState } from 'react';
import {
  X,
  FolderPlus,
  ImagePlus,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  Layers,
  Upload,
} from 'lucide-react';
import {
  BRANCH_META,
  EI_GO_RELEASE,
  INVARIANT_BRANCHES,
  validateAndNormalizeStoryTree,
  type BoardSemaphore,
  type InvariantBranch,
  type StaticImageManifestItem,
  type StoryTreeSpec,
} from '../engine/phase2Engine';

interface IaLessCollectorModalProps {
  open: boolean;
  onClose: () => void;
  availableTrees: StoryTreeSpec[];
  imagesLibrary: StaticImageManifestItem[];
  onTreeCollected: (tree: StoryTreeSpec) => void;
  onImageCollected: (image: StaticImageManifestItem) => void;
  onSelectTree: (treeId: string) => void;
}

const SAMPLE_IA_LESS_TREE = {
  id: 'cronica_farol_cuatro_ramas',
  title: 'Crónica del Farol Apagado (Ejemplo IA-less · 4 Ramas)',
  subtitle: 'Árbol recolectado para sesiones sin IA externa respetando data, sys, monitor y risk_analysis.',
  evidences: {
    E1_DATA: {
      id: 'E1_DATA',
      code: 'E1-DATA',
      stage: 'gentoo',
      branch: 'data',
      originId: 'origin_registro_farol',
      title: 'Libro de guardia del portón (folio 12)',
      excerpt: 'Asiento sellado a las 21:04: el portón sur permaneció cerrado con doble llave.',
    },
    E2_SYS: {
      id: 'E2_SYS',
      code: 'E2-SYS',
      stage: 'gentoo',
      branch: 'sys',
      originId: 'origin_reloj_taller',
      title: 'Parte de relojería del taller',
      excerpt: 'El reloj de péndulo del taller se atrasó 14 minutos; la hora real del cierre era 21:18.',
    },
    E3_MON: {
      id: 'E3_MON',
      code: 'E3-MON',
      stage: 'alpine',
      branch: 'monitor',
      originId: 'origin_ronda_jardin',
      title: 'Ronda de linternas del jardín',
      excerpt: 'El vigilante anotó un reflejo en el estanque sin pasos en la grava.',
    },
    E4_RISK: {
      id: 'E4_RISK',
      code: 'E4-RISK',
      stage: 'alawise',
      branch: 'risk_analysis',
      originId: 'origin_acta_riesgo',
      title: 'Acta de cierre de riesgo de la finca',
      excerpt: 'Sin intrusión verificada: solo un eco visual provocado por el espejo de jardín.',
    },
  },
  initialClaims: [
    {
      id: 'cl_farol_data',
      branch: 'data',
      claimType: 'false_fact',
      title: 'Falso hecho · «El portón sur se abrió a las 21:00»',
      statement: 'Un rumor sostiene que el libro de guardia registró una apertura nocturna.',
      originId: 'origin_registro_farol',
      mimetic: false,
      depth: 0,
      libertiesRequired: ['E1_DATA'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Lectura apresurada del folio',
      rectificationHint: 'Rodea con E1_DATA del cuaderno.',
    },
    {
      id: 'cl_farol_sys',
      branch: 'sys',
      claimType: 'hallucination',
      title: 'Alucinación · «La marca horaria del taller prueba desfase malicioso»',
      statement: 'Miniyo.v2 insinúa manipulación del reloj cuando solo hubo atraso mecánico.',
      originId: 'origin_reloj_taller',
      mimetic: false,
      depth: 0,
      libertiesRequired: ['E2_SYS'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Atribución maliciosa por defecto',
      rectificationHint: 'Rodea con E2_SYS.',
    },
    {
      id: 'cl_farol_mon',
      branch: 'monitor',
      claimType: 'mimetic_echo',
      title: 'Eco mimético · «Dos sombras distintas en el estanque»',
      statement: 'El reflejo del estanque repite el mismo farol como si fueran dos intrusos.',
      originId: 'origin_ronda_jardin',
      mimetic: true,
      depth: 1,
      libertiesRequired: ['E3_MON', 'audit_origin'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Doble conteo por reflejo especular',
      rectificationHint: 'Coteja el originId y aplica E3_MON.',
    },
    {
      id: 'cl_farol_risk',
      branch: 'risk_analysis',
      claimType: 'false_fact',
      title: 'Falso hecho · «Procede declarar brecha total de la finca»',
      statement: 'Se exige sellar toda la casa antes de contrastar las cuatro ramas.',
      originId: 'origin_acta_riesgo',
      mimetic: false,
      depth: 0,
      libertiesRequired: ['E4_RISK'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Alarma prematura sin verificación',
      rectificationHint: 'Rodea con E4_RISK.',
    },
  ],
  scenes: [
    {
      id: 'scene_farol_inicio',
      index: 0,
      stage: 'gentoo',
      branch: 'data',
      title: 'El portón sur y el reloj del taller',
      visualRef: 'img_green_data_archivo',
      puckVisualAnchor: 'Farol cálido sobre el libro de guardia abierto en la finca.',
      revealsEvidenceIds: ['E1_DATA', 'E2_SYS'],
      body: [
        'La finca amanece en calma, pero el espejo de Miniyo.v2 asegura que alguien cruzó el portón sur de madrugada.',
        'Tu cuaderno registra dos comprobaciones inmediatas: el libro de guardia (E1_DATA) y el parte del relojero (E2_SYS).',
      ],
      marianeNote: 'Contrasta primero datos y sistema antes de aceptar una intrusión.',
      options: [
        {
          id: 'opt_farol_ronda',
          label: 'Avanzar al estanque y revisar la ronda de vigilancia (monitor · risk_analysis)',
          nextSceneId: 'scene_farol_cierre',
          branch: 'monitor',
          resolvesProofOriginId: 'origin_registro_farol',
        },
      ],
    },
    {
      id: 'scene_farol_cierre',
      index: 1,
      stage: 'alawise',
      branch: 'risk_analysis',
      title: 'Reflejo en el estanque y cierre del acta',
      visualRef: 'img_amber_monitor_estanque',
      puckVisualAnchor: 'Estanque crepuscular que duplica un único farol en dos luces gemelas.',
      revealsEvidenceIds: ['E3_MON', 'E4_RISK'],
      isTerminal: true,
      body: [
        'Al llegar al linde del bosque descubres la ronda de linternas (E3_MON) y el acta de cierre de riesgo (E4_RISK).',
        'Rodea y desacredita las cuatro afirmaciones en la Mesa de Cerco para dar por cerrada la crónica.',
      ],
      marianeNote: 'Las cuatro ramas quedan cubiertas con pruebas verificables y sin necesidad de IA externa.',
      options: [
        {
          id: 'opt_farol_volver',
          label: 'Volver al portón sur para revisar el libro de guardia (sin penalización)',
          nextSceneId: 'scene_farol_inicio',
          branch: 'data',
          isRevisit: true,
        },
      ],
    },
  ],
};

export const IaLessCollectorModal: React.FC<IaLessCollectorModalProps> = ({
  open,
  onClose,
  availableTrees,
  imagesLibrary,
  onTreeCollected,
  onImageCollected,
  onSelectTree,
}) => {
  const [activeTab, setActiveTab] = useState<'trees' | 'images'>('trees');
  const [treeJsonInput, setTreeJsonInput] = useState<string>('');
  const [treeAuthor, setTreeAuthor] = useState<string>('Comunidad t42 · Archivo IA-less');
  const [treeLicense, setTreeLicense] = useState<string>('CC-BY-SA-4.0');
  const [treeFeedback, setTreeFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [submittingTree, setSubmittingTree] = useState(false);

  // Image collector form
  const [imgId, setImgId] = useState('');
  const [imgTitle, setImgTitle] = useState('');
  const [imgSemaphore, setImgSemaphore] = useState<BoardSemaphore>('green_finca');
  const [imgBranch, setImgBranch] = useState<InvariantBranch>('data');
  const [imgLocalPath, setImgLocalPath] = useState('/assets/library/green_finca/finca_verde_epoque.jpg');
  const [imgAuthor, setImgAuthor] = useState('Colección Wikimedia / Archivo local');
  const [imgLicense, setImgLicense] = useState('Public Domain / CC0');
  const [imgFeedback, setImgFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [submittingImg, setSubmittingImg] = useState(false);

  if (!open) return null;

  const handleLoadSampleTree = () => {
    setTreeJsonInput(JSON.stringify(SAMPLE_IA_LESS_TREE, null, 2));
    setTreeFeedback({ kind: 'ok', text: 'Plantilla de 4 ramas cargada. Pulsa «Validar y recolectar árbol».' });
  };

  const handleImportTree = async () => {
    setTreeFeedback(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(treeJsonInput);
    } catch {
      setTreeFeedback({ kind: 'err', text: 'El texto no es un JSON válido. Revisa llaves y comillas.' });
      return;
    }

    const validation = validateAndNormalizeStoryTree(parsed);
    if (!validation.ok || !validation.tree) {
      setTreeFeedback({ kind: 'err', text: validation.error || 'No cumple el contrato de las 4 ramas invariantes.' });
      return;
    }

    setSubmittingTree(true);
    try {
      const serverPayload = {
        spec: {
          ...validation.tree,
          nodes: validation.tree.scenes.map((s) => ({ id: s.id, branch: s.branch, title: s.title })),
          claims: validation.tree.initialClaims.map((c) => ({ id: c.id, branch: c.branch, title: c.title })),
        },
        author: treeAuthor,
        license: treeLicense,
      };
      const res = await fetch('/api/phase2/libraries/trees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(serverPayload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setTreeFeedback({
          kind: 'err',
          text: data.error || 'Validado en navegador, pero el servidor rechazó el registro.',
        });
      } else {
        onTreeCollected(validation.tree);
        setTreeFeedback({
          kind: 'ok',
          text: `Árbol «${validation.tree.title}» recolectado con sus 4 ramas (data, sys, monitor, risk_analysis) y listo para jugar IA-less.`,
        });
      }
    } catch {
      // Even if offline, register locally in the browser session!
      onTreeCollected(validation.tree);
      setTreeFeedback({
        kind: 'ok',
        text: `Árbol «${validation.tree.title}» cargado localmente para esta sesión IA-less.`,
      });
    } finally {
      setSubmittingTree(false);
    }
  };

  const handleLocalImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 175_000) {
      setImgFeedback({
        kind: 'err',
        text: 'Para sesiones IA-less ligeras, elige una imagen local menor a 175 KB (WebP/JPG/SVG) o indica su ruta en /assets/library/.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        setImgLocalPath(reader.result);
        if (!imgId) {
          const base = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
          setImgId(`img_ialess_${base.slice(0, 24)}`);
        }
        if (!imgTitle) {
          setImgTitle(file.name.replace(/\.[^.]+$/, ''));
        }
        setImgFeedback({ kind: 'ok', text: `Imagen local «${file.name}» lista para catalogar (sin hotlinking).` });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCollectImage = async () => {
    setImgFeedback(null);
    const cleanId = imgId.trim() || `img_${imgSemaphore}_${imgBranch}_${Date.now().toString(36)}`;
    const cleanTitle = imgTitle.trim();
    if (!cleanTitle) {
      setImgFeedback({ kind: 'err', text: 'Indica un título editorial para la lámina.' });
      return;
    }
    if (/^https?:\/\//i.test(imgLocalPath.trim())) {
      setImgFeedback({
        kind: 'err',
        text: 'Cero hotlinking externo: guarda la lámina localmente en /assets/library/ o súbela desde archivo local.',
      });
      return;
    }

    const svgFallbackBySemaphore: Record<BoardSemaphore, string> = {
      green_finca: '/assets/library/green_finca/finca_archivo_data.svg',
      amber_linde: '/assets/library/amber_linde/linde_estanque_monitor.svg',
      red_bosque: '/assets/library/red_bosque/bosque_corte_risk.svg',
    };

    const newItem: StaticImageManifestItem = {
      id: cleanId,
      title: cleanTitle,
      semaphore: imgSemaphore,
      branch: imgBranch,
      localPath: imgLocalPath.trim(),
      svgFallback: svgFallbackBySemaphore[imgSemaphore],
      originUrl: 'local_ialess_collection',
      author: imgAuthor.trim() || 'Archivo t42',
      license: imgLicense.trim() || 'Public Domain / CC0',
      puckStylePrompt: `Belle Epoque ink engraving for ${BRANCH_META[imgBranch].label} (${imgSemaphore})`,
    };

    setSubmittingImg(true);
    try {
      const res = await fetch('/api/phase2/libraries/images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItem),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setImgFeedback({ kind: 'err', text: data.error || 'No se pudo registrar la imagen en el servidor.' });
      } else {
        onImageCollected(newItem);
        setImgFeedback({
          kind: 'ok',
          text: `Lámina «${newItem.title}» catalogada en ${imgSemaphore} · ${BRANCH_META[imgBranch].label}.`,
        });
        setImgId('');
        setImgTitle('');
      }
    } catch {
      onImageCollected(newItem);
      setImgFeedback({ kind: 'ok', text: `Lámina «${newItem.title}» añadida a la sesión IA-less local.` });
    } finally {
      setSubmittingImg(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Colección IA-less de árboles e imágenes"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-stone-300 bg-[#FAF7F0] text-stone-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 bg-[#F3EDE0] px-6 py-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-amber-800">
              <Layers className="h-3.5 w-3.5" />
              <span>Biblioteca Offline · {EI_GO_RELEASE}</span>
            </div>
            <h2 className="mt-0.5 font-serif text-2xl font-semibold text-stone-900">
              Colección IA-less de Árboles de Relatos e Imágenes
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 bg-white/80 p-2 text-stone-700 transition hover:bg-stone-200"
            aria-label="Cerrar colección IA-less"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-stone-200 bg-[#F6F1E6] px-6 pt-3">
          <button
            type="button"
            onClick={() => setActiveTab('trees')}
            className={`mr-4 flex items-center gap-2 border-b-2 pb-2.5 text-sm font-semibold transition ${
              activeTab === 'trees'
                ? 'border-amber-800 text-amber-950'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <FolderPlus className="h-4 w-4" />
            <span>Árboles de Relatos ({availableTrees.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('images')}
            className={`flex items-center gap-2 border-b-2 pb-2.5 text-sm font-semibold transition ${
              activeTab === 'images'
                ? 'border-amber-800 text-amber-950'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <ImagePlus className="h-4 w-4" />
            <span>Láminas e Imágenes Locales ({imagesLibrary.length})</span>
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6">
          {activeTab === 'trees' ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-5">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-stone-500">
                  Árboles listos para sesiones IA-less
                </h3>
                <div className="space-y-2.5">
                  {availableTrees.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-serif text-base font-semibold text-stone-900">{t.title}</div>
                          <div className="mt-0.5 text-xs text-stone-500">{t.subtitle}</div>
                        </div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {INVARIANT_BRANCHES.map((b) => (
                          <span
                            key={b}
                            className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] text-emerald-800"
                          >
                            {BRANCH_META[b].shortCode}
                          </span>
                        ))}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[11px] text-stone-500">
                          {t.scenes.length} escenas · {t.initialClaims.length} afirmaciones
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTree(t.id);
                            onClose();
                          }}
                          className="rounded-md bg-stone-900 px-3 py-1 text-xs font-medium text-amber-50 transition hover:bg-stone-800"
                        >
                          Jugar este árbol
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-stone-500">
                    Importar y validar árbol JSON (4 ramas obligatorias)
                  </h3>
                  <button
                    type="button"
                    onClick={handleLoadSampleTree}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-700/30 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                  >
                    <FileJson className="h-3.5 w-3.5" />
                    <span>Cargar plantilla 4 ramas</span>
                  </button>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="block text-xs text-stone-600">
                    Autoría
                    <input
                      type="text"
                      value={treeAuthor}
                      onChange={(e) => setTreeAuthor(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900"
                    />
                  </label>
                  <label className="block text-xs text-stone-600">
                    Licencia abierta
                    <input
                      type="text"
                      value={treeLicense}
                      onChange={(e) => setTreeLicense(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900"
                    />
                  </label>
                </div>

                <textarea
                  rows={11}
                  value={treeJsonInput}
                  onChange={(e) => setTreeJsonInput(e.target.value)}
                  placeholder='Pega aquí el JSON del árbol (debe cubrir data, sys, monitor y risk_analysis)...'
                  className="w-full rounded-xl border border-stone-300 bg-white p-3 font-mono text-xs text-stone-800 focus:border-amber-700 focus:outline-none"
                />

                {treeFeedback && (
                  <div
                    className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                      treeFeedback.kind === 'ok'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-rose-300 bg-rose-50 text-rose-900'
                    }`}
                  >
                    {treeFeedback.kind === 'ok' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                    )}
                    <span>{treeFeedback.text}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={submittingTree || !treeJsonInput.trim()}
                  onClick={handleImportTree}
                  className="w-full rounded-lg bg-amber-900 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-amber-50 transition hover:bg-amber-800 disabled:opacity-50"
                >
                  {submittingTree ? 'Validando 4 ramas...' : 'Validar y recolectar árbol para sesiones IA-less'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-6">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-stone-500">
                  Registrar nueva lámina local (Cero hotlinking)
                </h3>
                <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="block text-xs text-stone-600">
                      Título de la lámina
                      <input
                        type="text"
                        value={imgTitle}
                        onChange={(e) => setImgTitle(e.target.value)}
                        placeholder="Ej. Gabinete de planos en la finca"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-900"
                      />
                    </label>
                    <label className="block text-xs text-stone-600">
                      Identificador (opcional)
                      <input
                        type="text"
                        value={imgId}
                        onChange={(e) => setImgId(e.target.value)}
                        placeholder="img_green_data_extra"
                        className="mt-1 w-full rounded-lg border border-stone-300 font-mono text-xs text-stone-900 px-3 py-1.5"
                      />
                    </label>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="block text-xs text-stone-600">
                      Semáforo visual
                      <select
                        value={imgSemaphore}
                        onChange={(e) => setImgSemaphore(e.target.value as BoardSemaphore)}
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900"
                      >
                        <option value="green_finca">Verde · La Finca</option>
                        <option value="amber_linde">Ámbar · Linde del Bosque</option>
                        <option value="red_bosque">Rojo · Bosque Encantado</option>
                      </select>
                    </label>
                    <label className="block text-xs text-stone-600">
                      Rama invariante
                      <select
                        value={imgBranch}
                        onChange={(e) => setImgBranch(e.target.value as InvariantBranch)}
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900"
                      >
                        {INVARIANT_BRANCHES.map((b) => (
                          <option key={b} value={b}>
                            {BRANCH_META[b].shortCode} · {BRANCH_META[b].label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs text-stone-600">
                    Ruta local en servidor (/assets/library/...) o archivo subido
                    <input
                      type="text"
                      value={imgLocalPath.startsWith('data:image/') ? '[Imagen local embebida lista]' : imgLocalPath}
                      onChange={(e) => setImgLocalPath(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-stone-300 font-mono text-xs text-stone-900 px-3 py-1.5"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-stone-300 bg-stone-50 px-3 py-2.5 text-xs font-medium text-stone-700 hover:bg-stone-100">
                    <Upload className="h-4 w-4 text-amber-800" />
                    <span>Subir imagen local (&lt;175 KB · dominio público / Wikimedia descargada)</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/svg+xml"
                      onChange={handleLocalImageFile}
                      className="hidden"
                    />
                  </label>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="block text-xs text-stone-600">
                      Autor / Fuente
                      <input
                        type="text"
                        value={imgAuthor}
                        onChange={(e) => setImgAuthor(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-900"
                      />
                    </label>
                    <label className="block text-xs text-stone-600">
                      Licencia
                      <input
                        type="text"
                        value={imgLicense}
                        onChange={(e) => setImgLicense(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-900"
                      />
                    </label>
                  </div>

                  {imgFeedback && (
                    <div
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        imgFeedback.kind === 'ok'
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                          : 'border-rose-300 bg-rose-50 text-rose-900'
                      }`}
                    >
                      {imgFeedback.text}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={submittingImg}
                    onClick={handleCollectImage}
                    className="w-full rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-amber-50 hover:bg-stone-800 disabled:opacity-50"
                  >
                    {submittingImg ? 'Catalogando...' : 'Catalogar lámina en colección IA-less'}
                  </button>
                </div>
              </div>

              <div className="space-y-3 lg:col-span-6">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-stone-500">
                  Catálogo actual ({imagesLibrary.length} láminas locales)
                </h3>
                <div className="grid max-h-[420px] grid-cols-2 gap-3 overflow-y-auto pr-1">
                  {imagesLibrary.map((img) => (
                    <div
                      key={img.id}
                      className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-stone-200">
                        <img
                          src={img.localPath || img.svgFallback}
                          alt={img.title}
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (target.src !== window.location.origin + img.svgFallback) {
                              target.src = img.svgFallback;
                            }
                          }}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-2.5">
                        <div className="truncate text-xs font-semibold text-stone-900">{img.title}</div>
                        <div className="mt-1 flex items-center justify-between text-[10px] text-stone-500">
                          <span className="font-mono uppercase">{BRANCH_META[img.branch]?.shortCode || img.branch}</span>
                          <span>{img.semaphore.replace('_', ' ')}</span>
                        </div>
                        <div className="mt-1 truncate text-[10px] text-stone-400">{img.license}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
