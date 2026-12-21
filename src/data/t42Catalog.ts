import type { GemId, ProviderId, VoiceId } from '../types/game';

/**
 * Catálogo desacoplado de Voces (roles narrativos con frontera de conocimiento estricta)
 * y Motores IA (elección explícita del usuario; sin fallback silencioso a Gemini).
 */

export interface VoiceCharacterProfile {
  id: VoiceId;
  name: string;
  roleTitle: string;
  locationLabel: string;
  badgeColor: string;
  gemFocus: GemId;
  /** Qué conoce y qué desconoce estrictamente este personaje */
  knowledgeBoundary: string;
  /** Requiere haber completado un hito antes de responder directamente */
  requiresVerifiedMateo?: boolean;
  samplePrompts: string[];
}

export interface ProviderOptionProfile {
  id: ProviderId;
  name: string;
  vendor: string;
  kind: 'local' | 'direct_api' | 'gateway';
  shortNote: string;
  defaultSelected?: boolean;
}

export const VOICE_PROFILES: Record<VoiceId, VoiceCharacterProfile> = {
  voz_archivo: {
    id: 'voz_archivo',
    name: 'Voz del archivo',
    roleTitle: 'Cronista en bebe (Alpine)',
    locationLabel: 'Lado espejo · bebe (Alpine)',
    badgeColor: '#a7dca4',
    gemFocus: 'dogma',
    knowledgeBoundary:
      'Conoce los ficheros de /subroot, los recibos archivados y su nota «Sigo aquí» del viernes 19:00. Desconoce lo que ocurre en directo en cari (Fedora) después del corte de las 18:10.',
    samplePrompts: [
      '¿Por qué aparecían juntas «He vuelto a buscarla» y «Sigo aquí» en el índice del domingo?',
      '¿Qué información sobre cari llega realmente a bebe y cuál falta?',
      '¿Por qué los aliases en .ashrc ocultaban las rutas del directorio?',
    ],
  },
  voz_diario: {
    id: 'voz_diario',
    name: 'Voz del diario',
    roleTitle: 'Registro en cari (Fedora)',
    locationLabel: 'Lado taller · cari (Fedora)',
    badgeColor: '#f0d780',
    gemFocus: 'etica',
    knowledgeBoundary:
      'Conoce las entradas escritas en cari (incluida «He vuelto a buscarla» del sábado 07:12) y los borradores del blog. Desconoce qué clasificó o respondió el archivo en bebe tras el corte.',
    samplePrompts: [
      '¿Recibiste alguna respuesta antes de escribir «He vuelto a buscarla» el sábado a las 07:12?',
      '¿Qué diferencia hay entre el borrador B17 de las 07:36 y la publicación P22 de las 07:42?',
      '¿Cómo se distingue una copia diferida de una conversación real?',
    ],
  },
  maria: {
    id: 'maria',
    name: 'Puck',
    roleTitle: 'Guía constante (entrar, salir y escapar del Alpine)',
    locationLabel: 'Siempre disponible · pasarela, /subroot y Alpine',
    badgeColor: '#a7d3f6',
    gemFocus: 'libertad',
    knowledgeBoundary:
      'Te acompaña en todo el recorrido (~2 h para salir de /subroot y el resto entrando y saliendo hasta aprender a salir del Alpine) con pistas graduales sin resolver pruebas por ti.',
    samplePrompts: [
      '¿Qué tengo que observar al volver a entrar en /subroot después del campamento?',
      'Ya ejecuté salir_de_subroot, ¿por qué sigo dentro de Alpine (miniyo.v2)?',
      '¿Qué me falta reunir entrando y saliendo para salir de verdad del Alpine?',
    ],
  },
  mateo: {
    id: 'mateo',
    name: 'Mateo',
    roleTitle: 'Técnico del taller (solo tras verificación en Fase III)',
    locationLabel: 'Estación cari (Fedora) · taller físico',
    badgeColor: '#ffa698',
    gemFocus: 'alawise',
    requiresVerifiedMateo: true,
    knowledgeBoundary:
      'Solo responde cuando se confirma la entrega real en cari y se verifica su acción independiente en Fase III. Antes de ese hito no participa desde el espejo.',
    samplePrompts: [
      '¿Por qué aplicaste el bloqueo del cortafuegos el viernes a las 18:10?',
      '¿Qué confirmaste en el taller a las 07:48 para demostrar contacto real?',
      '¿Cómo se cierra de forma ordenada la copia entre cari y bebe?',
    ],
  },
};

export const VOICE_LIST: VoiceCharacterProfile[] = [
  VOICE_PROFILES.voz_archivo,
  VOICE_PROFILES.voz_diario,
  VOICE_PROFILES.maria,
  VOICE_PROFILES.mateo,
];

export const PROVIDER_CATALOG: ProviderOptionProfile[] = [
  {
    id: 'guion_local',
    name: 'Guion local (sin API)',
    vendor: 'Motor determinista offline',
    kind: 'local',
    shortNote: '100% jugable sin claves ni conexión externa. Respuestas fieles a la fase y frontera de cada voz.',
    defaultSelected: true,
  },
  {
    id: 'excalibur_local',
    name: 'Excalibur 8K (llama-server local)',
    vendor: '127.0.10.1:17001 · :17005 · :17003 · sin API externa',
    kind: 'local',
    shortNote: 'Usa directamente tus modelos locales de Excalibur (Gemma · Mariane, GPT-OSS · Puck y DeepSeek · Miniyo.v2 · sin API externa).',
  },
  {
    id: 'gemini',
    name: 'Gemini (servidor)',
    vendor: 'Google GenAI · Interactions API',
    kind: 'direct_api',
    shortNote: 'Opcional: solo se muestra e invoca si el servidor tiene GEMINI_API_KEY configurada.',
  },
  {
    id: 'ask_jeeves',
    name: 'Ask Jeeves PRO',
    vendor: 'ask-jeeves.pro · pasarela externa',
    kind: 'gateway',
    shortNote: 'Pasarela externa opcional configurada en servidor; si falla, informa sin desviar a otro modelo.',
  },
  {
    id: 'openai',
    name: 'OpenAI (BYOK servidor)',
    vendor: 'OpenAI API',
    kind: 'direct_api',
    shortNote: 'Requiere OPENAI_API_KEY en el servidor. Sin desvío silencioso si no está disponible.',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek (BYOK servidor)',
    vendor: 'DeepSeek API',
    kind: 'direct_api',
    shortNote: 'Requiere DEEPSEEK_API_KEY en el servidor. Sin desvío silencioso si no está disponible.',
  },
  {
    id: 'qwen',
    name: 'Qwen (BYOK servidor)',
    vendor: 'Alibaba DashScope',
    kind: 'direct_api',
    shortNote: 'Requiere QWEN_API_KEY en el servidor. Sin desvío silencioso si no está disponible.',
  },
  {
    id: 'mistral',
    name: 'Mistral (BYOK servidor)',
    vendor: 'Mistral AI',
    kind: 'direct_api',
    shortNote: 'Requiere MISTRAL_API_KEY en el servidor. Sin desvío silencioso si no está disponible.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude (BYOK)',
    vendor: 'Anthropic API',
    kind: 'direct_api',
    shortNote: 'Requiere ANTHROPIC_API_KEY en el servidor. Sin desvío silencioso si no está disponible.',
  },
  {
    id: 'xai',
    name: 'xAI Grok (BYOK servidor)',
    vendor: 'xAI API',
    kind: 'direct_api',
    shortNote: 'Requiere XAI_API_KEY en el servidor. Sin desvío silencioso si no está disponible.',
  },
];

export const ROUND42_MILESTONES = [
  {
    id: 'fase1_ipxe',
    window: 'Tomo I · Preliminar (fox.t42.pro)',
    title: 'La caza del zorro y puerta SSH hacia miniyo.v2',
    detail: 'Arranque en fox.t42.pro (libro, tablero del 4.3 o zorro.ipxe) para abrir la pasarela SSH.',
  },
  {
    id: 'fase2_laberinto',
    window: 'Tomo II · ~2 h (Salir del Laberinto)',
    title: 'Salir de /subroot en miniyo.v2 (primer umbral)',
    detail: 'Unas 2 horas para descifrar aliases en .ashrc, Guardias y salir de /subroot — descubriendo que sigues dentro de Alpine.',
  },
  {
    id: 'fase3_mateo',
    window: 'Tomo III · ~38 h restantes (Salir del Alpine con Puck)',
    title: 'Entrar y salir en ciclos hasta saber salir del Alpine',
    detail: 'El resto de las ~40 horas: entrar y salir del laberinto y del espejo Alpine siempre con la ayuda de Puck, reescribiendo cada jugada hasta llegar a cari y completar tu Perfil del Jugador.',
  },
];
