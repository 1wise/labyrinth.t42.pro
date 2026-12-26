/**
 * subrootManifest.ts — Contrato versionado `t42-subroot-v1` independiente del hipervisor.
 *
 * Representa de forma determinista y verificable el contenido ficticio del expediente en `/subroot`
 * para que la vista web, la pasarela WebSocket SSH y el acceso SSH nativo compartan exactamente
 * el mismo mundo, revisión de jornada, identificadores de evidencia, orígenes y huellas SHA-256.
 *
 * Reglas de seguridad obligatorias:
 *   - Solo contenido ficticio como texto plano (`text/plain`, modo solo lectura `0444`).
 *   - Jamás código ejecutable, binarios, shebangs (`#!`), symlinks ni rutas arbitrarias.
 *   - Todas las rutas relativas quedan estrictamente confinadas dentro de `/subroot`.
 *   - Independiente del hipervisor (compatible con helper libvirt en Camelot hoy y KubeVirt mañana).
 */

import crypto from 'node:crypto';
import { isValidSessionIdentifier } from './camelotSshGrants.ts';

export const SUBROOT_MANIFEST_SCHEMA = 't42-subroot-v1' as const;

export type SubrootBranchId = 'data' | 'sys' | 'monitor' | 'risk_analysis';

export interface SubrootManifestFileEntry {
  /** Strict relative path inside /subroot (no leading slash, no `..`, no backslashes). */
  relativePath: string;
  /** Whether the file is visible without hidden flags (`ls` vs `ls -a`). */
  visible: boolean;
  /** Optional game evidence ID (e.g. F31, A31, R31, B17, R17, P22, G41, D41). */
  evidenceId?: string;
  /** Canonical proof origin ID so two echoes of the same origin are never double-counted. */
  originId?: string;
  /** Marks mimetic echoes so server accreditation never treats them as independent receipts. */
  isMimeticEcho?: boolean;
  contentType: 'text/plain';
  mode: '0444';
  content: string;
  bytes: number;
  sha256: string;
}

export interface SubrootManifestV1 {
  schemaVersion: typeof SUBROOT_MANIFEST_SCHEMA;
  sessionId: string;
  teamId?: string;
  journeyRevision: number;
  editionNumber: number;
  expedienteId: string;
  branch: SubrootBranchId;
  profileId: string;
  rootPath: '/subroot';
  directories: string[];
  files: SubrootManifestFileEntry[];
  sealedAt: string;
  manifestSha256: string;
  serverSealHmac?: string;
}

export interface SubrootManifestSummary {
  schemaVersion: typeof SUBROOT_MANIFEST_SCHEMA;
  sessionId: string;
  teamId?: string;
  journeyRevision: number;
  editionNumber: number;
  expedienteId: string;
  branch: SubrootBranchId;
  profileId: string;
  directoriesCount: number;
  filesCount: number;
  evidenceIds: string[];
  sealedAt: string;
  manifestSha256: string;
}

export interface RecreatedWorldLike {
  editionNumber?: number;
  profileId?: string;
  timestamp?: string;
  enginesUsed?: string[];
  pasarela?: {
    b17Text?: string;
    r17Text?: string;
    p22Text?: string;
    t02Text?: string;
    secondLookCaption?: string;
  };
  laberinto?: {
    rootChapter?: { title?: string; epigraph?: string; narrative?: string[] };
    files?: Record<string, string>;
    extraFileName?: string;
    extraFileTargetCwd?: string;
    extraFileContent?: string;
  };
  pruebas?: {
    challengeTitle?: string;
    challengePrompt?: string;
    selfInclusionQuestion?: string;
  };
}

const VALID_BRANCHES = new Set<SubrootBranchId>(['data', 'sys', 'monitor', 'risk_analysis']);
const SAFE_SEGMENT_RE = /^[a-zA-Z0-9._-]{1,80}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,95}$/;
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;
const MAX_DIRECTORIES = 32;
const MAX_FILES = 64;
const MAX_FILE_BYTES = 16 * 1024;
const MAX_TOTAL_BYTES = 256 * 1024;

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function normalizeBranchId(raw: unknown): SubrootBranchId {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'data' || val === 'datos') return 'data';
  if (val === 'sys' || val === 'sistemas' || val === 'linux') return 'sys';
  if (val === 'monitor' || val === 'monitorizacion') return 'monitor';
  if (val === 'risk_analysis' || val === 'risk' || val === 'riesgo' || val === 'auditoria') return 'risk_analysis';
  return 'sys';
}

export function isSafeRelativeSubrootPath(relPath: string): boolean {
  if (!relPath || typeof relPath !== 'string') return false;
  if (relPath.startsWith('/') || relPath.startsWith('\\') || relPath.includes('\\') || relPath.includes('\0')) {
    return false;
  }
  const segments = relPath.split('/');
  if (segments.length === 0 || segments.length > 6) return false;
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..' || !SAFE_SEGMENT_RE.test(seg)) {
      return false;
    }
  }
  return true;
}

/**
 * Ensures every file body is pure fictional plain text: strips NUL bytes,
 * removes unsafe terminal control sequences, and neutralizes executable shebangs (`#!`).
 */
export function sanitizeFictionalTextContent(raw: unknown, fallback = ''): string {
  const str = typeof raw === 'string' && raw.trim() ? raw : fallback;
  let cleaned = str
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '')
    .trimEnd();

  // Never allow executable shebang headers in materialized text files
  if (cleaned.startsWith('#!')) {
    cleaned = `# [texto-ficticio-no-ejecutable]\n${cleaned.replace(/^#!+/, '# ')}`;
  }

  if (Buffer.byteLength(cleaned, 'utf8') > MAX_FILE_BYTES) {
    cleaned = cleaned.slice(0, Math.floor(MAX_FILE_BYTES * 0.75));
  }
  return `${cleaned}\n`;
}

function sanitizeSafeFileName(raw: unknown, fallback: string): string {
  const candidate = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 64);
  if (!candidate || candidate === '.' || candidate === '..') return fallback;
  // Never emit executable script extensions inside the materialized VM /subroot
  if (/\.(sh|bash|zsh|ksh|py|pl|rb|elf|bin|run|exe|so)$/i.test(candidate)) {
    return `${candidate.replace(/\.[^.]+$/, '')}.txt`;
  }
  return candidate.endsWith('.txt') || candidate.endsWith('.log') || candidate.endsWith('.md') || candidate.endsWith('.json')
    ? candidate
    : `${candidate}.txt`;
}

export function computeCanonicalManifestSha256(
  manifestWithoutSeal: Omit<SubrootManifestV1, 'manifestSha256' | 'serverSealHmac'>,
): string {
  const canonicalPayload = JSON.stringify({
    schemaVersion: manifestWithoutSeal.schemaVersion,
    sessionId: manifestWithoutSeal.sessionId,
    teamId: manifestWithoutSeal.teamId ?? null,
    journeyRevision: manifestWithoutSeal.journeyRevision,
    editionNumber: manifestWithoutSeal.editionNumber,
    expedienteId: manifestWithoutSeal.expedienteId,
    branch: manifestWithoutSeal.branch,
    profileId: manifestWithoutSeal.profileId,
    rootPath: manifestWithoutSeal.rootPath,
    directories: [...manifestWithoutSeal.directories].sort(),
    files: [...manifestWithoutSeal.files]
      .sort((a, b) => a.relativePath.localeCompare(b.relativePath))
      .map((f) => ({
        relativePath: f.relativePath,
        visible: f.visible,
        evidenceId: f.evidenceId ?? null,
        originId: f.originId ?? null,
        isMimeticEcho: Boolean(f.isMimeticEcho),
        contentType: f.contentType,
        mode: f.mode,
        bytes: f.bytes,
        sha256: f.sha256,
      })),
  });
  return sha256Hex(canonicalPayload);
}

export function signManifestSealHmac(manifestSha256: string, sessionId: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret.trim())
    .update(`${SUBROOT_MANIFEST_SCHEMA}:${sessionId}:${manifestSha256}`)
    .digest('hex');
}

export function verifyManifestSealHmac(manifest: SubrootManifestV1, secret: string): boolean {
  if (!manifest.serverSealHmac || !secret || secret.trim().length < 24) return false;
  const expected = signManifestSealHmac(manifest.manifestSha256, manifest.sessionId, secret);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(manifest.serverSealHmac, 'utf8');
  if (a.length !== b.length) {
    crypto.timingSafeEqual(a, Buffer.alloc(a.length));
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Strictly validates a `t42-subroot-v1` manifest before materializing it onto any VM.
 * Blocks path traversal, arbitrary paths, executable code/shebangs, oversized trees,
 * and SHA-256 mismatches.
 */
export function validateSubrootManifestV1(
  manifest: unknown,
): { ok: true; manifest: SubrootManifestV1 } | { ok: false; reason: string } {
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, reason: 'manifest_not_object' };
  }
  const m = manifest as SubrootManifestV1;
  if (m.schemaVersion !== SUBROOT_MANIFEST_SCHEMA) {
    return { ok: false, reason: 'unsupported_schema_version' };
  }
  if (typeof m.sessionId !== 'string' || !isValidSessionIdentifier(m.sessionId)) {
    return { ok: false, reason: 'invalid_session_id' };
  }
  if (m.teamId !== undefined && (typeof m.teamId !== 'string' || !SAFE_ID_RE.test(m.teamId))) {
    return { ok: false, reason: 'invalid_team_id' };
  }
  if (!Number.isInteger(m.journeyRevision) || m.journeyRevision < 1 || m.journeyRevision > 999) {
    return { ok: false, reason: 'invalid_journey_revision' };
  }
  if (!Number.isInteger(m.editionNumber) || m.editionNumber < 1 || m.editionNumber > 9999) {
    return { ok: false, reason: 'invalid_edition_number' };
  }
  if (typeof m.expedienteId !== 'string' || !SAFE_ID_RE.test(m.expedienteId)) {
    return { ok: false, reason: 'invalid_expediente_id' };
  }
  if (!VALID_BRANCHES.has(m.branch)) {
    return { ok: false, reason: 'invalid_branch' };
  }
  if (m.rootPath !== '/subroot') {
    return { ok: false, reason: 'invalid_root_path' };
  }
  if (!Array.isArray(m.directories) || m.directories.length > MAX_DIRECTORIES) {
    return { ok: false, reason: 'invalid_directories' };
  }
  const dirSet = new Set<string>();
  for (const d of m.directories) {
    if (typeof d !== 'string' || !isSafeRelativeSubrootPath(d)) {
      return { ok: false, reason: 'unsafe_directory_path' };
    }
    dirSet.add(d);
  }

  if (!Array.isArray(m.files) || m.files.length === 0 || m.files.length > MAX_FILES) {
    return { ok: false, reason: 'invalid_files_array' };
  }

  const seenPaths = new Set<string>();
  let totalBytes = 0;

  for (const f of m.files) {
    if (!f || typeof f !== 'object') {
      return { ok: false, reason: 'invalid_file_entry' };
    }
    if (!isSafeRelativeSubrootPath(f.relativePath)) {
      return { ok: false, reason: `unsafe_file_path:${String(f.relativePath || '')}` };
    }
    if (seenPaths.has(f.relativePath)) {
      return { ok: false, reason: `duplicate_file_path:${f.relativePath}` };
    }
    seenPaths.add(f.relativePath);

    // Block executable file extensions and modes
    if (/\.(sh|bash|zsh|ksh|py|pl|rb|elf|bin|run|exe|so)$/i.test(f.relativePath)) {
      return { ok: false, reason: `executable_extension_forbidden:${f.relativePath}` };
    }
    if (f.contentType !== 'text/plain' || f.mode !== '0444') {
      return { ok: false, reason: `non_readonly_text_forbidden:${f.relativePath}` };
    }
    if (typeof f.content !== 'string' || f.content.includes('\0') || f.content.trimStart().startsWith('#!')) {
      return { ok: false, reason: `executable_or_binary_content_forbidden:${f.relativePath}` };
    }
    const actualBytes = Buffer.byteLength(f.content, 'utf8');
    if (actualBytes > MAX_FILE_BYTES || f.bytes !== actualBytes) {
      return { ok: false, reason: `file_size_mismatch:${f.relativePath}` };
    }
    totalBytes += actualBytes;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return { ok: false, reason: 'manifest_total_size_exceeded' };
    }
    const actualSha = sha256Hex(f.content);
    if (!SHA256_HEX_RE.test(f.sha256) || actualSha !== f.sha256) {
      return { ok: false, reason: `file_sha256_mismatch:${f.relativePath}` };
    }
  }

  if (!SHA256_HEX_RE.test(m.manifestSha256)) {
    return { ok: false, reason: 'invalid_manifest_sha256' };
  }
  const expectedManifestSha = computeCanonicalManifestSha256({
    schemaVersion: m.schemaVersion,
    sessionId: m.sessionId,
    teamId: m.teamId,
    journeyRevision: m.journeyRevision,
    editionNumber: m.editionNumber,
    expedienteId: m.expedienteId,
    branch: m.branch,
    profileId: m.profileId,
    rootPath: m.rootPath,
    directories: m.directories,
    files: m.files,
    sealedAt: m.sealedAt,
  });
  if (expectedManifestSha !== m.manifestSha256) {
    return { ok: false, reason: 'manifest_sha256_mismatch' };
  }

  return { ok: true, manifest: m };
}

/**
 * Compiles and seals a `t42-subroot-v1` manifest from a session's `recreatedWorld`
 * (or the canonical default edition if Puck hasn't forged a custom world yet).
 * Guarantees 1:1 correspondence between the web VFS (`/subroot`) and the real VM `/subroot`.
 */
export function buildSealedSubrootManifest(params: {
  sessionId: string;
  teamId?: string;
  expedienteId?: string;
  branch?: unknown;
  journeyRevision?: number;
  recreatedWorld?: RecreatedWorldLike | null;
  sealSecret?: string;
  sealedAt?: string;
}): SubrootManifestV1 {
  const sessionId = params.sessionId.trim();
  const teamId = params.teamId?.trim() ? params.teamId.trim().slice(0, 64) : undefined;
  const world = params.recreatedWorld ?? null;
  const journeyRevision = Math.max(1, Math.min(999, Math.round(params.journeyRevision ?? 1)));
  const editionNumber = Math.max(1, Math.min(9999, Math.round(world?.editionNumber ?? journeyRevision)));
  const profileId = String(world?.profileId || 'sistemas')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32) || 'sistemas';
  const branch = normalizeBranchId(params.branch ?? profileId);
  const defaultExpId = `exp-${sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)}-ed${editionNumber}`;
  const expedienteId =
    params.expedienteId && SAFE_ID_RE.test(params.expedienteId.trim())
      ? params.expedienteId.trim()
      : defaultExpId;
  const sealedAt = params.sealedAt || new Date().toISOString();

  const directories = [
    'El_administrador_que_nunca_dormia',
    'El_administrador_que_nunca_despertaba',
    'El_parte_de_ausencia',
    'Al_recibir_el_pie_completo_la_frase',
    'Al_recibir_el_pie_cedo_el_turno',
    '.alpine_admin',
  ];

  const files: SubrootManifestFileEntry[] = [];
  const addTextFile = (entry: {
    relativePath: string;
    visible: boolean;
    evidenceId?: string;
    originId?: string;
    isMimeticEcho?: boolean;
    content: string;
  }) => {
    const safeContent = sanitizeFictionalTextContent(entry.content);
    const bytes = Buffer.byteLength(safeContent, 'utf8');
    files.push({
      relativePath: entry.relativePath,
      visible: entry.visible,
      ...(entry.evidenceId ? { evidenceId: entry.evidenceId } : {}),
      ...(entry.originId ? { originId: entry.originId } : {}),
      ...(entry.isMimeticEcho ? { isMimeticEcho: true } : {}),
      contentType: 'text/plain',
      mode: '0444',
      content: safeContent,
      bytes,
      sha256: sha256Hex(safeContent),
    });
  };

  const wFiles = world?.laberinto?.files || {};
  const pasarela = world?.pasarela || {};
  const selfInclusion =
    world?.pruebas?.selfInclusionQuestion ||
    '¿Qué escribí yo al contar antes de comprobar las cabeceras reales?';

  // 1. Expediente resumen (raíz /subroot)
  addTextFile({
    relativePath: 'EXPEDIENTE.txt',
    visible: true,
    evidenceId: 'EXP_ROOT',
    originId: `orig_expediente_${expedienteId}`,
    content: [
      `LSDLaberinto 2.9.2 · CONTRATO ${SUBROOT_MANIFEST_SCHEMA}`,
      '────────────────────────────────────────────────────────',
      `Partida         : ${sessionId}${teamId ? ` (equipo ${teamId})` : ''}`,
      `Expediente      : ${expedienteId}`,
      `Rama activa     : ${branch}`,
      `Revisión jornada: ${journeyRevision} (Edición #${editionNumber} · perfil ${profileId.toUpperCase()})`,
      `Motores         : ${(world?.enginesUsed || ['Guion local']).join(' + ')}`,
      '',
      'Regla de juego:',
      '  Los jugadores ayudan a Mariane a cotejar las pruebas reales frente a Miniyo.v2.',
      '  Web, SSH nativo y WebSocket SSH comparten exactamente este mismo expediente.',
      '  Ninguna prueba se acredita por mero texto impreso ni se duplican ecos del mismo origen.',
    ].join('\n'),
  });

  // 2. Pasarela B17 / R17 / P22 snapshot de cotejo
  addTextFile({
    relativePath: 'pasarela_cotejo_B17_R17_P22.txt',
    visible: true,
    evidenceId: 'R17',
    originId: 'orig_pasarela_b17_r17',
    content: [
      `EXPEDIENTE DE PASARELA · EDICIÓN #${editionNumber} (JORNADA ${journeyRevision})`,
      '────────────────────────────────────────────────────────',
      `B17 (07:36): ${pasarela.b17Text || 'Borrador interno registrado antes de la publicación.'}`,
      `R17 (07:39): ${pasarela.r17Text || 'Acuse automático de recepción del borrador B17.'}`,
      `P22 (07:42): ${pasarela.p22Text || 'Publicación final emitida tres minutos después de R17.'}`,
      `T-02       : ${pasarela.t02Text || 'Contraste horario: R17 no puede acreditar lectura de P22.'}`,
    ].join('\n'),
  });

  // 3. Rama A: El_administrador_que_nunca_dormia
  addTextFile({
    relativePath: 'El_administrador_que_nunca_dormia/parte_0000_cron.txt',
    visible: true,
    evidenceId: 'G41',
    originId: 'orig_cron_0000',
    content:
      wFiles.file_latido_0000 ||
      [
        `REGISTRO DE GUARDIA · 00:00:00 UTC · EDICIÓN #${editionNumber}`,
        '────────────────────────────────────────────────────────',
        'Origen : /etc/crontabs/root (job_latido_nocturno)',
        'TTY    : none (sin sesión interactiva abierta)',
        'Nota   : Un latido periódico a las 00:00 prueba un temporizador, no presencia humana.',
      ].join('\n'),
  });

  // 4. Rama B: El_administrador_que_nunca_despertaba
  addTextFile({
    relativePath: 'El_administrador_que_nunca_despertaba/bitacora_ausencia_red.txt',
    visible: true,
    evidenceId: 'D41',
    originId: 'orig_corte_red_1810',
    content:
      wFiles.file_turno_silencio ||
      [
        `BITÁCORA DE INTERFAZ · bebe (Alpine) · EDICIÓN #${editionNumber}`,
        '────────────────────────────────────────────────────────',
        'Viernes 18:10 : Corte de cortafuegos en cari hacia bebe.',
        'Viernes 19:00 : Entrada local archivada en bebe sin acuse de salida.',
        'Sábado  07:12 : Sin tráfico interactivo recibido desde cari.',
        'Domingo 06:40 : Lote de copia unidireccional incorporado por cron.',
      ].join('\n'),
  });

  // 5. El_parte_de_ausencia (Jornada 1 y Jornada 2)
  addTextFile({
    relativePath: 'El_parte_de_ausencia/01_indice_espejo_domingo.txt',
    visible: true,
    evidenceId: 'E_IDX_DOM',
    originId: 'orig_parte_ausencia_orden',
    isMimeticEcho: true,
    content: [
      `ÍNDICE DEL ESPEJO · DOMINGO 06:40 · JORNADA ${journeyRevision}`,
      '────────────────────────────────────────────────────────',
      '1) 06:40 · Nota «Sigo aquí» (origen real: bebe)',
      '2) 06:40 · Nota «He vuelto a buscarla» (origen real: cari)',
      'Advertencia: este índice agrupa por hora de llegada del lote, no por hora real de escritura.',
    ].join('\n'),
  });

  if (journeyRevision >= 2) {
    addTextFile({
      relativePath: 'El_parte_de_ausencia/02_cabeceras_escritura_jornada2.txt',
      visible: true,
      evidenceId: 'C_J2_HDR',
      originId: 'orig_parte_ausencia_orden',
      content: [
        `CABECERAS REALES DE ESCRITURA · JORNADA ${journeyRevision}`,
        '────────────────────────────────────────────────────────',
        'Viernes 18:10 · Corte de cortafuegos en cari.',
        'Viernes 19:00 · «Sigo aquí» escrita en bebe (aislada).',
        'Sábado  07:12 · «He vuelto a buscarla» escrita en cari (sin haber recibido la nota de bebe).',
        'Domingo 06:40 · El cron funde ambos ficheros en el índice del espejo.',
      ].join('\n'),
    });
  }

  // 6. Al_recibir_el_pie_completo_la_frase (eco mimético de F31 — mismo origen, NO cuenta doble)
  addTextFile({
    relativePath: 'Al_recibir_el_pie_completo_la_frase/eco_predictivo.txt',
    visible: true,
    evidenceId: 'ECHO_F31',
    originId: 'orig_f31_cabecera',
    isMimeticEcho: true,
    content: [
      `ECO MIMÉTICO DE MINIYO.V2 · EDICIÓN #${editionNumber}`,
      '────────────────────────────────────────────────────────',
      'Este archivo recicla el mismo originId que F31 (orig_f31_cabecera).',
      'Ayuda a Mariane a cotejar su origen: dos ecos de un mismo origen cuentan como UNA sola prueba.',
    ].join('\n'),
  });

  // 7. Al_recibir_el_pie_cedo_el_turno (pruebas independientes F31, A31, R31)
  addTextFile({
    relativePath: 'Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt',
    visible: true,
    evidenceId: 'F31',
    originId: 'orig_f31_cabecera',
    content:
      wFiles.file_f31 ||
      [
        `PRUEBA F31 · CABECERA DE ORIGEN · EDICIÓN #${editionNumber}`,
        '────────────────────────────────────────────────────────',
        `Expediente : ${expedienteId}`,
        'Emisor     : cari (estación de taller)',
        'Integridad : origen verificado para contraste con Mariane.',
      ].join('\n'),
  });

  addTextFile({
    relativePath: 'Al_recibir_el_pie_cedo_el_turno/A31_registro_archivo.txt',
    visible: true,
    evidenceId: 'A31',
    originId: 'orig_a31_archivo',
    content:
      wFiles.file_a31 ||
      [
        `PRUEBA A31 · REGISTRO LOCAL EN BEBE · EDICIÓN #${editionNumber}`,
        '────────────────────────────────────────────────────────',
        'Sistema : bebe (Alpine Linux · /subroot)',
        'Evento  : clasificación por llegada de lote diferido (no por fecha de autoría).',
      ].join('\n'),
  });

  addTextFile({
    relativePath: 'Al_recibir_el_pie_cedo_el_turno/R31_acuse_cruzado.txt',
    visible: true,
    evidenceId: 'R31',
    originId: 'orig_r31_acuse',
    content:
      wFiles.file_r31 ||
      [
        `PRUEBA R31 · ACUSE CRUZADO Y AUTOINCLUSIÓN · EDICIÓN #${editionNumber}`,
        '────────────────────────────────────────────────────────',
        'Cruce confirmado: F31 (origen) + A31 (archivo local) + R31 (acuse).',
        `Pregunta de autoinclusión: «${selfInclusion}»`,
      ].join('\n'),
  });

  // 8. Archivos ocultos de contraste (texto plano no ejecutable)
  addTextFile({
    relativePath: '.ashrc',
    visible: false,
    evidenceId: 'ASHRC_ALIAS',
    originId: 'orig_alias_oculto',
    content: [
      '# Registro de alias detectado en entorno de pruebas (solo lectura · no ejecutable)',
      'NOTA_ALIAS: ls oculta entradas con punto hasta auditar con \\ls o ls -a.',
    ].join('\n'),
  });

  addTextFile({
    relativePath: '.alpine_admin/manual_contencion.txt',
    visible: false,
    evidenceId: 'CONTENCION_REV',
    originId: 'orig_contencion_reversible',
    content: [
      `MANUAL DE CONTENCIÓN REVERSIBLE · EDICIÓN #${editionNumber}`,
      '────────────────────────────────────────────────────────',
      'Principio: priorizar auditoría reversible y verificación de cabeceras antes de abrir enlaces externos.',
    ].join('\n'),
  });

  // 9. Archivo extra forjado por Puck/Mariane/Miniyo.v2 en la jornada actual
  if (world?.laberinto?.extraFileContent) {
    const safeExtraName = sanitizeSafeFileName(world.laberinto.extraFileName, 'escena_recreada.txt');
    addTextFile({
      relativePath: safeExtraName,
      visible: true,
      evidenceId: `ESCENA_ED${editionNumber}`,
      originId: `orig_escena_${expedienteId}_j${journeyRevision}`,
      content: world.laberinto.extraFileContent,
    });
  }

  const baseManifest: Omit<SubrootManifestV1, 'manifestSha256' | 'serverSealHmac'> = {
    schemaVersion: SUBROOT_MANIFEST_SCHEMA,
    sessionId,
    ...(teamId ? { teamId } : {}),
    journeyRevision,
    editionNumber,
    expedienteId,
    branch,
    profileId,
    rootPath: '/subroot',
    directories,
    files,
    sealedAt,
  };

  const manifestSha256 = computeCanonicalManifestSha256(baseManifest);
  const serverSealHmac =
    params.sealSecret && params.sealSecret.trim().length >= 24
      ? signManifestSealHmac(manifestSha256, sessionId, params.sealSecret)
      : undefined;

  return {
    ...baseManifest,
    manifestSha256,
    ...(serverSealHmac ? { serverSealHmac } : {}),
  };
}

export function summarizeSubrootManifest(manifest: SubrootManifestV1): SubrootManifestSummary {
  return {
    schemaVersion: manifest.schemaVersion,
    sessionId: manifest.sessionId,
    ...(manifest.teamId ? { teamId: manifest.teamId } : {}),
    journeyRevision: manifest.journeyRevision,
    editionNumber: manifest.editionNumber,
    expedienteId: manifest.expedienteId,
    branch: manifest.branch,
    profileId: manifest.profileId,
    directoriesCount: manifest.directories.length,
    filesCount: manifest.files.length,
    evidenceIds: manifest.files
      .filter((f) => f.evidenceId && !f.isMimeticEcho)
      .map((f) => f.evidenceId as string),
    sealedAt: manifest.sealedAt,
    manifestSha256: manifest.manifestSha256,
  };
}
