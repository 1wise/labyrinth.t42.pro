import type {
  FalseClaimEntity,
  GoBoardSize,
  InvariantBranch,
  StoryTreeSpec,
  TreeEvidenceSpec,
  TreeSceneSpec,
} from './phase2Engine.ts';
import type {
  DirectedRagSnippet,
  PlayerProfileAxes,
  PuckQuartetCompactBranchMeta,
  PuckSelectionMode,
  PuckTrainingBranchDecision,
  PuckTrainingChoiceRecord,
  TrainingProfileId,
} from '../types/game.ts';

export type {
  DirectedRagSnippet,
  PuckQuartetCompactBranchMeta,
  PuckSelectionMode,
  PuckTrainingBranchDecision,
  PuckTrainingChoiceRecord,
};

export const TOP144_LINUX_ASSET_URL = '/api/fox-guild/top144/linux.json';
export const TOP144_ALERTS_ASSET_URL = '/api/fox-guild/top144/alerts.json';

const INVARIANT_BRANCHES: readonly InvariantBranch[] = [
  'data',
  'sys',
  'monitor',
  'risk_analysis',
] as const;

const BRANCH_META: Record<InvariantBranch, { id: InvariantBranch; label: string; shortCode: string }> = {
  data: { id: 'data', label: 'Datos', shortCode: 'DATA' },
  sys: { id: 'sys', label: 'Sistemas', shortCode: 'SYS' },
  monitor: { id: 'monitor', label: 'Monitorización', shortCode: 'MON' },
  risk_analysis: { id: 'risk_analysis', label: 'Análisis de Riesgo', shortCode: 'RISK' },
};

export type Top144Disciplina = 'datos' | 'sistemas' | 'monitorizacion' | 'analisis_riesgos';
export type Top144Prioridad = 'alta' | 'media' | 'baja';

export const TOP144_DISCIPLINAS: readonly Top144Disciplina[] = [
  'datos',
  'sistemas',
  'monitorizacion',
  'analisis_riesgos',
] as const;

export const TOP144_DISCIPLINE_TO_BRANCH: Record<Top144Disciplina, InvariantBranch> = {
  datos: 'data',
  sistemas: 'sys',
  monitorizacion: 'monitor',
  analisis_riesgos: 'risk_analysis',
};

export const BRANCH_TO_TOP144_DISCIPLINE: Record<InvariantBranch, Top144Disciplina> = {
  data: 'datos',
  sys: 'sistemas',
  monitor: 'monitorizacion',
  risk_analysis: 'analisis_riesgos',
};

export const TOP144_DISCIPLINE_LABELS: Record<Top144Disciplina, string> = {
  datos: 'Datos',
  sistemas: 'Sistemas',
  monitorizacion: 'Monitorización',
  analisis_riesgos: 'Análisis de Riesgos',
};

export interface Top144LinuxPiece {
  schema: string;
  codigo: string;
  disciplina: Top144Disciplina;
  nombre: string;
  categoria: string;
  estadoMantenimiento: 'lts' | 'activo' | string;
  factorSucesion: {
    busFactor: number;
    planSucesion: 'informal' | 'documentado' | string;
  };
  riesgosPrincipales: string[];
  accionesEducativas: string[];
}

export interface Top144LinuxCatalog {
  formato: string;
  descripcion: string;
  fecha: string;
  total: number;
  distribucion: Record<Top144Disciplina, number>;
  piezas: Top144LinuxPiece[];
}

export interface Top144CriticalAlert {
  formato: string;
  demo: boolean;
  codigo: string;
  disciplina: Top144Disciplina;
  prioridadEditorial: Top144Prioridad;
  categoria: string;
  titulo: string;
  resumen: string;
  pendiente: string;
  hecho: string;
  medida: string;
  fecha: string;
}

export interface Top144AlertsCatalog {
  formato: string;
  descripcion: string;
  fecha: string;
  total: number;
  distribucion: Record<Top144Disciplina, number>;
  avisos: Top144CriticalAlert[];
}

export interface Top144CatalogStats {
  totalLinuxPieces: number;
  totalCriticalAlerts: number;
  cohortsCount: number;
  perDisciplineLinux: Record<Top144Disciplina, number>;
  perDisciplineAlerts: Record<Top144Disciplina, number>;
  busFactorLe2Count: number;
  informalSuccessionCount: number;
  ltsPiecesCount: number;
  highPriorityAlertsCount: number;
}

export interface Top144CatalogBundle {
  linux: Top144LinuxCatalog;
  alerts: Top144AlertsCatalog;
  byDiscipline: Record<
    Top144Disciplina,
    {
      pieces: Top144LinuxPiece[];
      alerts: Top144CriticalAlert[];
    }
  >;
  stats: Top144CatalogStats;
}

export interface PuckQuartetBranchPair {
  branch: InvariantBranch;
  disciplina: Top144Disciplina;
  linux: Top144LinuxPiece;
  alert: Top144CriticalAlert;
}

export interface PuckTrainingQuartet {
  cohortIndex: number; // 1..36 (or 0 if custom mix)
  seed: string;
  selectionMode: PuckSelectionMode;
  focusBranch: InvariantBranch;
  rationale: string;
  pairs: Record<InvariantBranch, PuckQuartetBranchPair>;
}

export interface CustomQuartetCodesInput {
  data?: { linuxCode?: string; alertCode?: string };
  sys?: { linuxCode?: string; alertCode?: string };
  monitor?: { linuxCode?: string; alertCode?: string };
  risk_analysis?: { linuxCode?: string; alertCode?: string };
}

function isValidDisciplina(val: unknown): val is Top144Disciplina {
  return (
    val === 'datos' ||
    val === 'sistemas' ||
    val === 'monitorizacion' ||
    val === 'analisis_riesgos'
  );
}

function nowTimeStamp(): string {
  return new Date().toISOString();
}

export function mintTop144Seed(cohortIndex: number, focusBranch: InvariantBranch): string {
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(36)
    .toUpperCase()
    .padStart(4, '0')
    .slice(0, 4);
  const cTag = cohortIndex > 0 ? `C${String(cohortIndex).padStart(2, '0')}` : 'MIX';
  const bTag = BRANCH_META[focusBranch].shortCode;
  return `PUCK-${cTag}-${bTag}-${rand}`;
}

export function validateTop144CatalogBundle(
  linuxRaw: unknown,
  alertsRaw: unknown,
): Top144CatalogBundle {
  if (!linuxRaw || typeof linuxRaw !== 'object') {
    throw new Error('Catálogo Linux Top-144 inválido o ausente.');
  }
  if (!alertsRaw || typeof alertsRaw !== 'object') {
    throw new Error('Catálogo de alertas críticas Top-144 inválido o ausente.');
  }

  const linuxObj = linuxRaw as Partial<Top144LinuxCatalog>;
  const alertsObj = alertsRaw as Partial<Top144AlertsCatalog>;

  if (!Array.isArray(linuxObj.piezas) || linuxObj.piezas.length === 0) {
    throw new Error('El catálogo Linux Top-144 no contiene piezas.');
  }
  if (!Array.isArray(alertsObj.avisos) || alertsObj.avisos.length === 0) {
    throw new Error('El catálogo de alertas Top-144 no contiene avisos.');
  }

  const byDiscipline: Top144CatalogBundle['byDiscipline'] = {
    datos: { pieces: [], alerts: [] },
    sistemas: { pieces: [], alerts: [] },
    monitorizacion: { pieces: [], alerts: [] },
    analisis_riesgos: { pieces: [], alerts: [] },
  };

  let busFactorLe2Count = 0;
  let informalSuccessionCount = 0;
  let ltsPiecesCount = 0;
  let highPriorityAlertsCount = 0;

  for (const p of linuxObj.piezas) {
    if (!p || !isValidDisciplina(p.disciplina) || typeof p.codigo !== 'string') continue;
    byDiscipline[p.disciplina].pieces.push(p);
    if ((p.factorSucesion?.busFactor ?? 5) <= 2) busFactorLe2Count += 1;
    if (p.factorSucesion?.planSucesion === 'informal') informalSuccessionCount += 1;
    if (p.estadoMantenimiento === 'lts') ltsPiecesCount += 1;
  }

  for (const a of alertsObj.avisos) {
    if (!a || !isValidDisciplina(a.disciplina) || typeof a.codigo !== 'string') continue;
    byDiscipline[a.disciplina].alerts.push(a);
    if (a.prioridadEditorial === 'alta') highPriorityAlertsCount += 1;
  }

  const perDisciplineLinux: Record<Top144Disciplina, number> = {
    datos: byDiscipline.datos.pieces.length,
    sistemas: byDiscipline.sistemas.pieces.length,
    monitorizacion: byDiscipline.monitorizacion.pieces.length,
    analisis_riesgos: byDiscipline.analisis_riesgos.pieces.length,
  };
  const perDisciplineAlerts: Record<Top144Disciplina, number> = {
    datos: byDiscipline.datos.alerts.length,
    sistemas: byDiscipline.sistemas.alerts.length,
    monitorizacion: byDiscipline.monitorizacion.alerts.length,
    analisis_riesgos: byDiscipline.analisis_riesgos.alerts.length,
  };

  const cohortsCount = Math.min(
    ...TOP144_DISCIPLINAS.map((d) =>
      Math.min(byDiscipline[d].pieces.length, byDiscipline[d].alerts.length),
    ),
  );

  if (cohortsCount <= 0) {
    throw new Error('Las 4 disciplinas deben contener al menos una pieza Linux y una alerta crítica.');
  }

  return {
    linux: {
      formato: String(linuxObj.formato || 'fox-guild.top144-linux-mantenimiento.v1'),
      descripcion: String(linuxObj.descripcion || ''),
      fecha: String(linuxObj.fecha || ''),
      total: linuxObj.piezas.length,
      distribucion: perDisciplineLinux,
      piezas: linuxObj.piezas,
    },
    alerts: {
      formato: String(alertsObj.formato || 'fox-guild.top144-alertas-criticas.v1'),
      descripcion: String(alertsObj.descripcion || ''),
      fecha: String(alertsObj.fecha || ''),
      total: alertsObj.avisos.length,
      distribucion: perDisciplineAlerts,
      avisos: alertsObj.avisos,
    },
    byDiscipline,
    stats: {
      totalLinuxPieces: linuxObj.piezas.length,
      totalCriticalAlerts: alertsObj.avisos.length,
      cohortsCount,
      perDisciplineLinux,
      perDisciplineAlerts,
      busFactorLe2Count,
      informalSuccessionCount,
      ltsPiecesCount,
      highPriorityAlertsCount,
    },
  };
}

export function buildCohortQuartet(
  bundle: Top144CatalogBundle,
  cohortIndex1Based: number,
  options?: {
    focusBranch?: InvariantBranch;
    selectionMode?: PuckSelectionMode;
    seed?: string;
    rationale?: string;
  },
): PuckTrainingQuartet {
  const maxCohort = bundle.stats.cohortsCount;
  const clamped = Math.max(1, Math.min(maxCohort, Math.floor(cohortIndex1Based || 1)));
  const idx = clamped - 1;
  const focusBranch: InvariantBranch = options?.focusBranch || 'sys';
  const selectionMode: PuckSelectionMode = options?.selectionMode || 'cohort';

  const pairs = {} as Record<InvariantBranch, PuckQuartetBranchPair>;
  for (const branch of INVARIANT_BRANCHES) {
    const disciplina = BRANCH_TO_TOP144_DISCIPLINE[branch];
    const linux = bundle.byDiscipline[disciplina].pieces[idx];
    const alert = bundle.byDiscipline[disciplina].alerts[idx];
    pairs[branch] = { branch, disciplina, linux, alert };
  }

  const focusPair = pairs[focusBranch];
  const rationale =
    options?.rationale ||
    `Cohorte multidisciplinaria #${clamped}/${maxCohort} equilibrada en 4 disciplinas, con foco inicial en ${BRANCH_META[focusBranch].label} (${focusPair.linux.codigo} · ${focusPair.alert.codigo}).`;

  return {
    cohortIndex: clamped,
    seed: options?.seed || mintTop144Seed(clamped, focusBranch),
    selectionMode,
    focusBranch,
    rationale,
    pairs,
  };
}

export function buildCustomQuartet(
  bundle: Top144CatalogBundle,
  selectedCodes: CustomQuartetCodesInput,
  options?: {
    focusBranch?: InvariantBranch;
    seed?: string;
    rationale?: string;
  },
): PuckTrainingQuartet {
  const focusBranch: InvariantBranch = options?.focusBranch || 'sys';
  const pairs = {} as Record<InvariantBranch, PuckQuartetBranchPair>;

  for (const branch of INVARIANT_BRANCHES) {
    const disciplina = BRANCH_TO_TOP144_DISCIPLINE[branch];
    const pick = selectedCodes[branch];
    const pieces = bundle.byDiscipline[disciplina].pieces;
    const alerts = bundle.byDiscipline[disciplina].alerts;

    const linux =
      (pick?.linuxCode &&
        pieces.find((p) => p.codigo.toUpperCase() === pick.linuxCode!.trim().toUpperCase())) ||
      pieces[0];
    const alert =
      (pick?.alertCode &&
        alerts.find((a) => a.codigo.toUpperCase() === pick.alertCode!.trim().toUpperCase())) ||
      alerts[0];

    pairs[branch] = { branch, disciplina, linux, alert };
  }

  const focusPair = pairs[focusBranch];
  const rationale =
    options?.rationale ||
    `Selección multidisciplinaria manual (4 ramas) centrada en ${BRANCH_META[focusBranch].label}: ${focusPair.linux.codigo} (${focusPair.linux.nombre}) + ${focusPair.alert.codigo}.`;

  return {
    cohortIndex: 0,
    seed: options?.seed || mintTop144Seed(0, focusBranch),
    selectionMode: 'manual',
    focusBranch,
    rationale,
    pairs,
  };
}

function pickWeakestFocusBranch(
  playerAxes?: Partial<PlayerProfileAxes>,
  trainingProfile?: TrainingProfileId,
  previousChoices?: PuckTrainingChoiceRecord[],
): { branch: InvariantBranch; reason: string } {
  if (playerAxes) {
    const candidates: Array<{ branch: InvariantBranch; score: number; axisLabel: string }> = [
      { branch: 'data', score: playerAxes.verificacion ?? 50, axisLabel: 'Verificación' },
      { branch: 'sys', score: playerAxes.tecnica ?? 50, axisLabel: 'Técnica SSH/Linux' },
      { branch: 'monitor', score: playerAxes.observacion ?? 50, axisLabel: 'Observación' },
      {
        branch: 'risk_analysis',
        score: Math.round(((playerAxes.prudencia ?? 50) + (playerAxes.autonomia ?? 50)) / 2),
        axisLabel: 'Prudencia y Autonomía',
      },
    ];
    // Slight rotation bonus if the exact same focus branch was just played
    const lastFocus = previousChoices?.[previousChoices.length - 1]?.focusBranch;
    candidates.sort((a, b) => {
      const aPenalty = a.branch === lastFocus ? 6 : 0;
      const bPenalty = b.branch === lastFocus ? 6 : 0;
      return a.score + aPenalty - (b.score + bPenalty);
    });
    const best = candidates[0];
    return {
      branch: best.branch,
      reason: `reforzar ${BRANCH_META[best.branch].label} (eje ${best.axisLabel}: ${best.score}/100)`,
    };
  }

  const profileMap: Record<TrainingProfileId, InvariantBranch> = {
    data: 'data',
    systems: 'sys',
    monitor: 'monitor',
    penetration: 'risk_analysis',
  };
  const fallbackBranch = trainingProfile ? profileMap[trainingProfile] : 'sys';
  return {
    branch: fallbackBranch,
    reason: `alineado con el perfil ${BRANCH_META[fallbackBranch].label}`,
  };
}

/**
 * Propuesta dirigida de Puck: elige la siguiente cohorte multidisciplinaria (4 ramas)
 * evitando repetir casos ya jugados y priorizando piezas con busFactor bajo / prioridad alta
 * en la rama más débil del jugador.
 */
export function proposePuckDirectedQuartet(
  bundle: Top144CatalogBundle,
  params?: {
    playerAxes?: Partial<PlayerProfileAxes>;
    trainingProfile?: TrainingProfileId;
    previousChoices?: PuckTrainingChoiceRecord[];
    excludeCohorts?: number[];
    preferredFocusBranch?: InvariantBranch;
    seed?: string;
  },
): PuckTrainingQuartet {
  const prevChoices = params?.previousChoices ?? [];
  const usedCohorts = new Set<number>([
    ...prevChoices.map((c) => c.cohortIndex).filter((n) => n > 0),
    ...(params?.excludeCohorts ?? []),
  ]);
  const usedCodes = new Set<string>();
  for (const c of prevChoices) {
    for (const branch of INVARIANT_BRANCHES) {
      const pair = c.quartetCodes?.[branch];
      if (pair?.linuxCode) usedCodes.add(pair.linuxCode);
      if (pair?.alertCode) usedCodes.add(pair.alertCode);
    }
  }

  const focusPick = params?.preferredFocusBranch
    ? {
        branch: params.preferredFocusBranch,
        reason: `foco solicitado en ${BRANCH_META[params.preferredFocusBranch].label}`,
      }
    : pickWeakestFocusBranch(params?.playerAxes, params?.trainingProfile, prevChoices);

  const focusDisciplina = BRANCH_TO_TOP144_DISCIPLINE[focusPick.branch];
  const maxCohort = bundle.stats.cohortsCount;

  let bestCohort = 1;
  let bestScore = -Infinity;

  for (let cohort = 1; cohort <= maxCohort; cohort++) {
    const idx = cohort - 1;
    let score = 0;

    if (!usedCohorts.has(cohort)) {
      score += 100;
    } else {
      score -= 40;
    }

    const focusPiece = bundle.byDiscipline[focusDisciplina].pieces[idx];
    const focusAlert = bundle.byDiscipline[focusDisciplina].alerts[idx];

    if (focusPiece) {
      const bf = focusPiece.factorSucesion?.busFactor ?? 3;
      if (bf <= 2) score += 28;
      else if (bf === 3) score += 12;
      if (focusPiece.factorSucesion?.planSucesion === 'informal') score += 16;
      if (!usedCodes.has(focusPiece.codigo)) score += 20;
    }
    if (focusAlert) {
      if (focusAlert.prioridadEditorial === 'alta') score += 26;
      else if (focusAlert.prioridadEditorial === 'media') score += 12;
      if (!usedCodes.has(focusAlert.codigo)) score += 18;
    }

    // Multidisciplinary richness bonus across the other 3 branches
    let highAlertsTotal = 0;
    let lowBusFactorTotal = 0;
    for (const d of TOP144_DISCIPLINAS) {
      const p = bundle.byDiscipline[d].pieces[idx];
      const a = bundle.byDiscipline[d].alerts[idx];
      if (p && (p.factorSucesion?.busFactor ?? 3) <= 2) lowBusFactorTotal += 1;
      if (a && a.prioridadEditorial === 'alta') highAlertsTotal += 1;
    }
    score += Math.min(3, lowBusFactorTotal) * 5 + Math.min(3, highAlertsTotal) * 4;

    // Deterministic tie-breaker offset by previous choices count so sequential proposals progress naturally
    const progressOffset = ((cohort + prevChoices.length * 7) % maxCohort) * 0.05;
    score -= progressOffset;

    if (score > bestScore) {
      bestScore = score;
      bestCohort = cohort;
    }
  }

  const quartet = buildCohortQuartet(bundle, bestCohort, {
    focusBranch: focusPick.branch,
    selectionMode: 'puck_directed',
    seed: params?.seed,
  });

  const fp = quartet.pairs[focusPick.branch];
  const bf = fp.linux.factorSucesion?.busFactor ?? 2;
  const plan = fp.linux.factorSucesion?.planSucesion ?? 'informal';
  quartet.rationale = `Puck propone la cohorte #${bestCohort}/${maxCohort} para ${focusPick.reason}: combina ${fp.linux.codigo} (${fp.linux.nombre}, bus-factor ${bf}, sucesión ${plan}) con la alerta ${fp.alert.codigo} (${fp.alert.prioridadEditorial}) y enlaza las otras 3 disciplinas sin repetir expedientes previos.`;

  return quartet;
}

export function extractDirectedRagQueries(quartet: PuckTrainingQuartet): string[] {
  const queries: string[] = [];
  for (const branch of INVARIANT_BRANCHES) {
    const pair = quartet.pairs[branch];
    const cleanComponent = pair.linux.nombre.replace(/\([^)]*\)/g, '').trim();
    const cleanTitle = pair.alert.titulo.replace(/\([^)]*\)/g, '').trim();
    queries.push(`${cleanComponent} ${cleanTitle} ${pair.disciplina}`.trim());
  }
  return queries;
}

export function buildDirectedRagPromptBlock(
  quartet: PuckTrainingQuartet,
  citations: DirectedRagSnippet[] = [],
  maxChars = 1350,
): string {
  const lines: string[] = [
    `[CONTEXTO DIRIGIDO · ÁRBOL FORMATIVO DE PUCK · MATRIZ 144×144 (${quartet.seed})]`,
    `Foco: ${BRANCH_META[quartet.focusBranch].label} · ${quartet.rationale}`,
    `Cuarteto activo (1 pieza Linux + 1 alerta crítica por disciplina):`,
  ];

  for (const branch of INVARIANT_BRANCHES) {
    const p = quartet.pairs[branch];
    lines.push(
      `- ${BRANCH_META[branch].shortCode}: ${p.linux.codigo} ${p.linux.nombre} [${p.linux.estadoMantenimiento}, busFactor=${p.linux.factorSucesion.busFactor}, sucesion=${p.linux.factorSucesion.planSucesion}] + ${p.alert.codigo} (${p.alert.prioridadEditorial}) ${p.alert.titulo} | Medida: ${p.alert.medida}`,
    );
  }

  if (citations.length > 0) {
    lines.push(`Referencias RAG dirigidas (${citations.length} fragmentos exactos):`);
    for (const c of citations.slice(0, 4)) {
      lines.push(`- [${c.corpusId}/${c.subdomain}] ${c.heading}: ${c.excerpt.slice(0, 150)}`);
    }
  }

  const full = lines.join('\n');
  return full.length > maxChars ? `${full.slice(0, maxChars - 1)}…` : full;
}

export function buildQuartetCompactMeta(
  quartet: PuckTrainingQuartet,
): Record<InvariantBranch, PuckQuartetCompactBranchMeta> {
  const out = {} as Record<InvariantBranch, PuckQuartetCompactBranchMeta>;
  for (const branch of INVARIANT_BRANCHES) {
    const p = quartet.pairs[branch];
    out[branch] = {
      linuxCode: p.linux.codigo,
      linuxName: p.linux.nombre,
      estadoMantenimiento: p.linux.estadoMantenimiento,
      busFactor: p.linux.factorSucesion.busFactor,
      planSucesion: p.linux.factorSucesion.planSucesion,
      alertCode: p.alert.codigo,
      alertTitle: p.alert.titulo,
      prioridad: p.alert.prioridadEditorial,
    };
  }
  return out;
}

/**
 * Construye un árbol jugable `t42-story-tree-v1` multidisciplinario con las 4 disciplinas
 * (Datos, Sistemas, Monitorización, Análisis de Riesgos), evidencias cruzadas,
 * eco mimético en Análisis de Riesgos y archivos de solo lectura para /subroot.
 */
export function buildMultidisciplinaryTop144Tree(
  quartet: PuckTrainingQuartet,
  options?: {
    boardSize?: GoBoardSize;
    directedRagCitations?: DirectedRagSnippet[];
    opBudget?: number;
  },
): StoryTreeSpec {
  const boardSize: GoBoardSize = options?.boardSize || 9;
  const citations = options?.directedRagCitations ?? [];
  const opBudget = options?.opBudget ?? 14;

  const dataPair = quartet.pairs.data;
  const sysPair = quartet.pairs.sys;
  const monPair = quartet.pairs.monitor;
  const riskPair = quartet.pairs.risk_analysis;

  const focusPair = quartet.pairs[quartet.focusBranch];
  const cohortTag = quartet.cohortIndex > 0 ? `C${String(quartet.cohortIndex).padStart(2, '0')}` : 'MIX';
  const cleanSeedSlug = quartet.seed.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const treeId = `fox_top144_${cohortTag.toLowerCase()}_${cleanSeedSlug}`;

  const originData = `FOX144:${dataPair.linux.codigo}:${dataPair.alert.codigo}`;
  const originSys = `FOX144:${sysPair.linux.codigo}:${sysPair.alert.codigo}`;
  const originMon = `FOX144:${monPair.linux.codigo}:${monPair.alert.codigo}`;
  const originRisk = `FOX144:${riskPair.linux.codigo}:${riskPair.alert.codigo}`;

  const linuxFileContent = [
    `FOX MALAPINTA · PIEZAS CRÍTICAS LINUX (${quartet.seed})`,
    `Matriz 12×12 (144 piezas · 36×4 disciplinas) · Solo lectura /subroot`,
    `────────────────────────────────────────────────────────`,
    ...INVARIANT_BRANCHES.map((branch) => {
      const p = quartet.pairs[branch].linux;
      return [
        `[${BRANCH_META[branch].shortCode}] ${p.codigo} · ${p.nombre}`,
        `  Mantenimiento : ${p.estadoMantenimiento} | Bus-factor: ${p.factorSucesion.busFactor} | Sucesión: ${p.factorSucesion.planSucesion}`,
        `  Riesgos       : ${p.riesgosPrincipales.join(' · ')}`,
        `  Acciones      : ${p.accionesEducativas.join(' · ')}`,
      ].join('\n');
    }),
  ].join('\n\n');

  const alertsFileContent = [
    `FOX MALAPINTA · ALERTAS CRÍTICAS EDUCATIVAS (${quartet.seed})`,
    `Matriz 12×12 (144 avisos · 36×4 disciplinas) · Demo controlada`,
    `────────────────────────────────────────────────────────`,
    ...INVARIANT_BRANCHES.map((branch) => {
      const a = quartet.pairs[branch].alert;
      return [
        `[${BRANCH_META[branch].shortCode}] ${a.codigo} · Prioridad ${a.prioridadEditorial.toUpperCase()} · ${a.titulo}`,
        `  Hecho         : ${a.hecho}`,
        `  Pendiente     : ${a.pendiente}`,
        `  Medida        : ${a.medida}`,
      ].join('\n');
    }),
  ].join('\n\n');

  const successionMatrixContent = [
    `MATRIZ DE SUCESIÓN Y BUS-FACTOR · ÁRBOL DE PUCK (${quartet.seed})`,
    `Foco inicial: ${BRANCH_META[quartet.focusBranch].label} (${quartet.selectionMode})`,
    `Motivo de Puck: ${quartet.rationale}`,
    ``,
    ...INVARIANT_BRANCHES.map((branch) => {
      const pair = quartet.pairs[branch];
      const bf = pair.linux.factorSucesion.busFactor;
      const riskTag = bf <= 2 ? 'CRÍTICO (bus-factor <= 2)' : 'MODERADO';
      return `${BRANCH_META[branch].shortCode.padEnd(5, ' ')} | ${pair.linux.codigo} | BF=${bf} (${pair.linux.factorSucesion.planSucesion}) | ${riskTag} | ${pair.alert.codigo} (${pair.alert.prioridadEditorial})`;
    }),
  ].join('\n');

  const ragDirectedContent =
    citations.length > 0
      ? [
          `RAG DIRIGIDO DE FORMACIÓN · REFERENCIAS ACTIVAS (${quartet.seed})`,
          `Recuperación focalizada estrictamente sobre las 4 piezas activas del cuarteto.`,
          `────────────────────────────────────────────────────────`,
          ...citations.map(
            (c, idx) =>
              `${idx + 1}. [${c.corpusId} / ${c.subdomain}] ${c.heading} (${c.sourceId}, score ${c.score})\n   ${c.excerpt}`,
          ),
        ].join('\n\n')
      : [
          `RAG DIRIGIDO DE FORMACIÓN (${quartet.seed})`,
          `Consultas preparadas para los 4 casos activos:`,
          ...extractDirectedRagQueries(quartet).map((q, i) => `  ${i + 1}. ${q}`),
        ].join('\n');

  const evidences: Record<string, TreeEvidenceSpec> = {
    G_DATA: {
      id: 'G_DATA',
      code: dataPair.linux.codigo,
      stage: 'alpine',
      branch: 'data',
      originId: originData,
      title: `${dataPair.linux.nombre} + ${dataPair.alert.codigo}`,
      excerpt: `${dataPair.alert.titulo}. ${dataPair.alert.hecho} Medida: ${dataPair.alert.medida} (bus-factor ${dataPair.linux.factorSucesion.busFactor}, sucesión ${dataPair.linux.factorSucesion.planSucesion}).`,
      subrootPath: '/subroot/linux_mantenimiento.txt',
      subrootContent: linuxFileContent,
      factSummary: `Datos verificados: ${dataPair.linux.codigo} (${dataPair.linux.estadoMantenimiento}) frente a ${dataPair.alert.codigo}.`,
    },
    G_SYS: {
      id: 'G_SYS',
      code: sysPair.linux.codigo,
      stage: 'gentoo',
      branch: 'sys',
      originId: originSys,
      title: `${sysPair.linux.nombre} + ${sysPair.alert.codigo}`,
      excerpt: `${sysPair.alert.titulo}. ${sysPair.alert.hecho} Acciones: ${sysPair.linux.accionesEducativas.join('; ')}.`,
      subrootPath: '/subroot/matriz_sucesion_busfactor.txt',
      subrootContent: successionMatrixContent,
      factSummary: `Sistemas verificados: ${sysPair.linux.codigo} (bus-factor ${sysPair.linux.factorSucesion.busFactor}) frente a ${sysPair.alert.codigo}.`,
    },
    G_MON: {
      id: 'G_MON',
      code: monPair.linux.codigo,
      stage: 'alpine',
      branch: 'monitor',
      originId: originMon,
      title: `${monPair.linux.nombre} + ${monPair.alert.codigo}`,
      excerpt: `${monPair.alert.titulo}. ${monPair.alert.resumen} Medida: ${monPair.alert.medida}`,
      subrootPath: '/subroot/alertas_criticas.txt',
      subrootContent: alertsFileContent,
      factSummary: `Monitorización verificada: ${monPair.linux.codigo} frente a ${monPair.alert.codigo} (${monPair.alert.prioridadEditorial}).`,
    },
    G_RISK: {
      id: 'G_RISK',
      code: riskPair.linux.codigo,
      stage: 'alawise',
      branch: 'risk_analysis',
      originId: originRisk,
      title: `${riskPair.linux.nombre} + ${riskPair.alert.codigo}`,
      excerpt: `${riskPair.alert.titulo}. Riesgos: ${riskPair.linux.riesgosPrincipales.join('; ')}. Pregunta pendiente: ${riskPair.alert.pendiente}`,
      subrootPath: '/subroot/rag_dirigido.txt',
      subrootContent: ragDirectedContent,
      factSummary: `Análisis de riesgos cotejado: ${riskPair.linux.codigo} separa el eco mimético de ${originMon} sin doble conteo.`,
    },
  };

  const initialClaims: FalseClaimEntity[] = [
    {
      id: 'claim_top144_data',
      branch: 'data',
      claimType: 'false_fact',
      title: `Falso cierre en Datos (${dataPair.alert.codigo})`,
      statement: `El espejo asegura que ${dataPair.linux.nombre} no necesita comprobación porque el respaldo antiguo «ya basta», ignorando «${dataPair.alert.titulo}».`,
      originId: originData,
      mimetic: false,
      depth: 0,
      libertiesRequired: ['G_DATA'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Sesgo de continuidad sin prueba de integridad',
      rectificationHint: `Aporta ${dataPair.linux.codigo} (G_DATA) y aplica la medida defensiva reproducible.`,
    },
    {
      id: 'claim_top144_sys',
      branch: 'sys',
      claimType: 'false_fact',
      title: `Supuesto de mantenimiento en Sistemas (${sysPair.alert.codigo})`,
      statement: `El informe automático da por sano ${sysPair.linux.nombre} pese a tener bus-factor ${sysPair.linux.factorSucesion.busFactor} (${sysPair.linux.factorSucesion.planSucesion}) y la alerta «${sysPair.alert.titulo}».`,
      originId: originSys,
      mimetic: false,
      depth: 0,
      libertiesRequired: ['G_SYS'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Confianza ciega en mantenimiento heredado',
      rectificationHint: `Contrasta versión, parches y bus-factor con ${sysPair.linux.codigo} (G_SYS).`,
    },
    {
      id: 'claim_top144_mon',
      branch: 'monitor',
      claimType: 'hallucination',
      title: `Silencio aparente en Monitorización (${monPair.alert.codigo})`,
      statement: `Miniyo.v2 sostiene que no hay deriva en ${monPair.linux.nombre} porque no saltó una alarma roja, ocultando «${monPair.alert.titulo}».`,
      originId: originMon,
      mimetic: false,
      depth: 0,
      libertiesRequired: ['G_MON'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Ausencia de alerta confundida con ausencia de fallo',
      rectificationHint: `Aporta ${monPair.linux.codigo} (G_MON) para comprobar telemetría y umbral real.`,
    },
    {
      id: 'claim_top144_risk_echo',
      branch: 'risk_analysis',
      claimType: 'mimetic_echo',
      title: `Eco mimético duplicado sobre ${riskPair.linux.codigo} (${riskPair.alert.codigo})`,
      statement: `El espejo reemite la alerta de Monitorización (${originMon}) disfrazada como incidente independiente en ${riskPair.linux.nombre} para inflar el riesgo antes de verificar «${riskPair.alert.titulo}».`,
      originId: originMon,
      mimetic: true,
      depth: 1,
      libertiesRequired: ['G_RISK', 'audit_origin'],
      appliedLiberties: [],
      discredited: false,
      cognitiveBias: 'Doble conteo por eco mimético entre disciplinas',
      rectificationHint: `Aporta ${riskPair.linux.codigo} (G_RISK) y audita el originId compartido (${originMon}) para separar el eco sin contar dos veces.`,
    },
  ];

  // Order the 4 scenes starting from Puck's focusBranch so the player lands directly on their target discipline
  const branchOrder: InvariantBranch[] = [
    quartet.focusBranch,
    ...INVARIANT_BRANCHES.filter((b) => b !== quartet.focusBranch),
  ];

  const sceneIdForBranch: Record<InvariantBranch, string> = {
    data: 's_top144_data',
    sys: 's_top144_sys',
    monitor: 's_top144_monitor',
    risk_analysis: 's_top144_risk',
  };

  const evidenceIdForBranch: Record<InvariantBranch, string> = {
    data: 'G_DATA',
    sys: 'G_SYS',
    monitor: 'G_MON',
    risk_analysis: 'G_RISK',
  };

  const stageForBranch: Record<InvariantBranch, 'gentoo' | 'alpine' | 'alawise'> = {
    data: 'alpine',
    sys: 'gentoo',
    monitor: 'alpine',
    risk_analysis: 'alawise',
  };

  const scenes: TreeSceneSpec[] = branchOrder.map((branch, idx) => {
    const pair = quartet.pairs[branch];
    const nextBranch = branchOrder[(idx + 1) % branchOrder.length];
    const isLast = idx === branchOrder.length - 1;
    const evId = evidenceIdForBranch[branch];
    const branchMeta = BRANCH_META[branch];

    return {
      id: sceneIdForBranch[branch],
      index: idx + 1,
      stage: stageForBranch[branch],
      branch,
      title: `${branchMeta.label} · ${pair.linux.codigo} (${pair.linux.nombre})`,
      visualRef: `fox-top144-${branch}`,
      puckVisualAnchor: `Mesa de trabajo Fox Malapinta con ficha ${pair.linux.codigo} (bus-factor ${pair.linux.factorSucesion.busFactor}) y alerta ${pair.alert.codigo} (${pair.alert.prioridadEditorial}).`,
      boardCoord: { x: 2 + idx * 2, y: 2 + ((idx * 3) % 5) },
      revealsEvidenceIds: [evId],
      ...(branch === 'risk_analysis' ? { echoOriginId: originMon } : {}),
      ...(isLast ? { isTerminal: true } : {}),
      body: [
        `Puck abre la rama de ${branchMeta.label} sobre ${pair.linux.nombre} (${pair.linux.codigo} · mantenimiento ${pair.linux.estadoMantenimiento}, bus-factor ${pair.linux.factorSucesion.busFactor}, sucesión ${pair.linux.factorSucesion.planSucesion}).`,
        `Alerta educativa ${pair.alert.codigo} [${pair.alert.prioridadEditorial.toUpperCase()}]: «${pair.alert.titulo}». ${pair.alert.hecho}`,
        `Pregunta pendiente: ${pair.alert.pendiente} Medida recomendada: ${pair.alert.medida}`,
      ],
      marianeNote: `Mariane coteja ${pair.linux.codigo} y ${pair.alert.codigo}: ${pair.linux.accionesEducativas[0] || pair.alert.medida}.`,
      options: [
        {
          id: `opt_verify_${branch}`,
          label: `Aplicar verificación defensiva (${pair.linux.codigo} + ${pair.alert.codigo}) y avanzar a ${BRANCH_META[nextBranch].label}`,
          nextSceneId: sceneIdForBranch[nextBranch],
          branch,
          opCost: 2,
          emitsReceipts: [evId],
          resolvesProofOriginId: branch === 'risk_analysis' ? originMon : evidences[evId].originId,
          marianePositiveFeedback: `Verificación registrada en ${branchMeta.label} (${pair.linux.codigo} · ${pair.alert.codigo}). Elección guardada en el libro y ficha del jugador.`,
          ...(isLast ? { completesTree: true } : {}),
        },
        {
          id: `opt_inspect_bf_${branch}`,
          label: `Contrastar plan de sucesión (bus-factor ${pair.linux.factorSucesion.busFactor} · ${pair.linux.factorSucesion.planSucesion}) sin saltar evidencias`,
          nextSceneId: sceneIdForBranch[nextBranch],
          branch,
          opCost: 1,
          emitsReceipts: [evId],
          marianePositiveFeedback: `Plan de sucesión documentado para ${pair.linux.codigo}. La dependencia de mantenedores queda anotada en tu ficha.`,
        },
        {
          id: `opt_revisit_${branch}`,
          label: `Volver a la primera rama (${BRANCH_META[branchOrder[0]].label}) para contraste cruzado`,
          nextSceneId: sceneIdForBranch[branchOrder[0]],
          branch,
          opCost: 1,
          isRevisit: true,
          returnToRoot: true,
          rectifiesLastFault: true,
        },
      ],
    };
  });

  const compactQuartet = buildQuartetCompactMeta(quartet);

  const rawTree: StoryTreeSpec = {
    schemaVersion: 't42-story-tree-v1',
    id: treeId,
    title: `Árbol de Puck · ${cohortTag} · ${focusPair.linux.nombre} & ${focusPair.alert.codigo}`,
    subtitle: `Itinerario multidisciplinario 4 ramas (${dataPair.linux.codigo} · ${sysPair.linux.codigo} · ${monPair.linux.codigo} · ${riskPair.linux.codigo}) · Fox Malapinta 144×144`,
    caseBadge: `PUCK 144×144 · ${cohortTag}`,
    dossierSeed: quartet.seed,
    opBudget,
    journeyInitial: 1,
    minSolvableOpCost: 6,
    invariantBranches: [...INVARIANT_BRANCHES],
    entryOptions: branchOrder.map((branch) => ({
      id: `entry_${branch}`,
      label: `${BRANCH_META[branch].label}: ${quartet.pairs[branch].linux.codigo} + ${quartet.pairs[branch].alert.codigo}`,
      sceneId: sceneIdForBranch[branch],
      evidenceId: evidenceIdForBranch[branch],
    })),
    evidences,
    initialClaims,
    scenes,
    virtualFiles: {
      '/subroot/linux_mantenimiento.txt': linuxFileContent,
      '/subroot/alertas_criticas.txt': alertsFileContent,
      '/subroot/matriz_sucesion_busfactor.txt': successionMatrixContent,
      '/subroot/rag_dirigido.txt': ragDirectedContent,
      '/subroot/ficha_fox_guild.txt': [
        `FOX MALAPINTA GUILD · ÁRBOL FORMATIVO MULTIDISCIPLINARIO`,
        `Semilla   : ${quartet.seed}`,
        `Cohorte   : ${quartet.cohortIndex > 0 ? `#${quartet.cohortIndex}/36` : 'Mix manual'}`,
        `Selección : ${quartet.selectionMode}`,
        `Foco      : ${BRANCH_META[quartet.focusBranch].label}`,
        `Criterio  : ${quartet.rationale}`,
        `Cuarteto  : DATA=${dataPair.linux.codigo}/${dataPair.alert.codigo} | SYS=${sysPair.linux.codigo}/${sysPair.alert.codigo} | MON=${monPair.linux.codigo}/${monPair.alert.codigo} | RISK=${riskPair.linux.codigo}/${riskPair.alert.codigo}`,
      ].join('\n'),
    },
    despachoMeta: {
      authorEngine: 'Puck · Matriz 144×144 (Fox Malapinta)',
      respondingModel: 'catálogo-dirigido-144x144 + rag_formacion',
      fallbackUsed: false,
      paidApiCalled: false,
      focusBranch: quartet.focusBranch,
      boardSize,
      sourceContext: quartet.rationale,
      createdAt: nowTimeStamp(),
      top144Quartet: {
        seed: quartet.seed,
        cohortIndex: quartet.cohortIndex,
        selectionMode: quartet.selectionMode,
        focusBranch: quartet.focusBranch,
        rationale: quartet.rationale,
        quartetCodes: compactQuartet,
        directedRagQueries: extractDirectedRagQueries(quartet),
        directedRagCitations: citations,
      },
    },
  };

  if (rawTree.scenes.length < 4 || rawTree.initialClaims.length < 4) {
    throw new Error('El árbol multidisciplinario Top-144 requiere al menos 4 escenas y 4 afirmaciones (una por rama).');
  }
  const coveredBranches = new Set(rawTree.scenes.map((s) => s.branch));
  for (const branch of INVARIANT_BRANCHES) {
    if (!coveredBranches.has(branch)) {
      throw new Error(`El árbol multidisciplinario Top-144 no cubre la rama invariante ${branch}.`);
    }
  }

  return rawTree;
}

export function createPuckTrainingChoiceRecord(
  tree: StoryTreeSpec,
  quartet: PuckTrainingQuartet,
  directedRagCitations: DirectedRagSnippet[] = [],
): PuckTrainingChoiceRecord {
  const now = nowTimeStamp();
  return {
    id: `puck_tree_${quartet.seed.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36)}`,
    recordedAt: now,
    treeId: tree.id,
    treeTitle: tree.title,
    seed: quartet.seed,
    cohortIndex: quartet.cohortIndex,
    selectionMode: quartet.selectionMode,
    focusBranch: quartet.focusBranch,
    rationale: quartet.rationale,
    quartetCodes: buildQuartetCompactMeta(quartet),
    directedRagQueries: extractDirectedRagQueries(quartet),
    directedRagCitations: directedRagCitations.slice(0, 6),
    branchDecisions: [
      {
        timestamp: now,
        branch: quartet.focusBranch,
        action: `select_quartet:${quartet.selectionMode}`,
        summary: `Árbol formativo propuesto por Puck cargado (${quartet.seed} · foco ${BRANCH_META[quartet.focusBranch].label}).`,
        evidenceCodes: INVARIANT_BRANCHES.map((b) => quartet.pairs[b].linux.codigo),
      },
    ],
    completedBranchesCount: 0,
    status: 'en_curso',
  };
}

export function buildFoxGuildMultidisciplinaryExport(
  tree: StoryTreeSpec,
  quartet: PuckTrainingQuartet,
  directedRagCitations: DirectedRagSnippet[] = [],
) {
  return {
    formato: 'fox-guild.arbol-formativo-multidisciplinario.v1',
    generadoEn: nowTimeStamp(),
    fuentes: {
      linuxCatalog: TOP144_LINUX_ASSET_URL,
      alertsCatalog: TOP144_ALERTS_ASSET_URL,
    },
    semilla: quartet.seed,
    cohorte: quartet.cohortIndex,
    modoSeleccion: quartet.selectionMode,
    ramaFoco: quartet.focusBranch,
    criterioPuck: quartet.rationale,
    cuarteto: quartet.pairs,
    ragDirigido: {
      consultas: extractDirectedRagQueries(quartet),
      citas: directedRagCitations,
    },
    storyTree: tree,
  };
}
