import { formatFoxPassportSummary } from '../data/foxCoordination';
import type {
  GameState,
  LivingBookState,
  PlayerProfileAxes,
  TomeRewriteEntry,
} from '../types/game';

/**
 * Motor vivo de reescritura por jugada en miniyo.v2 (/subroot por pasarela SSH)
 * y composición de los Tres Tomos (Tomo I · Tomo II · Tomo III) + Perfil del Jugador.
 *
 * Principio central:
 * - Cada jugada (comando SSH, lectura, decisión o contraste) reescribe el laberinto
 *   actualizando el folio vivo (/subroot/folio_vivo.txt), la revisión de miniyo.v2
 *   y los asientos de los Tres Tomos.
 * - Al reunir Tomo I + Tomo II + Tomo III emerge un perfil legible, transparente y
 *   descargable del modo de leer, verificar y decidir del jugador.
 */

export const INITIAL_PROFILE_AXES: PlayerProfileAxes = {
  observacion: 50,
  verificacion: 50,
  prudencia: 50,
  autonomia: 50,
  tecnica: 50,
};

function clampAxis(n: number): number {
  return Math.max(10, Math.min(100, Math.round(n)));
}

function nowHHMM(): string {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export function buildLiveFolioText(params: {
  rewriteCount: number;
  cwd: string;
  dayNumber: number;
  lastAction: string;
  rewriteEffect: string;
  latestEntries: TomeRewriteEntry[];
  axes: PlayerProfileAxes;
}): string {
  const recentLines = params.latestEntries
    .slice(-4)
    .map((e) => `  [Tomo ${e.tome} · #${e.moveNumber}] ${e.stanza}`)
    .join('\n');

  return [
    `MINIYO.V2 · LABERINTO VIVO (/subroot/folio_vivo.txt)`,
    `════════════════════════════════════════════════════════════`,
    `Reescritura activa : #${params.rewriteCount}  (Jornada ${params.dayNumber} · pasarela SSH 2222)`,
    `Última jugada      : ${params.lastAction}`,
    `Mutación del árbol : ${params.rewriteEffect}`,
    `Ubicación actual   : ${params.cwd}`,
    ``,
    `TRAZAS RECIENTES INSCRITAS EN TUS TOMOS:`,
    recentLines || '  [Tomo I] Esperando la primera jugada tras cruzar la pasarela SSH.',
    ``,
    `PULSO DEL PERFIL EN CONSTRUCCIÓN:`,
    `  Observación  ${String(params.axes.observacion).padStart(3, ' ')}/100   Verificación ${String(params.axes.verificacion).padStart(3, ' ')}/100`,
    `  Prudencia    ${String(params.axes.prudencia).padStart(3, ' ')}/100   Autonomía    ${String(params.axes.autonomia).padStart(3, ' ')}/100`,
    `  Técnica SSH  ${String(params.axes.tecnica).padStart(3, ' ')}/100`,
    ``,
    `Nota de miniyo.v2:`,
    `  Este archivo se reescribe tras cada jugada. Ningún recorrido`,
    `  produce dos tomos iguales.`,
  ].join('\n');
}

export function createInitialLivingBook(): LivingBookState {
  const axes = { ...INITIAL_PROFILE_AXES };
  return {
    rewriteCount: 0,
    hostLabel: 'miniyo.v2',
    profileAxes: axes,
    tomeEntries: [],
    liveFolioText: buildLiveFolioText({
      rewriteCount: 0,
      cwd: '/subroot',
      dayNumber: 1,
      lastAction: 'Conexión en espera sobre pasarela SSH (puerto 2222)',
      rewriteEffect: 'El árbol /subroot aguarda la primera jugada para iniciar la reescritura.',
      latestEntries: [],
      axes,
    }),
    lastRewriteNotice: 'miniyo.v2 listo: el laberinto se reescribirá en cuanto ejecutes tu primera jugada.',
    lastMutationTag: 'Edición #0 · Semilla inicial',
  };
}

export interface MoveRewriteInput {
  tome: 1 | 2 | 3;
  location: string;
  action: string;
  rewriteEffect: string;
  stanza: string;
  deltas?: Partial<PlayerProfileAxes>;
  dayNumber?: number;
}

/**
 * Inscribe una jugada en el libro vivo, recalcula el perfil del jugador
 * y reescribe /subroot/folio_vivo.txt para reflejar la nueva versión del laberinto.
 */
export function applyLivingBookRewrite(
  current: LivingBookState,
  input: MoveRewriteInput,
): LivingBookState {
  const nextMove = current.rewriteCount + 1;
  const d = input.deltas ?? {};
  const nextAxes: PlayerProfileAxes = {
    observacion: clampAxis(current.profileAxes.observacion + (d.observacion ?? 0)),
    verificacion: clampAxis(current.profileAxes.verificacion + (d.verificacion ?? 0)),
    prudencia: clampAxis(current.profileAxes.prudencia + (d.prudencia ?? 0)),
    autonomia: clampAxis(current.profileAxes.autonomia + (d.autonomia ?? 0)),
    tecnica: clampAxis(current.profileAxes.tecnica + (d.tecnica ?? 0)),
  };

  const entry: TomeRewriteEntry = {
    id: `rw_${nextMove}_${Date.now().toString(36)}`,
    moveNumber: nextMove,
    tome: input.tome,
    timestamp: nowHHMM(),
    location: input.location,
    action: input.action,
    rewriteEffect: input.rewriteEffect,
    stanza: input.stanza,
  };

  const nextEntries = [...current.tomeEntries.slice(-79), entry];
  const nextFolio = buildLiveFolioText({
    rewriteCount: nextMove,
    cwd: input.location,
    dayNumber: input.dayNumber ?? 1,
    lastAction: input.action,
    rewriteEffect: input.rewriteEffect,
    latestEntries: nextEntries,
    axes: nextAxes,
  });

  return {
    ...current,
    rewriteCount: nextMove,
    profileAxes: nextAxes,
    tomeEntries: nextEntries,
    liveFolioText: nextFolio,
    lastRewriteNotice: `Jugada #${nextMove} · ${input.rewriteEffect}`,
    lastMutationTag: `Reescritura #${nextMove} · Tomo ${input.tome}`,
  };
}

/**
 * Clasifica una jugada en la terminal SSH de /subroot y decide cómo reescribe miniyo.v2.
 */
export function classifyShellMoveForRewrite(
  rawCommand: string,
  prevState: GameState,
  nextState: GameState,
): MoveRewriteInput {
  const cmd = rawCommand.trim();
  const lower = cmd.toLowerCase();
  const cwd = nextState.cwd;
  const day = nextState.expedition.dayNumber;

  if (/\b(rm\s+-|kill\s+-9|pkill|reboot|shutdown|dd\s+if=|mkfs)\b/i.test(cmd)) {
    return {
      tome: 2,
      location: cwd,
      action: cmd,
      rewriteEffect: 'miniyo.v2 selló el nodo en modo reversible y anotó el intento de fuerza bruta.',
      stanza: `Intentaste forzar el paso con «${cmd}»; el laberinto se cerró en solo lectura para proteger las fechas.`,
      deltas: { prudencia: -9, verificacion: -3, tecnica: +1 },
      dayNumber: day,
    };
  }

  if (lower.startsWith('unalias') || lower.startsWith('\\ls') || lower === 'alias') {
    return {
      tome: 2,
      location: cwd,
      action: cmd,
      rewriteEffect: 'miniyo.v2 levantó el velo de .ashrc y reindexó las rutas ocultas de /subroot.',
      stanza: `Usaste «${cmd}» para mirar debajo de los aliases de sesión sin alterar el archivo original.`,
      deltas: { observacion: +6, tecnica: +7, verificacion: +3 },
      dayNumber: day,
    };
  }

  if (lower === 'volver_campamento') {
    const onTime = nextState.expedition.status === 'retirada_a_tiempo';
    return {
      tome: 2,
      location: '/subroot',
      action: 'volver_campamento',
      rewriteEffect: onTime
        ? `Árbol reescrito a Jornada ${day}: emergen las cabeceras completas de escritura.`
        : `Retirada tardía: miniyo.v2 reescribió a Jornada ${day} reteniendo notas pendientes.`,
      stanza: onTime
        ? `Regresaste al campamento con margen de sobra; el amanecer de la Jornada ${day} desplegó nuevas cabeceras.`
        : `Apuraste la jornada sin margen de retorno; el espejo pasó a Jornada ${day} con recibos pendientes.`,
      deltas: onTime ? { prudencia: +9, verificacion: +4 } : { prudencia: -6, observacion: +2 },
      dayNumber: day,
    };
  }

  if (lower === 'salir_de_subroot') {
    return {
      tome: 3,
      location: '/ (Alpine exterior · miniyo.v2)',
      action: 'salir_de_subroot',
      rewriteEffect: 'El laberinto abrió el umbral hacia el Tomo III: aún dentro del espejo Alpine, frente a la pared.',
      stanza: 'Cruzaste fuera de /subroot y abriste el Tomo III: comprobarás que salir de la carpeta no es aún llegar a cari.',
      deltas: { autonomia: +6, tecnica: +5, observacion: +3 },
      dayNumber: day,
    };
  }

  if (lower.includes('cedo_el_turno')) {
    return {
      tome: 2,
      location: cwd,
      action: cmd,
      rewriteEffect: 'La rama «Dar el pie» se reescribió abriendo el diálogo y descubriendo F31, A31 y R31.',
      stanza: 'Al recibir el pie elegiste ceder el turno en lugar de completar la frase por inercia; el espejo cedió tres pruebas cruzadas.',
      deltas: { autonomia: +8, verificacion: +6, observacion: +4 },
      dayNumber: day,
    };
  }

  if (lower.includes('completo_la_frase')) {
    return {
      tome: 2,
      location: cwd,
      action: cmd,
      rewriteEffect: 'La rama «Dar el pie» devolvió un eco automático, invitando a contrastar el otro desvío.',
      stanza: 'Completaste la frase al primer impulso y el laberinto te mostró su eco simétrico antes de abrir contraste.',
      deltas: { autonomia: -2, observacion: +3 },
      dayNumber: day,
    };
  }

  if (lower.startsWith('alpine_')) {
    return {
      tome: 2,
      location: cwd,
      action: cmd,
      rewriteEffect: 'Contención reversible verificada en el contenedor Alpine de miniyo.v2.',
      stanza: `Aplicaste «${cmd}» para auditar red y permisos sin destruir ninguna evidencia.`,
      deltas: { tecnica: +7, prudencia: +6 },
      dayNumber: day,
    };
  }

  if (lower.startsWith('autoinclusion')) {
    return {
      tome: 2,
      location: cwd,
      action: 'autoinclusion',
      rewriteEffect: 'Tu propia observación quedó incorporada como registro fechado dentro del expediente.',
      stanza: 'Te incluiste explícitamente en el registro de fuentes para no ocultar el punto de vista del observador.',
      deltas: { autonomia: +7, verificacion: +5, observacion: +4 },
      dayNumber: day,
    };
  }

  if (lower.startsWith('cat ')) {
    const file = cmd.slice(4).trim();
    const newlyDiscovered =
      nextState.discoveredObservationIds.length > prevState.discoveredObservationIds.length;
    return {
      tome: 2,
      location: cwd,
      action: cmd,
      rewriteEffect: newlyDiscovered
        ? `Lectura de «${file}» consolidó nueva observación y reescribió las referencias cruzadas del folio.`
        : `Lectura de «${file}» anotada en el margen del folio vivo.`,
      stanza: newlyDiscovered
        ? `Examinaste «${file}» y extrajiste una prueba fechada que altera la lectura del espejo.`
        : `Consultaste «${file}» para contrastar su redacción exacta con el resto del archivo.`,
      deltas: newlyDiscovered ? { observacion: +5, verificacion: +6 } : { observacion: +3, verificacion: +2 },
      dayNumber: day,
    };
  }

  if (lower.startsWith('cd ')) {
    return {
      tome: 2,
      location: cwd,
      action: cmd,
      rewriteEffect: `Cambio de cámara hacia ${cwd}: miniyo.v2 recompuso la vista del corredor.`,
      stanza: `Avanzaste por el árbol SSH hasta ${cwd}, dejando huella de tu ruta en el Tomo II.`,
      deltas: { observacion: +2, tecnica: +2 },
      dayNumber: day,
    };
  }

  return {
    tome: 2,
    location: cwd,
    action: cmd,
    rewriteEffect: `Inspección en ${cwd}: folio_vivo.txt actualizado con el pulso de esta jugada.`,
    stanza: `Ejecutaste «${cmd}» en ${cwd} observando el estado vivo del directorio.`,
    deltas: { observacion: +2, tecnica: +1 },
    dayNumber: day,
  };
}

export interface PlayerProfileSummary {
  archetype: string;
  subtitle: string;
  dominantAxisLabel: string;
  axes: Array<{
    id: keyof PlayerProfileAxes;
    label: string;
    score: number;
    reading: string;
  }>;
  portraitParagraphs: string[];
  completionPercent: number;
}

export interface ThreeTomesReport {
  tomo1: {
    title: string;
    subtitle: string;
    status: 'sellado' | 'en_curso';
    entries: TomeRewriteEntry[];
    summary: string;
  };
  tomo2: {
    title: string;
    subtitle: string;
    status: 'sellado' | 'en_curso' | 'pendiente';
    entries: TomeRewriteEntry[];
    summary: string;
  };
  tomo3: {
    title: string;
    subtitle: string;
    status: 'sellado' | 'en_curso' | 'pendiente';
    entries: TomeRewriteEntry[];
    summary: string;
  };
  profile: PlayerProfileSummary;
}

export function buildThreeTomesAndProfile(state: GameState): ThreeTomesReport {
  const { livingBook, foxAccess, parteAusencia, phase3, resolvedPillars, expedition, round42 } = state;
  const axes = livingBook.profileAxes;

  const t1Entries = livingBook.tomeEntries.filter((e) => e.tome === 1);
  const t2Entries = livingBook.tomeEntries.filter((e) => e.tome === 2);
  const t3Entries = livingBook.tomeEntries.filter((e) => e.tome === 3);

  const tomo1Done = foxAccess.verified;
  const tomo2Done = parteAusencia.verified || state.guardias.exitedSubroot || t2Entries.length >= 6;
  const tomo3Done = phase3.verifiedMateo || state.mode === 'VICTORY' || resolvedPillars.length >= 3;

  const axisDefs: PlayerProfileSummary['axes'] = [
    {
      id: 'observacion',
      label: 'Observación de indicios',
      score: axes.observacion,
      reading:
        axes.observacion >= 70
          ? 'Lees debajo de la superficie: miras los aliases y las notas antes de emitir juicio.'
          : 'Recorres el archivo con atención directa, combinando lectura general y contraste puntual.',
    },
    {
      id: 'verificacion',
      label: 'Rigor cronológico y fuentes',
      score: axes.verificacion,
      reading:
        axes.verificacion >= 70
          ? 'Separas fecha de escritura, hora de recepción y copias repetidas sin mezclar fuentes.'
          : 'Empiezas a contrastar fuentes independientes frente a ecos del espejo.',
    },
    {
      id: 'prudencia',
      label: 'Contención reversible y margen',
      score: axes.prudencia,
      reading:
        axes.prudencia >= 70
          ? 'Proteges la cadena de pruebas: prefieres medidas reversibles y volver con margen.'
          : axes.prudencia < 45
            ? 'Tiendes a forzar atajos rápidos; el laberinto te recuerda el coste de destruir pistas.'
            : 'Equilibras impulso exploratorio con cautela operativa.',
    },
    {
      id: 'autonomia',
      label: 'Autonomía de criterio',
      score: axes.autonomia,
      reading:
        axes.autonomia >= 70
          ? 'No completas frases por inercia ni aceptas imitaciones sin prueba externa independiente.'
          : 'Mantienes criterio abierto mientras contrastas la respuesta del espejo.',
    },
    {
      id: 'tecnica',
      label: 'Pulso SSH y entorno Alpine',
      score: axes.tecnica,
      reading:
        axes.tecnica >= 70
          ? 'Te mueves con soltura por BusyBox ash, pasarela SSH 2222 y contenedores en miniyo.v2.'
          : 'Avanzas paso a paso en la pasarela SSH apoyándote en el modo de lectura guiada.',
    },
  ];

  const sorted = [...axisDefs].sort((a, b) => b.score - a.score);
  const top = sorted[0];

  let archetype = 'Viajero de Umbral';
  let subtitle = 'Tu recorrido está abriendo la primera tinta de los Tres Tomos.';

  if (livingBook.rewriteCount >= 2 || foxAccess.verified) {
    if (top.id === 'verificacion') {
      archetype = 'Cartógrafo de Fechas';
      subtitle = 'Distinguir cuándo se escribió algo de cuándo llegó al espejo guía cada una de tus jugadas.';
    } else if (top.id === 'prudencia') {
      archetype = 'Relojero Reversible';
      subtitle = 'Prefieres desarmar con precisión y guardar margen antes que romper una prueba.';
    } else if (top.id === 'autonomia') {
      archetype = 'Vigía del Silencio';
      subtitle = 'Sabes ceder el turno y aceptar «todavía no se sabe» cuando el espejo intenta apresurarte.';
    } else if (top.id === 'tecnica') {
      archetype = 'Guardián de la Pasarela SSH';
      subtitle = 'Lees el árbol vivo de miniyo.v2 desde la consola, desactivando filtros sin tocar el archivo.';
    } else {
      archetype = 'Archivista del Margen';
      subtitle = 'Tu mirada detecta el detalle pequeño que el resto pasa por alto en cada reescritura.';
    }
  }

  const travelerName = foxAccess.travelerAlias || state.helpProfile.alias || 'Viajero sin firma';
  const guidedCount = state.foxCompanion?.guidedMovesCount ?? 0;
  const portraitParagraphs: string[] = [
    `${travelerName} entró en miniyo.v2 tras acreditar el Tomo I (${formatFoxPassportSummary(foxAccess)}). A lo largo de ${livingBook.rewriteCount} reescrituras vivas del laberinto${
      guidedCount > 0 ? ` (${guidedCount} pasos guiando a Mariane en equipo)` : ''
    }, tu trazo dominante ha sido el de ${archetype.toLowerCase()}, destacando en ${top.label.toLowerCase()} (${top.score}/100).`,
    `En el Tomo II (/subroot · Jornada ${expedition.dayNumber}), ${
      state.neutralizedAliases.length > 0
        ? 'levantaste los aliases de .ashrc sin alterar el archivo original'
        : 'recorriste el espejo observando su índice visible'
    } y ${
      parteAusencia.verified
        ? 'reconstruiste el orden real de escritura en «El parte de ausencia».'
        : 'sigues reuniendo fechas para separar el orden del espejo del orden de escritura.'
    }`,
    `En el Tomo III, ${
      tomo3Done
        ? `completaste la verificación fuera del espejo Alpine hasta el encuentro en cari (${resolvedPillars.length}/3 pilares resueltos · Ronda ${Math.floor(round42.elapsedMinutes / 60)}h).`
        : `el volumen permanece abierto (${resolvedPillars.length}/3 pilares resueltos) esperando el cruce definitivo de la pared.`
    }`,
  ];

  const completionPercent = Math.min(
    100,
    Math.round(
      (tomo1Done ? 30 : 0) +
        Math.min(40, t2Entries.length * 4 + (parteAusencia.verified ? 16 : 0)) +
        (tomo3Done ? 30 : phase3.unlocked ? 12 : resolvedPillars.length * 8),
    ),
  );

  return {
    tomo1: {
      title: 'Tomo I · La caza del zorro y la puerta',
      subtitle: 'fox.t42.pro · El domingo robado, el jardín del 4.3 y la acreditación de entrada',
      status: tomo1Done ? 'sellado' : 'en_curso',
      entries: t1Entries,
      summary: tomo1Done
        ? `Sellado con ${formatFoxPassportSummary(foxAccess)}. Primera hora de la Ronda de 42 h acreditada.`
        : 'Pendiente de acreditar tu clave o billete desde fox.t42.pro.',
    },
    tomo2: {
      title: 'Tomo II · El Laberinto que se reescribe',
      subtitle: `miniyo.v2 · Pasarela SSH 2222 → /subroot · ${livingBook.rewriteCount} reescrituras registradas`,
      status: tomo2Done ? 'sellado' : t2Entries.length > 0 ? 'en_curso' : 'pendiente',
      entries: t2Entries,
      summary:
        t2Entries.length > 0
          ? `${t2Entries.length} jugadas inscritas en /subroot (Jornada ${expedition.dayNumber}). Cada paso reescribió folio_vivo.txt.`
          : 'Cruza la pasarela SSH hacia /subroot para comenzar a escribir el Tomo II con tus jugadas.',
    },
    tomo3: {
      title: 'Tomo III · La pared, el contraste y el perfil',
      subtitle: 'Salida del espejo Alpine (miniyo.v2) hacia cari (Fedora) y Audiencia de contraste',
      status: tomo3Done ? 'sellado' : t3Entries.length > 0 || phase3.unlocked ? 'en_curso' : 'pendiente',
      entries: t3Entries,
      summary: tomo3Done
        ? 'Sellado: verificación independiente confirmada fuera del espejo y trilogía completa.'
        : 'Se escribe al cruzar salir_de_subroot, contrastar en Canal y cerrar los pilares en Audiencia.',
    },
    profile: {
      archetype,
      subtitle,
      dominantAxisLabel: top.label,
      axes: axisDefs,
      portraitParagraphs,
      completionPercent,
    },
  };
}

export function renderTrilogyMarkdown(state: GameState): string {
  const report = buildThreeTomesAndProfile(state);
  const alias = state.foxAccess.travelerAlias || state.helpProfile.alias || 'Viajero';
  const formatEntries = (entries: TomeRewriteEntry[]) =>
    entries.length > 0
      ? entries.map((e) => `- **[Jugada #${e.moveNumber} · ${e.timestamp}]** \`${e.action}\` (${e.location}) — ${e.stanza}`).join('\n')
      : '- *(Sin jugadas registradas todavía en este tomo.)*';

  return [
    `# Trilogía t42 · Tres Tomos y Perfil del Jugador`,
    ``,
    `- **Viajero / Ex libris:** ${alias}`,
    `- **Nodo vivo:** miniyo.v2 (pasarela SSH 2222 → /subroot)`,
    `- **Reescrituras del laberinto:** ${state.livingBook.rewriteCount}`,
    `- **Arquetipo resultante:** ${report.profile.archetype} — *${report.profile.subtitle}*`,
    ``,
    `## Perfil del Jugador`,
    ...report.profile.portraitParagraphs.map((p) => `\n${p}`),
    ``,
    `### Cinco ejes del recorrido`,
    ...report.profile.axes.map((a) => `- **${a.label}:** ${a.score}/100 — ${a.reading}`),
    ``,
    `---`,
    ``,
    `## ${report.tomo1.title} (${report.tomo1.status})`,
    `${report.tomo1.summary}`,
    ``,
    formatEntries(report.tomo1.entries),
    ``,
    `## ${report.tomo2.title} (${report.tomo2.status})`,
    `${report.tomo2.summary}`,
    ``,
    formatEntries(report.tomo2.entries),
    ``,
    `## ${report.tomo3.title} (${report.tomo3.status})`,
    `${report.tomo3.summary}`,
    ``,
    formatEntries(report.tomo3.entries),
    ``,
  ].join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderTrilogyHtml(state: GameState): string {
  const report = buildThreeTomesAndProfile(state);
  const alias = escapeHtml(state.foxAccess.travelerAlias || state.helpProfile.alias || 'Viajero');
  const renderList = (entries: TomeRewriteEntry[]) =>
    entries.length > 0
      ? `<ol>${entries
          .map(
            (e) =>
              `<li><strong>#${e.moveNumber} · ${escapeHtml(e.timestamp)}</strong> <code>${escapeHtml(
                e.action,
              )}</code> — ${escapeHtml(e.stanza)}</li>`,
          )
          .join('')}</ol>`
      : `<p class="muted">Aún no hay jugadas cerradas en este tomo.</p>`;

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Trilogía t42 · ${alias} · ${escapeHtml(report.profile.archetype)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; background: #141914; color: #f3eddc; max-width: 880px; margin: 0 auto; padding: 40px 24px; line-height: 1.68; }
  h1, h2, h3 { font-weight: 400; color: #f3eddc; }
  h1 { font-size: 2.2rem; border-bottom: 1px solid #454d40; padding-bottom: 12px; }
  h2 { margin-top: 28px; color: #75441e; font-size: 1.4rem; }
  code { font-family: ui-monospace, monospace; background: rgba(60, 38, 22, 0.1); padding: 2px 6px; border-radius: 4px; color: #5b3214; font-size: 0.88em; }
  .card { background: #eddfbd; color: #302517; border: 4px solid #3c2616; box-shadow: 0 0 0 1px #b98c59; border-radius: 10px; padding: 24px 28px; margin: 22px 0; }
  .card h2 { margin-top: 4px; color: #302517; }
  .muted { color: #c6c8b6; font-size: 0.92rem; }
  .card .muted { color: #75441e; }
  .axes { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-top: 14px; }
  .axis { background: rgba(255, 247, 221, 0.65); border: 1px solid #b98c59; border-radius: 8px; padding: 12px; }
  ol { padding-left: 20px; }
  li { margin-bottom: 8px; }
</style>
</head>
<body>
  <p class="muted">◎ La saga del Laberinto · labyrinth.t42.pro · miniyo.v2 · ${state.livingBook.rewriteCount} reescrituras · ${state.foxCompanion?.guidedMovesCount ?? 0} pasos guiados con el Zorro</p>
  <h1>Trilogía t42 · ${alias}</h1>
  <div class="card">
    <p class="muted">Perfil resultante de los Tres Tomos</p>
    <h2 style="margin-top:4px">${escapeHtml(report.profile.archetype)}</h2>
    <p>${escapeHtml(report.profile.subtitle)}</p>
    ${report.profile.portraitParagraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
    <div class="axes">
      ${report.profile.axes
        .map(
          (a) =>
            `<div class="axis"><strong>${escapeHtml(a.label)}: ${a.score}/100</strong><p class="muted">${escapeHtml(
              a.reading,
            )}</p></div>`,
        )
        .join('')}
    </div>
  </div>
  <section class="card">
    <h2>${escapeHtml(report.tomo1.title)}</h2>
    <p class="muted">${escapeHtml(report.tomo1.summary)}</p>
    ${renderList(report.tomo1.entries)}
  </section>
  <section class="card">
    <h2>${escapeHtml(report.tomo2.title)}</h2>
    <p class="muted">${escapeHtml(report.tomo2.summary)}</p>
    ${renderList(report.tomo2.entries)}
  </section>
  <section class="card">
    <h2>${escapeHtml(report.tomo3.title)}</h2>
    <p class="muted">${escapeHtml(report.tomo3.summary)}</p>
    ${renderList(report.tomo3.entries)}
  </section>
</body>
</html>`;
}
