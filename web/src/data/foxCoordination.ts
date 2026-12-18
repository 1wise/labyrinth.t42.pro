import type { FoxAccessState, FoxTicketSeal } from '../types/game';

/**
 * Contrato de coordinación entre https://fox.t42.pro (fase previa:
 * «La caza del zorro · El domingo robado» + «El jardín del 4.3» + «La Marmota»)
 * y https://labyrinth.t42.pro (Pasarela AUX/iPXE y /subroot).
 *
 * Regla de privacidad estricta compartida con fox.t42.pro:
 * - La clave del libro ([1-4]+) se trata exclusivamente como prueba opaca de lectura
 *   y conteo de hojas/elecciones. NUNCA se infiere perfil, edad ni rol de sus dígitos.
 * - Funciona incluso dentro del <iframe referrerpolicy="no-referrer"> de fox.t42.pro/jugar.html.
 */

export const FOX_URLS = {
  home: 'https://fox.t42.pro/',
  libro: 'https://fox.t42.pro/libro.html',
  caza: 'https://fox.t42.pro/caza.html',
  cuervo: 'https://fox.t42.pro/cuervo.html',
  jugar: 'https://fox.t42.pro/jugar.html',
  gemmaIpxe: 'https://fox.t42.pro/gemma.ipxe',
  ipxe: 'https://fox.t42.pro/zorro.ipxe',
  repo: 'https://github.com/1wise/fox.t42.pro',
} as const;

export const FOX_DEMO_KEY = '1423142 3142';
export const FOX_DEMO_KEY_CLEAN = '14231423142';
export const FOX_CUERVO_DEMO_KEY = 'G11211121';

export type FoxKeyEdition = 'fox_070' | 'cuervo_060' | 'domingo_042';

export function isDemoFoxKey(raw: string): boolean {
  const norm = raw.replace(/[\s-]+/g, '').trim().toUpperCase();
  return norm === FOX_DEMO_KEY_CLEAN || norm === FOX_CUERVO_DEMO_KEY;
}

export const FOX_HANDOFF_PROTOCOL_VERSION = 't42-fox-handoff-v1';

export const TRUSTED_FOX_ORIGINS = new Set<string>([
  'https://fox.t42.pro',
  'https://pxe.t42.pro',
  'https://t42.pro',
]);

export interface FoxSealSpec {
  id: FoxTicketSeal;
  glyph: string;
  label: string;
  description: string;
}

export const FOX_TICKET_SEALS: FoxSealSpec[] = [
  {
    id: 'mano',
    glyph: 'II',
    label: 'II · Dos billetes',
    description: 'Sello de La Marmota · Serie 43 (billete doble en mano).',
  },
  {
    id: 'golpes',
    glyph: '∷',
    label: '∷ · Cuatro golpes',
    description: 'Sello de La Marmota · Serie 43 (cuatro golpes de aviso).',
  },
  {
    id: 'freno',
    glyph: '✳',
    label: '✳ · A petición del viajero',
    description: 'Sello de La Marmota · Serie 43 (parada solicitada en el jardín).',
  },
];

export const FOX_TAZAS_OPTIONS = [
  {
    id: 'una_taza_dos_sillas',
    label: '«Cuento una taza. Solo veo dos sillas.»',
  },
  {
    id: 'dos_tazas_una_silla',
    label: '«Cuento dos tazas. Solo veo una silla.»',
  },
  {
    id: 'tres_tazas_mesa_vacia',
    label: '«Cuento tres tazas. La mesa estaba vacía.»',
  },
] as const;

export type FoxTazasAnswerId = (typeof FOX_TAZAS_OPTIONS)[number]['id'];

export function createInitialFoxAccess(): FoxAccessState {
  return {
    verified: false,
    method: null,
    bookKeyGrouped: null,
    bookPagesCount: 0,
    ticketSeal: null,
    stationName: '',
    travelerAlias: '',
    verifiedAt: null,
    embeddedInFox: detectEmbeddedFrame(),
  };
}

export function detectEmbeddedFrame(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isTrustedFoxOrigin(origin: string): boolean {
  if (TRUSTED_FOX_ORIGINS.has(origin)) return true;
  if (typeof window !== 'undefined') {
    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocalHost && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return true;
    }
  }
  return false;
}

/**
 * Normaliza y valida las claves portables oficiales de 1wise/fox.t42.pro (hasta v0.7.0):
 * 1) Fox 0.7.0 (La caza del zorro · aventura.mjs): F7-<8 HEX> o F7-<8 HEX>-<[1-4]{1,8}>
 * 2) Fox Malapinta 0.6.0 (La hora del cuervo · cuervo.html / gemma.ipxe): G<[1-4]{1,8}> (ej. G11211121)
 * 3) Fox 0.4.2 (El domingo robado · domingo.html / zorro.ipxe): <[1-4]{4,160}> en bloques de 7
 */
export function validateFoxBookKey(rawInput: string): {
  ok: boolean;
  cleaned: string;
  grouped: string;
  pagesCount: number;
  edition?: FoxKeyEdition;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      cleaned: '',
      grouped: '',
      pagesCount: 0,
      error:
        'Introduce tu clave de fox.t42.pro: F7-XXXXXXXX-1234 (v0.7.0), G11211121 (La hora del cuervo) o dígitos del 1 al 4 (El domingo robado).',
    };
  }

  const upperCompact = trimmed.replace(/\s+/g, '').toUpperCase();

  // 1) Formato Fox 0.7.0 (aventura.mjs): F7-<8 HEX>(-<[1-4]{1,8}>)?
  const f7Match = /^F7-?([0-9A-F]{8})(?:-?([1-4]{1,8}))?$/.exec(upperCompact);
  if (f7Match) {
    const seedHex = f7Match[1];
    const choices = f7Match[2] || '';
    const grouped = `F7-${seedHex}${choices ? `-${choices}` : ''}`;
    return {
      ok: true,
      cleaned: grouped,
      grouped,
      pagesCount: choices.length > 0 ? choices.length : 1,
      edition: 'fox_070',
    };
  }

  // 2) Formato Fox Malapinta 0.6.0 (La hora del cuervo / gemma.ipxe): G<[1-4]{1,8}>
  const gMatch = /^G-?([1-4]{1,8})$/.exec(upperCompact);
  if (gMatch) {
    const digits = gMatch[1];
    const grouped = `G${digits}`;
    return {
      ok: true,
      cleaned: grouped,
      grouped,
      pagesCount: digits.length,
      edition: 'cuervo_060',
    };
  }

  // 3) Formato clásico Fox 0.4.2 (El domingo robado / zorro.ipxe / clave demo): [1-4]{4,160}
  const cleaned = trimmed.replace(/[\s-]+/g, '');
  if (!/^[1-4]+$/.test(cleaned)) {
    return {
      ok: false,
      cleaned,
      grouped: '',
      pagesCount: 0,
      error:
        'Formato no reconocido. Se aceptan claves F7-XXXXXXXX-1234 (Fox 0.7.0), G11211121 (La hora del cuervo) o bloques de dígitos del 1 al 4.',
    };
  }
  if (cleaned.length < 4) {
    return {
      ok: false,
      cleaned,
      grouped: '',
      pagesCount: cleaned.length,
      error:
        'La clave numérica es demasiado corta (mínimo 4 elecciones del libro «El domingo robado» o de zorro.ipxe).',
    };
  }
  if (cleaned.length > 160) {
    return {
      ok: false,
      cleaned: cleaned.slice(0, 160),
      grouped: '',
      pagesCount: 0,
      error: 'La clave supera el máximo admitido por el cuaderno (160 dígitos).',
    };
  }

  const grouped = cleaned.match(/.{1,7}/g)?.join(' ') ?? cleaned;
  return {
    ok: true,
    cleaned,
    grouped,
    pagesCount: cleaned.length,
    edition: 'domingo_042',
  };
}

export function normalizeFoxSeal(raw: unknown): FoxTicketSeal | null {
  if (typeof raw !== 'string') return null;
  const val = raw.trim().toLowerCase();
  if (val === 'mano' || val === 'ii' || val === 'dos' || val === 'dos_billetes') return 'mano';
  if (val === 'golpes' || val === '∷' || val === 'cuatro' || val === 'cuatro_golpes') return 'golpes';
  if (val === 'freno' || val === '✳' || val === '*' || val === 'peticion') return 'freno';
  return null;
}

export function getFoxSealSpec(seal: FoxTicketSeal | null): FoxSealSpec | null {
  if (!seal) return null;
  return FOX_TICKET_SEALS.find((item) => item.id === seal) ?? null;
}

export function validateFoxGardenTicket(input: {
  seal: FoxTicketSeal | null;
  recipeId: string;
  tazasAnswer: FoxTazasAnswerId | '';
  stationName?: string;
  alias?: string;
}): { ok: boolean; error?: string } {
  if (!input.seal) {
    return {
      ok: false,
      error: 'Selecciona el sello que te entregó La Marmota (II, ∷ o ✳) al escapar del jardín.',
    };
  }
  if (input.recipeId.trim().toUpperCase() !== 'AUX-R2') {
    return {
      ok: false,
      error:
        'La receta del expediente del 4.3 no coincide con la Ficha T-02 vigente (07:36). Revisa tu cierre en fox.t42.pro/caza.html.',
    };
  }
  if (input.tazasAnswer !== 'dos_tazas_una_silla') {
    return {
      ok: false,
      error:
        'La frase del Libro de guardia en «La taza del ausente» no coincide. Completa el expediente final en fox.t42.pro/caza.html.',
    };
  }
  return { ok: true };
}

export interface ParsedFoxHandoff {
  method: 'handoff_url' | 'handoff_postmessage';
  bookKeyGrouped: string | null;
  bookPagesCount: number;
  ticketSeal: FoxTicketSeal | null;
  stationName: string;
  travelerAlias: string;
  autoEnter: boolean;
}

function sanitizeShortText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
}

/**
 * Valida un payload de traspaso recibido por parámetros URL o postMessage desde fox.t42.pro.
 * Requiere al menos una prueba válida de Fox: clave de libro [1-4]{4,} O billete válido (sello + AUX-R2).
 */
export function parseFoxHandoffPayload(
  payload: Record<string, unknown>,
  method: 'handoff_url' | 'handoff_postmessage',
): ParsedFoxHandoff | null {
  const rawKey = payload.clave ?? payload.key ?? payload.fox_key;
  const rawSeal = payload.sello ?? payload.billete ?? payload.seal;
  const rawRecipe = payload.receta ?? payload.recipe;
  const rawStation = payload.estacion ?? payload.destino ?? payload.station;
  const rawAlias = payload.alias ?? payload.exlibris ?? payload.viajero;
  const rawAuto = payload.auto ?? payload.autoEnter ?? payload.fase;

  const keyCheck = typeof rawKey === 'string' && rawKey.trim() ? validateFoxBookKey(rawKey) : null;
  const seal = normalizeFoxSeal(rawSeal);
  const recipeOk = typeof rawRecipe === 'string' && rawRecipe.trim().toUpperCase() === 'AUX-R2';

  const hasValidBookKey = Boolean(keyCheck?.ok);
  const hasValidTicket = Boolean(seal && recipeOk);

  if (!hasValidBookKey && !hasValidTicket) {
    return null;
  }

  const autoEnter =
    rawAuto === true ||
    rawAuto === '1' ||
    rawAuto === 'true' ||
    rawAuto === 'pasarela' ||
    rawAuto === 'ipxe';

  return {
    method,
    bookKeyGrouped: hasValidBookKey && keyCheck ? keyCheck.grouped : null,
    bookPagesCount: hasValidBookKey && keyCheck ? keyCheck.pagesCount : 0,
    ticketSeal: seal,
    stationName: sanitizeShortText(rawStation, 48),
    travelerAlias: sanitizeShortText(rawAlias, 36),
    autoEnter,
  };
}

/**
 * Lee parámetros de traspaso desde window.location.search o hash (?from=fox&clave=...&sello=...&receta=AUX-R2).
 */
export function parseFoxHandoffFromLocation(): {
  handoff: ParsedFoxHandoff | null;
  hadHandoffParams: boolean;
} {
  if (typeof window === 'undefined') {
    return { handoff: null, hadHandoffParams: false };
  }

  const params = new URLSearchParams(window.location.search);
  // También permite hash estilo #from=fox&clave=... para enlaces sin tocar el servidor
  if (window.location.hash && window.location.hash.includes('=')) {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    hashParams.forEach((value, key) => {
      if (!params.has(key)) params.set(key, value);
    });
  }

  const keys = ['from', 'clave', 'key', 'fox_key', 'sello', 'billete', 'receta', 'estacion', 'destino', 'alias'];
  const hadHandoffParams = keys.some((k) => params.has(k));
  if (!hadHandoffParams) {
    return { handoff: null, hadHandoffParams: false };
  }

  const payload: Record<string, unknown> = {};
  params.forEach((value, key) => {
    payload[key] = value;
  });

  return {
    handoff: parseFoxHandoffPayload(payload, 'handoff_url'),
    hadHandoffParams: true,
  };
}

export function formatFoxPassportSummary(fox: FoxAccessState): string {
  if (!fox.verified) return 'Fase previa pendiente (fox.t42.pro)';
  const parts: string[] = [];
  const seal = getFoxSealSpec(fox.ticketSeal);
  if (seal) {
    parts.push(`Sello ${seal.glyph}`);
  }
  if (fox.bookKeyGrouped?.startsWith('F7-')) {
    parts.push(`Fox 0.7.0 (${fox.bookKeyGrouped})`);
  } else if (fox.bookKeyGrouped?.startsWith('G')) {
    parts.push(`La hora del cuervo (${fox.bookKeyGrouped})`);
  } else if (fox.bookPagesCount > 0) {
    parts.push(`Clave Fox (${fox.bookPagesCount} pasos)`);
  }
  if (fox.stationName) {
    parts.push(fox.stationName);
  }
  if (parts.length === 0) {
    parts.push('Pase fox.t42.pro verificado');
  }
  return parts.join(' · ');
}
