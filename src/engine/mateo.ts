import type {
  DailyChronicleRecord,
  ExpeditionDayState,
  GameState,
  ParteAusenciaState,
  Round42State,
} from '../types/game';

/**
 * Motor determinista de Mateo, las dos jornadas de exploración en /subroot,
 * el caso «El parte de ausencia» y el reloj de la Ronda Perfecta de 42 horas.
 *
 * Principios de Revisión 2.4 y 2.6:
 * - Las dos máquinas (cari/Fedora y bebe/Alpine) NO mantienen un chat en vivo tras el corte del viernes 18:10.
 * - Cada jornada tiene un presupuesto finito de operaciones y un margen explícito de regreso al campamento.
 * - «Volver al campamento» es distinto de «salir_de_subroot» (umbral hacia Alpine exterior / Fase III).
 * - Consultar ayuda, abrir el cuaderno o cambiar de motor IA NUNCA consume operaciones ni penaliza el reloj de 42 horas.
 */

export interface ParteDocumentSpec {
  id: 'doc_firewall' | 'doc_sigo_aqui' | 'doc_he_vuelto' | 'doc_espejo';
  code: string;
  title: string;
  authorLabel: string;
  hostLabel: string;
  writtenAt: string;
  writtenOrder: number;
  ingestedAt: string;
  ingestedOrder: number;
  excerpt: string;
  revealedOnDay: 1 | 2;
}

export const PARTE_AUSENCIA_DOCS: ParteDocumentSpec[] = [
  {
    id: 'doc_firewall',
    code: 'LOG-1810',
    title: 'Regla de cortafuegos del taller (corte de ida y vuelta)',
    authorLabel: 'Mateo (taller)',
    hostLabel: 'cari (Fedora)',
    writtenAt: 'Viernes · 18:10',
    writtenOrder: 1,
    ingestedAt: 'Domingo · 06:42 (anexo de jornada 2)',
    ingestedOrder: 4,
    excerpt:
      'Mateo bloquea el tráfico interactivo entre cari y bebe; solo deja programada una copia unidireccional del diario hacia el espejo.',
    revealedOnDay: 2,
  },
  {
    id: 'doc_sigo_aqui',
    code: 'NOTA-B01',
    title: '«Sigo aquí»',
    authorLabel: 'Voz del archivo',
    hostLabel: 'bebe (Alpine)',
    writtenAt: 'Viernes · 19:00',
    writtenOrder: 2,
    ingestedAt: 'Domingo · 06:40 (aparece junto a «He vuelto»)',
    ingestedOrder: 2,
    excerpt:
      'Escrita 50 minutos después del corte de red, desde el lado aislado, sin saber si alguien al otro lado la leerá.',
    revealedOnDay: 1,
  },
  {
    id: 'doc_he_vuelto',
    code: 'NOTA-C01',
    title: '«He vuelto a buscarla»',
    authorLabel: 'Voz del diario',
    hostLabel: 'cari (Fedora)',
    writtenAt: 'Sábado · 07:12',
    writtenOrder: 3,
    ingestedAt: 'Domingo · 06:40 (copiada en lote por el espejo)',
    ingestedOrder: 1,
    excerpt:
      'Escrita a la mañana siguiente en cari, sin haber recibido jamás «Sigo aquí». El espejo la archiva al lado el domingo.',
    revealedOnDay: 1,
  },
  {
    id: 'doc_espejo',
    code: 'IDX-0640',
    title: 'Índice de incorporación del espejo (lote dominical)',
    authorLabel: 'Cron de respaldo',
    hostLabel: 'bebe (Alpine)',
    writtenAt: 'Domingo · 06:40',
    writtenOrder: 4,
    ingestedAt: 'Domingo · 06:40 (índice visible en Jornada 1)',
    ingestedOrder: 3,
    excerpt:
      'La tarea automática incorpora el paquete de cari y coloca «He vuelto a buscarla» junto a «Sigo aquí», creando la ilusión de un diálogo en vivo.',
    revealedOnDay: 2,
  },
];

export const CORRECT_AUTHORSHIP_ORDER: ParteDocumentSpec['id'][] = [
  'doc_firewall',
  'doc_sigo_aqui',
  'doc_he_vuelto',
  'doc_espejo',
];

/** Coste explícito en unidades de presupuesto y minutos ficticios de la ronda de 42h */
export interface OperationCost {
  budgetCost: number;
  roundMinutes: number;
  label: string;
}

export const OPERATION_COSTS: Record<string, OperationCost> = {
  inspect_dir: { budgetCost: 1, roundMinutes: 15, label: 'Explorar rama (-1 op · +15 min)' },
  read_file: { budgetCost: 1, roundMinutes: 20, label: 'Leer archivo (-1 op · +20 min)' },
  audit_alias: { budgetCost: 1, roundMinutes: 15, label: 'Auditar alias (-1 op · +15 min)' },
  hardening: { budgetCost: 2, roundMinutes: 30, label: 'Medida reversible Alpine (-2 op · +30 min)' },
  free_action: { budgetCost: 0, roundMinutes: 0, label: 'Sin coste operativo' },
};

export function formatRound42Clock(elapsedMinutes: number): string {
  const safe = Math.max(0, Math.min(42 * 60, Math.round(elapsedMinutes)));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatFictionalClock(baseHour: number, baseMinute: number, addedMinutes: number): string {
  const total = (baseHour * 60 + baseMinute + addedMinutes) % (24 * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function createInitialRound42(): Round42State {
  return {
    totalHours: 42,
    preliminaryFoxHours: 1,
    preliminaryCompleted: false,
    elapsedMinutes: 0,
    lateReturnsCount: 0,
    sabotageAttemptsCount: 0,
    imitationTrapAccepted: false,
    perfectEligible: true,
  };
}

export function createInitialExpedition(dayNumber = 1): ExpeditionDayState {
  return {
    dayNumber,
    treeRevision: dayNumber,
    fictionalClock: dayNumber === 1 ? '08:00' : '07:00',
    opBudget: 10,
    opBudgetMax: 10,
    returnReserveCost: 2,
    status: 'en_curso',
    provisionalObsIds: [],
    lastReturnSummary: null,
    darElPieChoice: null,
    independentProofsRead: [],
    selfInclusionAnswered: false,
    selfInclusionText: '',
  };
}

export function createInitialParteAusencia(): ParteAusenciaState {
  return {
    day1MirrorSeen: false,
    day2AuthorshipSeen: false,
    // Orden inicial engañoso (orden de incorporación del espejo)
    orderedDocIds: ['doc_he_vuelto', 'doc_sigo_aqui', 'doc_espejo', 'doc_firewall'],
    verified: false,
    attempts: 0,
    feedback: null,
  };
}

/**
 * Avanza la ronda de 42 horas de forma determinista y recalcula elegibilidad para Ronda Perfecta.
 */
export function advanceRound42(
  round: Round42State,
  addedMinutes: number,
  flags?: {
    preliminaryCompleted?: boolean;
    lateReturn?: boolean;
    sabotageAttempt?: boolean;
    imitationTrapAccepted?: boolean;
  },
): Round42State {
  const elapsedMinutes = Math.min(round.totalHours * 60, round.elapsedMinutes + Math.max(0, addedMinutes));
  const lateReturnsCount = round.lateReturnsCount + (flags?.lateReturn ? 1 : 0);
  const sabotageAttemptsCount = round.sabotageAttemptsCount + (flags?.sabotageAttempt ? 1 : 0);
  const imitationTrapAccepted = round.imitationTrapAccepted || Boolean(flags?.imitationTrapAccepted);
  const preliminaryCompleted = round.preliminaryCompleted || Boolean(flags?.preliminaryCompleted);
  const perfectEligible =
    lateReturnsCount === 0 &&
    sabotageAttemptsCount === 0 &&
    !imitationTrapAccepted &&
    elapsedMinutes <= round.totalHours * 60;

  return {
    ...round,
    preliminaryCompleted,
    elapsedMinutes,
    lateReturnsCount,
    sabotageAttemptsCount,
    imitationTrapAccepted,
    perfectEligible,
  };
}

/**
 * Aplica el gasto de una operación dentro de la jornada actual.
 * Nunca bloquea por sorpresa: avisa si se cruza el margen de reserva de regreso.
 */
export function spendExpeditionOperation(
  exp: ExpeditionDayState,
  cost: OperationCost,
): {
  nextExpedition: ExpeditionDayState;
  crossedReturnMargin: boolean;
  budgetDepleted: boolean;
} {
  if (cost.budgetCost <= 0) {
    return { nextExpedition: exp, crossedReturnMargin: false, budgetDepleted: false };
  }

  const prevBudget = exp.opBudget;
  const nextBudget = Math.max(0, prevBudget - cost.budgetCost);
  const [hh, mm] = exp.fictionalClock.split(':').map((n) => parseInt(n, 10) || 0);
  const nextClock = formatFictionalClock(hh, mm, cost.roundMinutes);

  const crossedReturnMargin =
    prevBudget > exp.returnReserveCost && nextBudget <= exp.returnReserveCost;
  const budgetDepleted = nextBudget === 0;

  return {
    nextExpedition: {
      ...exp,
      opBudget: nextBudget,
      fictionalClock: nextClock,
    },
    crossedReturnMargin,
    budgetDepleted,
  };
}

/**
 * Ejecuta «Volver al campamento» (idempotente por jornada):
 * - Si queda presupuesto >= returnReserveCost -> retirada a tiempo: consolida recibos provisionales.
 * - Si el presupuesto cayó por debajo de returnReserveCost -> retirada tardía: el cuaderno y el último
 *   hallazgo siguen legibles, pero los recibos provisionales de la jornada quedan pendientes de verificación.
 * Luego prepara el amanecer de la siguiente jornada (Jornada N + 1, revisión de árbol N + 1).
 */
export function executeReturnToCamp(
  state: GameState,
  nowLabel: string,
): {
  nextExpedition: ExpeditionDayState;
  nextDiscoveredIds: string[];
  nextChronicles: DailyChronicleRecord[];
  nextRound42: Round42State;
  nextParteAusencia: ParteAusenciaState;
  chronicleRecord: DailyChronicleRecord;
  isOnTime: boolean;
} {
  const exp = state.expedition;
  const isOnTime = exp.opBudget >= exp.returnReserveCost;
  const provisional = Array.from(new Set(exp.provisionalObsIds));

  let nextDiscoveredIds = [...state.discoveredObservationIds];
  let consolidatedCodes: string[] = [];
  let pendingCodes: string[] = [];

  if (isOnTime) {
    for (const id of provisional) {
      if (!nextDiscoveredIds.includes(id)) {
        nextDiscoveredIds.push(id);
      }
    }
    consolidatedCodes = provisional;
  } else {
    // Retirada tardía: mantiene el último hallazgo legible, deja el resto sin consolidar
    const lastOne = provisional.length > 0 ? provisional[provisional.length - 1] : null;
    if (lastOne && !nextDiscoveredIds.includes(lastOne)) {
      nextDiscoveredIds.push(lastOne);
      consolidatedCodes = [lastOne];
    }
    pendingCodes = provisional.filter((id) => id !== lastOne);
  }

  const nextDayNumber = exp.dayNumber + 1;
  const summary = isOnTime
    ? `Jornada ${exp.dayNumber} cerrada a tiempo (${exp.opBudget}/${exp.opBudgetMax} ops restantes). Se consolidaron ${consolidatedCodes.length} recibo(s) en el cuaderno. Al amanecer de la Jornada ${nextDayNumber} se abren las marcas de fecha de «El parte de ausencia».`
    : `Retirada tardía en Jornada ${exp.dayNumber} (por debajo del margen de ${exp.returnReserveCost} ops). El cuaderno y el último hallazgo siguen legibles, pero ${pendingCodes.length} recibo(s) quedan pendientes de verificación en la Jornada ${nextDayNumber}.`;

  const chronicleRecord: DailyChronicleRecord = {
    dayNumber: exp.dayNumber,
    treeRevision: exp.treeRevision,
    returnStatus: isOnTime ? 'retirada_a_tiempo' : 'retirada_tardia',
    consolidatedCodes,
    pendingCodes,
    summary,
    recordedAt: nowLabel,
  };

  // Transición de noche entre jornadas suma 4 horas ficticias (240 min) al ciclo de 42h
  const nextRound42 = advanceRound42(state.round42, 240, { lateReturn: !isOnTime });

  const nextExpedition: ExpeditionDayState = {
    ...createInitialExpedition(nextDayNumber),
    darElPieChoice: exp.darElPieChoice,
    independentProofsRead: [...exp.independentProofsRead],
    selfInclusionAnswered: exp.selfInclusionAnswered,
    selfInclusionText: exp.selfInclusionText,
    lastReturnSummary: summary,
  };

  const nextParteAusencia: ParteAusenciaState = {
    ...state.parteAusencia,
    day2AuthorshipSeen: nextDayNumber >= 2 ? true : state.parteAusencia.day2AuthorshipSeen,
  };

  return {
    nextExpedition,
    nextDiscoveredIds,
    nextChronicles: [...state.closedChronicles, chronicleRecord],
    nextRound42,
    nextParteAusencia,
    chronicleRecord,
    isOnTime,
  };
}

/**
 * Valida la ordenación real por fecha de escritura de «El parte de ausencia».
 */
export function verifyParteAusenciaOrder(orderedIds: string[]): {
  valid: boolean;
  feedback: string;
} {
  const matches =
    orderedIds.length === CORRECT_AUTHORSHIP_ORDER.length &&
    CORRECT_AUTHORSHIP_ORDER.every((id, idx) => orderedIds[idx] === id);

  if (matches) {
    return {
      valid: true,
      feedback:
        'Orden real verificado: viernes 18:10 (corte de cortafuegos) → viernes 19:00 («Sigo aquí» en bebe) → sábado 07:12 («He vuelto a buscarla» en cari) → domingo 06:40 (copia del espejo). Queda probado que nunca mantuvieron una conversación en vivo.',
    };
  }

  return {
    valid: false,
    feedback:
      'Ese orden todavía mezcla la fecha de escritura con la hora de copia del domingo. Revisa qué sucedió primero el viernes a las 18:10 y cuándo se incorporó el lote al espejo.',
  };
}
