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

export const FOX_HANDOFF_PROTOCOL_VERSION = 't42-fox-handoff-v2';

export function createDemoFoxBookBundle(travelerAlias?: string): import('../types/game').FoxBookBundle {
  const safeAlias = (travelerAlias || 'Viajero Demo').trim().slice(0, 36) || 'Viajero Demo';
  const chapters: import('../types/game').FoxBookChapter[] = [
    {
      index: 1,
      title: 'Capítulo I · La persiana del 4.3',
      choice: 'Observar la hora del reloj antes de abrir',
      text: `${safeAlias} llega al rellano del 4.3 al amanecer. En el libro de guardia figura una anotación a las 07:39, pero el reloj de la estación marca otro compás y la persiana solo cede cuando se contrastan dos fuentes independientes.`,
    },
    {
      index: 2,
      title: 'Capítulo II · El billete de La Marmota',
      choice: 'Pedir el sello II y comprobar la receta AUX-R2',
      text: 'En el andén del jardín, La Marmota entrega un billete doble con la marca «II · Dos billetes». La ficha T-02 confirma que únicamente la receta AUX-R2 resiste la inspección sin distorsionar la fecha original.',
    },
    {
      index: 3,
      title: 'Capítulo III · La taza del ausente',
      choice: 'Anotar «Cuento dos tazas. Solo veo una silla.» y cruzar la pasarela',
      text: 'Antes de cruzar hacia labyrinth.t42.pro, el viajero guarda la clave portable del Tomo I y deja constancia en el margen: «Cuento dos tazas. Solo veo una silla.» Al otro lado aguarda Mariane junto a la puerta SSH de miniyo.v2.',
    },
  ];
  const fullText = chapters
    .map((ch) => `## ${ch.title} [${ch.choice}]\n${ch.text}`)
    .join('\n\n');

  return {
    schemaVersion: FOX_HANDOFF_PROTOCOL_VERSION,
    sourceServer: 'demo-local',
    receivedAt: new Date().toISOString(),
    bookTitle: 'La caza del zorro · Edición Demo del 4.3',
    bookEdition: 'fox-demo-0.7.0',
    bookFullText: fullText,
    bookChapters: chapters,
    bookChoices: ['1', '4', '2', '3', '1', '4', '2', '3', '1', '4', '2'],
    teamName: 'Escuadra Demo · Jardín 4.3',
    teamMembers: [safeAlias],
    extraData: {
      modoDemo: true,
      estacion: 'Estación Demo · 4.3',
      sello: 'mano',
      receta: 'AUX-R2',
    },
  };
}

export const TRUSTED_FOX_ORIGINS = new Set<string>([
  'https://fox.t42.pro',
  'https://fox.malapinta.es',
  'https://camelot.t42.pro',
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
    handoffId: null,
    fullBook: null,
    labyrinthScriptForged: false,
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
  try {
    const u = new URL(origin);
    if (
      u.protocol === 'https:' &&
      (u.hostname === 't42.pro' ||
        u.hostname.endsWith('.t42.pro') ||
        u.hostname === 'malapinta.es' ||
        u.hostname.endsWith('.malapinta.es'))
    ) {
      return true;
    }
  } catch {
    // ignore malformed origin
  }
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

  // 1) Formato Fox 0.7.0+ (aventura.mjs): F7-<8 HEX>(-<[1-4]{1,16}>)? (también futuro F8/F9)
  const f7Match = /^(F[7-9])-?([0-9A-F]{8})(?:-?([1-4]{1,16}))?$/.exec(upperCompact);
  if (f7Match) {
    const prefix = f7Match[1];
    const seedHex = f7Match[2];
    const choices = f7Match[3] || '';
    const grouped = `${prefix}-${seedHex}${choices ? `-${choices}` : ''}`;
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
  method: 'handoff_url' | 'handoff_postmessage' | 'handoff_server_transfer';
  handoffId?: string | null;
  bookKeyGrouped: string | null;
  bookPagesCount: number;
  ticketSeal: FoxTicketSeal | null;
  stationName: string;
  travelerAlias: string;
  autoEnter: boolean;
  fullBook?: import('../types/game').FoxBookBundle | null;
}

function sanitizeShortText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
}

function sanitizeLongBookText(raw: unknown, maxLen = 180000): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\u0000/g, '').trim().slice(0, maxLen);
}

function decodeBase64Utf8(b64: string): string | null {
  try {
    const clean = b64.replace(/-/g, '+').replace(/_/g, '/').trim();
    const binary = atob(clean);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return null;
  }
}

export function extractFoxBookBundle(payload: Record<string, unknown>): import('../types/game').FoxBookBundle | null {
  let working = payload;

  // Allow base64-encoded JSON bundle in URL/hash (`bundle_b64` or `libro_b64`)
  const rawB64 = payload.bundle_b64 ?? payload.libro_b64 ?? payload.book_b64;
  if (typeof rawB64 === 'string' && rawB64.trim()) {
    const decoded = decodeBase64Utf8(rawB64);
    if (decoded) {
      try {
        const parsed = JSON.parse(decoded) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          working = { ...working, ...parsed };
        }
      } catch {
        working = { ...working, bookFullText: decoded };
      }
    }
  }

  const rawBookObj = (working.libro ?? working.book) as Record<string, unknown> | string | undefined;
  const bookObj = rawBookObj && typeof rawBookObj === 'object' ? (rawBookObj as Record<string, unknown>) : null;
  const bookStr = typeof rawBookObj === 'string' ? rawBookObj : '';

  const rawTeamObj = (working.equipo ?? working.team) as Record<string, unknown> | string | undefined;
  const teamObj = rawTeamObj && typeof rawTeamObj === 'object' ? (rawTeamObj as Record<string, unknown>) : null;
  const teamName = sanitizeShortText(
    working.teamName ?? working.nombre_equipo ?? (typeof rawTeamObj === 'string' ? rawTeamObj : teamObj?.name ?? teamObj?.nombre),
    64,
  );

  const rawMembers =
    working.teamMembers ??
    working.miembros ??
    working.integrantes ??
    working.jugadores ??
    working.members ??
    teamObj?.members ??
    teamObj?.miembros ??
    teamObj?.integrantes ??
    teamObj?.jugadores ??
    teamObj?.players;
  const teamMembers = Array.isArray(rawMembers)
    ? rawMembers
        .map((m) =>
          sanitizeShortText(
            typeof m === 'string'
              ? m
              : (m as { name?: string; nombre?: string; alias?: string })?.name ??
                  (m as { nombre?: string; alias?: string })?.nombre ??
                  (m as { alias?: string })?.alias,
            40,
          ),
        )
        .filter(Boolean)
        .slice(0, 24)
    : typeof rawMembers === 'string'
      ? rawMembers
          .split(/[,;]+/)
          .map((m) => sanitizeShortText(m, 40))
          .filter(Boolean)
          .slice(0, 24)
      : [];

  const rawChapters =
    working.bookChapters ??
    working.capitulos ??
    working.chapters ??
    working.sections ??
    working.entries ??
    bookObj?.chapters ??
    bookObj?.capitulos ??
    bookObj?.pages ??
    bookObj?.paginas ??
    bookObj?.sections ??
    bookObj?.scenes ??
    bookObj?.entries ??
    bookObj?.history;
  const bookChapters: import('../types/game').FoxBookChapter[] = Array.isArray(rawChapters)
    ? rawChapters
        .slice(0, 120)
        .map((item, idx) => {
          if (typeof item === 'string') {
            return { index: idx + 1, title: `Capítulo ${idx + 1}`, text: sanitizeLongBookText(item, 8000) };
          }
          const rec = (item || {}) as Record<string, unknown>;
          return {
            index: Number(rec.index) || idx + 1,
            title: sanitizeShortText(rec.title ?? rec.titulo ?? rec.heading ?? `Capítulo ${idx + 1}`, 96) || `Capítulo ${idx + 1}`,
            choice: sanitizeShortText(rec.choice ?? rec.eleccion ?? rec.decision ?? '', 96) || undefined,
            text: sanitizeLongBookText(rec.text ?? rec.texto ?? rec.content ?? rec.body ?? rec.contenido ?? rec.cuerpo ?? '', 8000),
          };
        })
        .filter((ch) => ch.text.length > 0 || ch.title.length > 0)
    : [];

  const rawChoices =
    working.bookChoices ??
    working.elecciones ??
    working.choices ??
    bookObj?.choices ??
    bookObj?.elecciones ??
    bookObj?.decisions;
  const bookChoices = Array.isArray(rawChoices)
    ? rawChoices.map((c) => sanitizeShortText(String(c), 96)).filter(Boolean).slice(0, 120)
    : [];

  let bookFullText = sanitizeLongBookText(
    working.bookFullText ??
      working.libro_texto ??
      working.textoCompleto ??
      working.fullText ??
      bookObj?.textoCompleto ??
      bookObj?.fullText ??
      bookObj?.text ??
      bookObj?.texto ??
      bookObj?.markdown ??
      bookObj?.content ??
      bookObj?.contenido ??
      bookStr,
    180000,
  );
  if (!bookFullText && bookChapters.length > 0) {
    bookFullText = bookChapters
      .map((ch) => `## ${ch.title}${ch.choice ? ` [${ch.choice}]` : ''}\n${ch.text}`)
      .join('\n\n')
      .slice(0, 180000);
  }

  const bookTitle = sanitizeShortText(
    working.bookTitle ?? working.titulo_libro ?? working.tituloLibro ?? bookObj?.title ?? bookObj?.titulo,
    120,
  );
  const bookEdition = sanitizeShortText(
    working.bookEdition ?? working.edicion ?? working.version ?? bookObj?.edition ?? bookObj?.edicion ?? bookObj?.version,
    60,
  );
  const sourceServer = sanitizeShortText(
    working.sourceServer ?? working.servidor_origen ?? working.origen ?? working.from,
    64,
  );
  const handoffId = sanitizeShortText(working.handoffId ?? working.handoff_id ?? working.transfer_id, 64);

  const rawRoomCode = sanitizeShortText(
    working.roomCode ?? working.room_code ?? working.sala ?? teamObj?.roomCode ?? teamObj?.sala,
    32,
  );
  const rawExtra = working.extraData ?? working.datosExtra ?? working.extra ?? working.metadata;
  const baseExtra =
    rawExtra && typeof rawExtra === 'object' && !Array.isArray(rawExtra)
      ? ({ ...(rawExtra as Record<string, unknown>) })
      : undefined;
  const extraData =
    rawRoomCode
      ? { ...(baseExtra || {}), roomCode: rawRoomCode }
      : baseExtra;

  const hasContent = Boolean(
    bookTitle ||
      bookFullText ||
      bookChapters.length > 0 ||
      bookChoices.length > 0 ||
      teamName ||
      teamMembers.length > 0 ||
      (extraData && Object.keys(extraData).length > 0),
  );
  if (!hasContent) return null;

  return {
    schemaVersion: sanitizeShortText(working.schemaVersion ?? working.protocol, 32) || FOX_HANDOFF_PROTOCOL_VERSION,
    handoffId: handoffId || undefined,
    sourceServer: sourceServer || undefined,
    receivedAt: new Date().toISOString(),
    bookTitle: bookTitle || undefined,
    bookEdition: bookEdition || undefined,
    bookFullText: bookFullText || undefined,
    bookChapters: bookChapters.length > 0 ? bookChapters : undefined,
    bookChoices: bookChoices.length > 0 ? bookChoices : undefined,
    teamName: teamName || undefined,
    teamMembers: teamMembers.length > 0 ? teamMembers : undefined,
    extraData,
  };
}

/**
 * Valida un payload de traspaso recibido por parámetros URL, postMessage o transferencia servidor-a-servidor.
 * Acepta: clave de libro, billete válido (sello + AUX-R2), o un libro completo (bookFullText / bookChapters).
 */
export function parseFoxHandoffPayload(
  payload: Record<string, unknown>,
  method: 'handoff_url' | 'handoff_postmessage' | 'handoff_server_transfer',
): ParsedFoxHandoff | null {
  const nestedBook =
    payload.libro && typeof payload.libro === 'object'
      ? (payload.libro as Record<string, unknown>)
      : payload.book && typeof payload.book === 'object'
        ? (payload.book as Record<string, unknown>)
        : null;
  const rawKey =
    payload.clave ??
    payload.clave_libro ??
    payload.bookKey ??
    payload.book_key ??
    payload.bookKeyGrouped ??
    payload.key ??
    payload.fox_key ??
    nestedBook?.clave ??
    nestedBook?.key ??
    nestedBook?.bookKey;
  const rawSeal = payload.sello ?? payload.billete ?? payload.seal ?? payload.ticketSeal;
  const rawRecipe = payload.receta ?? payload.recipe;
  const rawStation = payload.estacion ?? payload.destino ?? payload.station ?? payload.stationName;
  const rawAlias =
    payload.alias ??
    payload.exlibris ??
    payload.viajero ??
    payload.travelerAlias ??
    payload.username ??
    payload.player ??
    payload.usuario ??
    payload.nombre_usuario;
  const rawAuto = payload.auto ?? payload.autoEnter ?? payload.fase;
  const rawHandoffId = payload.handoffId ?? payload.handoff_id ?? payload.transfer_id;

  const keyCheck = typeof rawKey === 'string' && rawKey.trim() ? validateFoxBookKey(rawKey) : null;
  const seal = normalizeFoxSeal(rawSeal);
  const recipeOk = typeof rawRecipe === 'string' && rawRecipe.trim().toUpperCase() === 'AUX-R2';
  const fullBook = extractFoxBookBundle(payload);

  const hasValidBookKey = Boolean(keyCheck?.ok);
  const hasValidTicket = Boolean(seal && recipeOk);
  const hasFullBook = Boolean(
    fullBook && ((fullBook.bookFullText && fullBook.bookFullText.length >= 24) || (fullBook.bookChapters && fullBook.bookChapters.length > 0)),
  );

  if (!hasValidBookKey && !hasValidTicket && !hasFullBook) {
    return null;
  }

  const autoEnter =
    rawAuto === true ||
    rawAuto === '1' ||
    rawAuto === 'true' ||
    rawAuto === 'pasarela' ||
    rawAuto === 'ipxe' ||
    rawAuto === 'laberinto';

  const pagesFromBundle =
    fullBook?.bookChapters?.length ||
    fullBook?.bookChoices?.length ||
    (fullBook?.bookFullText ? Math.max(1, Math.ceil(fullBook.bookFullText.length / 650)) : 0);

  return {
    method,
    handoffId: sanitizeShortText(rawHandoffId, 64) || fullBook?.handoffId || null,
    bookKeyGrouped: hasValidBookKey && keyCheck ? keyCheck.grouped : null,
    bookPagesCount: hasValidBookKey && keyCheck ? keyCheck.pagesCount : pagesFromBundle,
    ticketSeal: seal,
    stationName: sanitizeShortText(rawStation, 48),
    travelerAlias: sanitizeShortText(rawAlias, 36),
    autoEnter,
    fullBook,
  };
}

/**
 * Lee parámetros de traspaso desde window.location.search o hash:
 * - Transferencia servidor-a-servidor: ?handoff_id=hx_... (o ?transfer_id=...)
 * - Parámetros directos / base64: ?from=fox&clave=...&bundle_b64=...
 */
export function parseFoxHandoffFromLocation(): {
  handoff: ParsedFoxHandoff | null;
  serverTransferId: string | null;
  hadHandoffParams: boolean;
} {
  if (typeof window === 'undefined') {
    return { handoff: null, serverTransferId: null, hadHandoffParams: false };
  }

  const params = new URLSearchParams(window.location.search);
  if (window.location.hash && window.location.hash.includes('=')) {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    hashParams.forEach((value, key) => {
      if (!params.has(key)) params.set(key, value);
    });
  }

  const serverTransferId = sanitizeShortText(
    params.get('handoff_id') ?? params.get('transfer_id') ?? params.get('transfer') ?? '',
    64,
  );
  if (serverTransferId) {
    return { handoff: null, serverTransferId, hadHandoffParams: true };
  }

  const keys = [
    'from',
    'clave',
    'clave_libro',
    'bookKey',
    'book_key',
    'key',
    'fox_key',
    'sello',
    'billete',
    'receta',
    'estacion',
    'destino',
    'alias',
    'username',
    'roomCode',
    'sala',
    'bundle_b64',
    'libro_b64',
    'equipo',
  ];
  const hadHandoffParams = keys.some((k) => params.has(k));
  if (!hadHandoffParams) {
    return { handoff: null, serverTransferId: null, hadHandoffParams: false };
  }

  const payload: Record<string, unknown> = {};
  params.forEach((value, key) => {
    payload[key] = value;
  });

  return {
    handoff: parseFoxHandoffPayload(payload, 'handoff_url'),
    serverTransferId: null,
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
  if (fox.fullBook?.bookFullText) {
    const chars = fox.fullBook.bookFullText.length;
    const chCount = fox.fullBook.bookChapters?.length || 0;
    parts.push(
      `Libro completo (${fox.fullBook.bookTitle ? `«${fox.fullBook.bookTitle.slice(0, 26)}» · ` : ''}${
        chCount > 0 ? `${chCount} cap.` : `${chars} car.`
      })`,
    );
  } else if (fox.bookKeyGrouped?.startsWith('F7-')) {
    parts.push(`Fox 0.7.0 (${fox.bookKeyGrouped})`);
  } else if (fox.bookKeyGrouped?.startsWith('G')) {
    parts.push(`La hora del cuervo (${fox.bookKeyGrouped})`);
  } else if (fox.bookPagesCount > 0) {
    parts.push(`Clave Fox (${fox.bookPagesCount} pasos)`);
  }
  if (fox.fullBook?.teamName) {
    const count = fox.fullBook.teamMembers?.length || 0;
    parts.push(`Equipo ${fox.fullBook.teamName}${count > 0 ? ` (${count})` : ''}`);
  }
  if (fox.stationName) {
    parts.push(fox.stationName);
  }
  if (parts.length === 0) {
    parts.push('Pase fox.t42.pro verificado');
  }
  return parts.join(' · ');
}
