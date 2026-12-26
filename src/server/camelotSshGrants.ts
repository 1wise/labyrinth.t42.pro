/**
 * camelotSshGrants.ts — Autorización efímera de un solo uso y aislamiento por partida
 * para la pasarela WebSocket SSH dedicada de Camelot.
 *
 * Principios de diseño (revisión Camelot · 26/12/2026):
 *   1. Sin token global compartido: cada conexión requiere un grant HMAC-SHA256 de un solo uso,
 *      con expiración corta (60s por defecto), vinculado a (sessionId, teamId?, vmId, slotId, allowedUser).
 *   2. Progresión y mínimo privilegio:
 *      - `psicodelica` usa usuario no administrador (`angelito`).
 *      - `taller` (Fedora) permanece bloqueado hasta superar la fase correspondiente y JAMÁS usa
 *        cuentas administrativas (`root`, `t42admin`, `enki`, etc.).
 *      - La fase Gentoo queda separada y pendiente.
 *   3. Aislamiento por partida:
 *      - Prueba inicial: una sola instancia descartable de Psicodélica asignada en exclusiva a 1 partida.
 *      - Multijugador: pool de clones/slots independientes o por equipo autorizado, con limpieza al cierre.
 *   4. Cero IPs privadas ni secretos hardcodeados en el repositorio público: los destinos reales de red
 *      viven exclusivamente en configuración local (`CAMELOT_VM_SLOTS_JSON` o variables locales).
 */

import crypto from 'node:crypto';

export type CamelotVmId = 'psicodelica' | 'taller';

export interface CamelotVmSlotConfig {
  slotId: string;
  vmId: CamelotVmId;
  /** Private target host/IP loaded strictly from local runtime config (never hardcoded in public repo). */
  host: string;
  port: number;
  /** Unprivileged player user on the VM (admin users rejected). */
  user: string;
  /** Mandatory pinned SSH host key fingerprint in OpenSSH format: SHA256:<base64> */
  hostKeySha256: string;
  /** Optional libvirt domain / clone identifier for lifecycle teardown hooks. */
  instanceLabel?: string;
}

export interface CamelotSshGrantClaims {
  v: 1;
  grantId: string;
  sessionId: string;
  teamId?: string;
  vmId: CamelotVmId;
  slotId: string;
  allowedUser: string;
  /** Sealed t42-subroot-v1 manifest hash bound to this session & VM boot. */
  manifestSha256?: string;
  expedienteId?: string;
  journeyRevision?: number;
  accessMode?: 'ws_ssh' | 'native_ssh';
  iat: number;
  exp: number;
  nonce: string;
}

export interface CamelotVmPublicCatalogEntry {
  id: CamelotVmId;
  label: string;
  subtitle: string;
  system: string;
  playerUser: string;
  requiresPhaseUnlock: boolean;
  phaseRequirementLabel: string;
  isolationMode: 'disposable_single' | 'per_team_clone';
  availableSlots: number;
  totalSlots: number;
  wsReady: boolean;
}

export interface CamelotSshPublicStatus {
  ok: true;
  platformMode: string;
  hostLabel: string;
  gatewayArchitecture: 'dedicated_unprivileged_service';
  wsSshEnabled: boolean;
  wsPath: string;
  grantEndpoint: string;
  authMode: 'single_use_hmac_grant';
  grantTtlSeconds: number;
  activeSessions: number;
  maxSessions: number;
  gentooPhaseStatus: 'separate_pending';
  vms: CamelotVmPublicCatalogEntry[];
}

const FORBIDDEN_PLAYER_USERS = new Set([
  'root',
  'admin',
  'administrator',
  't42admin',
  'wheel',
  'sudo',
  'enki',
  'sshd',
]);

const SAFE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,95}$/;
const SAFE_USER_RE = /^[a-z_][a-z0-9_-]{1,31}$/;
const SHA256_FINGERPRINT_RE = /^SHA256:[A-Za-z0-9+/]{43}=?$/;

export function normalizeCamelotVmId(raw: string): CamelotVmId | null {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'psicodelica') return 'psicodelica';
  if (trimmed === 'taller') return 'taller';
  return null;
}

export function isAllowedUnprivilegedPlayerUser(username: string): boolean {
  const clean = username.trim().toLowerCase();
  if (!SAFE_USER_RE.test(clean)) return false;
  if (FORBIDDEN_PLAYER_USERS.has(clean)) return false;
  return true;
}

export function isValidHostKeyFingerprint(fp: string): boolean {
  return SHA256_FINGERPRINT_RE.test(fp.trim());
}

export function computeOpenSshSha256Fingerprint(hostPublicKey: Buffer): string {
  const b64 = crypto.createHash('sha256').update(hostPublicKey).digest('base64').replace(/=+$/, '');
  return `SHA256:${b64}`;
}

export function isValidSessionIdentifier(sessionId: string): boolean {
  return SAFE_ID_RE.test(sessionId.trim());
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64');
}

function constantTimeBufferEqual(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) {
    crypto.timingSafeEqual(a, Buffer.alloc(a.length));
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Issues a short-lived, single-use HMAC-SHA256 grant token bound to a specific
 * game session, VM type, allocated isolated slot, and non-privileged player user.
 */
export function signCamelotSshGrant(params: {
  secret: string;
  sessionId: string;
  teamId?: string;
  vmId: CamelotVmId;
  slotId: string;
  allowedUser: string;
  manifestSha256?: string;
  expedienteId?: string;
  journeyRevision?: number;
  accessMode?: 'ws_ssh' | 'native_ssh';
  ttlSeconds?: number;
  nowMs?: number;
}): { token: string; claims: CamelotSshGrantClaims } {
  if (!params.secret || params.secret.trim().length < 24) {
    throw new Error('CAMELOT_SSH_GRANT_SECRET must be at least 24 characters.');
  }
  if (!isValidSessionIdentifier(params.sessionId)) {
    throw new Error('Invalid sessionId for SSH grant.');
  }
  if (!isAllowedUnprivilegedPlayerUser(params.allowedUser)) {
    throw new Error(`Refusing to issue SSH grant for privileged or invalid user: ${params.allowedUser}`);
  }

  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const ttlSec = Math.max(15, Math.min(180, Math.round(params.ttlSeconds ?? 60)));

  const claims: CamelotSshGrantClaims = {
    v: 1,
    grantId: crypto.randomBytes(12).toString('hex'),
    sessionId: params.sessionId.trim(),
    ...(params.teamId?.trim() ? { teamId: params.teamId.trim().slice(0, 64) } : {}),
    vmId: params.vmId,
    slotId: params.slotId.trim(),
    allowedUser: params.allowedUser.trim(),
    ...(params.manifestSha256 && /^[a-f0-9]{64}$/.test(params.manifestSha256)
      ? { manifestSha256: params.manifestSha256 }
      : {}),
    ...(params.expedienteId?.trim() ? { expedienteId: params.expedienteId.trim().slice(0, 96) } : {}),
    ...(typeof params.journeyRevision === 'number' && Number.isInteger(params.journeyRevision)
      ? { journeyRevision: params.journeyRevision }
      : {}),
    ...(params.accessMode ? { accessMode: params.accessMode } : {}),
    iat: nowSec,
    exp: nowSec + ttlSec,
    nonce: crypto.randomBytes(16).toString('hex'),
  };

  const payloadB64 = base64UrlEncode(JSON.stringify(claims));
  const sig = crypto.createHmac('sha256', params.secret.trim()).update(payloadB64).digest();
  const sigB64 = base64UrlEncode(sig);
  return {
    token: `${payloadB64}.${sigB64}`,
    claims,
  };
}

export class SingleUseGrantVerifier {
  private readonly consumedGrants = new Map<string, number>();

  private pruneExpired(nowSec: number): void {
    for (const [grantId, exp] of this.consumedGrants.entries()) {
      if (exp < nowSec) {
        this.consumedGrants.delete(grantId);
      }
    }
  }

  public verifyAndConsume(params: {
    token: string;
    secret: string;
    expectedVmId?: CamelotVmId;
    nowMs?: number;
  }): { ok: true; claims: CamelotSshGrantClaims } | { ok: false; reason: string } {
    if (!params.secret || params.secret.trim().length < 24) {
      return { ok: false, reason: 'grant_secret_unconfigured' };
    }
    const raw = (params.token || '').trim();
    const parts = raw.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return { ok: false, reason: 'malformed_grant' };
    }
    const [payloadB64, sigB64] = parts;
    const expectedSig = crypto.createHmac('sha256', params.secret.trim()).update(payloadB64).digest();
    let suppliedSig: Buffer;
    try {
      suppliedSig = base64UrlDecode(sigB64);
    } catch {
      return { ok: false, reason: 'malformed_signature' };
    }
    if (!constantTimeBufferEqual(expectedSig, suppliedSig)) {
      return { ok: false, reason: 'invalid_signature' };
    }

    let claims: CamelotSshGrantClaims;
    try {
      claims = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as CamelotSshGrantClaims;
    } catch {
      return { ok: false, reason: 'invalid_payload' };
    }

    if (
      claims.v !== 1 ||
      typeof claims.grantId !== 'string' ||
      typeof claims.sessionId !== 'string' ||
      !isValidSessionIdentifier(claims.sessionId) ||
      typeof claims.slotId !== 'string' ||
      !claims.slotId.trim() ||
      typeof claims.allowedUser !== 'string' ||
      !isAllowedUnprivilegedPlayerUser(claims.allowedUser) ||
      !normalizeCamelotVmId(claims.vmId) ||
      typeof claims.exp !== 'number' ||
      typeof claims.iat !== 'number'
    ) {
      return { ok: false, reason: 'invalid_claims' };
    }

    const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
    this.pruneExpired(nowSec);

    if (claims.exp < nowSec) {
      return { ok: false, reason: 'grant_expired' };
    }
    if (claims.iat > nowSec + 30) {
      return { ok: false, reason: 'grant_not_yet_valid' };
    }
    if (params.expectedVmId && claims.vmId !== params.expectedVmId) {
      return { ok: false, reason: 'vm_mismatch' };
    }
    if (this.consumedGrants.has(claims.grantId)) {
      return { ok: false, reason: 'grant_already_used' };
    }

    // Consume immediately (strictly single-use)
    this.consumedGrants.set(claims.grantId, claims.exp + 30);
    return { ok: true, claims };
  }
}

export interface SlotLease {
  slot: CamelotVmSlotConfig;
  ownerKey: string;
  sessionId: string;
  teamId?: string;
  leasedAt: number;
  expiresAt: number;
}

/**
 * Coordinates exclusive per-game / per-team leases over disposable VM slots so two
 * games NEVER share the same VM instance, credentials, or terminal state.
 */
export class CamelotVmSlotCoordinator {
  private readonly slots = new Map<string, CamelotVmSlotConfig>();
  private readonly leases = new Map<string, SlotLease>();

  constructor(initialSlots: CamelotVmSlotConfig[] = []) {
    for (const slot of initialSlots) {
      if (
        slot.slotId &&
        slot.host &&
        Number.isInteger(slot.port) &&
        slot.port >= 1 &&
        slot.port <= 65535 &&
        isAllowedUnprivilegedPlayerUser(slot.user) &&
        isValidHostKeyFingerprint(slot.hostKeySha256)
      ) {
        this.slots.set(slot.slotId, { ...slot });
      }
    }
  }

  public getSlot(slotId: string): CamelotVmSlotConfig | null {
    return this.slots.get(slotId) ?? null;
  }

  public getSlotsForVm(vmId: CamelotVmId): CamelotVmSlotConfig[] {
    return Array.from(this.slots.values()).filter((s) => s.vmId === vmId);
  }

  public pruneExpiredLeases(nowMs = Date.now()): void {
    for (const [slotId, lease] of this.leases.entries()) {
      if (lease.expiresAt <= nowMs) {
        this.leases.delete(slotId);
      }
    }
  }

  public countActiveLeases(nowMs = Date.now()): number {
    this.pruneExpiredLeases(nowMs);
    return this.leases.size;
  }

  public countAvailableSlots(vmId: CamelotVmId, nowMs = Date.now()): number {
    this.pruneExpiredLeases(nowMs);
    let free = 0;
    for (const slot of this.slots.values()) {
      if (slot.vmId === vmId && !this.leases.has(slot.slotId)) {
        free += 1;
      }
    }
    return free;
  }

  /**
   * Acquires an exclusive slot for `(sessionId, teamId?)`.
   * - If this exact game/team already holds a slot for `vmId`, extends and returns it.
   * - Otherwise allocates a free slot; rejects if all slots are occupied by other games.
   */
  public acquireSlot(params: {
    vmId: CamelotVmId;
    sessionId: string;
    teamId?: string;
    leaseTtlMs?: number;
    nowMs?: number;
  }): { ok: true; lease: SlotLease } | { ok: false; reason: 'no_slots_configured' | 'all_slots_busy' } {
    const nowMs = params.nowMs ?? Date.now();
    this.pruneExpiredLeases(nowMs);

    const candidates = this.getSlotsForVm(params.vmId);
    if (candidates.length === 0) {
      return { ok: false, reason: 'no_slots_configured' };
    }

    const ownerKey = params.teamId?.trim()
      ? `team:${params.teamId.trim()}`
      : `session:${params.sessionId.trim()}`;
    const ttlMs = Math.max(60_000, params.leaseTtlMs ?? 45 * 60 * 1000);

    // Reuse slot only if owned by the exact same game/team
    for (const slot of candidates) {
      const existing = this.leases.get(slot.slotId);
      if (existing && existing.ownerKey === ownerKey) {
        existing.expiresAt = nowMs + ttlMs;
        return { ok: true, lease: existing };
      }
    }

    // Allocate a completely unoccupied slot
    for (const slot of candidates) {
      if (!this.leases.has(slot.slotId)) {
        const lease: SlotLease = {
          slot,
          ownerKey,
          sessionId: params.sessionId.trim(),
          teamId: params.teamId?.trim() || undefined,
          leasedAt: nowMs,
          expiresAt: nowMs + ttlMs,
        };
        this.leases.set(slot.slotId, lease);
        return { ok: true, lease };
      }
    }

    return { ok: false, reason: 'all_slots_busy' };
  }

  public isSlotOwnedBy(params: {
    slotId: string;
    sessionId: string;
    teamId?: string;
    nowMs?: number;
  }): boolean {
    this.pruneExpiredLeases(params.nowMs ?? Date.now());
    const lease = this.leases.get(params.slotId);
    if (!lease) return false;
    const ownerKey = params.teamId?.trim()
      ? `team:${params.teamId.trim()}`
      : `session:${params.sessionId.trim()}`;
    return lease.ownerKey === ownerKey;
  }

  public releaseSlot(slotId: string, expectedSessionId?: string): boolean {
    const lease = this.leases.get(slotId);
    if (!lease) return false;
    if (expectedSessionId && lease.sessionId !== expectedSessionId) return false;
    this.leases.delete(slotId);
    return true;
  }
}

/**
 * Loads isolated VM slot definitions exclusively from local runtime environment.
 * Zero private IPs or keys are ever hardcoded in the repository.
 */
export function loadVmSlotsFromEnv(env: NodeJS.ProcessEnv = process.env): CamelotVmSlotConfig[] {
  const rawJson = (env.CAMELOT_VM_SLOTS_JSON || '').trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is CamelotVmSlotConfig => {
            if (!item || typeof item !== 'object') return false;
            const rec = item as Record<string, unknown>;
            const vmId = typeof rec.vmId === 'string' ? normalizeCamelotVmId(rec.vmId) : null;
            return Boolean(
              vmId &&
                typeof rec.slotId === 'string' &&
                typeof rec.host === 'string' &&
                typeof rec.user === 'string' &&
                typeof rec.hostKeySha256 === 'string',
            );
          })
          .map((item) => ({
            slotId: item.slotId.trim(),
            vmId: normalizeCamelotVmId(item.vmId)!,
            host: item.host.trim(),
            port: Number.isInteger(item.port) && item.port >= 1 && item.port <= 65535 ? item.port : 22,
            user: item.user.trim(),
            hostKeySha256: item.hostKeySha256.trim(),
            instanceLabel: item.instanceLabel?.trim() || undefined,
          }));
      }
    } catch {
      return [];
    }
  }

  const slots: CamelotVmSlotConfig[] = [];
  const psicoHost = (env.CAMELOT_VM_PSICODELICA_HOST || '').trim();
  const psicoFp = (env.CAMELOT_VM_PSICODELICA_HOST_KEY_SHA256 || '').trim();
  const psicoUser = (env.CAMELOT_VM_PSICODELICA_USER || 'angelito').trim();
  const psicoPort = Number(env.CAMELOT_VM_PSICODELICA_PORT || 22);
  if (psicoHost && psicoFp && isAllowedUnprivilegedPlayerUser(psicoUser) && isValidHostKeyFingerprint(psicoFp)) {
    slots.push({
      slotId: 'psicodelica-01',
      vmId: 'psicodelica',
      host: psicoHost,
      port: Number.isInteger(psicoPort) && psicoPort >= 1 && psicoPort <= 65535 ? psicoPort : 22,
      user: psicoUser,
      hostKeySha256: psicoFp,
      instanceLabel: 'psicodelica-disposable',
    });
  }

  const tallerHost = (env.CAMELOT_VM_TALLER_HOST || '').trim();
  const tallerFp = (env.CAMELOT_VM_TALLER_HOST_KEY_SHA256 || '').trim();
  const tallerUser = (env.CAMELOT_VM_TALLER_PLAYER_USER || 'tallerista').trim();
  const tallerPort = Number(env.CAMELOT_VM_TALLER_PORT || 22);
  if (tallerHost && tallerFp && isAllowedUnprivilegedPlayerUser(tallerUser) && isValidHostKeyFingerprint(tallerFp)) {
    slots.push({
      slotId: 'taller-01',
      vmId: 'taller',
      host: tallerHost,
      port: Number.isInteger(tallerPort) && tallerPort >= 1 && tallerPort <= 65535 ? tallerPort : 22,
      user: tallerUser,
      hostKeySha256: tallerFp,
      instanceLabel: 'taller-isolated',
    });
  }

  return slots;
}
