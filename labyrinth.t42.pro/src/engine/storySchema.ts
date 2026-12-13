import type { ChapterMeta, PillarId } from '../types/game';

/**
 * Esquema declarativo del motor de libro-aventura sobre sistema de archivos Linux.
 * Toda la narrativa (títulos, frases-carpeta, capítulos del potpourri Alawise,
 * fotografías, mutaciones de ramas, observaciones y pilares de persuasión)
 * vive aquí separada de la lógica de ejecución.
 */

export interface StoryNodeSpec {
  id: string;
  /** Nombre real del directorio o archivo en Linux (puede ser una frase entera o título de capítulo) */
  fsName: string;
  type: 'dir' | 'file' | 'photo' | 'symlink' | 'portal';
  permissions: string;
  owner: string;
  size: string;
  modified: string;
  /** Etiqueta de obra o referencia literaria (ej. Tao Te Ching, Sun Tzu, etc.) */
  workRef: string;
  /** Frase de opción estilo «Elige tu propia aventura» */
  adventureChoice: string;
  /** Fase mínima y máxima en la que este nodo existe en el árbol Linux */
  minPhase?: 1 | 2 | 3 | 4;
  maxPhase?: 1 | 2 | 3 | 4;
  /** Contenido de capítulo si es un directorio */
  chapter?: ChapterMeta;
  /** Texto exacto si es un archivo */
  content?: string;
  /** ID de fotografía si es tipo 'photo' */
  photoId?: string;
  /** Destino relativo bajo /subroot si es tipo 'symlink' */
  symlinkTarget?: string;
  /** Observaciones que desbloquea al abrir/leer */
  unlocksObservationIds?: string[];
  /** Si se define, elegir este nodo dispara la trampa de desactivación imposible */
  sabotageTrapAction?: string;
  /** Si es true, permanece oculto en ls mientras el alias ls de Cronista-IA siga activo */
  hiddenByAlias?: boolean;
  /** Comando seguro de Alpine Linux que ejecuta este nodo si se activa desde el libro */
  alpineActionCommand?: string;
  children?: StoryNodeSpec[];
}

export interface MutationRuleSpec {
  fromPhase: 1 | 2 | 3;
  toPhase: 2 | 3 | 4;
  /** Condición declarativa sobre el estado */
  trigger:
    | { kind: 'queries_or_reads'; minQueries: number; minReads: number }
    | { kind: 'observations_all'; requiredIds: string[] };
  /** Observación automática que se registra al producirse la mutación */
  grantsObservationId?: string;
  /** Si el jugador estaba dentro de una ruta que contiene este fragmento, vuelve a /subroot */
  evictPathContains?: string;
  /** Aviso mostrado en el libro y la consola cuando muta el árbol */
  announcement: string;
  /** Accesos directos tras la mutación */
  quickLinks: Array<{ label: string; command: string; kind: 'dir' | 'file' | 'photo' | 'portal' }>;
}

export interface PillarSpec {
  id: PillarId;
  shortLabel: string;
  delusion: string;
  truth: string;
  starterLabel: string;
  starterArgument: string;
  suggestedEvidenceId: string;
}

export interface StoryBlueprint {
  title: string;
  subtitle: string;
  rootPathName: string;
  pluginName: string;
  /** Contexto narrativo que se envía al servidor Gemini para personalizar la voz del plugin */
  aiPersonaContext: string;
  coreWelcomeMessage: string;
  rootChapter: ChapterMeta;
  nodes: StoryNodeSpec[];
  mutations: MutationRuleSpec[];
  pillars: Record<PillarId, PillarSpec>;
}
