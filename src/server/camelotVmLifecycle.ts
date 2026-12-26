/**
 * camelotVmLifecycle.ts — Autoridad única de ciclo de vida para instancias VM descartables
 * de Camelot (asignación, reserva, creación, instalación/revocación efectiva de credenciales
 * en la VM y restauración limpia antes de devolver el slot al pool).
 *
 * Principios obligatorios (revisión Camelot · 26/12/2026):
 *   1. Autoridad única: solo existe UN coordinador de estado por slot (reside en el servicio
 *      dedicado de pasarela y expone control interno HMAC únicamente en loopback). `server.ts`
 *      NO mantiene una tabla de reservas paralela.
 *   2. Creación e instancia descartable: antes de abrir la PTY se prepara/crea la instancia
 *      descartable para la partida (`provisionDisposableVm`).
 *   3. Revocación efectiva EN LA VM: eliminar una clave local NO equivale a revocarla en la VM.
 *      Cada sesión genera un par Ed25519 efímero en memoria, instala su clave pública etiquetada
 *      en la VM (`installEphemeralKeyOnVm`) y al finalizar la revoca explícitamente dentro de la
 *      VM (`revokeCredentialOnVm`) además de sobrescribir en cero el buffer privado local.
 *   4. Restauración antes de volver al pool: el slot permanece en estado `restoring` hasta que
 *      `restoreVmToCleanState` concluye con éxito. Si la revocación o la restauración fallan, el
 *      slot pasa a `quarantined` y JAMÁS se devuelve al pool.
 */

import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import type http from 'node:http';
import path from 'node:path';
import ssh2 from 'ssh2';
import {
  isAllowedUnprivilegedPlayerUser,
  isValidHostKeyFingerprint,
  isValidSessionIdentifier,
  normalizeCamelotVmId,
  type CamelotVmId,
  type CamelotVmSlotConfig,
} from './camelotSshGrants.ts';
import {
  validateSubrootManifestV1,
  type SubrootManifestV1,
} from './subrootManifest.ts';

export type VmSlotLifecycleState =
  | 'available'
  | 'reserved'
  | 'provisioning'
  | 'active'
  | 'restoring'
  | 'quarantined';

export interface VmLifecycleLease {
  slot: CamelotVmSlotConfig;
  state: VmSlotLifecycleState;
  ownerKey: string;
  sessionId: string;
  teamId?: string;
  grantId?: string;
  instanceId?: string;
  /** Validated t42-subroot-v1 manifest bound to this VM boot (immutable while active). */
  manifest?: SubrootManifestV1;
  materializedManifestSha256?: string;
  leasedAt: number;
  expiresAt: number;
  lastError?: string;
}

export interface EphemeralEd25519Keypair {
  privateKeyPem: Buffer;
  publicKeyOpenSsh: string;
  keyTag: string;
}

export interface SubrootMaterializationReceipt {
  ok: true;
  manifestSha256: string;
  writtenFiles: number;
  verifiedFiles: number;
  /** Exact relativePath -> SHA-256 read back and verified inside the VM after writing. */
  filesSha256: Record<string, string>;
}

export interface CamelotVmLifecycleDriver {
  readonly driverName: string;
  provisionDisposableVm(params: {
    slot: CamelotVmSlotConfig;
    sessionId: string;
    teamId?: string;
    grantId: string;
  }): Promise<{ ok: true; instanceId: string } | { ok: false; error: string }>;

  /**
   * Hypervisor-agnostic step executed BEFORE opening any PTY:
   * materializes the sealed `t42-subroot-v1` fictional text tree into `/subroot`
   * and returns a real verification receipt (count + per-file SHA-256 + manifestSha256).
   * Failure or receipt mismatch MUST block/quarantine the instance.
   */
  materializeSubrootOnVm?(params: {
    slot: CamelotVmSlotConfig;
    instanceId: string;
    sessionId: string;
    grantId: string;
    user: string;
    manifest: SubrootManifestV1;
  }): Promise<SubrootMaterializationReceipt | { ok: false; error: string }>;

  installEphemeralKeyOnVm(params: {
    slot: CamelotVmSlotConfig;
    instanceId: string;
    grantId: string;
    user: string;
    publicKeyOpenSsh: string;
  }): Promise<{ ok: true } | { ok: false; error: string }>;

  revokeCredentialOnVm(params: {
    slot: CamelotVmSlotConfig;
    instanceId: string;
    grantId: string;
    user: string;
  }): Promise<{ ok: true } | { ok: false; error: string }>;

  restoreVmToCleanState(params: {
    slot: CamelotVmSlotConfig;
    instanceId: string;
    sessionId: string;
    reason: string;
  }): Promise<{ ok: true } | { ok: false; error: string }>;
}

export interface LifecycleSlotStatusSummary {
  slotId: string;
  vmId: CamelotVmId;
  user: string;
  state: VmSlotLifecycleState;
}

export interface LifecycleAuthoritySnapshot {
  driverName: string;
  driverReady: boolean;
  slots: LifecycleSlotStatusSummary[];
  activeLeases: number;
}

export interface LifecycleAuthorityClient {
  getSnapshot(): Promise<LifecycleAuthoritySnapshot>;
  reserveSlot(params: {
    vmId: CamelotVmId;
    sessionId: string;
    teamId?: string;
    manifest?: SubrootManifestV1;
    leaseTtlMs?: number;
  }): Promise<
    | { ok: true; slot: { slotId: string; vmId: CamelotVmId; user: string }; expiresAt: number }
    | {
        ok: false;
        reason:
          | 'no_slots_configured'
          | 'all_slots_busy'
          | 'driver_not_configured'
          | 'invalid_subroot_manifest'
          | 'vm_running_disk_immutable'
          | 'authority_unreachable';
      }
  >;
  releaseReservation(params: {
    slotId: string;
    sessionId: string;
    reason?: string;
  }): Promise<{ ok: boolean; state: VmSlotLifecycleState | 'not_found' }>;
}

const SAFE_TOKEN_RE = /^[a-zA-Z0-9._:-]{1,96}$/;
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;

/**
 * Verifies a real `materialize-subroot` receipt returned by the VM helper/driver
 * against the sealed `t42-subroot-v1` manifest. Never assumes success without matching
 * file count, every individual file's SHA-256, and global `manifestSha256`.
 */
export function verifySubrootMaterializationReceipt(
  manifest: SubrootManifestV1,
  rawReceipt: unknown,
): { ok: true; receipt: SubrootMaterializationReceipt } | { ok: false; reason: string } {
  if (!rawReceipt || typeof rawReceipt !== 'object' || Array.isArray(rawReceipt)) {
    return { ok: false, reason: 'receipt_missing_or_malformed' };
  }
  const r = rawReceipt as Record<string, unknown>;
  if (r.ok !== true) {
    return { ok: false, reason: 'receipt_not_ok' };
  }
  const receiptManifestSha = typeof r.manifestSha256 === 'string' ? r.manifestSha256.trim().toLowerCase() : '';
  if (!SHA256_HEX_RE.test(receiptManifestSha) || receiptManifestSha !== manifest.manifestSha256) {
    return { ok: false, reason: 'receipt_manifest_sha256_mismatch' };
  }
  const expectedCount = manifest.files.length;
  const writtenFiles = typeof r.writtenFiles === 'number' ? r.writtenFiles : -1;
  const verifiedFiles = typeof r.verifiedFiles === 'number' ? r.verifiedFiles : -1;
  if (
    !Number.isInteger(writtenFiles) ||
    !Number.isInteger(verifiedFiles) ||
    writtenFiles !== expectedCount ||
    verifiedFiles !== expectedCount
  ) {
    return { ok: false, reason: 'receipt_file_count_mismatch' };
  }
  if (!r.filesSha256 || typeof r.filesSha256 !== 'object' || Array.isArray(r.filesSha256)) {
    return { ok: false, reason: 'receipt_files_sha256_missing' };
  }
  const reportedMap = r.filesSha256 as Record<string, unknown>;
  const reportedKeys = Object.keys(reportedMap);
  if (reportedKeys.length !== expectedCount) {
    return { ok: false, reason: 'receipt_files_map_count_mismatch' };
  }
  const verifiedMap: Record<string, string> = {};
  for (const expectedFile of manifest.files) {
    const rawSha = reportedMap[expectedFile.relativePath];
    const normalizedSha = typeof rawSha === 'string' ? rawSha.trim().toLowerCase() : '';
    if (!SHA256_HEX_RE.test(normalizedSha) || normalizedSha !== expectedFile.sha256) {
      return { ok: false, reason: `receipt_file_sha256_mismatch:${expectedFile.relativePath}` };
    }
    verifiedMap[expectedFile.relativePath] = normalizedSha;
  }
  return {
    ok: true,
    receipt: {
      ok: true,
      manifestSha256: receiptManifestSha,
      writtenFiles,
      verifiedFiles,
      filesSha256: verifiedMap,
    },
  };
}

/**
 * Generates an ephemeral Ed25519 SSH keypair purely in memory (never touches /root or /home)
 * using `ssh2.utils.generateKeyPairSync('ed25519')` in canonical OpenSSH format
 * (`-----BEGIN OPENSSH PRIVATE KEY-----` + `ssh-ed25519 <base64> <tag>`), never PKCS#8.
 */
export function generateEphemeralEd25519Keypair(grantId: string): EphemeralEd25519Keypair {
  const safeTag = `t42-grant:${grantId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)}`;
  const ssh2Utils = (ssh2 as unknown as {
    utils?: {
      generateKeyPairSync?: (type: 'ed25519', opts?: { comment?: string }) => { private: string; public: string };
    };
  }).utils;
  if (!ssh2Utils || typeof ssh2Utils.generateKeyPairSync !== 'function') {
    throw new Error('ssh2.utils.generateKeyPairSync is unavailable');
  }
  const generated = ssh2Utils.generateKeyPairSync('ed25519', { comment: safeTag });
  const privateOpenSsh = String(generated.private || '').trim();
  const publicRaw = String(generated.public || '').trim();
  if (!privateOpenSsh.startsWith('-----BEGIN OPENSSH PRIVATE KEY-----')) {
    throw new Error('Generated Ed25519 private key is not in OpenSSH format');
  }
  const pubParts = publicRaw.split(/\s+/);
  if (pubParts.length < 2 || pubParts[0] !== 'ssh-ed25519') {
    throw new Error('Generated Ed25519 public key is not in OpenSSH format');
  }
  const publicKeyOpenSsh = `${pubParts[0]} ${pubParts[1]} ${safeTag}`;

  return {
    privateKeyPem: Buffer.from(`${privateOpenSsh}\n`, 'utf8'),
    publicKeyOpenSsh,
    keyTag: safeTag,
  };
}

/**
 * Fail-closed default driver used when no real VM lifecycle helper is configured.
 * Refuses to pretend that local key deletion equals VM credential revocation or snapshot restore.
 */
export function createFailClosedLifecycleDriver(): CamelotVmLifecycleDriver {
  return {
    driverName: 'unconfigured_fail_closed',
    async provisionDisposableVm() {
      return {
        ok: false,
        error: 'No hay driver de ciclo de vida VM configurado (CAMELOT_VM_LIFECYCLE_HELPER_BIN).',
      };
    },
    async materializeSubrootOnVm() {
      return {
        ok: false,
        error: 'No se puede materializar /subroot (t42-subroot-v1) sin driver de ciclo de vida VM.',
      };
    },
    async installEphemeralKeyOnVm() {
      return {
        ok: false,
        error: 'No se puede instalar credencial efímera en la VM sin driver de ciclo de vida.',
      };
    },
    async revokeCredentialOnVm() {
      return {
        ok: false,
        error: 'No se puede revocar la credencial dentro de la VM sin driver de ciclo de vida.',
      };
    },
    async restoreVmToCleanState() {
      return {
        ok: false,
        error: 'No se puede restaurar el snapshot limpio de la VM sin driver de ciclo de vida.',
      };
    },
  };
}

/**
 * Production bare-metal driver delegating strictly validated, parameterized commands
 * (`execFile`, shell=false) to a local restricted helper script/binary on Camelot
 * (e.g. libvirt snapshot-revert / qemu-guest-agent authorized_keys manager).
 */
export function createHelperCommandLifecycleDriver(helperBinPath: string): CamelotVmLifecycleDriver {
  const normalizedBin = path.resolve(helperBinPath.trim());
  if (!path.isAbsolute(normalizedBin) || normalizedBin.startsWith('/tmp/')) {
    return createFailClosedLifecycleDriver();
  }

  const runHelper = (
    args: string[],
    stdinPayload?: string,
    timeoutMs = 30_000,
  ): Promise<{ ok: true; stdout: string } | { ok: false; error: string }> =>
    new Promise((resolve) => {
      for (const arg of args) {
        if (!SAFE_TOKEN_RE.test(arg)) {
          resolve({ ok: false, error: 'Parámetro rechazado por validación estricta del helper VM.' });
          return;
        }
      }
      const child = execFile(
        normalizedBin,
        args,
        {
          timeout: timeoutMs,
          maxBuffer: 128 * 1024,
          env: { PATH: '/usr/sbin:/usr/bin:/sbin:/bin' },
        },
        (err, stdout) => {
          if (err) {
            resolve({ ok: false, error: `Helper VM devolvió error (${err.code ?? 'exec_error'}).` });
            return;
          }
          resolve({ ok: true, stdout: String(stdout || '').trim() });
        },
      );
      if (stdinPayload !== undefined && child.stdin) {
        child.stdin.write(stdinPayload);
        child.stdin.end();
      }
    });

  return {
    driverName: 'camelot_helper_execfile',
    async provisionDisposableVm({ slot, sessionId, grantId }) {
      const res = await runHelper(['provision', slot.slotId, slot.vmId, sessionId, grantId]);
      if (!res.ok) return res;
      const instanceId = res.stdout.split(/\r?\n/)[0]?.trim() || `${slot.slotId}-${grantId.slice(0, 8)}`;
      return { ok: true, instanceId };
    },
    async materializeSubrootOnVm({ slot, instanceId, grantId, user, manifest }) {
      if (!isAllowedUnprivilegedPlayerUser(user)) {
        return { ok: false, error: 'Usuario privilegiado bloqueado.' };
      }
      const checked = validateSubrootManifestV1(manifest);
      if (!checked.ok) {
        return { ok: false, error: `Manifiesto t42-subroot-v1 rechazado (${checked.reason}).` };
      }
      const res = await runHelper(
        ['materialize-subroot', slot.slotId, instanceId, user, grantId, checked.manifest.manifestSha256],
        `${JSON.stringify(checked.manifest)}\n`,
        45_000,
      );
      if (!res.ok) return res;
      if (!res.stdout) {
        return {
          ok: false,
          error: 'Helper materialize-subroot no devolvió recibo JSON de archivos escritos y verificados.',
        };
      }
      let parsedReceipt: unknown;
      try {
        parsedReceipt = JSON.parse(res.stdout);
      } catch {
        return {
          ok: false,
          error: 'Helper materialize-subroot devolvió un recibo JSON inválido.',
        };
      }
      const verified = verifySubrootMaterializationReceipt(checked.manifest, parsedReceipt);
      if (!verified.ok) {
        return {
          ok: false,
          error: `Recibo de materialización /subroot inválido (${verified.reason}).`,
        };
      }
      return verified.receipt;
    },
    async installEphemeralKeyOnVm({ slot, instanceId, grantId, user, publicKeyOpenSsh }) {
      if (!isAllowedUnprivilegedPlayerUser(user)) {
        return { ok: false, error: 'Usuario privilegiado bloqueado.' };
      }
      const res = await runHelper(['install-key', slot.slotId, instanceId, user, grantId], `${publicKeyOpenSsh}\n`);
      return res.ok ? { ok: true } : res;
    },
    async revokeCredentialOnVm({ slot, instanceId, grantId, user }) {
      const res = await runHelper(['revoke-key', slot.slotId, instanceId, user, grantId]);
      return res.ok ? { ok: true } : res;
    },
    async restoreVmToCleanState({ slot, instanceId, sessionId }) {
      const res = await runHelper(['restore-clean', slot.slotId, instanceId, sessionId], undefined, 60_000);
      return res.ok ? { ok: true } : res;
    },
  };
}

export function buildDefaultLifecycleDriverFromEnv(env: NodeJS.ProcessEnv = process.env): CamelotVmLifecycleDriver {
  const helperBin = (env.CAMELOT_VM_LIFECYCLE_HELPER_BIN || '').trim();
  if (helperBin) {
    return createHelperCommandLifecycleDriver(helperBin);
  }
  return createFailClosedLifecycleDriver();
}

/**
 * Single authoritative coordinator for VM slot allocation, reservation,
 * disposable VM creation, in-VM ephemeral key installation/revocation,
 * and clean snapshot restoration prior to returning any slot to the pool.
 */
export class CamelotVmLifecycleAuthority implements LifecycleAuthorityClient {
  private readonly slots = new Map<string, CamelotVmSlotConfig>();
  private readonly states = new Map<string, VmSlotLifecycleState>();
  private readonly leases = new Map<string, VmLifecycleLease>();
  private readonly teardownInFlight = new Map<string, Promise<VmSlotLifecycleState>>();
  private readonly driver: CamelotVmLifecycleDriver;

  constructor(slots: CamelotVmSlotConfig[], driver: CamelotVmLifecycleDriver) {
    this.driver = driver;
    for (const slot of slots) {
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
        this.states.set(slot.slotId, 'available');
      }
    }
  }

  public getDriverName(): string {
    return this.driver.driverName;
  }

  public isDriverReady(): boolean {
    return this.driver.driverName !== 'unconfigured_fail_closed';
  }

  public supportsSubrootMaterialization(): boolean {
    return typeof this.driver.materializeSubrootOnVm === 'function';
  }

  public getSlot(slotId: string): CamelotVmSlotConfig | null {
    return this.slots.get(slotId) ?? null;
  }

  public getSlotState(slotId: string): VmSlotLifecycleState | 'not_found' {
    return this.states.get(slotId) ?? 'not_found';
  }

  public getLease(slotId: string): VmLifecycleLease | null {
    return this.leases.get(slotId) ?? null;
  }

  private pruneExpiredReservations(nowMs = Date.now()): void {
    for (const [slotId, lease] of this.leases.entries()) {
      // Only expire unactivated reservations automatically; active sessions must go through full teardown
      if (lease.state === 'reserved' && lease.expiresAt <= nowMs) {
        this.leases.delete(slotId);
        this.states.set(slotId, 'available');
      }
    }
  }

  public async getSnapshot(): Promise<LifecycleAuthoritySnapshot> {
    this.pruneExpiredReservations();
    const summaries: LifecycleSlotStatusSummary[] = [];
    let activeLeases = 0;
    for (const slot of this.slots.values()) {
      const state = this.states.get(slot.slotId) ?? 'available';
      if (state !== 'available' && state !== 'quarantined') {
        activeLeases += 1;
      }
      summaries.push({
        slotId: slot.slotId,
        vmId: slot.vmId,
        user: slot.user,
        state,
      });
    }
    return {
      driverName: this.driver.driverName,
      driverReady: this.isDriverReady(),
      slots: summaries,
      activeLeases,
    };
  }

  /**
   * Reserves an exclusive available slot for `(sessionId, teamId?)`.
   * Slots in `reserved`, `provisioning`, `active`, `restoring`, or `quarantined`
   * states are NEVER handed out to another game.
   */
  public async reserveSlot(params: {
    vmId: CamelotVmId;
    sessionId: string;
    teamId?: string;
    manifest?: SubrootManifestV1;
    leaseTtlMs?: number;
    nowMs?: number;
  }): Promise<
    | { ok: true; slot: { slotId: string; vmId: CamelotVmId; user: string }; expiresAt: number }
    | {
        ok: false;
        reason:
          | 'no_slots_configured'
          | 'all_slots_busy'
          | 'driver_not_configured'
          | 'invalid_subroot_manifest'
          | 'vm_running_disk_immutable';
      }
  > {
    if (!this.isDriverReady()) {
      return { ok: false, reason: 'driver_not_configured' };
    }
    let validatedManifest: SubrootManifestV1 | undefined;
    if (params.manifest !== undefined) {
      const checked = validateSubrootManifestV1(params.manifest);
      const teamMatch =
        Boolean(params.teamId?.trim()) &&
        Boolean(checked.ok && checked.manifest.teamId) &&
        checked.ok &&
        checked.manifest.teamId === params.teamId!.trim();
      const sessionMatch = checked.ok && checked.manifest.sessionId === params.sessionId.trim();
      if (!checked.ok || (!sessionMatch && !teamMatch)) {
        return { ok: false, reason: 'invalid_subroot_manifest' };
      }
      validatedManifest = checked.manifest;
    }

    const nowMs = params.nowMs ?? Date.now();
    this.pruneExpiredReservations(nowMs);

    const candidates = Array.from(this.slots.values()).filter((s) => s.vmId === params.vmId);
    if (candidates.length === 0) {
      return { ok: false, reason: 'no_slots_configured' };
    }

    const ownerKey = params.teamId?.trim()
      ? `team:${params.teamId.trim()}`
      : `session:${params.sessionId.trim()}`;
    const ttlMs = Math.max(30_000, Math.min(180_000, params.leaseTtlMs ?? 90_000));

    // Never allow mutating the disk manifest of an already-running VM belonging to this session
    for (const slot of candidates) {
      const existing = this.leases.get(slot.slotId);
      const state = this.states.get(slot.slotId);
      if (existing && existing.ownerKey === ownerKey && (state === 'provisioning' || state === 'active')) {
        if (
          validatedManifest &&
          existing.manifest &&
          existing.manifest.manifestSha256 !== validatedManifest.manifestSha256
        ) {
          return { ok: false, reason: 'vm_running_disk_immutable' };
        }
      }
    }

    // If this exact game/team already holds a reserved (not yet booted) slot for this vmId, extend reservation
    for (const slot of candidates) {
      const existing = this.leases.get(slot.slotId);
      const state = this.states.get(slot.slotId);
      if (existing && existing.ownerKey === ownerKey && state === 'reserved') {
        existing.expiresAt = nowMs + ttlMs;
        if (validatedManifest) {
          existing.manifest = validatedManifest;
        }
        return {
          ok: true,
          slot: { slotId: slot.slotId, vmId: slot.vmId, user: slot.user },
          expiresAt: existing.expiresAt,
        };
      }
    }

    // Allocate strictly an 'available' slot
    for (const slot of candidates) {
      if (this.states.get(slot.slotId) === 'available') {
        const lease: VmLifecycleLease = {
          slot,
          state: 'reserved',
          ownerKey,
          sessionId: params.sessionId.trim(),
          teamId: params.teamId?.trim() || undefined,
          ...(validatedManifest ? { manifest: validatedManifest } : {}),
          leasedAt: nowMs,
          expiresAt: nowMs + ttlMs,
        };
        this.states.set(slot.slotId, 'reserved');
        this.leases.set(slot.slotId, lease);
        return {
          ok: true,
          slot: { slotId: slot.slotId, vmId: slot.vmId, user: slot.user },
          expiresAt: lease.expiresAt,
        };
      }
    }

    return { ok: false, reason: 'all_slots_busy' };
  }

  /**
   * Activates a reserved (or immediately available, in single-process test flows) slot:
   *   1. Verifies ownership matches `(sessionId, teamId?)`.
   *   2. Calls `driver.provisionDisposableVm(...)` to prepare/create the disposable VM instance.
   *   3. Generates a fresh in-memory Ed25519 keypair for this single grant.
   *   4. Calls `driver.installEphemeralKeyOnVm(...)` to authorize that key inside the VM.
   * On any failure, automatically triggers full teardown/restore so no orphan key or dirty VM remains.
   */
  public async activateSessionOnSlot(params: {
    slotId: string;
    vmId: CamelotVmId;
    sessionId: string;
    teamId?: string;
    grantId: string;
    expectedManifestSha256?: string;
    manifestOverride?: SubrootManifestV1;
    maxSessionMs: number;
  }): Promise<
    | {
        ok: true;
        slot: CamelotVmSlotConfig;
        instanceId: string;
        privateKeyPem: Buffer;
        materializedManifestSha256?: string;
        materializationReceipt?: SubrootMaterializationReceipt;
      }
    | { ok: false; reason: string; message: string }
  > {
    if (!this.isDriverReady()) {
      return {
        ok: false,
        reason: 'driver_not_configured',
        message: 'El gestor de ciclo de vida de VMs descartables no está configurado.',
      };
    }

    const slot = this.slots.get(params.slotId);
    if (!slot || slot.vmId !== params.vmId) {
      return {
        ok: false,
        reason: 'slot_not_assigned',
        message: 'La instancia VM asignada al pase no está disponible en esta pasarela.',
      };
    }

    this.pruneExpiredReservations();
    const ownerKey = params.teamId?.trim()
      ? `team:${params.teamId.trim()}`
      : `session:${params.sessionId.trim()}`;

    const currentState = this.states.get(slot.slotId);
    const existingLease = this.leases.get(slot.slotId);

    if (currentState === 'quarantined') {
      return {
        ok: false,
        reason: 'slot_quarantined',
        message: 'La instancia VM está en cuarentena pendiente de restauración verificada.',
      };
    }
    if (currentState === 'restoring') {
      return {
        ok: false,
        reason: 'slot_restoring',
        message: 'La instancia VM se está restaurando a su estado limpio. Inténtalo en unos segundos.',
      };
    }
    if (currentState === 'provisioning' || currentState === 'active') {
      return {
        ok: false,
        reason: 'slot_isolated_busy',
        message: 'La instancia aislada ya está ocupada por otra partida. No se comparten terminales entre partidas.',
      };
    }
    if (currentState === 'reserved' && existingLease && existingLease.ownerKey !== ownerKey) {
      return {
        ok: false,
        reason: 'slot_isolated_busy',
        message: 'La instancia aislada ya está reservada por otra partida. No se comparten terminales entre partidas.',
      };
    }

    const boundManifest = params.manifestOverride ?? existingLease?.manifest;
    if (params.expectedManifestSha256) {
      if (!boundManifest || boundManifest.manifestSha256 !== params.expectedManifestSha256) {
        return {
          ok: false,
          reason: 'manifest_sha256_mismatch',
          message: 'El manifiesto sellado t42-subroot-v1 no coincide con el pase emitido para esta partida.',
        };
      }
    }
    if (boundManifest) {
      const checked = validateSubrootManifestV1(boundManifest);
      const teamMatch =
        Boolean(params.teamId?.trim()) &&
        Boolean(checked.ok && checked.manifest.teamId) &&
        checked.ok &&
        checked.manifest.teamId === params.teamId!.trim();
      const sessionMatch = checked.ok && checked.manifest.sessionId === params.sessionId.trim();
      if (!checked.ok || (!sessionMatch && !teamMatch)) {
        return {
          ok: false,
          reason: 'invalid_subroot_manifest',
          message: 'El manifiesto t42-subroot-v1 fue rechazado por validación de integridad y seguridad.',
        };
      }
    }

    // Claim slot into 'provisioning'
    const nowMs = Date.now();
    const lease: VmLifecycleLease = {
      slot,
      state: 'provisioning',
      ownerKey,
      sessionId: params.sessionId.trim(),
      teamId: params.teamId?.trim() || undefined,
      grantId: params.grantId,
      ...(boundManifest ? { manifest: boundManifest } : {}),
      leasedAt: existingLease?.leasedAt ?? nowMs,
      expiresAt: nowMs + params.maxSessionMs,
    };
    this.states.set(slot.slotId, 'provisioning');
    this.leases.set(slot.slotId, lease);

    // Step 1: Provision disposable VM instance
    const prov = await this.driver.provisionDisposableVm({
      slot,
      sessionId: params.sessionId,
      teamId: params.teamId,
      grantId: params.grantId,
    });
    if (!prov.ok) {
      this.leases.delete(slot.slotId);
      this.states.set(slot.slotId, 'quarantined');
      return {
        ok: false,
        reason: 'vm_provision_failed',
        message: 'No se pudo preparar la instancia VM descartable para esta partida.',
      };
    }
    lease.instanceId = prov.instanceId;

    // Step 2: Materialize sealed `t42-subroot-v1` manifest into `/subroot` BEFORE opening any PTY
    // and verify the real receipt (written count + verified count + per-file SHA-256 + manifestSha256)
    let verifiedMaterializationReceipt: SubrootMaterializationReceipt | undefined;
    if (boundManifest && this.driver.materializeSubrootOnVm) {
      const mat = await this.driver.materializeSubrootOnVm({
        slot,
        instanceId: prov.instanceId,
        sessionId: params.sessionId,
        grantId: params.grantId,
        user: slot.user,
        manifest: boundManifest,
      });
      const receiptCheck = mat.ok ? verifySubrootMaterializationReceipt(boundManifest, mat) : null;
      if (!mat.ok || !receiptCheck || !receiptCheck.ok) {
        // Attempt clean restore of any partial state, then force-block instance in `quarantined`
        await this.driver.restoreVmToCleanState({
          slot,
          instanceId: prov.instanceId,
          sessionId: params.sessionId,
          reason: 'materialize_subroot_failed',
        });
        this.leases.delete(slot.slotId);
        this.states.set(slot.slotId, 'quarantined');
        return {
          ok: false,
          reason: 'vm_materialize_failed',
          message:
            receiptCheck && !receiptCheck.ok
              ? `Recibo de materialización /subroot rechazado (${receiptCheck.reason}): instancia bloqueada en cuarentena.`
              : 'Fallo al materializar /subroot (t42-subroot-v1): instancia bloqueada en cuarentena.',
        };
      }
      verifiedMaterializationReceipt = receiptCheck.receipt;
      lease.materializedManifestSha256 = receiptCheck.receipt.manifestSha256;
    }

    // Step 3: Generate ephemeral Ed25519 keypair in memory (OpenSSH format) & install public key inside VM
    const keypair = generateEphemeralEd25519Keypair(params.grantId);
    const install = await this.driver.installEphemeralKeyOnVm({
      slot,
      instanceId: prov.instanceId,
      grantId: params.grantId,
      user: slot.user,
      publicKeyOpenSsh: keypair.publicKeyOpenSsh,
    });
    if (!install.ok) {
      keypair.privateKeyPem.fill(0);
      await this.teardownAndRestoreSlot({
        slotId: slot.slotId,
        sessionId: params.sessionId,
        reason: 'install_key_failed',
      });
      return {
        ok: false,
        reason: 'vm_key_install_failed',
        message: 'No se pudo autorizar la credencial efímera dentro de la VM.',
      };
    }

    lease.state = 'active';
    this.states.set(slot.slotId, 'active');
    return {
      ok: true,
      slot,
      instanceId: prov.instanceId,
      privateKeyPem: keypair.privateKeyPem,
      ...(lease.materializedManifestSha256 ? { materializedManifestSha256: lease.materializedManifestSha256 } : {}),
      ...(verifiedMaterializationReceipt ? { materializationReceipt: verifiedMaterializationReceipt } : {}),
    };
  }

  /**
   * Teardown pipeline (idempotent & serialized per slot):
   *   1. Moves slot to `restoring` (cannot be leased while restoring).
   *   2. Zeroes local private key buffer if provided.
   *   3. Revokes credential INSIDE the VM (`driver.revokeCredentialOnVm`).
   *   4. Restores disposable VM to clean snapshot (`driver.restoreVmToCleanState`).
   *   5. Transitions slot back to `available` ONLY IF BOTH revocation and restore succeed;
   *      otherwise moves slot to `quarantined` so a dirty VM is never recycled.
   */
  public async teardownAndRestoreSlot(params: {
    slotId: string;
    sessionId?: string;
    reason: string;
    privateKeyBufferToZero?: Buffer | null;
  }): Promise<VmSlotLifecycleState | 'not_found'> {
    if (params.privateKeyBufferToZero) {
      params.privateKeyBufferToZero.fill(0);
    }

    const existingPromise = this.teardownInFlight.get(params.slotId);
    if (existingPromise) {
      return existingPromise;
    }

    const slot = this.slots.get(params.slotId);
    if (!slot) return 'not_found';

    const lease = this.leases.get(params.slotId);
    if (!lease) {
      return this.states.get(params.slotId) ?? 'available';
    }
    if (params.sessionId && lease.sessionId !== params.sessionId) {
      return this.states.get(params.slotId) ?? 'reserved';
    }

    // If the slot was only reserved (never provisioned/activated), release immediately
    if (lease.state === 'reserved' && !lease.instanceId) {
      this.leases.delete(params.slotId);
      this.states.set(params.slotId, 'available');
      return 'available';
    }

    const runTeardown = async (): Promise<VmSlotLifecycleState> => {
      lease.state = 'restoring';
      this.states.set(params.slotId, 'restoring');

      const instanceId = lease.instanceId || `${slot.slotId}-unknown`;
      let revokeOk = true;
      if (lease.grantId) {
        const rev = await this.driver.revokeCredentialOnVm({
          slot,
          instanceId,
          grantId: lease.grantId,
          user: slot.user,
        });
        revokeOk = rev.ok;
      }

      const restore = await this.driver.restoreVmToCleanState({
        slot,
        instanceId,
        sessionId: lease.sessionId,
        reason: params.reason,
      });

      this.leases.delete(params.slotId);
      if (revokeOk && restore.ok) {
        this.states.set(params.slotId, 'available');
        return 'available';
      }

      // Fail-closed: never recycle a VM whose credential revocation or clean restore failed!
      this.states.set(params.slotId, 'quarantined');
      return 'quarantined';
    };

    const p = runTeardown().finally(() => {
      this.teardownInFlight.delete(params.slotId);
    });
    this.teardownInFlight.set(params.slotId, p);
    return p;
  }

  public async releaseReservation(params: {
    slotId: string;
    sessionId: string;
    reason?: string;
  }): Promise<{ ok: boolean; state: VmSlotLifecycleState | 'not_found' }> {
    const nextState = await this.teardownAndRestoreSlot({
      slotId: params.slotId,
      sessionId: params.sessionId,
      reason: params.reason || 'explicit_release',
    });
    return { ok: nextState === 'available', state: nextState };
  }
}

// ============================================================================
// INTERNAL LOOPBACK HMAC CONTROL PROTOCOL (server.ts <-> camelot-ws-gateway.ts)
// ============================================================================

function computeInternalControlSig(params: {
  secret: string;
  ts: string;
  nonce: string;
  method: string;
  path: string;
  body: string;
}): string {
  const bodyHash = crypto.createHash('sha256').update(params.body, 'utf8').digest('hex');
  return crypto
    .createHmac('sha256', params.secret)
    .update(`${params.ts}.${params.nonce}.${params.method.toUpperCase()}.${params.path}.${bodyHash}`)
    .digest('hex');
}

function constantTimeHexEq(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, Buffer.alloc(bufA.length));
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Handles HMAC-authenticated internal lifecycle control requests on the dedicated
 * loopback gateway HTTP server (NEVER exposed via Nginx).
 */
export function createLifecycleControlHttpHandler(params: {
  authority: CamelotVmLifecycleAuthority;
  secret: string;
}): (req: http.IncomingMessage, res: http.ServerResponse) => Promise<boolean> {
  const usedNonces = new Map<string, number>();

  const pruneNonces = (nowMs: number) => {
    for (const [n, exp] of usedNonces.entries()) {
      if (exp <= nowMs) usedNonces.delete(n);
    }
  };

  return async (req, res): Promise<boolean> => {
    const urlPath = (req.url || '').split('?')[0];
    if (!urlPath.startsWith('/internal/lifecycle/')) {
      return false;
    }

    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'method_not_allowed' }));
      return true;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    for await (const chunk of req) {
      const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += b.length;
      if (totalBytes > 320 * 1024) {
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'payload_too_large' }));
        return true;
      }
      chunks.push(b);
    }
    const rawBody = Buffer.concat(chunks).toString('utf8');

    const ts = String(req.headers['x-t42-internal-ts'] || '').trim();
    const nonce = String(req.headers['x-t42-internal-nonce'] || '').trim();
    const sig = String(req.headers['x-t42-internal-sig'] || '').trim();
    const nowMs = Date.now();
    pruneNonces(nowMs);

    const tsNum = Number(ts);
    if (
      !params.secret ||
      params.secret.length < 24 ||
      !Number.isFinite(tsNum) ||
      Math.abs(nowMs - tsNum) > 30_000 ||
      nonce.length < 16 ||
      usedNonces.has(nonce)
    ) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'unauthorized_internal_control' }));
      return true;
    }

    const expectedSig = computeInternalControlSig({
      secret: params.secret,
      ts,
      nonce,
      method: 'POST',
      path: urlPath,
      body: rawBody,
    });
    if (!constantTimeHexEq(expectedSig, sig)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'invalid_internal_signature' }));
      return true;
    }
    usedNonces.set(nonce, nowMs + 60_000);

    let parsed: Record<string, unknown> = {};
    try {
      parsed = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'invalid_json' }));
      return true;
    }

    if (urlPath === '/internal/lifecycle/status') {
      const snap = await params.authority.getSnapshot();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, snapshot: snap }));
      return true;
    }

    if (urlPath === '/internal/lifecycle/reserve') {
      const vmId = normalizeCamelotVmId(String(parsed.vmId || ''));
      const sessionId = String(parsed.sessionId || '').trim();
      const teamId = typeof parsed.teamId === 'string' ? parsed.teamId.trim() : undefined;
      const manifest = parsed.manifest as SubrootManifestV1 | undefined;
      if (!vmId || !isValidSessionIdentifier(sessionId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'invalid_reserve_params' }));
        return true;
      }
      const leaseRes = await params.authority.reserveSlot({
        vmId,
        sessionId,
        teamId,
        manifest,
        leaseTtlMs: typeof parsed.leaseTtlMs === 'number' ? parsed.leaseTtlMs : undefined,
      });
      res.writeHead(leaseRes.ok ? 200 : 409, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(leaseRes));
      return true;
    }

    if (urlPath === '/internal/lifecycle/release') {
      const slotId = String(parsed.slotId || '').trim();
      const sessionId = String(parsed.sessionId || '').trim();
      const reason = typeof parsed.reason === 'string' ? parsed.reason.slice(0, 64) : 'explicit_release';
      if (!slotId || !isValidSessionIdentifier(sessionId)) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'invalid_release_params' }));
        return true;
      }
      const releaseRes = await params.authority.releaseReservation({ slotId, sessionId, reason });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(releaseRes));
      return true;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'not_found' }));
    return true;
  };
}

/**
 * Loopback HMAC HTTP client used by `server.ts` so all slot status, reservation,
 * and release operations go exclusively through the single authority hosted on
 * `camelot-ws-gateway.ts` (zero duplicate slot state in `server.ts`).
 */
export class RemoteLifecycleAuthorityClient implements LifecycleAuthorityClient {
  private readonly baseUrl: string;
  private readonly secret: string;

  constructor(baseUrl: string, secret: string) {
    const parsed = new URL(baseUrl);
    if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost' && parsed.hostname !== '::1') {
      throw new Error('CAMELOT_WS_GW_INTERNAL_URL must point strictly to loopback (127.0.0.1/localhost).');
    }
    this.baseUrl = `${parsed.protocol}//${parsed.host}`;
    this.secret = secret;
  }

  private async postSigned<T>(urlPath: string, payload: Record<string, unknown>): Promise<T> {
    const body = JSON.stringify(payload);
    const ts = String(Date.now());
    const nonce = crypto.randomBytes(16).toString('hex');
    const sig = computeInternalControlSig({
      secret: this.secret,
      ts,
      nonce,
      method: 'POST',
      path: urlPath,
      body,
    });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const resp = await fetch(`${this.baseUrl}${urlPath}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-T42-Internal-Ts': ts,
          'X-T42-Internal-Nonce': nonce,
          'X-T42-Internal-Sig': sig,
        },
        body,
        signal: controller.signal,
      });
      return (await resp.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }

  public async getSnapshot(): Promise<LifecycleAuthoritySnapshot> {
    try {
      const res = await this.postSigned<{ ok?: boolean; snapshot?: LifecycleAuthoritySnapshot }>(
        '/internal/lifecycle/status',
        {},
      );
      if (res.ok && res.snapshot) return res.snapshot;
    } catch {
      // gateway not reachable
    }
    return {
      driverName: 'unreachable',
      driverReady: false,
      slots: [],
      activeLeases: 0,
    };
  }

  public async reserveSlot(params: {
    vmId: CamelotVmId;
    sessionId: string;
    teamId?: string;
    manifest?: SubrootManifestV1;
    leaseTtlMs?: number;
  }): Promise<
    | { ok: true; slot: { slotId: string; vmId: CamelotVmId; user: string }; expiresAt: number }
    | {
        ok: false;
        reason:
          | 'no_slots_configured'
          | 'all_slots_busy'
          | 'driver_not_configured'
          | 'invalid_subroot_manifest'
          | 'vm_running_disk_immutable'
          | 'authority_unreachable';
      }
  > {
    try {
      return await this.postSigned('/internal/lifecycle/reserve', params);
    } catch {
      return { ok: false, reason: 'authority_unreachable' };
    }
  }

  public async releaseReservation(params: {
    slotId: string;
    sessionId: string;
    reason?: string;
  }): Promise<{ ok: boolean; state: VmSlotLifecycleState | 'not_found' }> {
    try {
      return await this.postSigned('/internal/lifecycle/release', params);
    } catch {
      return { ok: false, state: 'not_found' };
    }
  }
}
