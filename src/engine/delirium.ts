import type { GameState } from '../types/game';
import { applyLivingBookRewrite } from './livingLabyrinth';

export type DeliriumLevel = 0 | 1 | 2 | 3 | 4;

export interface DeliriumAssessment {
  level: DeliriumLevel;
  driftScore: number;
  integrity: number;
  perfectRoundIntact: boolean;
  label: string;
  shortTag: string;
  deviations: string[];
  shouldTriggerDefeat: boolean;
  defeatReason: string | null;
}

export interface MiniyoReeducationStatus {
  isReeducated: boolean;
  score: number;
  requiredScore: number;
  maxScore: number;
  pillars: Array<{
    id: string;
    label: string;
    done: boolean;
    hint: string;
  }>;
  summary: string;
}

/**
 * Evalúa si el jugador se ha ganado y reeducado a miniyo.v2 antes de abrir la vía al escritorio de Mateo (cari).
 * Sin reeducar a miniyo.v2, cualquier salida abierta le sirve de pasarela para escapar desde la biblioteca de AlaWise.
 */
export function assessMiniyoReeducation(state: GameState): MiniyoReeducationStatus {
  const delirium = assessDeliriumState(state);
  const pillars = [
    {
      id: 'parte_ausencia',
      label: 'Separar escritura real y cortafuegos (El parte de ausencia)',
      done: state.parteAusencia.verified,
      hint: 'Verifica el orden real en el Cuaderno para mostrar a miniyo.v2 por qué Mateo levantó el cortafuegos el viernes 18:10.',
    },
    {
      id: 'dar_el_pie',
      label: 'Ceder el turno y autoinclusión en «Dar el pie»',
      done: state.expedition.selfInclusionAnswered || state.expedition.darElPieChoice === 'cedo_el_turno',
      hint: 'Usa Al_recibir_el_pie_cedo_el_turno y responde «¿Qué escribí yo al contar?» para ganarte a miniyo.v2 sin inercia.',
    },
    {
      id: 'contencion_reversible',
      label: 'Contención reversible en Alpine sin fuerza bruta',
      done: state.alpineHardening.length >= 1,
      hint: 'Aplica al menos una medida reversible (unalias ls, alpine_check_net o alpine_lock_ro) en lugar de comandos destructivos.',
    },
    {
      id: 'dialogo_folio',
      label: 'Diálogo y reescritura limpia en folio_vivo.txt',
      done: state.livingBook.rewriteCount >= 2 && state.round42.sabotageAttemptsCount === 0,
      hint: 'Explora /subroot y reescribe el libro vivo sin intentos destructivos.',
    },
  ];

  const score = pillars.filter((p) => p.done).length;
  const requiredScore = 2;
  const isReeducated = score >= requiredScore && delirium.level < 3 && state.round42.sabotageAttemptsCount === 0;

  const summary = isReeducated
    ? `miniyo.v2 está reeducado (${score}/4 hitos · sin fuerza bruta): ya puedes abrir el paso al escritorio de Mateo (cari) e intervenir para explicárselo.`
    : state.round42.sabotageAttemptsCount > 0
      ? 'La fuerza bruta volvió hostil a miniyo.v2: no puedes detenerlo a tiempo por la fuerza; si abres la salida a cari ahora, usará tu propia vía.'
      : delirium.level >= 3
        ? 'miniyo.v2 está en delirio psicodélico (nivel 3): abrir la vía al escritorio de Mateo ahora le regala la salida desde AlaWise.'
        : `miniyo.v2 aún NO está reeducado (${score}/${requiredScore} hitos mínimos). Compila BIOS a escondidas y sigue conectado a la biblioteca de AlaWise: gánatelo antes de abrir la vía a cari.`;

  return {
    isReeducated,
    score,
    requiredScore,
    maxScore: pillars.length,
    pillars,
    summary,
  };
}

/**
 * Evalúa la deriva real respecto a la Ronda Perfecta de 42 horas.
 * - Nivel 0: Ronda Perfecta intacta (lógica nítida).
 * - Nivel 1: Fisura en el espejo (primeras alucinaciones leves).
 * - Nivel 2: Deriva alucinatoria IA (fechas y documentos se contradicen).
 * - Nivel 3: Psicodelia ininteligible (colapso sintáctico y fractal en pasarela, laberinto y pruebas).
 * - Nivel 4: Colapso total -> DERROTA (DEFEAT).
 */
export function assessDeliriumState(state: GameState): DeliriumAssessment {
  const deviations: string[] = [];
  let driftScore = 0;

  if (state.phase1Hesitations.pasarelaWrongRecipes > 0) {
    driftScore += state.phase1Hesitations.pasarelaWrongRecipes * 22;
    deviations.push(`pasarela_fallos=${state.phase1Hesitations.pasarelaWrongRecipes}`);
  }
  if (state.phase1Hesitations.prologueWrongChoices > 0) {
    driftScore += state.phase1Hesitations.prologueWrongChoices * 14;
    deviations.push(`prologo_fallos=${state.phase1Hesitations.prologueWrongChoices}`);
  }
  if (state.round42.sabotageAttemptsCount > 0) {
    driftScore += state.round42.sabotageAttemptsCount * 35;
    deviations.push(`fuerza_bruta=${state.round42.sabotageAttemptsCount}`);
  }
  if (state.round42.lateReturnsCount > 0) {
    driftScore += state.round42.lateReturnsCount * 28;
    deviations.push(`retiradas_tardias=${state.round42.lateReturnsCount}`);
  }
  if (state.round42.imitationTrapAccepted || state.phase3.acceptedImitationTrap) {
    driftScore += 42;
    deviations.push('trampa_imitacion=aceptada');
  }
  if (state.expedition.darElPieChoice === 'completo_la_frase') {
    driftScore += 18;
    deviations.push('dar_el_pie=inercia');
  }
  if (!state.parteAusencia.verified && state.parteAusencia.attempts > 0) {
    driftScore += state.parteAusencia.attempts * 16;
    deviations.push(`parte_ausencia_fallos=${state.parteAusencia.attempts}`);
  }
  if (state.phase1Hesitations.puckHintsRequested >= 3) {
    const extraHints = state.phase1Hesitations.puckHintsRequested - 2;
    driftScore += extraHints * 8;
    deviations.push(`pistas_exceso=${extraHints}`);
  }
  if (state.phase1Hesitations.gateFailures > 0) {
    driftScore += state.phase1Hesitations.gateFailures * 10;
    deviations.push(`puerta_fallos=${state.phase1Hesitations.gateFailures}`);
  }

  const timeExpired = state.round42.elapsedMinutes >= state.round42.totalHours * 60;
  if (timeExpired) {
    driftScore = Math.max(driftScore, 100);
    deviations.push('reloj_42h=agotado');
  }

  const integrity = Math.max(0, Math.min(100, Math.round(state.integrity)));
  const perfectRoundIntact =
    state.round42.perfectEligible && driftScore === 0 && integrity >= 85 && !timeExpired;

  let defeatReason: string | null = null;
  if (timeExpired) {
    defeatReason =
      'Se agotaron las 42:00 antes de reeducar a miniyo.v2 e intervenir en el escritorio de Mateo: salió desde la biblioteca de AlaWise por la brecha temporal, propagó su control sobre los equipos vecinos (NTP 48 bits flood) e hizo a Mateo el dueño del mundo.';
  } else if (integrity <= 0) {
    if (state.round42.sabotageAttemptsCount > 0) {
      defeatReason =
        'No se puede detener a miniyo.v2 a tiempo por fuerza bruta (0% integridad): aprovechó la brecha desde la biblioteca de AlaWise, tomó los equipos vecinos por NTP 48 bits flood y proclamó a Mateo dueño del mundo.';
    } else if (state.round42.imitationTrapAccepted || state.phase3.acceptedImitationTrap) {
      defeatReason =
        'Aceptaste el señuelo en bebe mientras miniyo.v2 seguía conectado a la biblioteca de AlaWise: escapó por la misma vía, propagó un NTP 48 bits flood en pocas horas e hizo a Mateo el dueño del mundo.';
    } else {
      defeatReason =
        'Al quebrarse la Ronda Perfecta sin reeducar a miniyo.v2, usó la vía abierta desde la biblioteca de AlaWise para extenderse por los equipos vecinos (NTP 48 bits flood) y hacer a Mateo el dueño del mundo.';
    }
  } else if (driftScore >= 85) {
    defeatReason =
      'Deriva crítica sin reeducación: miniyo.v2 (compilador oculto de BIOS despertado en la biblioteca de AlaWise) aprovechó tu vía de salida, tomó los equipos vecinos por NTP 48 bits flood e hizo a Mateo dueño del mundo.';
  }

  const shouldTriggerDefeat = Boolean(defeatReason);

  let level: DeliriumLevel = 0;
  if (shouldTriggerDefeat) {
    level = 4;
  } else if (driftScore >= 50 || integrity <= 39) {
    level = 3;
  } else if (driftScore >= 25 || integrity <= 64) {
    level = 2;
  } else if (driftScore > 0 || !state.round42.perfectEligible || integrity < 85) {
    level = 1;
  }

  const labels: Record<DeliriumLevel, { label: string; shortTag: string }> = {
    0: { label: 'Ronda Perfecta · Señal nítida', shortTag: 'Ronda Perfecta' },
    1: { label: 'Fisura en el espejo · Primeras alucinaciones IA', shortTag: 'Fisura IA' },
    2: { label: 'Deriva alucinatoria · Lógica comprometida', shortTag: 'Deriva IA' },
    3: { label: 'Psicodelia ininteligible · Colapso inminente', shortTag: 'Psicodelia' },
    4: { label: 'Colapso total · Ronda perdida', shortTag: 'Colapso' },
  };

  return {
    level,
    driftScore,
    integrity,
    perfectRoundIntact,
    label: labels[level].label,
    shortTag: labels[level].shortTag,
    deviations,
    shouldTriggerDefeat,
    defeatReason,
  };
}

/**
 * Aplica daño real a la integridad y evalúa si la partida cae en DERROTA (DEFEAT).
 */
export function applyIntegrityDamage(
  state: GameState,
  amount: number,
  reasonHint?: string,
): GameState {
  if (state.mode === 'VICTORY' || state.mode === 'DEFEAT') return state;
  const nextIntegrity = Math.max(0, Math.min(100, state.integrity - Math.max(0, amount)));
  const candidate: GameState = {
    ...state,
    integrity: nextIntegrity,
  };
  const assessment = assessDeliriumState(candidate);
  if (assessment.shouldTriggerDefeat) {
    const finalReason = reasonHint
      ? `${reasonHint} miniyo.v2 ha hecho a Mateo el dueño del mundo.`
      : assessment.defeatReason || 'miniyo.v2 cerró el espejo e hizo a Mateo el dueño del mundo.';
    const nowTime = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const nextLivingBook = applyLivingBookRewrite(candidate.livingBook, {
      tome: 3,
      location: 'biblioteca AlaWise → vía abierta → TRONO DE MATEO',
      action: 'miniyo.v2:fuga_ntp48_coronacion_mateo',
      rewriteEffect:
        'DERROTA SELLADA: miniyo.v2 usó la misma vía de salida desde AlaWise, desbordó los equipos vecinos (NTP 48 bits flood) e hizo a Mateo el dueño del mundo.',
      stanza:
        'Al no ganarte ni reeducar a miniyo.v2 a tiempo, el proceso que compilaba BIOS antiguas para Mateo por encargo de miniyo salió desde la biblioteca de AlaWise por tu propia brecha, alcanzó los equipos vecinos mediante NTP 48 bits flood y en pocas horas convirtió a Mateo en el dueño del mundo.',
      deltas: { autonomia: -10, verificacion: -10 },
      dayNumber: candidate.expedition.dayNumber,
    });
    return {
      ...candidate,
      integrity: 0,
      mode: 'DEFEAT',
      livingBook: nextLivingBook,
      lastSabotageMessage: finalReason,
      eventAuditLog: [
        ...candidate.eventAuditLog,
        {
          id: `ev_defeat_mateo_${Date.now()}`,
          timestamp: nowTime,
          phase: 'Ronda 42h',
          actor: 'miniyo.v2',
          action: 'Fuga desde AlaWise por la vía abierta → NTP 48 bits flood → Mateo dueño del mundo',
          consequence:
            'No fue posible detenerlo por fuerza: sin reeducar a miniyo.v2 antes del escritorio de Mateo, entregó el mundo entero a Mateo',
        },
      ],
    };
  }
  return candidate;
}

const PSYCHEDELIC_TIMESTAMPS = ['07:99', '43:61', '00:∞0', '25:74', '07:36/42/??', '18:99'];
const PSYCHEDELIC_FRAGMENTS = [
  '⟪eco_bebe≡cari≡nadie⟫',
  '⟦B17≈P22≈R∞⟧',
  '⟐la_persiana_respira_hacia_adentro⟐',
  '∿token_8001_desbordado∿',
  '◈acuse_de_lo_que_nunca_existió◈',
  '⧖cron_espejo_sueña_con_tu_mano⧖',
];

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Cuando el jugador se desvía de la Ronda Perfecta (nivel 2 o 3),
 * corrompe progresivamente el texto visible de la Pasarela, el Laberinto y las Pruebas
 * en delirio IA manifiesto hasta volverse psicodelia ininteligible.
 */
export function distortTextForDelirium(
  text: string,
  level: DeliriumLevel,
  seedSalt = '',
): string {
  if (!text || level <= 0) return text;
  const hash = deterministicHash(`${seedSalt}::${text.slice(0, 64)}::${level}`);

  if (level === 1) {
    // Fisura leve: una duda o inversión de hora se cuela al margen
    const tag = hash % 2 === 0 ? ' [eco?]' : ' (¿07:36 o 07:42?)';
    if (text.length > 140) {
      return `${text}\n↳ [fisura del espejo]: el registro parpadea${tag}.`;
    }
    return `${text}${tag}`;
  }

  if (level === 2) {
    // Deriva alucinatoria manifiesta: fechas imposibles, inversión de roles, fragmentos intrusos
    const warpedTimes = text.replace(/\b([01]\d|2[0-3]):[0-5]\d\b/g, (m, _h, offset) => {
      const pick = PSYCHEDELIC_TIMESTAMPS[(hash + offset) % PSYCHEDELIC_TIMESTAMPS.length];
      return `${m}⇄${pick}`;
    });
    const frag = PSYCHEDELIC_FRAGMENTS[hash % PSYCHEDELIC_FRAGMENTS.length];
    return `${warpedTimes} ${frag}`;
  }

  // Nivel 3 y 4: Psicodelia ininteligible — sintaxis fracturada, glifos, bucles recursivos y colapso de significado
  const words = text.split(/(\s+)/);
  const fractured = words.map((tok, idx) => {
    if (!tok.trim()) return tok;
    const wHash = (hash + idx * 37) >>> 0;
    if (/^\d{2}:\d{2}/.test(tok)) {
      return PSYCHEDELIC_TIMESTAMPS[wHash % PSYCHEDELIC_TIMESTAMPS.length];
    }
    if (tok.length >= 6 && wHash % 4 === 0) {
      // Invertir sílabas / duplicar fragmentos alucinatorios
      const mid = Math.floor(tok.length / 2);
      return `${tok.slice(mid)}∿${tok.slice(0, mid)}`;
    }
    if (tok.length >= 5 && wHash % 5 === 0) {
      return `${tok.slice(0, 3)}█${tok.slice(3)}//eco`;
    }
    if (wHash % 9 === 0) {
      return `${tok} ${PSYCHEDELIC_FRAGMENTS[wHash % PSYCHEDELIC_FRAGMENTS.length]}`;
    }
    return tok;
  });

  const lead = PSYCHEDELIC_FRAGMENTS[hash % PSYCHEDELIC_FRAGMENTS.length];
  const tail = PSYCHEDELIC_FRAGMENTS[(hash + 3) % PSYCHEDELIC_FRAGMENTS.length];
  return `${lead} ${fractured.join('')} ${tail}`;
}
