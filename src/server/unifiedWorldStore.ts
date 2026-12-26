/**
 * unifiedWorldStore.ts — Autoridad única del estado de mundo persistente por partida/equipo.
 *
 * Garantiza que Web, SSH nativo y WebSocket SSH accedan exactamente al mismo mundo,
 * expediente, revisión de jornada y progreso acreditado sin recrear el mundo al cambiar de canal
 * ni duplicar pruebas al salir y volver.
 *
 * Reglas de integridad:
 *   1. Una partida (`sessionId`) o equipo (`teamId`) posee un único mundo persistente.
 *   2. Cambiar entre `web`, `ws_ssh` y `native_ssh` conserva intacto expediente, revisión y pruebas.
 *   3. Las pruebas NUNCA se acreditan por mero texto impreso en una consola: exigen correspondencia
 *      exacta con un archivo no-eco del manifiesto sellado (`evidenceId` + `sha256` del archivo),
 *      rechazando ecos miméticos y deduplicando por `originId`.
 *   4. Las nuevas jornadas actualizan el mismo mundo incrementando `journeyRevision`, pero JAMÁS
 *      mutan el disco de una VM mientras esté ejecutándose (se difiere a `pendingManifest` hasta el
 *      cierre y restauración limpia de la instancia).
 */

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

export interface AccreditedEvidenceRecord {
  evidenceId: string;
  originId: string;
  filePath: string;
  fileSha256: string;
  accreditedAt: string;
  channel: UnifiedAccessMode;
  journeyRevision: number;
}

export interface UnifiedWorldSessionRecord {
  ownerKey: string;
  sessionId: string;
  teamId?: string;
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
  accreditedEvidences: Record<string, AccreditedEvidenceRecord>;
  accreditedOriginIds: string[];
  vmRunning: boolean;
  activeVmSlotId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UnifiedWorldPublicView {
  ownerKey: string;
  sessionId: string;
  teamId?: string;
  expedienteId: string;
  branch: SubrootBranchId;
  profileId: string;
  journeyRevision: number;
  editionNumber: number;
  activeAccessMode: UnifiedAccessMode;
  manifestSummary: SubrootManifestSummary;
  accreditedEvidenceIds: string[];
  accreditedOriginIds: string[];
  accreditedCount: number;
  vmRunning: boolean;
  activeVmSlotId: string | null;
  pendingJourneyRevision: number | null;
  updatedAt: string;
}

const SAFE_FILE_KEY_RE = /^[a-zA-Z0-9._-]{3,120}$/;

export function computeWorldOwnerKey(sessionId: string, teamId?: string): string {
  const cleanTeam = teamId?.trim();
  if (cleanTeam) return `team:${cleanTeam}`;
  return `session:${sessionId.trim()}`;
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

  private getRecordFilePath(ownerKey: string): string | null {
    if (!this.storageDir) return null;
    const safeName = ownerKey.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 110);
    if (!SAFE_FILE_KEY_RE.test(safeName)) return null;
    const resolved = path.resolve(this.storageDir, `${safeName}.json`);
    if (!resolved.startsWith(this.storageDir + path.sep)) return null;
    return resolved;
  }

  private persistRecord(record: UnifiedWorldSessionRecord): void {
    const target = this.getRecordFilePath(record.ownerKey);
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
          typeof parsed.ownerKey === 'string' &&
          typeof parsed.sessionId === 'string' &&
          isValidSessionIdentifier(parsed.sessionId) &&
          validateSubrootManifestV1(parsed.manifest).ok
        ) {
          // On process restart, no live PTY/VM is assumed running until re-confirmed by lifecycle authority
          parsed.vmRunning = false;
          parsed.activeVmSlotId = null;
          this.records.set(parsed.ownerKey, parsed);
        }
      } catch {
        // skip corrupted record safely
      }
    }
  }

  public getRecord(sessionId: string, teamId?: string): UnifiedWorldSessionRecord | null {
    const ownerKey = computeWorldOwnerKey(sessionId, teamId);
    return this.records.get(ownerKey) ?? null;
  }

  /**
   * Returns the persistent world for `(sessionId, teamId?)`, creating and sealing
   * edition #1 idempotently on first access so exiting and re-entering never resets progress.
   */
  public getOrCreateWorld(params: {
    sessionId: string;
    teamId?: string;
    branch?: unknown;
    recreatedWorld?: RecreatedWorldLike | null;
    journeyRevision?: number;
  }): UnifiedWorldSessionRecord {
    const ownerKey = computeWorldOwnerKey(params.sessionId, params.teamId);
    const existing = this.records.get(ownerKey);
    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const manifest = buildSealedSubrootManifest({
      sessionId: params.sessionId,
      teamId: params.teamId,
      branch: params.branch,
      journeyRevision: params.journeyRevision ?? 1,
      recreatedWorld: params.recreatedWorld ?? null,
      sealSecret: this.sealSecret,
      sealedAt: now,
    });

    const record: UnifiedWorldSessionRecord = {
      ownerKey,
      sessionId: params.sessionId.trim(),
      ...(params.teamId?.trim() ? { teamId: params.teamId.trim().slice(0, 64) } : {}),
      expedienteId: manifest.expedienteId,
      branch: manifest.branch,
      profileId: manifest.profileId,
      journeyRevision: manifest.journeyRevision,
      editionNumber: manifest.editionNumber,
      activeAccessMode: 'web',
      recreatedWorld: params.recreatedWorld ?? null,
      manifest,
      pendingManifest: null,
      accreditedEvidences: {},
      accreditedOriginIds: [],
      vmRunning: false,
      activeVmSlotId: null,
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(ownerKey, record);
    this.persistRecord(record);
    return record;
  }

  /**
   * Seals a newly forged world or advances the journey revision for an existing session.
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
    const existing = this.getOrCreateWorld({
      sessionId: params.sessionId,
      teamId: params.teamId,
      branch: params.branch,
      recreatedWorld: params.recreatedWorld,
    });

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
      sessionId: existing.sessionId,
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
   * Switches between Web, WebSocket SSH, and Native SSH without recreating the world
   * or resetting accredited progress.
   */
  public setAccessMode(params: {
    sessionId: string;
    teamId?: string;
    mode: UnifiedAccessMode;
  }): UnifiedWorldSessionRecord {
    const record = this.getOrCreateWorld({
      sessionId: params.sessionId,
      teamId: params.teamId,
    });
    record.activeAccessMode = params.mode;
    record.updatedAt = new Date().toISOString();
    this.persistRecord(record);
    return record;
  }

  /**
   * Marks the VM as running for this world (blocks in-place disk mutation during live execution).
   */
  public markVmRunning(params: { sessionId: string; teamId?: string; slotId: string }): UnifiedWorldSessionRecord {
    const record = this.getOrCreateWorld({
      sessionId: params.sessionId,
      teamId: params.teamId,
    });
    record.vmRunning = true;
    record.activeVmSlotId = params.slotId;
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
   * Server-authoritative evidence accreditation shared across Web, Native SSH, and WS SSH.
   *
   * Security & game integrity guarantees:
   *   - NEVER accredits based on arbitrary console stdout text (`consoleOutput` alone is rejected).
   *   - Requires exact match against an authoritative file in this session's sealed `t42-subroot-v1`
   *     manifest (`evidenceId` + `fileSha256`).
   *   - Rejects mimetic echoes (`isMimeticEcho === true`) as standalone proofs.
   *   - Deduplicates strictly by `originId`: two echoes or repeat submissions never count twice.
   */
  public accreditEvidence(params: {
    sessionId: string;
    teamId?: string;
    evidenceId: string;
    fileSha256: string;
    channel: UnifiedAccessMode;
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
          | 'console_text_not_authoritative'
          | 'evidence_not_in_manifest'
          | 'file_sha256_mismatch'
          | 'mimetic_echo_not_independent_proof'
          | 'duplicate_origin_already_accredited';
        message: string;
      } {
    if (params.consoleTextOnly || !params.fileSha256 || !/^[a-f0-9]{64}$/.test(params.fileSha256.trim())) {
      return {
        ok: false,
        reason: 'console_text_not_authoritative',
        message:
          'No se acreditan pruebas por texto impreso en consola: se requiere verificación íntegra (SHA-256) contra el manifiesto sellado de la partida.',
      };
    }

    const record = this.getOrCreateWorld({
      sessionId: params.sessionId,
      teamId: params.teamId,
    });
    const evId = params.evidenceId.trim();
    const providedSha = params.fileSha256.trim().toLowerCase();

    const fileEntry = record.manifest.files.find((f) => f.evidenceId === evId);
    if (!fileEntry) {
      return {
        ok: false,
        reason: 'evidence_not_in_manifest',
        message: `La evidencia ${evId} no pertenece al manifiesto sellado de esta partida.`,
      };
    }
    if (fileEntry.isMimeticEcho) {
      return {
        ok: false,
        reason: 'mimetic_echo_not_independent_proof',
        message: `${evId} es un eco mimético del espejo (${fileEntry.originId || 'origen repetido'}): no puede acreditarse como prueba independiente.`,
      };
    }
    if (fileEntry.sha256 !== providedSha) {
      return {
        ok: false,
        reason: 'file_sha256_mismatch',
        message: 'La huella SHA-256 no coincide con el archivo sellado en /subroot para esta edición.',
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
      fileSha256: fileEntry.sha256,
      accreditedAt: now,
      channel: params.channel,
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

  public toPublicView(record: UnifiedWorldSessionRecord): UnifiedWorldPublicView {
    return {
      ownerKey: record.ownerKey,
      sessionId: record.sessionId,
      ...(record.teamId ? { teamId: record.teamId } : {}),
      expedienteId: record.expedienteId,
      branch: record.branch,
      profileId: record.profileId,
      journeyRevision: record.journeyRevision,
      editionNumber: record.editionNumber,
      activeAccessMode: record.activeAccessMode,
      manifestSummary: summarizeSubrootManifest(record.manifest),
      accreditedEvidenceIds: Object.keys(record.accreditedEvidences),
      accreditedOriginIds: [...record.accreditedOriginIds],
      accreditedCount: record.accreditedOriginIds.length,
      vmRunning: record.vmRunning,
      activeVmSlotId: record.activeVmSlotId,
      pendingJourneyRevision: record.pendingManifest?.journeyRevision ?? null,
      updatedAt: record.updatedAt,
    };
  }
}
