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
  const mariaObjectives = [
    {
      id: 'm1',
      label: 'Realizar la segunda mirada y contrastar B17 (07:36), R17 (07:39) y P22 (07:42)',
      done: state.phase1.lookCount >= 2 || (state.phase1.b17Recovered && state.phase1.r17Inspected),
    },
    {
      id: 'm2',
      label: 'Validar la receta AUX-R2 (Alpine Virt 512 MB) y obtener el código determinista',
      done: Boolean(state.phase1.resolutionCode),
    },
    {
      id: 'm3',
      label: 'Abrir el puente SSH (2222) hacia el Laberinto /subroot',
      done: state.ipxeCompleted,
    },
  ];

  const confucioObjectives = [
    {
      id: 'c1',
      label: 'Auditar y descubrir al menos 2 aliases secuestrados en /subroot/.ashrc',
      done: state.discoveredAliases.length >= 2,
    },
    {
      id: 'c2',
      label: 'Recorrer las dos ramas del Capítulo de las Guardias («dormía» y «despertaba»)',
      done: state.guardias.visitedDormia && state.guardias.visitedDespertaba,
    },
    {
      id: 'c3',
      label: 'Cruzar el umbral saliendo de /subroot sin recurrir a la fuerza bruta',
      done: state.guardias.exitedSubroot,
    },
  ];

  const franciscoObjectives = [
    {
      id: 'f1',
      label: 'Aplicar al menos 2 medidas reversibles de endurecimiento en Alpine Linux',
      done: state.alpineHardening.length >= 2,
    },
    {
      id: 'f2',
      label: 'Registrar una deducción manual verificada en el Cuaderno',
      done: state.manualDeductions.some((d) => d.status === 'verificada'),
    },
    {
      id: 'f3',
      label: 'Reunir al menos 2 gemas de AlaWise con criterio documentado',
      done: state.earnedGems.length >= 2,
    },
  ];

  const cyranoObjectives = [
    {
      id: 'y1',
      label: 'Distinguir la respuesta instantánea del espejo Llama de la entrega real en Fedora (07:47–07:48)',
      done: state.phase3.independentActionSeen,
    },
    {
      id: 'y2',
      label: 'Confirmar la identidad de Mateo en Fedora (Fase III)',
      done: state.phase3.verifiedMateo,
    },
    {
      id: 'y3',
      label: 'Celebrar una ronda de contraste en la Mesa Tea for Two o resolver un pilar en Audiencia',
      done: state.teaTableHistory.length > 0 || state.resolvedPillars.length > 0,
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
      'María · GPT',
      'OpenAI GPT',
      'Saga I · La pasarela iPXE',
      'Fase 1 · Las palabras exactas y el umbral AUX',
      'etica',
      'ipxe',
      'Comprueba qué cambia entre la primera y la segunda mirada, distingue acuse de lectura y arranca Alpine Virt.',
      mariaObjectives,
    ),
    buildPhase(
      2,
      'confucio_deepseek',
      'Confucio · DeepSeek',
      'DeepSeek',
      'Saga II · El Laberinto (/subroot)',
      'Fase 2 · Rectificación de los nombres y Guardias',
      'dogma',
      'libro',
      'Desarma los aliases manipulados en BusyBox ash y compara el acuse automático de las 00:00 con la guardia real.',
      confucioObjectives,
    ),
    buildPhase(
      3,
      'francisco_qwen',
      'Francisco · Qwen',
      'Alibaba Qwen',
      'Saga II · Endurecimiento y Cuaderno',
      'Fase 3 · Medidas reversibles y pruebas cruzadas',
      'alawise',
      'cuaderno',
      'Protege Alpine con medidas reversibles, evita la fuerza bruta y formula deducciones verificables en el Cuaderno.',
      franciscoObjectives,
    ),
    buildPhase(
      4,
      'cyrano_mistral',
      'Cyrano · Mistral',
      'Mistral AI',
      'Saga III · Escritorio de Mateo y Mesa de Té',
      'Fase 4 · Criterio libre frente al espejo Llama',
      'libertad',
      'workstation',
      'Desmonta la trampa de imitación del espejo Alpine + Llama, verifica a Mateo en Fedora y contrasta voces en la Mesa de Té.',
      cyranoObjectives,
    ),
  ];
}
