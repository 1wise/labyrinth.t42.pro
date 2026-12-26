import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookMarked,
  Compass,
  Download,
  FileJson,
  Play,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  BRANCH_META,
  INVARIANT_BRANCHES,
  type GoBoardSize,
  type InvariantBranch,
  type StoryTreeSpec,
} from '../engine/phase2Engine';
import {
  BRANCH_TO_TOP144_DISCIPLINE,
  TOP144_ALERTS_ASSET_URL,
  TOP144_LINUX_ASSET_URL,
  buildCohortQuartet,
  buildCustomQuartet,
  buildFoxGuildMultidisciplinaryExport,
  buildMultidisciplinaryTop144Tree,
  proposePuckDirectedQuartet,
  validateTop144CatalogBundle,
  type CustomQuartetCodesInput,
  type DirectedRagSnippet,
  type PuckSelectionMode,
  type PuckTrainingQuartet,
  type Top144CatalogBundle,
  type Top144Prioridad,
} from '../engine/foxTop144Matrix';
import type {
  PlayerProfileAxes,
  PuckTrainingChoiceRecord,
  TrainingProfileId,
} from '../types/game';

interface FoxTop144PuckTabProps {
  playerAxes?: PlayerProfileAxes;
  trainingProfile?: TrainingProfileId;
  recordedPuckChoices: PuckTrainingChoiceRecord[];
  onOpenTreeInConsole: (
    tree: StoryTreeSpec,
    recommendedBoardSize?: GoBoardSize,
    notice?: string,
  ) => void;
  onDownloadTextFile: (filename: string, content: string, mime?: string) => void;
}

interface BuildTreeApiResponse {
  ok: boolean;
  error?: string;
  tree?: StoryTreeSpec;
  quartet?: PuckTrainingQuartet;
  directedRag?: {
    queries: string[];
    citations: DirectedRagSnippet[];
    promptBlock: string;
  };
  foxGuildExport?: unknown;
}

const PRIORITY_TEXT: Record<Top144Prioridad, string> = {
  alta: 'Prioridad alta',
  media: 'Prioridad media',
  baja: 'Prioridad baja',
};

const PRIORITY_COLOR: Record<Top144Prioridad, string> = {
  alta: 'text-rose-900',
  media: 'text-amber-900',
  baja: 'text-emerald-900',
};

export const FoxTop144PuckTab: React.FC<FoxTop144PuckTabProps> = ({
  playerAxes,
  trainingProfile,
  recordedPuckChoices,
  onOpenTreeInConsole,
  onDownloadTextFile,
}) => {
  const [bundle, setBundle] = useState<Top144CatalogBundle | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [mode, setMode] = useState<PuckSelectionMode>('puck_directed');
  const [cohortIndex, setCohortIndex] = useState<number>(1);
  const [focusBranch, setFocusBranch] = useState<InvariantBranch>('sys');
  const [boardSize, setBoardSize] = useState<GoBoardSize>(9);
  const [skippedCohorts, setSkippedCohorts] = useState<number[]>([]);
  const [manualSearch, setManualSearch] = useState('');
  const [onlyLowBusFactor, setOnlyLowBusFactor] = useState(false);
  const [customCodes, setCustomCodes] = useState<CustomQuartetCodesInput>({});

  const [isBuilding, setIsBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [directedCitations, setDirectedCitations] = useState<DirectedRagSnippet[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoadingCatalog(true);
      setLoadError(null);
      try {
        const res = await fetch('/api/fox-guild/top144?includeItems=1');
        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            linuxMeta?: Record<string, unknown>;
            alertsMeta?: Record<string, unknown>;
            piezas?: unknown[];
            avisos?: unknown[];
          };
          if (data.ok && Array.isArray(data.piezas) && Array.isArray(data.avisos)) {
            const parsed = validateTop144CatalogBundle(
              { ...(data.linuxMeta || {}), piezas: data.piezas },
              { ...(data.alertsMeta || {}), avisos: data.avisos },
            );
            if (!cancelled) {
              setBundle(parsed);
              setLoadingCatalog(false);
            }
            return;
          }
        }
        // Static asset fallback
        const [linuxRes, alertsRes] = await Promise.all([
          fetch(TOP144_LINUX_ASSET_URL),
          fetch(TOP144_ALERTS_ASSET_URL),
        ]);
        if (!linuxRes.ok || !alertsRes.ok) {
          throw new Error('No se pudieron cargar los catálogos 144×144 de Fox Malapinta.');
        }
        const [linuxRaw, alertsRaw] = await Promise.all([linuxRes.json(), alertsRes.json()]);
        const parsed = validateTop144CatalogBundle(linuxRaw, alertsRaw);
        if (!cancelled) {
          setBundle(parsed);
          setLoadingCatalog(false);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Error al cargar la matriz 144×144 de Fox Malapinta.',
          );
          setLoadingCatalog(false);
        }
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeQuartet: PuckTrainingQuartet | null = useMemo(() => {
    if (!bundle) return null;
    if (mode === 'puck_directed') {
      return proposePuckDirectedQuartet(bundle, {
        playerAxes,
        trainingProfile,
        previousChoices: recordedPuckChoices,
        excludeCohorts: skippedCohorts,
      });
    }
    if (mode === 'cohort') {
      return buildCohortQuartet(bundle, cohortIndex, {
        focusBranch,
        selectionMode: 'cohort',
      });
    }
    return buildCustomQuartet(bundle, customCodes, {
      focusBranch,
    });
  }, [
    bundle,
    mode,
    playerAxes,
    trainingProfile,
    recordedPuckChoices,
    skippedCohorts,
    cohortIndex,
    focusBranch,
    customCodes,
  ]);

  const requestTreeFromServerOrLocal = useCallback(
    async (
      quartet: PuckTrainingQuartet,
    ): Promise<{
      tree: StoryTreeSpec;
      citations: DirectedRagSnippet[];
      foxGuildExport: unknown;
    }> => {
      try {
        const res = await fetch('/api/fox-guild/top144/build-tree', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            selectionMode: mode === 'manual' ? 'manual' : 'cohort',
            cohortIndex: quartet.cohortIndex || 1,
            selectedCodes:
              mode === 'manual'
                ? {
                    data: {
                      linuxCode: quartet.pairs.data.linux.codigo,
                      alertCode: quartet.pairs.data.alert.codigo,
                    },
                    sys: {
                      linuxCode: quartet.pairs.sys.linux.codigo,
                      alertCode: quartet.pairs.sys.alert.codigo,
                    },
                    monitor: {
                      linuxCode: quartet.pairs.monitor.linux.codigo,
                      alertCode: quartet.pairs.monitor.alert.codigo,
                    },
                    risk_analysis: {
                      linuxCode: quartet.pairs.risk_analysis.linux.codigo,
                      alertCode: quartet.pairs.risk_analysis.alert.codigo,
                    },
                  }
                : undefined,
            focusBranch: quartet.focusBranch,
            boardSize,
            seed: quartet.seed,
            playerAxes,
            trainingProfile,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as BuildTreeApiResponse;
          if (data.ok && data.tree) {
            // Preserve Puck's directed rationale & mode if requested in puck_directed
            if (mode === 'puck_directed' && data.tree.despachoMeta?.top144Quartet) {
              data.tree.despachoMeta.top144Quartet.selectionMode = 'puck_directed';
              data.tree.despachoMeta.top144Quartet.rationale = quartet.rationale;
            }
            const citations = data.directedRag?.citations ?? [];
            return {
              tree: data.tree,
              citations,
              foxGuildExport:
                data.foxGuildExport ??
                buildFoxGuildMultidisciplinaryExport(data.tree, quartet, citations),
            };
          }
        }
      } catch {
        // Offline / local fallback below
      }

      const localTree = buildMultidisciplinaryTop144Tree(quartet, { boardSize });
      return {
        tree: localTree,
        citations: [],
        foxGuildExport: buildFoxGuildMultidisciplinaryExport(localTree, quartet, []),
      };
    },
    [mode, boardSize, playerAxes, trainingProfile],
  );

  // Fetch live directed RAG preview whenever the active quartet changes
  useEffect(() => {
    if (!activeQuartet) return;
    let cancelled = false;
    const previewRag = async () => {
      try {
        const res = await fetch('/api/fox-guild/top144/build-tree', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            selectionMode: mode === 'manual' ? 'manual' : 'cohort',
            cohortIndex: activeQuartet.cohortIndex || 1,
            selectedCodes:
              mode === 'manual'
                ? {
                    data: {
                      linuxCode: activeQuartet.pairs.data.linux.codigo,
                      alertCode: activeQuartet.pairs.data.alert.codigo,
                    },
                    sys: {
                      linuxCode: activeQuartet.pairs.sys.linux.codigo,
                      alertCode: activeQuartet.pairs.sys.alert.codigo,
                    },
                    monitor: {
                      linuxCode: activeQuartet.pairs.monitor.linux.codigo,
                      alertCode: activeQuartet.pairs.monitor.alert.codigo,
                    },
                    risk_analysis: {
                      linuxCode: activeQuartet.pairs.risk_analysis.linux.codigo,
                      alertCode: activeQuartet.pairs.risk_analysis.alert.codigo,
                    },
                  }
                : undefined,
            focusBranch: activeQuartet.focusBranch,
            boardSize,
            seed: activeQuartet.seed,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as BuildTreeApiResponse;
        if (!cancelled && data.ok && data.directedRag?.citations) {
          setDirectedCitations(data.directedRag.citations);
        }
      } catch {
        // Silent fallback when offline
      }
    };
    void previewRag();
    return () => {
      cancelled = true;
    };
  }, [activeQuartet, mode, boardSize]);

  const handleLaunchTree = async () => {
    if (!activeQuartet) return;
    setIsBuilding(true);
    setBuildError(null);
    try {
      const { tree, citations } = await requestTreeFromServerOrLocal(activeQuartet);
      setDirectedCitations(citations);
      onOpenTreeInConsole(
        tree,
        boardSize,
        `Árbol formativo multidisciplinario de Puck (${activeQuartet.seed}) cargado en Consola y registrado en tu Libro y Ficha (${citations.length} citas RAG dirigidas).`,
      );
    } catch (err) {
      setBuildError(
        err instanceof Error ? err.message : 'No se pudo generar el árbol multidisciplinario.',
      );
    } finally {
      setIsBuilding(false);
    }
  };

  const handleExportFoxJson = async () => {
    if (!activeQuartet) return;
    setIsBuilding(true);
    setBuildError(null);
    try {
      const { foxGuildExport } = await requestTreeFromServerOrLocal(activeQuartet);
      onDownloadTextFile(
        `fox-malapinta-arbol-${activeQuartet.seed.toLowerCase()}.json`,
        JSON.stringify(foxGuildExport, null, 2),
        'application/json',
      );
    } catch (err) {
      setBuildError(
        err instanceof Error ? err.message : 'No se pudo exportar el árbol JSON.',
      );
    } finally {
      setIsBuilding(false);
    }
  };

  const handleNextPuckProposal = () => {
    if (!bundle || !activeQuartet) return;
    if (activeQuartet.cohortIndex > 0) {
      setSkippedCohorts((prev) =>
        prev.length >= bundle.stats.cohortsCount - 1 ? [] : [...prev, activeQuartet.cohortIndex],
      );
    }
  };

  if (loadingCatalog) {
    return (
      <div className="rounded-xl border border-[#DDD3C0] bg-[#FCFBF7] p-6 text-xs text-stone-700">
        Cargando matriz 144×144 de Fox Malapinta (piezas Linux + alertas críticas)...
      </div>
    );
  }

  if (loadError || !bundle || !activeQuartet) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-rose-700/30 bg-rose-50 p-4 text-xs text-rose-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{loadError || 'No se pudo inicializar el catálogo 144×144.'}</span>
      </div>
    );
  }

  const searchLower = manualSearch.trim().toLowerCase();

  return (
    <div className="space-y-5">
      {/* Unboxed Coverage Metadata & Asset Links */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD3C0] pb-3.5">
        <div className="space-y-1">
          <h3 className="font-serif text-xl font-bold text-stone-900">
            Árbol formativo dirigido de Puck · Matriz 144×144 (Fox Malapinta)
          </h3>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-stone-600 tabular-nums">
            <span>{bundle.stats.totalLinuxPieces} piezas Linux (36×4)</span>
            <span aria-hidden="true">·</span>
            <span>{bundle.stats.totalCriticalAlerts} alertas críticas (36×4)</span>
            <span aria-hidden="true">·</span>
            <span>Bus-factor ≤ 2: {bundle.stats.busFactorLe2Count}</span>
            <span aria-hidden="true">·</span>
            <span>Prioridad alta: {bundle.stats.highPriorityAlertsCount}</span>
            <span aria-hidden="true">·</span>
            <span>Guardados en tu ficha: {recordedPuckChoices.length}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={TOP144_LINUX_ASSET_URL}
            download="top144-linux-mantenimiento.json"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-2.5 py-1.5 text-[11px] font-semibold text-stone-800 hover:bg-amber-50 whitespace-nowrap"
          >
            <FileJson className="h-3.5 w-3.5 text-amber-800" />
            <span>Linux 144 (.json)</span>
          </a>
          <a
            href={TOP144_ALERTS_ASSET_URL}
            download="top144-alertas-criticas.json"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-2.5 py-1.5 text-[11px] font-semibold text-stone-800 hover:bg-amber-50 whitespace-nowrap"
          >
            <FileJson className="h-3.5 w-3.5 text-amber-800" />
            <span>Alertas 144 (.json)</span>
          </a>
        </div>
      </div>

      {/* Mode Switcher & Configuration Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD3C0] bg-[#F3EDE0] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'puck_directed', label: 'Propuesta dirigida de Puck' },
              { id: 'cohort', label: 'Cohorte equilibrada (1–36)' },
              { id: 'manual', label: 'Selección manual 4 ramas' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                mode === item.id
                  ? 'bg-stone-900 text-amber-50'
                  : 'border border-[#CFC2AA] bg-[#FAF7F0] text-stone-800 hover:bg-amber-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {mode === 'puck_directed' && (
            <button
              type="button"
              onClick={handleNextPuckProposal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-3 py-1.5 font-semibold text-stone-800 hover:bg-amber-50 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5 text-amber-800" />
              <span>Otra propuesta dirigida</span>
            </button>
          )}

          {mode === 'cohort' && (
            <label className="inline-flex items-center gap-1.5 font-medium text-stone-700">
              <span>Cohorte</span>
              <select
                value={cohortIndex}
                onChange={(e) => setCohortIndex(Number(e.target.value))}
                className="rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-2.5 py-1.5 font-mono text-xs text-stone-900"
              >
                {Array.from({ length: bundle.stats.cohortsCount }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    #{String(n).padStart(2, '0')} / {bundle.stats.cohortsCount}
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode !== 'puck_directed' && (
            <label className="inline-flex items-center gap-1.5 font-medium text-stone-700">
              <span>Foco</span>
              <select
                value={focusBranch}
                onChange={(e) => setFocusBranch(e.target.value as InvariantBranch)}
                className="rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-2.5 py-1.5 text-xs text-stone-900"
              >
                {INVARIANT_BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {BRANCH_META[b].label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="inline-flex items-center gap-1.5 font-medium text-stone-700">
            <span>Escala</span>
            <select
              value={boardSize}
              onChange={(e) => setBoardSize(Number(e.target.value) as GoBoardSize)}
              className="rounded-lg border border-[#CFC2AA] bg-[#FAF7F0] px-2 py-1.5 font-mono text-xs text-stone-900"
            >
              <option value={5}>5×5</option>
              <option value={9}>9×9</option>
              <option value={13}>13×13</option>
              <option value={19}>19×19</option>
            </select>
          </label>
        </div>
      </div>

      {/* Puck Directed Rationale Banner */}
      <div className="rounded-xl border border-[#DDD3C0] bg-[#FCFBF7] p-4 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-amber-900">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Compass className="h-3.5 w-3.5" />
            <span>
              Semilla {activeQuartet.seed} · Foco en {BRANCH_META[activeQuartet.focusBranch].label}
            </span>
          </span>
          <span className="text-stone-600 tabular-nums">
            {activeQuartet.cohortIndex > 0
              ? `Cohorte #${activeQuartet.cohortIndex}/${bundle.stats.cohortsCount}`
              : 'Combinación manual'}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-stone-800">{activeQuartet.rationale}</p>
      </div>

      {/* Optional Manual Filter Row */}
      {mode === 'manual' && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-500" />
            <input
              type="text"
              value={manualSearch}
              onChange={(e) => setManualSearch(e.target.value)}
              placeholder="Filtrar piezas o alertas por código o nombre..."
              className="w-full rounded-lg border border-[#D4C5AA] bg-[#FCFBF7] py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyLowBusFactor}
              onChange={(e) => setOnlyLowBusFactor(e.target.checked)}
            />
            <span>Solo piezas críticas (bus-factor ≤ 2)</span>
          </label>
        </div>
      )}

      {/* Active 4-Branch Multidisciplinary Quartet Grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {INVARIANT_BRANCHES.map((branch) => {
          const pair = activeQuartet.pairs[branch];
          const disciplina = BRANCH_TO_TOP144_DISCIPLINE[branch];
          const isFocus = branch === activeQuartet.focusBranch;
          const bf = pair.linux.factorSucesion.busFactor;

          const disciplinePieces = bundle.byDiscipline[disciplina].pieces.filter((p) => {
            if (onlyLowBusFactor && (p.factorSucesion?.busFactor ?? 5) > 2) return false;
            if (!searchLower) return true;
            return (
              p.codigo.toLowerCase().includes(searchLower) ||
              p.nombre.toLowerCase().includes(searchLower)
            );
          });
          const disciplineAlerts = bundle.byDiscipline[disciplina].alerts.filter((a) => {
            if (!searchLower) return true;
            return (
              a.codigo.toLowerCase().includes(searchLower) ||
              a.titulo.toLowerCase().includes(searchLower)
            );
          });

          return (
            <article
              key={branch}
              className={`rounded-xl border p-4 space-y-2.5 ${
                isFocus
                  ? 'border-stone-900 bg-[#FBF6EA]'
                  : 'border-[#DDD3C0] bg-[#FCFBF7]'
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E6DCCB] pb-2">
                <div className="font-serif text-base font-bold text-stone-900">
                  {BRANCH_META[branch].label}
                  {isFocus && (
                    <span className="ml-2 font-sans text-[11px] font-semibold text-amber-900">
                      (Rama inicial)
                    </span>
                  )}
                </div>
                <div className="font-mono text-[11px] text-stone-600 tabular-nums">
                  {pair.linux.codigo} · {pair.linux.estadoMantenimiento} · BF {bf} ({pair.linux.factorSucesion.planSucesion})
                </div>
              </div>

              {mode === 'manual' ? (
                <div className="space-y-2">
                  <select
                    aria-label={`Pieza Linux para ${BRANCH_META[branch].label}`}
                    value={pair.linux.codigo}
                    onChange={(e) =>
                      setCustomCodes((prev) => ({
                        ...prev,
                        [branch]: { ...prev[branch], linuxCode: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-[#D4C5AA] bg-[#FAF7F0] px-2.5 py-1.5 font-mono text-[11px] text-stone-900"
                  >
                    {(disciplinePieces.length > 0
                      ? disciplinePieces
                      : bundle.byDiscipline[disciplina].pieces
                    ).map((p) => (
                      <option key={p.codigo} value={p.codigo}>
                        {p.codigo} · {p.nombre} (BF {p.factorSucesion.busFactor})
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`Alerta crítica para ${BRANCH_META[branch].label}`}
                    value={pair.alert.codigo}
                    onChange={(e) =>
                      setCustomCodes((prev) => ({
                        ...prev,
                        [branch]: { ...prev[branch], alertCode: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-[#D4C5AA] bg-[#FAF7F0] px-2.5 py-1.5 font-mono text-[11px] text-stone-900"
                  >
                    {(disciplineAlerts.length > 0
                      ? disciplineAlerts
                      : bundle.byDiscipline[disciplina].alerts
                    ).map((a) => (
                      <option key={a.codigo} value={a.codigo}>
                        {a.codigo} ({a.prioridadEditorial}) · {a.titulo}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-stone-900">{pair.linux.nombre}</p>
                  <p className="text-xs text-stone-700">
                    <span className="font-mono font-semibold text-stone-800">{pair.alert.codigo}</span>
                    {' · '}
                    <span className={`font-semibold ${PRIORITY_COLOR[pair.alert.prioridadEditorial]}`}>
                      {PRIORITY_TEXT[pair.alert.prioridadEditorial]}
                    </span>
                    {' — '}
                    {pair.alert.titulo}
                  </p>
                </div>
              )}

              <p className="text-[11px] leading-relaxed text-stone-600">
                <strong className="text-stone-800">Medida:</strong> {pair.alert.medida}
              </p>
              {pair.linux.accionesEducativas[0] && (
                <p className="text-[11px] text-stone-600">
                  <strong className="text-stone-800">Práctica:</strong> {pair.linux.accionesEducativas.join(' · ')}
                </p>
              )}
            </article>
          );
        })}
      </div>

      {/* Directed RAG Context Preview */}
      <div className="rounded-xl border border-[#DDD3C0] bg-[#F5F0E4] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
            <BookMarked className="h-3.5 w-3.5 text-amber-800" />
            <span>RAG dirigido sobre estas 4 piezas activas (sin volcar los 288 casos)</span>
          </span>
          <span className="font-mono text-[11px] text-stone-600 tabular-nums">
            {directedCitations.length} fragmento(s) enlazados en /subroot/rag_dirigido.txt
          </span>
        </div>
        {directedCitations.length > 0 ? (
          <ul className="space-y-1.5 text-[11px] text-stone-700">
            {directedCitations.map((c) => (
              <li key={c.id} className="border-t border-[#E3D9C6] pt-1.5 first:border-t-0 first:pt-0">
                <span className="font-mono font-semibold text-amber-900">
                  [{c.corpusId}/{c.subdomain}]
                </span>{' '}
                <strong className="text-stone-900">{c.heading}</strong> — {c.excerpt}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-stone-600">
            Al abrir el árbol se inyectan solo las 4 fichas activas y sus consultas técnicas en /subroot y en el contexto dirigido de Mariane, Puck y Miniyo.v2.
          </p>
        )}
      </div>

      {buildError && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-700/30 bg-rose-50 px-3 py-2 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{buildError}</span>
        </div>
      )}

      {/* Primary Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDD3C0] pt-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isBuilding}
            onClick={handleLaunchTree}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-amber-50 transition hover:bg-stone-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 text-amber-300" />
            <span>
              {isBuilding
                ? 'Preparando árbol y RAG dirigido...'
                : 'Abrir árbol en Consola y guardar en Libro y Ficha'}
            </span>
          </button>

          <button
            type="button"
            disabled={isBuilding}
            onClick={handleExportFoxJson}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CFC2AA] bg-[#FAF7F0] px-3.5 py-2 text-xs font-semibold text-stone-800 transition hover:bg-amber-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-amber-800" />
            <span>Exportar JSON para Fox Malapinta</span>
          </button>
        </div>

        <p className="text-[11px] text-stone-600">
          Las elecciones se guardan automáticamente en el Tomo II y en el Perfil Guild v2.
        </p>
      </div>
    </div>
  );
};
