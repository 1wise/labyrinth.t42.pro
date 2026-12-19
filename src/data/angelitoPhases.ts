import type { ActiveView, AngelitoId, GameState, GemId } from '../types/game';

export interface AngelitoPhaseStatus {
  phaseNumber: 1 | 2 | 3 | 4;
  angelitoId: AngelitoId;
  angelitoName: string;
  engineFamily: string;
  sagaTitle: string;
  phaseTitle: string;
  gemFocus: GemId;
  targetView: ActiveView;
  summary: string;
  objectives: Array<{
    id: string;
    label: string;
    done: boolean;
  }>;
  completedCount: number;
  totalCount: number;
  completed: boolean;
}

export function evaluateAngelitoPhases(state: GameState): AngelitoPhaseStatus[] {
  const fase1Objectives = [
    {
      id: 'm1',
      label: 'Completar «La hora del cuarto» o acreditar la 1ª hora preliminar (fox.t42.pro)',
      done: state.prologue.solved || state.round42.preliminaryCompleted,
    },
    {
      id: 'm2',
      label: 'Contrastar B17 (07:36), R17 (07:39) y P22 (07:42) en la pasarela AUX',
      done: state.phase1.lookCount >= 2 || (state.phase1.b17Recovered && state.phase1.r17Inspected),
    },
    {
      id: 'm3',
      label: 'Validar la receta AUX-R2 y abrir el puente hacia /subroot',
      done: Boolean(state.phase1.resolutionCode) || state.ipxeCompleted,
    },
  ];

  const fase2Objectives = [
    {
      id: 'c1',
      label: 'Auditar .ashrc y recorrer las dos ramas de Guardias en /subroot',
      done: state.discoveredAliases.length >= 1 && state.guardias.visitedDormia && state.guardias.visitedDespertaba,
    },
    {
      id: 'c2',
      label: 'Cerrar la Jornada 1 con «Volver al campamento» y entrar en Jornada 2',
      done: state.expedition.dayNumber >= 2 || state.closedChronicles.length >= 1,
    },
    {
      id: 'c3',
      label: 'Resolver «El parte de ausencia» ordenando las 4 fechas reales de escritura',
      done: state.parteAusencia.verified,
    },
  ];

  const fase3Objectives = [
    {
      id: 'f1',
      label: 'Cruzar «Dar el pie» (F31, A31, R31) y registrar la nota de autoinclusión',
      done: state.expedition.independentProofsRead.length >= 2 || state.expedition.selfInclusionAnswered,
    },
    {
      id: 'f2',
      label: 'Aplicar medidas reversibles en Alpine y registrar una deducción verificada',
      done: state.alpineHardening.length >= 1 && state.manualDeductions.some((d) => d.status === 'verificada'),
    },
    {
      id: 'f3',
      label: 'Cruzar el umbral con «salir_de_subroot» hacia Fase III (La pared)',
      done: state.guardias.exitedSubroot,
    },
  ];

  const fase4Objectives = [
    {
      id: 'y1',
      label: 'Distinguir bebe (Alpine) de la entrega confirmada en cari (Fedora)',
      done: state.phase3.stillInAlpineConfirmed && state.phase3.fedoraDeliveryConfirmed,
    },
    {
      id: 'y2',
      label: 'Confirmar la acción independiente de Mateo en el taller',
      done: state.phase3.independentActionSeen && state.phase3.verifiedMateo,
    },
    {
      id: 'y3',
      label: 'Resolver los 3 pilares en Audiencia dentro del ciclo de 42 horas',
      done: state.resolvedPillars.length >= 3,
    },
  ];

  const buildPhase = (
    phaseNumber: 1 | 2 | 3 | 4,
    angelitoId: AngelitoId,
    angelitoName: string,
    engineFamily: string,
    sagaTitle: string,
    phaseTitle: string,
    gemFocus: GemId,
    targetView: ActiveView,
    summary: string,
    objectives: Array<{ id: string; label: string; done: boolean }>,
  ): AngelitoPhaseStatus => {
    const completedCount = objectives.filter((o) => o.done).length;
    return {
      phaseNumber,
      angelitoId,
      angelitoName,
      engineFamily,
      sagaTitle,
      phaseTitle,
      gemFocus,
      targetView,
      summary,
      objectives,
      completedCount,
      totalCount: objectives.length,
      completed: completedCount === objectives.length,
    };
  };

  return [
    buildPhase(
      1,
      'maria_gpt',
      'Fase I · menu.ipxe (1 h)',
      'Hora 00:00 – 01:00',
      'Ronda 42h · Preliminar Caza del zorro e iPXE',
      'Fuentes independientes y receta AUX',
      'dogma',
      'ipxe',
      'Primera hora oficial: distingue copias de fuentes originales en «La hora del cuarto» y supera menu.ipxe.',
      fase1Objectives,
    ),
    buildPhase(
      2,
      'confucio_deepseek',
      'Fase II-A · Laberinto Jornada 1',
      'Hora 01:00 – 21:00',
      'Ronda 42h · /subroot y El parte de ausencia',
      'Guardias, regreso al campamento y fechas reales',
      'etica',
      'libro',
      'Explora /subroot con margen de retorno y desmonta la falsa conversación del espejo.',
      fase2Objectives,
    ),
    buildPhase(
      3,
      'francisco_qwen',
      'Fase II-B · Laberinto Jornada 2',
      'Hora 21:00 – 41:00',
      'Ronda 42h · Dar el pie [Tab] y contención',
      'Pruebas F31/A31/R31 y salida de /subroot',
      'moral',
      'cuaderno',
      'Cede el turno, reúne F31/A31/R31, aplica medidas reversibles en Alpine y cruza el umbral.',
      fase3Objectives,
    ),
    buildPhase(
      4,
      'cyrano_mistral',
      'Fase III · Escritorio y Mateo (1 h)',
      'Hora 41:00 – 42:00',
      'Ronda 42h · Salir del Alpine a cari y Mateo',
      'Verificación independiente y Ronda Perfecta',
      'alawise',
      'workstation',
      'Última hora con el equipamiento adecuado: sal de bebe (Alpine) hacia cari (Fedora) y verifica contacto real con Mateo.',
      fase4Objectives,
    ),
  ];
}
