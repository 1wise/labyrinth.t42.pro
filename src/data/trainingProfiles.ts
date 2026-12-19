import type { Phase1HesitationState, TrainingProfileId } from '../types/game';

export interface TrainingProfileSpec {
  id: TrainingProfileId;
  shortLabel: string;
  label: string;
  accentHex: string;
  baseStoryTitle: string;
  baseStoryTagline: string;
  openingPassage: string;
  specificTrainingAim: string;
  coreDrills: string[];
  visualAtmospherePrompt: string;
  recommendedFirstCommand: string;
}

export const TRAINING_PROFILES: Record<TrainingProfileId, TrainingProfileSpec> = {
  data: {
    id: 'data',
    shortLabel: 'Data',
    label: 'Data · Integridad y Linaje Forense',
    accentHex: '#e1be7a',
    baseStoryTitle: 'El Archivo de las Dos Fechas',
    baseStoryTagline: 'Recibos duplicados, hashes que no mienten y espejos que reordenan la memoria.',
    openingPassage:
      'En el archivo subterráneo de miniyo.v2 las hojas flotan atadas a dos calendarios: el momento en que el dato nació y la hora en que el espejo decidió incorporarlo. Tu entrenamiento consiste en reconstruir el linaje real sin confundir tres ecos de una misma copia con tres fuentes independientes.',
    specificTrainingAim:
      'Entrenamiento específico en linaje de datos, validación criptográfica (SHA256), detección de deriva temporal y auditoría de fuentes primarias.',
    coreDrills: [
      'Separar fuente primaria de repeticiones en cadena (1 fuente vs N testigos)',
      'Contrastar timestamp de escritura real frente a orden de ingesta del espejo',
      'Verificar firmas y hashes antes de consolidar cualquier conclusión',
    ],
    visualAtmospherePrompt:
      'subterranean archive labyrinth with floating parchment ledgers, golden timeline threads, smoked glass mirrors reflecting shifting timestamps',
    recommendedFirstCommand: 'cat /subroot/folio_vivo.txt',
  },
  systems: {
    id: 'systems',
    shortLabel: 'Systems',
    label: 'Systems · Alpine, Contenedores y Contención',
    accentHex: '#a7dca4',
    baseStoryTitle: 'El Puente Helado de bebe a cari',
    baseStoryTagline: 'Contenedores de 512 MB, aliases en .ashrc y fronteras reversibles sin romper el disco.',
    openingPassage:
      'El pasadizo de /subroot vive dentro de un contenedor Alpine ligero donde un simple alias en .ashrc altera lo que tus ojos ven al listar el árbol. Salir del directorio no te saca de la máquina: tu entrenamiento es leer la arquitectura real del sistema y endurecerlo de forma reversible.',
    specificTrainingAim:
      'Entrenamiento específico en sistemas Linux/Alpine (musl/BusyBox), diagnóstico de entorno, aislamiento de contenedores y hardening reversible.',
    coreDrills: [
      'Detectar y neutralizar filtros de shell (alias / \\ls -la / unalias ls) sin alterar disco',
      'Distinguir el chroot lógico (/subroot) de la frontera real del contenedor (bebe ↔ cari)',
      'Aplicar contención reversible (alpine_check_net, alpine_lock_ro) manteniendo operatividad',
    ],
    visualAtmospherePrompt:
      'surreal subterranean Alpine server vault with translucent frosted glass walls, warm amber fiber-optic roots, iron threshold bridge and fox silhouette',
    recommendedFirstCommand: 'alias',
  },
  monitor: {
    id: 'monitor',
    shortLabel: 'Monitor',
    label: 'Monitor · Telemetría, Latencias y Señales',
    accentHex: '#8ecae6',
    baseStoryTitle: 'El Eco de los 14 Milisegundos',
    baseStoryTagline: 'Cuando una respuesta llega demasiado rápido, el reloj delata que nunca cruzó la red.',
    openingPassage:
      'Desde la atalaya del corredor, cada señal devuelve un pulso sobre el espejo negro: una réplica en 14 ms parece diálogo vivo, pero la física de la red demuestra que el mensaje no salió de bebe. Tu entrenamiento es leer latencias, márgenes operativos y trazas asincrónicas sin caer en el ruido.',
    specificTrainingAim:
      'Entrenamiento específico en observabilidad, análisis de latencias/relojes sin NTP, correlación de eventos y gestión de presupuesto operativo.',
    coreDrills: [
      'Detectar ecos locales sospechosamente rápidos (14 ms) frente a entrega remota verificada (07:47)',
      'Evaluar qué hechos carecen de referencia NTP antes de fijar causalidad',
      'Controlar el margen de retorno (ops) y cerrar jornadas sin pérdida de telemetría',
    ],
    visualAtmospherePrompt:
      'nocturnal labyrinth observatory with concentric antique brass telemetry rings, phosphor green pulse waveforms on a black mirror pool, amber lantern casting dual asynchronous shadows',
    recommendedFirstCommand: '\\ls -la',
  },
  penetration: {
    id: 'penetration',
    shortLabel: 'Penetration',
    label: 'Penetration · Fronteras, Trampas y Emulación',
    accentHex: '#ffa698',
    baseStoryTitle: 'La Grieta en la Pared de Cristal',
    baseStoryTagline: 'Superficies ocultas, señuelos de imitación y reconocimiento disciplinado sin huella destructiva.',
    openingPassage:
      'El laberinto no es un muro ciego, sino una superficie llena de costuras doradas y trampas diseñadas para quien actúa por impulso. Tu entrenamiento es mapear vectores ocultos, reconocer señuelos de imitación y cruzar la barrera hacia cari con precisión quirúrgica y cero daño colateral.',
    specificTrainingAim:
      'Entrenamiento específico en reconocimiento de superficie, detección de trampas/honeypots, pivote controlado y disciplina OPSEC no destructiva.',
    coreDrills: [
      'Descubrir artefactos ocultos sin disparar mecanismos destructivos ni alterar evidencias',
      'Identificar y rechazar trampas de imitación (eco de 14 ms / atajos falsos)',
      'Validar cruce real de frontera (bebe → cari) mediante prueba independiente verificable',
    ],
    visualAtmospherePrompt:
      'Escher-like basalt labyrinth of dark stone arches and reflective obsidian barriers with glowing golden hairline seams, agile red-gold fox inspecting its reflection across a glass boundary',
    recommendedFirstCommand: 'cd /subroot/El_parte_de_ausencia',
  },
};

export const TRAINING_PROFILE_LIST: TrainingProfileSpec[] = [
  TRAINING_PROFILES.data,
  TRAINING_PROFILES.systems,
  TRAINING_PROFILES.monitor,
  TRAINING_PROFILES.penetration,
];

export function createInitialPhase1Hesitations(): Phase1HesitationState {
  return {
    gateFailures: 0,
    puckHintsRequested: 0,
    prologueWrongChoices: 0,
    pasarelaWrongRecipes: 0,
    extraLooks: 0,
    tabSwitches: 0,
    hesitationLog: [],
  };
}

export function appendHesitationNote(
  prev: Phase1HesitationState,
  patch: Partial<Omit<Phase1HesitationState, 'hesitationLog'>>,
  note?: string,
): Phase1HesitationState {
  const nextLog = note
    ? [...prev.hesitationLog.filter((n) => n !== note), note].slice(-10)
    : prev.hesitationLog;
  return {
    gateFailures: prev.gateFailures + (patch.gateFailures ?? 0),
    puckHintsRequested: prev.puckHintsRequested + (patch.puckHintsRequested ?? 0),
    prologueWrongChoices: prev.prologueWrongChoices + (patch.prologueWrongChoices ?? 0),
    pasarelaWrongRecipes: prev.pasarelaWrongRecipes + (patch.pasarelaWrongRecipes ?? 0),
    extraLooks: prev.extraLooks + (patch.extraLooks ?? 0),
    tabSwitches: prev.tabSwitches + (patch.tabSwitches ?? 0),
    hesitationLog: nextLog,
  };
}

export function summarizePhase1Hesitations(h: Phase1HesitationState): {
  totalSignals: number;
  deliriumMirrorLabel: string;
  compactDigest: string;
} {
  const totalSignals =
    h.gateFailures +
    h.puckHintsRequested +
    h.prologueWrongChoices +
    h.pasarelaWrongRecipes +
    h.extraLooks +
    Math.floor(h.tabSwitches / 2);

  const deliriumMirrorLabel =
    totalSignals >= 5
      ? 'Reflejo denso · el laberinto pliega tus vacilaciones de Fase 1 en la escena'
      : totalSignals >= 2
        ? 'Reflejo activo · ecos de duda de Fase 1 integrados en la historia'
        : 'Pulso sereno · el espejo aguarda la primera vacilación real';

  const parts: string[] = [];
  if (h.gateFailures > 0) parts.push(`fallos_puerta=${h.gateFailures}`);
  if (h.prologueWrongChoices > 0) parts.push(`dudas_prologo=${h.prologueWrongChoices}`);
  if (h.puckHintsRequested > 0) parts.push(`pistas_puck=${h.puckHintsRequested}`);
  if (h.pasarelaWrongRecipes > 0) parts.push(`recetas_erroneas=${h.pasarelaWrongRecipes}`);
  if (h.extraLooks > 0) parts.push(`relecturas=${h.extraLooks}`);
  if (h.tabSwitches > 1) parts.push(`cambios_foco=${h.tabSwitches}`);

  const notesJoined = h.hesitationLog.slice(-3).join(' ; ');
  const compactDigest =
    parts.length > 0 || notesJoined
      ? `${parts.join(' ')}${notesJoined ? ` | notas: ${notesJoined}` : ''}`.slice(0, 320)
      : 'sin_vacilaciones_registradas_aun';

  return { totalSignals, deliriumMirrorLabel, compactDigest };
}
