/**
 * unifiedWorldStore.ts — Autoridad única del estado de mundo persistente por partida/equipo.
 *
 * Principios de diseño e integridad:
 *   1. Identidad del mundo común (`worldId`) separada de la sesión individual (`sessionId`):
 *      un equipo comparte el mismo mundo, expediente, manifiesto y pruebas acreditadas,
 *      mientras cada integrante conserva su propia sesión individual, su token HMAC de
 *      pertenencia (`worldToken`) y su propio canal de acceso (`web` / `ws_ssh`).
 *   2. Pertenencia verificada en servidor: acceder o mutar un mundo existente exige demostrar
 *      pertenencia válida (`worldToken` individual o `teamJoinToken` para incorporar un
 *      integrante legítimo al equipo). Ningún tercero puede leer ni modificar otro mundo.
 *   3. Acreditación real por descubrimiento y cotejo: JAMÁS se acredita una prueba por texto
 *      impreso en consola ni por presentar un hash devuelto por la API. El servidor exige
 *      descubrimiento registrado en el servidor (inspección VFS o VM con recibo verificado)
 *      más una acción de cotejo con extracto verificado contra el documento sellado,
 *      rechazando ecos miméticos y deduplicando estrictamente por `originId`.
 *   4. Inmutabilidad de disco en ejecución: las nuevas jornadas actualizan el mismo mundo
 *      (`journeyRevision++`), pero si una VM está corriendo se difieren a `pendingManifest`
 *      hasta su cierre, revocación y restauración limpia.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isValidSessionIdentifier } from './camelotSshGrants.ts';
import {
  buildSealedSubrootManifest,
  normalizeBranchId,
  summarizeSubrootManifest,
  validateSubrootManifestV1,
  type RecreatedWorldLike,
  type SubrootBranchId,
  type SubrootManifestSummary,
  type SubrootManifestV1,
} from './subrootManifest.ts';

export type UnifiedAccessMode = 'web' | 'ws_ssh' | 'native_ssh';
export type VerifiedEvidenceChannel = 'web' | 'ws_ssh';
export type CotejoActionType = 'vfs_cat_cotejo' | 'cerco_cotejo' | 'vm_read_cotejo';

const VALID_COTEJO_ACTIONS = new Set<CotejoActionType>([
  'vfs_cat_cotejo',
  'cerco_cotejo',
  'vm_read_cotejo',
]);

export interface WorldMemberRecord {
  sessionId: string;
  role: 'owner' | 'member';
  accessMode: UnifiedAccessMode;
  joinedAt: string;
  /** SHA-256 hex digest of this individual session's HMAC-signed worldToken (never plaintext). */
  tokenHash: string;
}

export interface WorldDiscoveryRecord {
  relativePath: string;
  evidenceId: string | null;
  discoveredBySessionId: string;
  discoveredAt: string;
  channel: VerifiedEvidenceChannel;
}

export interface AccreditedEvidenceRecord {
  evidenceId: string;
  originId: string;
  filePath: string;
  accreditedAt: string;
  accreditedBySessionId: string;
  channel: VerifiedEvidenceChannel;
  cotejoAction: CotejoActionType;
  journeyRevision: number;
}

export interface UnifiedWorldSessionRecord {
  /** Common world identifier (`team:<teamId>` or `solo:<ownerSessionId>`). */
  worldId: string;
  /** Backward-compatible alias for worldId. */
  ownerKey: string;
  /** Individual session that created the world. */
  ownerSessionId: string;
  /** Backward-compatible creator sessionId. */
  sessionId: string;
  teamId?: string;
  /** SHA-256 digest of the team join secret (only for team worlds). */
  teamJoinSecretHash?: string;
  /** Individual sessions authorized to access this shared world. */
  members: Record<string, WorldMemberRecord>;
  expedienteId: string;
  branch: SubrootBranchId;
  profileId: string;
  journeyRevision: number;
  editionNumber: number;
  activeAccessMode: UnifiedAccessMode;
  recreatedWorld: RecreatedWorldLike | null;
  manifest: SubrootManifestV1;
  /** Queued manifest for the next journey if a VM is currently running (never mutate a live disk). */
  pendingManifest: SubrootManifestV1 | null;
  /** Server-side discovery ledger (relativePath -> discovery metadata). */
  discoveries: Record<string, WorldDiscoveryRecord>;
  accreditedEvidences: Record<string, AccreditedEvidenceRecord>;
  accreditedOriginIds: string[];
  vmRunning: boolean;
  activeVmSlotId: string | null;
  /** Manifest SHA-256 last verified via a real materialize-subroot receipt on a VM for this world. */
  vmMaterializedManifestSha256: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UnifiedWorldPublicView {
  worldId: string;
  ownerKey: string;
  ownerSessionId: string;
  sessionId: string;
  teamId?: string;
  memberSessionIds: string[];
  memberCount: number;
  expedienteId: string;
  branch: SubrootBranchId;
  profileId: string;
  journeyRevision: number;
  editionNumber: number;
  activeAccessMode: UnifiedAccessMode;
  nativeSshImplemented: false;
  manifestSummary: SubrootManifestSummary;
  discoveredPaths: string[];
  accreditedEvidenceIds: string[];
  accreditedOriginIds: string[];
  accreditedCount: number;
  vmRunning: boolean;
  activeVmSlotId: string | null;
  vmMaterializedManifestSha256: string | null;
  pendingJourneyRevision: number | null;
  updatedAt: string;
}

const SAFE_FILE_KEY_RE = /^[a-zA-Z0-9._-]{3,120}$/;

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, Buffer.alloc(bufA.length));
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function normalizeTextForCotejo(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizeSubrootRelativePath(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^\/subroot\/+/i, '')
    .replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\\') || cleaned.includes('\0')) {
    return null;
  }
  return cleaned;
}

export function computeWorldId(sessionId: string, teamId?: string): string {
  const cleanTeam = teamId?.trim();
  if (cleanTeam) return `team:${cleanTeam}`;
  return `solo:${sessionId.trim()}`;
}

export function computeWorldOwnerKey(sessionId: string, teamId?: string): string {
  return computeWorldId(sessionId, teamId);
}

export class UnifiedWorldStore {
  private readonly records = new Map<string, UnifiedWorldSessionRecord>();
  private readonly storageDir: string | null;
  private readonly sealSecret: string;

  constructor(options: { storageDir?: string | null; sealSecret: string }) {
    this.sealSecret = options.sealSecret;
    this.storageDir = options.storageDir ? path.resolve(options.storageDir) : null;
    if (this.storageDir) {
      fs.mkdirSync(this.storageDir, { recursive: true, mode: 0o700 });
      this.loadExistingFromDisk();
    }
  }

  private signIndividualWorldToken(worldId: string, sessionId: string): string {
    const nonce = crypto.randomBytes(16).toString('hex');
    const payload = `${worldId}|${sessionId}|${nonce}`;
    const sig = crypto.createHmac('sha256', this.sealSecret).update(payload).digest('hex');
    return `t42w1.${Buffer.from(payload, 'utf8').toString('base64url')}.${sig}`;
  }

  private verifySignedTokenStructure(token: string, expectedWorldId: string, expectedSessionId: string): boolean {
    const parts = token.trim().split('.');
    if (parts.length !== 3 || parts[0] !== 't42w1') return false;
    const [, b64, sig] = parts;
    if (!b64 || !sig || !/^[a-f0-9]{64}$/.test(sig)) return false;
    let payload = '';
    try {
      payload = Buffer.from(b64, 'base64url').toString('utf8');
    } catch {
      return false;
    }
    const expectedSig = crypto.createHmac('sha256', this.sealSecret).update(payload).digest('hex');
    if (!timingSafeHexEqual(sig, expectedSig)) return false;
    const segments = payload.split('|');
    if (segments.length !== 3) return false;
    return segments[0] === expectedWorldId && segments[1] === expectedSessionId;
  }

  private getRecordFilePath(worldId: string): string | null {
    if (!this.storageDir) return null;
    const safeName = worldId.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 110);
    if (!SAFE_FILE_KEY_RE.test(safeName)) return null;
    const resolved = path.resolve(this.storageDir, `${safeName}.json`);
    if (!resolved.startsWith(this.storageDir + path.sep)) return null;
    return resolved;
  }

  private persistRecord(record: UnifiedWorldSessionRecord): void {
    const target = this.getRecordFilePath(record.worldId);
    if (!target) return;
    const tmp = `${target}.tmp.${process.pid}`;
    try {
      fs.writeFileSync(tmp, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmp, target);
    } catch {
      try {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      } catch {
        // ignore cleanup failure
      }
    }
  }

  private loadExistingFromDisk(): void {
    if (!this.storageDir || !fs.existsSync(this.storageDir)) return;
    let entries: string[];
    try {
      entries = fs.readdirSync(this.storageDir);
    } catch {
      return;
    }
    for (const file of entries) {
      if (!file.endsWith('.json')) continue;
      const fullPath = path.resolve(this.storageDir, file);
      if (!fullPath.startsWith(this.storageDir + path.sep)) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as UnifiedWorldSessionRecord;
        if (
          parsed &&
          typeof parsed.sessionId === 'string' &&
          isValidSessionIdentifier(parsed.sessionId) &&
          validateSubrootManifestV1(parsed.manifest).ok
        ) {
          const normalizedWorldId = parsed.worldId || computeWorldId(parsed.sessionId, parsed.teamId);
          parsed.worldId = normalizedWorldId;
          parsed.ownerKey = normalizedWorldId;
          parsed.ownerSessionId = parsed.ownerSessionId || parsed.sessionId;
          parsed.members = parsed.members && typeof parsed.members === 'object' ? parsed.members : {};
          parsed.discoveries = parsed.discoveries && typeof parsed.discoveries === 'object' ? parsed.discoveries : {};
          parsed.vmMaterializedManifestSha256 = parsed.vmMaterializedManifestSha256 ?? null;
          // On process restart, no live PTY/VM is assumed running until re-confirmed by lifecycle authority
          parsed.vmRunning = false;
          parsed.activeVmSlotId = null;
          this.records.set(normalizedWorldId, parsed);
        }
      } catch {
        // skip corrupted record safely
      }
    }
  }

  public getRecord(sessionId: string, teamId?: string): UnifiedWorldSessionRecord | null {
    const worldId = computeWorldId(sessionId, teamId);
    return this.records.get(worldId) ?? null;
  }

  public getRecordByWorldId(worldId: string): UnifiedWorldSessionRecord | null {
    return this.records.get(worldId.trim()) ?? null;
  }

  /**
   * Accredits an individual session (`sessionId`) to a solo or team world (`worldId`):
   *   - New world: creates world, seals edition #1, registers `sessionId` as `owner`,
   *     issues individual `worldToken` (+ `teamJoinToken` for team worlds).
   *   - Existing world:
   *       * Re-entry with valid individual `worldToken` -> succeeds without resetting progress.
   *       * Team world + valid `teamJoinToken` -> enrolls new teammate with separate `sessionId`
   *         and fresh individual `worldToken` sharing the SAME `worldId` & `manifest`.
   *       * Otherwise -> FAILS CLOSED (`world_membership_required` / `team_membership_required`).
   */
  public accreditMember(params: {
    sessionId: string;
    teamId?: string;
    worldToken?: string;
    teamJoinToken?: string;
    branch?: unknown;
    recreatedWorld?: RecreatedWorldLike | null;
    journeyRevision?: number;
  }):
    | {
        ok: true;
        created: boolean;
        record: UnifiedWorldSessionRecord;
        worldToken: string;
        teamJoinToken?: string;
      }
    | {
        ok: false;
        reason: 'invalid_session' | 'world_membership_required' | 'team_membership_required';
        message: string;
      } {
    const cleanSession = params.sessionId.trim();
    if (!isValidSessionIdentifier(cleanSession)) {
      return { ok: false, reason: 'invalid_session', message: 'Identificador de sesión individual inválido.' };
    }
    const cleanTeam = params.teamId?.trim() ? params.teamId.trim().slice(0, 64) : undefined;
    const worldId = computeWorldId(cleanSession, cleanTeam);
    const existing = this.records.get(worldId);

    if (existing) {
      // 1. Valid existing individual member token -> idempotent re-entry
      const candidateToken = params.worldToken?.trim();
      if (candidateToken) {
        const verified = this.verifyMemberAccess({
          sessionId: cleanSession,
          teamId: cleanTeam,
          worldToken: candidateToken,
        });
        if (verified.ok) {
          return {
            ok: true,
            created: false,
            record: verified.record,
            worldToken: candidateToken,
          };
        }
      }

      // 2. Legitimate teammate joining a team world with valid server-issued teamJoinToken
      if (existing.teamId && existing.teamJoinSecretHash && params.teamJoinToken?.trim()) {
        const providedHash = sha256Hex(params.teamJoinToken.trim());
        if (timingSafeHexEqual(providedHash, existing.teamJoinSecretHash)) {
          const now = new Date().toISOString();
          const newMemberToken = this.signIndividualWorldToken(existing.worldId, cleanSession);
          const prevMember = existing.members[cleanSession];
          existing.members[cleanSession] = {
            sessionId: cleanSession,
            role: prevMember?.role ?? 'member',
            accessMode: prevMember?.accessMode ?? 'web',
            joinedAt: prevMember?.joinedAt ?? now,
            tokenHash: sha256Hex(newMemberToken),
          };
          existing.updatedAt = now;
          this.persistRecord(existing);
          return {
            ok: true,
            created: false,
            record: existing,
            worldToken: newMemberToken,
          };
        }
      }

      return {
        ok: false,
        reason: existing.teamId ? 'team_membership_required' : 'world_membership_required',
        message: existing.teamId
          ? 'Se requiere pertenencia acreditada al equipo (token de sesión o código de equipo válido) para acceder a este mundo.'
          : 'Esta partida ya está acreditada: se requiere el token de sesión válido para reingresar.',
      };
    }

    // Create brand-new persistent world
    const now = new Date().toISOString();
    const manifest = buildSealedSubrootManifest({
      sessionId: cleanSession,
      teamId: cleanTeam,
      branch: params.branch,
      journeyRevision: params.journeyRevision ?? 1,
      recreatedWorld: params.recreatedWorld ?? null,
      sealSecret: this.sealSecret,
      sealedAt: now,
    });

    const ownerToken = this.signIndividualWorldToken(worldId, cleanSession);
    const teamJoinToken = cleanTeam ? `t42team.${crypto.randomBytes(18).toString('base64url')}` : undefined;

    const record: UnifiedWorldSessionRecord = {
      worldId,
      ownerKey: worldId,
      ownerSessionId: cleanSession,
      sessionId: cleanSession,
      ...(cleanTeam ? { teamId: cleanTeam, teamJoinSecretHash: sha256Hex(teamJoinToken!) } : {}),
      members: {
        [cleanSession]: {
          sessionId: cleanSession,
          role: 'owner',
          accessMode: 'web',
          joinedAt: now,
          tokenHash: sha256Hex(ownerToken),
        },
      },
      expedienteId: manifest.expedienteId,
      branch: manifest.branch,
      profileId: manifest.profileId,
      journeyRevision: manifest.journeyRevision,
      editionNumber: manifest.editionNumber,
      activeAccessMode: 'web',
      recreatedWorld: params.recreatedWorld ?? null,
      manifest,
      pendingManifest: null,
      discoveries: {},
      accreditedEvidences: {},
      accreditedOriginIds: [],
      vmRunning: false,
      activeVmSlotId: null,
      vmMaterializedManifestSha256: null,
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(worldId, record);
    this.persistRecord(record);
    return {
      ok: true,
      created: true,
      record,
      worldToken: ownerToken,
      ...(teamJoinToken ? { teamJoinToken } : {}),
    };
  }

  /**
   * Verifies that `(sessionId, worldToken)` is an authorized individual member of `worldId`.
   * Always fails closed if the token is missing, forged, or belongs to a different session/world.
   */
  public verifyMemberAccess(params: {
    sessionId: string;
    teamId?: string;
    worldId?: string;
    worldToken?: string;
  }):
    | { ok: true; record: UnifiedWorldSessionRecord; member: WorldMemberRecord }
    | { ok: false; reason: 'world_not_found' | 'unauthorized_world_access'; message: string } {
    const cleanSession = params.sessionId.trim();
    const resolvedWorldId = params.worldId?.trim() || computeWorldId(cleanSession, params.teamId);
    const record = this.records.get(resolvedWorldId);
    if (!record) {
      return {
        ok: false,
        reason: 'world_not_found',
        message: 'La partida o mundo solicitado no existe o no ha sido acreditado.',
      };
    }
    const member = record.members[cleanSession];
    const token = params.worldToken?.trim() || '';
    if (!member || !token) {
      return {
        ok: false,
        reason: 'unauthorized_world_access',
        message: 'Acceso denegado: la sesión no acredita pertenencia válida a esta partida o equipo.',
      };
    }
    if (
      !this.verifySignedTokenStructure(token, record.worldId, cleanSession) ||
      !timingSafeHexEqual(sha256Hex(token), member.tokenHash)
    ) {
      return {
        ok: false,
        reason: 'unauthorized_world_access',
        message: 'Acceso denegado: token de pertenencia inválido o perteneciente a otra sesión.',
      };
    }
    return { ok: true, record, member };
  }

  /**
   * Checks whether `sessionId` is already a registered member of `(sessionId, teamId?)`.
   */
  public isRegisteredMember(sessionId: string, teamId?: string): boolean {
    const record = this.getRecord(sessionId, teamId);
    if (!record) return false;
    return Boolean(record.members[sessionId.trim()]);
  }

  /**
   * Seals a newly forged world or advances the journey revision for an existing accredited world.
   * CRITICAL INVARIANT: Never mutates the active manifest/disk while a VM is running;
   * queues `pendingManifest` instead until the VM is stopped and cleanly restored.
   */
  public sealWorldUpdate(params: {
    sessionId: string;
    teamId?: string;
    recreatedWorld?: RecreatedWorldLike | null;
    branch?: unknown;
    incrementJourney?: boolean;
  }): {
    record: UnifiedWorldSessionRecord;
    deferredUntilVmRestart: boolean;
    activeManifest: SubrootManifestV1;
    queuedManifest: SubrootManifestV1 | null;
  } {
    let existing = this.getRecord(params.sessionId, params.teamId);
    if (!existing) {
      const created = this.accreditMember({
        sessionId: params.sessionId,
        teamId: params.teamId,
        branch: params.branch,
        recreatedWorld: params.recreatedWorld,
      });
      if (!created.ok) {
        throw new Error(created.message);
      }
      existing = created.record;
    }

    const nextJourneyRevision = params.incrementJourney
      ? existing.journeyRevision + 1
      : Math.max(existing.journeyRevision, 1);
    const nextEdition = Math.max(
      existing.editionNumber,
      params.recreatedWorld?.editionNumber ?? existing.editionNumber,
    );
    const mergedWorld: RecreatedWorldLike | null = params.recreatedWorld
      ? { ...params.recreatedWorld, editionNumber: nextEdition }
      : existing.recreatedWorld;

    const nextManifest = buildSealedSubrootManifest({
      sessionId: existing.ownerSessionId,
      teamId: existing.teamId,
      expedienteId: existing.expedienteId,
      branch: params.branch ? normalizeBranchId(params.branch) : existing.branch,
      journeyRevision: nextJourneyRevision,
      recreatedWorld: mergedWorld,
      sealSecret: this.sealSecret,
    });

    existing.updatedAt = new Date().toISOString();
    existing.recreatedWorld = mergedWorld;

    if (existing.vmRunning) {
      // Never mutate the disk of a running VM: queue cleanly for next VM boot
      existing.pendingManifest = nextManifest;
      this.persistRecord(existing);
      return {
        record: existing,
        deferredUntilVmRestart: true,
        activeManifest: existing.manifest,
        queuedManifest: nextManifest,
      };
    }

    existing.manifest = nextManifest;
    existing.pendingManifest = null;
    existing.journeyRevision = nextManifest.journeyRevision;
    existing.editionNumber = nextManifest.editionNumber;
    existing.branch = nextManifest.branch;
    existing.profileId = nextManifest.profileId;
    this.persistRecord(existing);

    return {
      record: existing,
      deferredUntilVmRestart: false,
      activeManifest: existing.manifest,
      queuedManifest: null,
    };
  }

  /**
   * Switches an individual member's access mode without recreating the shared world
   * or resetting accredited progress.
   */
  public setAccessMode(params: {
    sessionId: string;
    teamId?: string;
    mode: UnifiedAccessMode;
  }): UnifiedWorldSessionRecord | null {
    const record = this.getRecord(params.sessionId, params.teamId);
    if (!record) return null;
    const member = record.members[params.sessionId.trim()];
    if (member) {
      member.accessMode = params.mode;
    }
    record.activeAccessMode = params.mode;
    record.updatedAt = new Date().toISOString();
    this.persistRecord(record);
    return record;
  }

  /**
   * Marks the VM as running for this world (blocks in-place disk mutation during live execution).
   */
  public markVmRunning(params: {
    sessionId: string;
    teamId?: string;
    slotId: string;
    materializedManifestSha256?: string;
  }): UnifiedWorldSessionRecord | null {
    const record = this.getRecord(params.sessionId, params.teamId);
    if (!record) return null;
    record.vmRunning = true;
    record.activeVmSlotId = params.slotId;
    if (params.materializedManifestSha256) {
      record.vmMaterializedManifestSha256 = params.materializedManifestSha256;
    }
    record.updatedAt = new Date().toISOString();
    this.persistRecord(record);
    return record;
  }

  /**
   * Marks the VM as stopped/restored and promotes any deferred next-journey manifest cleanly.
   */
  public markVmStoppedAndPromotePending(params: {
    sessionId: string;
    teamId?: string;
  }): { record: UnifiedWorldSessionRecord | null; promotedPendingManifest: boolean } {
    const record = this.getRecord(params.sessionId, params.teamId);
    if (!record) return { record: null, promotedPendingManifest: false };

    record.vmRunning = false;
    record.activeVmSlotId = null;
    let promoted = false;
    if (record.pendingManifest) {
      record.manifest = record.pendingManifest;
      record.journeyRevision = record.pendingManifest.journeyRevision;
      record.editionNumber = record.pendingManifest.editionNumber;
      record.branch = record.pendingManifest.branch;
      record.profileId = record.pendingManifest.profileId;
      record.pendingManifest = null;
      promoted = true;
    }
    record.updatedAt = new Date().toISOString();
    this.persistRecord(record);
    return { record, promotedPendingManifest: promoted };
  }

  /**
   * Server-recorded inspection/discovery of a file in `/subroot`.
   * Records the discovery on the server so subsequent cotejo can be verified;
   * NEVER exposes raw per-file SHA-256 hashes as an accreditation shortcut.
   */
  public inspectSubrootFile(params: {
    sessionId: string;
    teamId?: string;
    relativePath: string;
    channel: VerifiedEvidenceChannel;
  }):
    | {
        ok: true;
        relativePath: string;
        evidenceId: string | null;
        originId: string | null;
        visible: boolean;
        isMimeticEcho: boolean;
        content: string;
        discoveredAt: string;
        record: UnifiedWorldSessionRecord;
      }
    | { ok: false; reason: 'world_not_found' | 'invalid_path' | 'file_not_found'; message: string } {
    const record = this.getRecord(params.sessionId, params.teamId);
    if (!record) {
      return { ok: false, reason: 'world_not_found', message: 'Mundo no encontrado.' };
    }
    const normalized = normalizeSubrootRelativePath(params.relativePath);
    if (!normalized) {
      return { ok: false, reason: 'invalid_path', message: 'Ruta relativa fuera de /subroot rechazada.' };
    }
    const entry = record.manifest.files.find((f) => f.relativePath === normalized);
    if (!entry) {
      return { ok: false, reason: 'file_not_found', message: `Archivo no encontrado en /subroot: ${normalized}` };
    }

    const now = new Date().toISOString();
    if (!record.discoveries[entry.relativePath]) {
      record.discoveries[entry.relativePath] = {
        relativePath: entry.relativePath,
        evidenceId: entry.evidenceId ?? null,
        discoveredBySessionId: params.sessionId.trim(),
        discoveredAt: now,
        channel: params.channel,
      };
      record.updatedAt = now;
      this.persistRecord(record);
    }

    return {
      ok: true,
      relativePath: entry.relativePath,
      evidenceId: entry.evidenceId ?? null,
      originId: entry.originId ?? null,
      visible: entry.visible,
      isMimeticEcho: Boolean(entry.isMimeticEcho),
      content: entry.content,
      discoveredAt: record.discoveries[entry.relativePath].discoveredAt,
      record,
    };
  }

  /**
   * Server-authoritative evidence accreditation shared across Web and WS SSH.
   *
   * Security & game integrity guarantees:
   *   - NEVER accredits based on console stdout text (`consoleTextOnly` rejected).
   *   - NEVER accredits solely by presenting a hash returned by the API!
   *   - Requires a valid `cotejoAction` (`vfs_cat_cotejo`, `cerco_cotejo`, or `vm_read_cotejo`),
   *     a server-recorded discovery (or verified VM materialization for `vm_read_cotejo`),
   *     AND a factual `observedExcerpt` verified against the server's sealed artifact content.
   *   - Rejects mimetic echoes (`isMimeticEcho === true`) as standalone proofs.
   *   - Deduplicates strictly by `originId`: two echoes or repeat submissions never count twice.
   */
  public accreditEvidence(params: {
    sessionId: string;
    teamId?: string;
    evidenceId: string;
    channel: UnifiedAccessMode;
    cotejoAction?: string;
    relativePath?: string;
    observedExcerpt?: string;
    consoleTextOnly?: boolean;
  }):
    | {
        ok: true;
        duplicate: boolean;
        record: UnifiedWorldSessionRecord;
        accredited: AccreditedEvidenceRecord;
      }
    | {
        ok: false;
        reason:
          | 'world_not_found'
          | 'console_text_not_authoritative'
          | 'native_ssh_not_implemented'
          | 'discovery_or_cotejo_required'
          | 'cotejo_excerpt_mismatch'
          | 'evidence_not_in_manifest'
          | 'mimetic_echo_not_independent_proof'
          | 'duplicate_origin_already_accredited';
        message: string;
      } {
    if (params.consoleTextOnly) {
      return {
        ok: false,
        reason: 'console_text_not_authoritative',
        message:
          'No se acreditan pruebas por texto impreso en consola: el servidor exige descubrimiento y cotejo verificados.',
      };
    }

    if (params.channel === 'native_ssh') {
      return {
        ok: false,
        reason: 'native_ssh_not_implemented',
        message:
          'El modo SSH nativo es todavía descriptivo y no está probado ni habilitado para acreditar pruebas.',
      };
    }

    const cotejoAction = params.cotejoAction as CotejoActionType | undefined;
    if (!cotejoAction || !VALID_COTEJO_ACTIONS.has(cotejoAction)) {
      return {
        ok: false,
        reason: 'discovery_or_cotejo_required',
        message:
          'No basta con enviar un hash o código: el servidor exige una acción real de descubrimiento y cotejo verificable.',
      };
    }

    const record = this.getRecord(params.sessionId, params.teamId);
    if (!record) {
      return {
        ok: false,
        reason: 'world_not_found',
        message: 'La partida o mundo no está acreditado en el servidor.',
      };
    }

    const evId = params.evidenceId.trim();
    const fileEntry = record.manifest.files.find((f) => f.evidenceId === evId);
    if (!fileEntry) {
      return {
        ok: false,
        reason: 'evidence_not_in_manifest',
        message: `La evidencia ${evId} no pertenece al manifiesto sellado de esta partida.`,
      };
    }

    if (params.relativePath) {
      const normalizedRel = normalizeSubrootRelativePath(params.relativePath);
      if (!normalizedRel || normalizedRel !== fileEntry.relativePath) {
        return {
          ok: false,
          reason: 'discovery_or_cotejo_required',
          message: 'La ruta de cotejo indicada no coincide con el archivo sellado de esa evidencia.',
        };
      }
    }

    if (fileEntry.isMimeticEcho) {
      return {
        ok: false,
        reason: 'mimetic_echo_not_independent_proof',
        message: `${evId} es un eco mimético del espejo (${fileEntry.originId || 'origen repetido'}): no puede acreditarse como prueba independiente.`,
      };
    }

    // Verify server-side discovery OR verified VM materialization for vm_read_cotejo
    const serverDiscovery = record.discoveries[fileEntry.relativePath];
    const hasVerifiedVmMaterialization =
      cotejoAction === 'vm_read_cotejo' &&
      record.vmMaterializedManifestSha256 === record.manifest.manifestSha256;
    if (!serverDiscovery && !hasVerifiedVmMaterialization) {
      return {
        ok: false,
        reason: 'discovery_or_cotejo_required',
        message: `El servidor no tiene constancia de descubrimiento previo de /subroot/${fileEntry.relativePath}. Inspecciona o coteja el archivo primero.`,
      };
    }

    // Verify factual excerpt read/cotejado against sealed artifact content (never trust a bare hash)
    const normalizedExcerpt = normalizeTextForCotejo(params.observedExcerpt || '');
    const normalizedFileContent = normalizeTextForCotejo(fileEntry.content);
    if (normalizedExcerpt.length < 12 || !normalizedFileContent.includes(normalizedExcerpt)) {
      return {
        ok: false,
        reason: 'cotejo_excerpt_mismatch',
        message:
          'El extracto de cotejo no coincide con el contenido sellado del archivo en /subroot (mínimo 12 caracteres literales del documento).',
      };
    }

    const originId = fileEntry.originId || `orig_${evId.toLowerCase()}`;

    // Idempotent re-entry / same evidence check: never duplicates!
    if (record.accreditedEvidences[evId]) {
      return {
        ok: true,
        duplicate: true,
        record,
        accredited: record.accreditedEvidences[evId],
      };
    }

    // Strict originId deduplication: two different artifacts sharing the same origin never count twice
    if (record.accreditedOriginIds.includes(originId)) {
      return {
        ok: false,
        reason: 'duplicate_origin_already_accredited',
        message: `El origen ${originId} ya consta acreditado en esta partida; dos ecos del mismo origen no se cuentan dos veces.`,
      };
    }

    const now = new Date().toISOString();
    const accredited: AccreditedEvidenceRecord = {
      evidenceId: evId,
      originId,
      filePath: `/subroot/${fileEntry.relativePath}`,
      accreditedAt: now,
      accreditedBySessionId: params.sessionId.trim(),
      channel: params.channel,
      cotejoAction,
      journeyRevision: record.journeyRevision,
    };

    record.accreditedEvidences[evId] = accredited;
    record.accreditedOriginIds = Array.from(new Set([...record.accreditedOriginIds, originId]));
    record.updatedAt = now;
    this.persistRecord(record);

    return {
      ok: true,
      duplicate: false,
      record,
      accredited,
    };
  }

  public toPublicView(record: UnifiedWorldSessionRecord, viewerSessionId?: string): UnifiedWorldPublicView {
    const cleanViewer = viewerSessionId?.trim() || record.ownerSessionId;
    const member = record.members[cleanViewer];
    return {
      worldId: record.worldId,
      ownerKey: record.worldId,
      ownerSessionId: record.ownerSessionId,
      sessionId: cleanViewer,
      ...(record.teamId ? { teamId: record.teamId } : {}),
      memberSessionIds: Object.keys(record.members),
      memberCount: Object.keys(record.members).length,
      expedienteId: record.expedienteId,
      branch: record.branch,
      profileId: record.profileId,
      journeyRevision: record.journeyRevision,
      editionNumber: record.editionNumber,
      activeAccessMode: member?.accessMode ?? record.activeAccessMode,
      nativeSshImplemented: false,
      manifestSummary: summarizeSubrootManifest(record.manifest),
      discoveredPaths: Object.keys(record.discoveries),
      accreditedEvidenceIds: Object.keys(record.accreditedEvidences),
      accreditedOriginIds: [...record.accreditedOriginIds],
      accreditedCount: record.accreditedOriginIds.length,
      vmRunning: record.vmRunning,
      activeVmSlotId: record.activeVmSlotId,
      vmMaterializedManifestSha256: record.vmMaterializedManifestSha256,
      pendingJourneyRevision: record.pendingManifest?.journeyRevision ?? null,
      updatedAt: record.updatedAt,
    };
  }
}
