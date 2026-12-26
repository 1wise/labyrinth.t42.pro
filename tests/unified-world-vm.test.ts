/**
 * unified-world-vm.test.ts — Pruebas de aceptación para la unificación de partida,
 * mundo persistente (t42-subroot-v1) y ciclo de vida de VM en LSDLaberinto 2.9.2.
 *
 * Criterios cubiertos (incluidas las 6 correcciones de revisión):
 *   1. Claves Ed25519 en formato OpenSSH (via ssh2.utils.generateKeyPairSync, NO PKCS#8)
 *      y contrato t42-subroot-v1 con rechazo de ejecutables, shebangs, traversal y hashes alterados.
 *   2. Recibo real verificado de materialize-subroot (número de archivos + SHA-256 por archivo
 *      + manifestSha256): validación estricta en autoridad, pasarela WS y helper CLI; cuarentena
 *      fail-closed ante stdout vacío o recibo manipulado.
 *   3. Validación de pertenencia a partida/equipo en /api/world/* e identidades separadas:
 *      worldId común frente a sessionId y worldToken individuales (rechazo 403 a no autorizados).
 *   4. Registro común de evidencias verificado por servidor (descubrimiento /api/world/vfs-inspect
 *      + cotejo real con extracto literal; rechazo 403 de acreditación solo por hash, texto de
 *      consola, eco mimético y canal native_ssh). Modo SSH nativo marcado honestamente como
 *      handoff descriptivo pendiente (implemented: false).
 *   5. Integración completa servidor ↔ pasarela WS ↔ autoridad única de ciclo de vida:
 *      reserve → provision → materialize-subroot (recibo verificado) → install-key (OpenSSH) → PTY
 *      → diferir nueva jornada mientras VM corre → close → revoke-key → restore-clean → promover j.2
 *      → cuarentena fail-closed si falla materializar, revocar o restaurar.
 *   6. Modo exportable offline JSON/HTML independiente del servidor y de las VMs.
 */

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import type { ConnectConfig } from 'ssh2';
import WebSocket from 'ws';

import {
  SUBROOT_MANIFEST_SCHEMA,
  buildSealedSubrootManifest,
  validateSubrootManifestV1,
  verifyManifestSealHmac,
  type SubrootManifestV1,
} from '../src/server/subrootManifest.ts';
import { UnifiedWorldStore } from '../src/server/unifiedWorldStore.ts';
import {
  computeOpenSshSha256Fingerprint,
  type CamelotVmSlotConfig,
} from '../src/server/camelotSshGrants.ts';
import {
  attachHardenedCamelotWsGateway,
  type GatewaySshChannelLike,
  type GatewaySshClientLike,
} from '../src/server/camelotWsGateway.ts';
import {
  CamelotVmLifecycleAuthority,
  RemoteLifecycleAuthorityClient,
  createHelperCommandLifecycleDriver,
  createLifecycleControlHttpHandler,
  generateEphemeralEd25519Keypair,
  verifySubrootMaterializationReceipt,
  type CamelotVmLifecycleDriver,
  type SubrootMaterializationReceipt,
} from '../src/server/camelotVmLifecycle.ts';
import { createT42ExpressApp } from '../server.ts';
import {
  createPhase2Session,
  exportPhase2SaveJson,
  generatePortableOfflineHtml,
  importPhase2SaveJson,
} from '../src/engine/phase2Engine.ts';

const TEST_SECRET = 'unified-world-vm-test-hmac-secret-0123456789abcdef';
const ALLOWED_ORIGIN = 'https://camelot.t42.pro';
const MOCK_HOST_KEY = Buffer.from('ssh-ed25519-mock-host-key-unified-v1', 'utf8');
const MOCK_HOST_FP = computeOpenSshSha256Fingerprint(MOCK_HOST_KEY);

function buildValidReceipt(manifest: SubrootManifestV1): SubrootMaterializationReceipt {
  const filesSha256: Record<string, string> = {};
  for (const f of manifest.files) {
    filesSha256[f.relativePath] = f.sha256;
  }
  return {
    ok: true,
    manifestSha256: manifest.manifestSha256,
    writtenFiles: manifest.files.length,
    verifiedFiles: manifest.files.length,
    filesSha256,
  };
}

class MockPtyChannel extends EventEmitter implements GatewaySshChannelLike {
  public closed = false;
  public stderr = new EventEmitter();

  public write(data: string | Buffer): boolean {
    const text = typeof data === 'string' ? data : data.toString('utf8');
    setImmediate(() => {
      if (!this.closed) {
        this.emit('data', Buffer.from(`angelito@psicodelica:/subroot$ ${text}`, 'utf8'));
      }
    });
    return true;
  }

  public setWindow(): void {
    // no-op
  }

  public close(): void {
    if (!this.closed) {
      this.closed = true;
      this.emit('close');
    }
  }
}

class MockPtySshClient extends EventEmitter implements GatewaySshClientLike {
  public lastConnectConfig: ConnectConfig | null = null;
  public channel: MockPtyChannel | null = null;

  public connect(config: ConnectConfig): void {
    this.lastConnectConfig = config;
    setImmediate(() => {
      const verifier = config.hostVerifier as ((key: Buffer) => boolean) | undefined;
      if (typeof verifier === 'function' && !verifier(MOCK_HOST_KEY)) {
        this.emit('error', new Error('Host key verification failed'));
        return;
      }
      this.emit('ready');
    });
  }

  public shell(_opts: unknown, cb: (err: Error | undefined, stream: GatewaySshChannelLike) => void): void {
    this.channel = new MockPtyChannel();
    cb(undefined, this.channel);
  }

  public end(): void {
    this.channel?.close();
    this.emit('close');
  }
}

async function listenHttp(server: http.Server): Promise<{ port: number; close: () => Promise<void> }> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    port,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

describe('LSDLaberinto 2.9.2 · Unificación de partida, mundo y VM (revisión endurecida)', () => {
  test('1. Clave Ed25519 en formato OpenSSH (no PKCS#8) y contrato t42-subroot-v1 estricto', () => {
    // 1A. OpenSSH Ed25519 via ssh2.utils.generateKeyPairSync
    const kp = generateEphemeralEd25519Keypair('review-check');
    const privText = kp.privateKeyPem.toString('utf8');
    assert.ok(
      privText.startsWith('-----BEGIN OPENSSH PRIVATE KEY-----'),
      'La clave privada efímera debe estar en formato OpenSSH, nunca PKCS#8',
    );
    assert.equal(privText.includes('BEGIN PRIVATE KEY'), false, 'No debe generar formato PKCS#8');
    assert.match(kp.publicKeyOpenSsh, /^ssh-ed25519 [A-Za-z0-9+/=]+ t42-grant:review-check$/);

    // 1B. Contrato t42-subroot-v1
    const manifest = buildSealedSubrootManifest({
      sessionId: 'unified-contract-01',
      branch: 'ciberseguridad',
      journeyRevision: 1,
      sealSecret: TEST_SECRET,
    });

    assert.equal(manifest.schemaVersion, SUBROOT_MANIFEST_SCHEMA);
    assert.equal(manifest.rootPath, '/subroot');
    assert.equal(validateSubrootManifestV1(manifest).ok, true);
    assert.equal(verifyManifestSealHmac(manifest, TEST_SECRET), true);
    assert.equal(verifyManifestSealHmac(manifest, 'wrong-secret-0123456789abcdef0123456789'), false);

    assert.ok(manifest.files.some((f) => f.evidenceId === 'G41' && f.visible && !f.isMimeticEcho));
    assert.ok(manifest.files.some((f) => f.evidenceId === 'F31' && !f.isMimeticEcho && f.originId === 'orig_f31_cabecera'));
    assert.ok(manifest.files.some((f) => f.evidenceId === 'ECHO_F31' && f.isMimeticEcho && f.originId === 'orig_f31_cabecera'));
    assert.ok(manifest.files.some((f) => !f.visible && f.relativePath === '.alpine_admin/manual_contencion.txt'));

    // Reject path traversal, executable extension, shebang, and hash tampering
    const traversalTamper: SubrootManifestV1 = structuredClone(manifest);
    traversalTamper.files[0].relativePath = '../../etc/passwd';
    assert.equal(validateSubrootManifestV1(traversalTamper).ok, false);

    const execExtTamper: SubrootManifestV1 = structuredClone(manifest);
    execExtTamper.files[0].relativePath = 'scripts/backdoor.sh';
    assert.equal(validateSubrootManifestV1(execExtTamper).ok, false);

    const shebangTamper: SubrootManifestV1 = structuredClone(manifest);
    shebangTamper.files[0].content = '#!/bin/sh\nid\n';
    assert.equal(validateSubrootManifestV1(shebangTamper).ok, false);

    const hashTamper: SubrootManifestV1 = structuredClone(manifest);
    hashTamper.files[0].content = `${hashTamper.files[0].content}\nalterado`;
    assert.equal(validateSubrootManifestV1(hashTamper).ok, false);
  });

  test('2. Recibo real de materialize-subroot: verificado por autoridad, helper CLI y pasarela WS (fail-closed si falta o difiere)', async () => {
    const manifest = buildSealedSubrootManifest({
      sessionId: 'receipt-check-01',
      branch: 'sistemas',
      journeyRevision: 1,
      sealSecret: TEST_SECRET,
    });

    // 2A. Unit verification of verifySubrootMaterializationReceipt
    const valid = buildValidReceipt(manifest);
    assert.equal(verifySubrootMaterializationReceipt(manifest, valid).ok, true);

    const wrongCount = { ...valid, verifiedFiles: valid.verifiedFiles - 1 };
    assert.equal(verifySubrootMaterializationReceipt(manifest, wrongCount).ok, false);

    const missingFileHash = structuredClone(valid);
    delete missingFileHash.filesSha256[manifest.files[0].relativePath];
    assert.equal(verifySubrootMaterializationReceipt(manifest, missingFileHash).ok, false);

    const tamperedFileHash = structuredClone(valid);
    tamperedFileHash.filesSha256[manifest.files[0].relativePath] = '0'.repeat(64);
    assert.equal(verifySubrootMaterializationReceipt(manifest, tamperedFileHash).ok, false);

    const wrongManifestHash = { ...valid, manifestSha256: 'f'.repeat(64) };
    assert.equal(verifySubrootMaterializationReceipt(manifest, wrongManifestHash).ok, false);

    // 2B. Helper CLI driver: /tmp blocked fail-closed; empty stdout MUST fail closed; valid JSON receipt MUST succeed
    const blockedTmpDriver = createHelperCommandLifecycleDriver('/tmp/untrusted-helper.sh');
    assert.equal(blockedTmpDriver.driverName, 'unconfigured_fail_closed');

    const tmpHelperDir = fs.mkdtempSync(path.join(process.cwd(), 'tests', '.tmp-helper-receipt-'));
    try {
      const silentHelperPath = path.join(tmpHelperDir, 'silent-helper.mjs');
      fs.writeFileSync(
        silentHelperPath,
        `#!${process.execPath}\nprocess.stdin.resume();\nprocess.stdin.on('end', () => process.exit(0));\n`,
        { mode: 0o755 },
      );
      const silentDriver = createHelperCommandLifecycleDriver(silentHelperPath);
      const silentSlot: CamelotVmSlotConfig = {
        slotId: 'psico-helper-1',
        vmId: 'psicodelica',
        host: '172.31.42.2',
        port: 22,
        user: 'angelito',
        hostKeySha256: MOCK_HOST_FP,
      };
      const silentRes = await silentDriver.materializeSubrootOnVm!({
        slot: silentSlot,
        instanceId: 'inst-silent',
        sessionId: manifest.sessionId,
        grantId: 'g-silent',
        user: 'angelito',
        manifest,
      });
      assert.equal(silentRes.ok, false, 'Un helper que solo devuelve exit 0 sin recibo JSON debe fallar');

      const goodHelperPath = path.join(tmpHelperDir, 'good-helper.mjs');
      fs.writeFileSync(
        goodHelperPath,
        [
          `#!${process.execPath}`,
          'import crypto from "node:crypto";',
          'let buf = "";',
          'process.stdin.setEncoding("utf8");',
          'process.stdin.on("data", (c) => { buf += c; });',
          'process.stdin.on("end", () => {',
          '  const m = JSON.parse(buf);',
          '  const filesSha256 = {};',
          '  for (const f of m.files) {',
          '    filesSha256[f.relativePath] = crypto.createHash("sha256").update(f.content, "utf8").digest("hex");',
          '  }',
          '  process.stdout.write(JSON.stringify({ ok: true, manifestSha256: m.manifestSha256, writtenFiles: m.files.length, verifiedFiles: m.files.length, filesSha256 }));',
          '});',
        ].join('\n'),
        { mode: 0o755 },
      );
      const goodDriver = createHelperCommandLifecycleDriver(goodHelperPath);
      const goodRes = await goodDriver.materializeSubrootOnVm!({
        slot: silentSlot,
        instanceId: 'inst-good',
        sessionId: manifest.sessionId,
        grantId: 'g-good',
        user: 'angelito',
        manifest,
      });
      assert.equal(goodRes.ok, true);
      if (goodRes.ok) {
        assert.equal(goodRes.writtenFiles, manifest.files.length);
        assert.equal(goodRes.verifiedFiles, manifest.files.length);
      }
    } finally {
      fs.rmSync(tmpHelperDir, { recursive: true, force: true });
    }

    // 2C. Authority quarantines slot when driver returns an incomplete/fake receipt
    const badReceiptSlot: CamelotVmSlotConfig = {
      slotId: 'psico-bad-rec',
      vmId: 'psicodelica',
      host: '172.31.42.2',
      port: 22,
      user: 'angelito',
      hostKeySha256: MOCK_HOST_FP,
    };
    const fakeDriver: CamelotVmLifecycleDriver = {
      driverName: 'fake-incomplete-receipt',
      async provisionDisposableVm() {
        return { ok: true, instanceId: 'inst-fake' };
      },
      async materializeSubrootOnVm({ manifest: m }) {
        // Pretends ok:true but omits filesSha256 / tampers a file hash
        return {
          ok: true,
          manifestSha256: m.manifestSha256,
          writtenFiles: m.files.length,
          verifiedFiles: m.files.length,
          filesSha256: { 'EXPEDIENTE.txt': 'a'.repeat(64) },
        };
      },
      async installEphemeralKeyOnVm() {
        return { ok: true };
      },
      async revokeCredentialOnVm() {
        return { ok: true };
      },
      async restoreVmToCleanState() {
        return { ok: true };
      },
    };
    const auth = new CamelotVmLifecycleAuthority([badReceiptSlot], fakeDriver);
    const res = await auth.reserveSlot({
      vmId: 'psicodelica',
      sessionId: manifest.sessionId,
      leaseTtlMs: 30_000,
      manifest,
    });
    assert.equal(res.ok, true);
    const act = await auth.activateSessionOnSlot({
      slotId: badReceiptSlot.slotId,
      vmId: 'psicodelica',
      sessionId: manifest.sessionId,
      grantId: 'g-bad-receipt',
      expectedManifestSha256: manifest.manifestSha256,
      maxSessionMs: 60_000,
    });
    assert.equal(act.ok, false);
    if (!act.ok) {
      assert.equal(act.reason, 'vm_materialize_failed');
    }
    assert.equal(auth.getSlotState(badReceiptSlot.slotId), 'quarantined');
  });

  test('3. Pertenencia a partida/equipo en /api/world/*: worldId común separado de sessionId/worldToken individuales y rechazo 403', async () => {
    const tmpDir = makeTempDir('t42-membership-');
    try {
      const app = await createT42ExpressApp({
        camelotGrantSecretOverride: TEST_SECRET,
        privateStateDirOverride: tmpDir,
      });
      const srv = await listenHttp(http.createServer(app));
      const base = `http://127.0.0.1:${srv.port}`;

      try {
        // 3A. Ana creates a team world (team-alfa) with her individual sessionId (ana-01)
        const anaAcc = await fetch(`${base}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'ana-01', teamId: 'team-alfa', profileId: 'forense' }),
        });
        assert.equal(anaAcc.status, 201);
        const anaData = (await anaAcc.json()) as {
          ok: boolean;
          worldToken: string;
          teamJoinToken: string;
          world: {
            worldId: string;
            expedienteId: string;
            memberSessionIds: string[];
            activeAccessMode: string;
            nativeSshImplemented: boolean;
          };
        };
        assert.equal(anaData.ok, true);
        assert.equal(anaData.world.worldId, 'team:team-alfa');
        assert.equal(anaData.world.nativeSshImplemented, false);
        assert.ok(anaData.worldToken);
        assert.ok(anaData.teamJoinToken);

        // 3B. Unauthenticated requests to ALL /api/world/* routes MUST return 403
        const noTokState = await fetch(`${base}/api/world/state?sessionId=ana-01&teamId=team-alfa`);
        assert.equal(noTokState.status, 403);

        const wrongTokState = await fetch(`${base}/api/world/state?sessionId=ana-01&teamId=team-alfa`, {
          headers: { Authorization: 'Bearer t42w1.forged.token' },
        });
        assert.equal(wrongTokState.status, 403);

        const noTokMode = await fetch(`${base}/api/world/access-mode`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'ana-01', teamId: 'team-alfa', mode: 'ws_ssh' }),
        });
        assert.equal(noTokMode.status, 403);

        const noTokInspect = await fetch(`${base}/api/world/vfs-inspect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: 'ana-01',
            teamId: 'team-alfa',
            relativePath: 'Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt',
          }),
        });
        assert.equal(noTokInspect.status, 403);

        const noTokEvidence = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'ana-01', teamId: 'team-alfa', evidenceId: 'F31' }),
        });
        assert.equal(noTokEvidence.status, 403);

        const noTokAdvance = await fetch(`${base}/api/world/advance-journey`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'ana-01', teamId: 'team-alfa' }),
        });
        assert.equal(noTokAdvance.status, 403);

        const noTokNative = await fetch(`${base}/api/world/native-ssh-handoff`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'ana-01', teamId: 'team-alfa' }),
        });
        assert.equal(noTokNative.status, 403);

        // 3C. Outsider trying to join team-alfa WITHOUT teamJoinToken MUST return 403
        const outsiderJoin = await fetch(`${base}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'intruso-99', teamId: 'team-alfa' }),
        });
        assert.equal(outsiderJoin.status, 403);

        // 3D. Luis joins team-alfa WITH teamJoinToken -> distinct sessionId & worldToken, SAME common worldId
        const luisAcc = await fetch(`${base}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: 'luis-02',
            teamId: 'team-alfa',
            teamJoinToken: anaData.teamJoinToken,
          }),
        });
        assert.equal(luisAcc.status, 200);
        const luisData = (await luisAcc.json()) as {
          worldToken: string;
          world: { worldId: string; expedienteId: string; memberSessionIds: string[]; activeAccessMode: string };
        };
        assert.notEqual(luisData.worldToken, anaData.worldToken);
        assert.equal(luisData.world.worldId, anaData.world.worldId);
        assert.equal(luisData.world.expedienteId, anaData.world.expedienteId);
        assert.deepEqual(luisData.world.memberSessionIds.sort(), ['ana-01', 'luis-02']);

        // Ana's token CANNOT be reused as Luis's sessionId (session binding!)
        const spoofLuisWithAnaTok = await fetch(`${base}/api/world/state?sessionId=luis-02&teamId=team-alfa`, {
          headers: { Authorization: `Bearer ${anaData.worldToken}` },
        });
        assert.equal(spoofLuisWithAnaTok.status, 403);

        // 3E. Independent per-member accessMode: Luis switches to ws_ssh while Ana remains on web
        const luisMode = await fetch(`${base}/api/world/access-mode`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${luisData.worldToken}` },
          body: JSON.stringify({ sessionId: 'luis-02', teamId: 'team-alfa', mode: 'ws_ssh' }),
        });
        assert.equal(luisMode.status, 200);
        const anaStateAfter = (await (
          await fetch(`${base}/api/world/state?sessionId=ana-01&teamId=team-alfa`, {
            headers: { Authorization: `Bearer ${anaData.worldToken}` },
          })
        ).json()) as { world: { activeAccessMode: string; expedienteId: string }; manifest?: unknown };
        const luisStateAfter = (await (
          await fetch(`${base}/api/world/state?sessionId=luis-02&teamId=team-alfa`, {
            headers: { Authorization: `Bearer ${luisData.worldToken}` },
          })
        ).json()) as { world: { activeAccessMode: string; expedienteId: string }; manifest?: unknown };
        assert.equal(anaStateAfter.world.activeAccessMode, 'web');
        assert.equal(luisStateAfter.world.activeAccessMode, 'ws_ssh');
        assert.equal(anaStateAfter.world.expedienteId, luisStateAfter.world.expedienteId);
        // GET /api/world/state MUST NOT leak raw manifest/file hashes
        assert.equal(anaStateAfter.manifest, undefined);
      } finally {
        await srv.close();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('4. Registro común de evidencias: exige descubrimiento + cotejo real en servidor (NO solo hash), rechaza ecos/consola y marca SSH nativo como pendiente', async () => {
    const tmpDir = makeTempDir('t42-evidence-cotejo-');
    try {
      const app = await createT42ExpressApp({
        camelotGrantSecretOverride: TEST_SECRET,
        privateStateDirOverride: tmpDir,
      });
      const srv = await listenHttp(http.createServer(app));
      const base = `http://127.0.0.1:${srv.port}`;

      try {
        const sessionId = 'cotejo-real-01';
        const accInit = await fetch(`${base}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, profileId: 'systems' }),
        });
        assert.equal(accInit.status, 201);
        const { worldToken, world: initialWorld } = (await accInit.json()) as {
          worldToken: string;
          world: { expedienteId: string; manifestSummary: { manifestSha256: string } };
        };
        const authHeader = { 'Content-Type': 'application/json', Authorization: `Bearer ${worldToken}` };

        // 4A. Submitting ONLY a hash (without server-verified discovery & cotejoAction) MUST be rejected with 403
        const hashOnlyResp = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            evidenceId: 'F31',
            fileSha256: 'a'.repeat(64),
            channel: 'web',
          }),
        });
        assert.equal(hashOnlyResp.status, 403);
        const hashOnlyJson = (await hashOnlyResp.json()) as { reason?: string };
        assert.equal(hashOnlyJson.reason, 'discovery_or_cotejo_required');

        // 4B. Console stdout alone MUST be rejected
        const consoleOnlyResp = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            evidenceId: 'F31',
            channel: 'ws_ssh',
            consoleTextOnly: true,
          }),
        });
        assert.equal(consoleOnlyResp.status, 400);
        assert.equal(((await consoleOnlyResp.json()) as { reason?: string }).reason, 'console_text_not_authoritative');

        // 4C. Accrediting BEFORE discovering the file via /api/world/vfs-inspect MUST fail with 403
        const undiscoveredResp = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            evidenceId: 'F31',
            channel: 'web',
            cotejoAction: 'vfs_cat_cotejo',
            relativePath: 'Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt',
            observedExcerpt: 'PRUEBA F31 · CABECERA DE ORIGEN',
          }),
        });
        assert.equal(undiscoveredResp.status, 403);
        assert.equal(((await undiscoveredResp.json()) as { reason?: string }).reason, 'discovery_or_cotejo_required');

        // 4D. Inspect F31 via /api/world/vfs-inspect (returns content, NO sha256)
        const inspectF31 = await fetch(`${base}/api/world/vfs-inspect`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            relativePath: 'Al_recibir_el_pie_cedo_el_turno/F31_cabecera_origen.txt',
            channel: 'web',
          }),
        });
        assert.equal(inspectF31.status, 200);
        const inspectF31Json = (await inspectF31.json()) as {
          ok: boolean;
          relativePath: string;
          evidenceId: string;
          content: string;
          sha256?: string;
        };
        assert.equal(inspectF31Json.evidenceId, 'F31');
        assert.equal(inspectF31Json.sha256, undefined, 'vfs-inspect no debe exponer el sha256');

        // 4E. Wrong excerpt MUST be rejected with 400 (cotejo_excerpt_mismatch)
        const badExcerpt = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            evidenceId: 'F31',
            channel: 'web',
            cotejoAction: 'vfs_cat_cotejo',
            relativePath: inspectF31Json.relativePath,
            observedExcerpt: 'texto inventado que no existe en el fichero sellado',
          }),
        });
        assert.equal(badExcerpt.status, 400);
        assert.equal(((await badExcerpt.json()) as { reason?: string }).reason, 'cotejo_excerpt_mismatch');

        // 4F. Real literal excerpt from inspected F31 SUCCEEDS and deduplicates on repeat
        const realExcerpt = inspectF31Json.content.split('\n')[0].trim();
        const goodCotejo = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            evidenceId: 'F31',
            channel: 'web',
            cotejoAction: 'vfs_cat_cotejo',
            relativePath: inspectF31Json.relativePath,
            observedExcerpt: realExcerpt,
          }),
        });
        assert.equal(goodCotejo.status, 200);
        const goodCotejoJson = (await goodCotejo.json()) as {
          ok: boolean;
          duplicate: boolean;
          world: { accreditedEvidenceIds: string[]; accreditedOriginIds: string[] };
        };
        assert.equal(goodCotejoJson.duplicate, false);
        assert.deepEqual(goodCotejoJson.world.accreditedEvidenceIds, ['F31']);

        // Repeating the same proof never duplicates
        const repeatCotejo = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            evidenceId: 'F31',
            channel: 'web',
            cotejoAction: 'cerco_cotejo',
            relativePath: inspectF31Json.relativePath,
            observedExcerpt: realExcerpt,
          }),
        });
        assert.equal(repeatCotejo.status, 200);
        const repeatJson = (await repeatCotejo.json()) as {
          duplicate: boolean;
          world: { accreditedOriginIds: string[] };
        };
        assert.equal(repeatJson.duplicate, true);
        assert.equal(repeatJson.world.accreditedOriginIds.length, 1);

        // 4G. Mimetic echo ECHO_F31 MUST be rejected even after inspecting it
        const inspectEcho = await fetch(`${base}/api/world/vfs-inspect`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            relativePath: 'Al_recibir_el_pie_completo_la_frase/eco_predictivo.txt',
            channel: 'web',
          }),
        });
        assert.equal(inspectEcho.status, 200);
        const echoContent = ((await inspectEcho.json()) as { content: string }).content;
        const echoAcc = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            evidenceId: 'ECHO_F31',
            channel: 'web',
            cotejoAction: 'vfs_cat_cotejo',
            relativePath: 'Al_recibir_el_pie_completo_la_frase/eco_predictivo.txt',
            observedExcerpt: echoContent.split('\n')[0].trim(),
          }),
        });
        assert.equal(echoAcc.status, 400);
        assert.equal(((await echoAcc.json()) as { reason?: string }).reason, 'mimetic_echo_not_independent_proof');

        // 4H. Native SSH handoff is descriptive ONLY (implemented: false) and cannot accredit evidence
        const nativeHandoff = await fetch(`${base}/api/world/native-ssh-handoff`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({ sessionId, vmId: 'psicodelica' }),
        });
        assert.equal(nativeHandoff.status, 200);
        const nativeJson = (await nativeHandoff.json()) as {
          ok: boolean;
          implemented: boolean;
          nativeSshReady: boolean;
          handoffOnly: boolean;
          status: string;
          manifestSha256: string;
          world: { expedienteId: string; accreditedEvidenceIds: string[]; nativeSshImplemented: boolean };
          sshPolicy: { publicSshExposed: boolean; privateNetworkOnly: boolean };
        };
        assert.equal(nativeJson.implemented, false);
        assert.equal(nativeJson.nativeSshReady, false);
        assert.equal(nativeJson.handoffOnly, true);
        assert.equal(nativeJson.status, 'pending_real_native_ssh_test');
        assert.equal(nativeJson.world.expedienteId, initialWorld.expedienteId);
        assert.equal(nativeJson.world.nativeSshImplemented, false);
        assert.equal(nativeJson.sshPolicy.publicSshExposed, false);
        assert.equal(nativeJson.sshPolicy.privateNetworkOnly, true);

        const nativeAcc = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({
            sessionId,
            evidenceId: 'F31',
            channel: 'native_ssh',
            cotejoAction: 'vm_read_cotejo',
            observedExcerpt: realExcerpt,
          }),
        });
        assert.equal(nativeAcc.status, 403);
        assert.equal(((await nativeAcc.json()) as { reason?: string }).reason, 'native_ssh_not_implemented');

        // 4I. Reopening persistence store preserves exact world & accredited proofs
        const storeReopened = new UnifiedWorldStore({ storageDir: path.join(tmpDir, 'unified-worlds'), sealSecret: TEST_SECRET });
        const checkReopen = storeReopened.verifyMemberAccess({ sessionId, worldToken });
        assert.equal(checkReopen.ok, true);
        if (checkReopen.ok) {
          assert.equal(checkReopen.record.expedienteId, initialWorld.expedienteId);
          assert.deepEqual(Object.keys(checkReopen.record.accreditedEvidences), ['F31']);
        }
      } finally {
        await srv.close();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('5. Integración ciclo de vida VM: OpenSSH Ed25519 + recibo verificado antes de PTY, difiere jornada en vivo y cuarentena ante fallo', async () => {
    const tmpDir = makeTempDir('t42-unified-lifecycle-');
    try {
      const slots: CamelotVmSlotConfig[] = [
        {
          slotId: 'psico-life-1',
          vmId: 'psicodelica',
          host: '172.31.42.2',
          port: 22,
          user: 'angelito',
          hostKeySha256: MOCK_HOST_FP,
        },
      ];
      const events: string[] = [];
      let failMode: 'none' | 'materialize' | 'revoke' | 'restore' = 'none';
      const createdSshClients: MockPtySshClient[] = [];

      const driver: CamelotVmLifecycleDriver = {
        driverName: 'test-order-and-quarantine',
        async provisionDisposableVm({ slot, grantId }) {
          events.push('provision');
          return { ok: true, instanceId: `vm-${slot.slotId}-${grantId.slice(0, 6)}` };
        },
        async materializeSubrootOnVm({ manifest }) {
          events.push(`materialize:${manifest.manifestSha256.slice(0, 8)}:rev${manifest.journeyRevision}`);
          if (failMode === 'materialize') {
            return { ok: false, error: 'simulated_materialize_failure' };
          }
          return buildValidReceipt(manifest);
        },
        async installEphemeralKeyOnVm({ publicKeyOpenSsh }) {
          assert.match(publicKeyOpenSsh, /^ssh-ed25519 [A-Za-z0-9+/=]+ t42-grant:/);
          events.push('install-key');
          return { ok: true };
        },
        async revokeCredentialOnVm() {
          events.push('revoke-key');
          if (failMode === 'revoke') {
            return { ok: false, error: 'simulated_revoke_failure' };
          }
          return { ok: true };
        },
        async restoreVmToCleanState() {
          events.push('restore-clean');
          if (failMode === 'restore') {
            return { ok: false, error: 'simulated_restore_failure' };
          }
          return { ok: true };
        },
      };

      const authority = new CamelotVmLifecycleAuthority(slots, driver);
      const controlHandler = createLifecycleControlHttpHandler({ authority, secret: TEST_SECRET });
      const gwHttpServer = http.createServer((req, res) => {
        void controlHandler(req, res).then((handled) => {
          if (!handled) {
            res.writeHead(404);
            res.end();
          }
        });
      });

      let teardownResolve: (() => void) | null = null;
      const gwHandle = attachHardenedCamelotWsGateway(gwHttpServer, {
        wsPath: '/ws/camelot-ssh',
        grantSecret: TEST_SECRET,
        allowedOrigins: [ALLOWED_ORIGIN],
        slots,
        authority,
        maxSessionMs: 60_000,
        createSshClient: () => {
          events.push('pty-connect');
          const client = new MockPtySshClient();
          createdSshClients.push(client);
          return client;
        },
        onSessionTeardown: () => {
          teardownResolve?.();
          teardownResolve = null;
        },
        logEvent: () => undefined,
      });
      const gwSrv = await listenHttp(gwHttpServer);
      const remoteClient = new RemoteLifecycleAuthorityClient(`http://127.0.0.1:${gwSrv.port}`, TEST_SECRET);

      const mainApp = await createT42ExpressApp({
        lifecycleAuthority: remoteClient,
        camelotGrantSecretOverride: TEST_SECRET,
        camelotWsSshEnabledOverride: true,
        privateStateDirOverride: tmpDir,
      });
      const mainSrv = await listenHttp(http.createServer(mainApp));
      const mainBase = `http://127.0.0.1:${mainSrv.port}`;

      try {
        const sessionId = 'life-unified-01';
        const acc = await fetch(`${mainBase}/api/world/accredit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
        assert.equal(acc.status, 201);
        const { worldToken } = (await acc.json()) as { worldToken: string };
        const authHeader = { 'Content-Type': 'application/json', Authorization: `Bearer ${worldToken}` };

        const grantResp = await fetch(`${mainBase}/api/camelot/ssh-grant`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({ sessionId, vmId: 'psicodelica' }),
        });
        assert.equal(grantResp.status, 201);
        const grantData = (await grantResp.json()) as {
          grant: string;
          slotId: string;
          expedienteId: string;
          journeyRevision: number;
          manifestSha256: string;
        };

        const ws = new WebSocket(`ws://127.0.0.1:${gwSrv.port}/ws/camelot-ssh`, {
          headers: { Origin: ALLOWED_ORIGIN },
        });
        const connectedFrame = await new Promise<{
          state?: string;
          expedienteId?: string;
          journeyRevision?: number;
          manifestSha256?: string;
          materializedFiles?: number;
          receiptVerified?: boolean;
        }>((resolve, reject) => {
          ws.on('open', () => {
            ws.send(JSON.stringify({ type: 'connect', grant: grantData.grant, cols: 80, rows: 24 }));
          });
          ws.on('message', (raw) => {
            const msg = JSON.parse(raw.toString('utf8')) as {
              type?: string;
              state?: string;
              expedienteId?: string;
              journeyRevision?: number;
              manifestSha256?: string;
              materializedFiles?: number;
              receiptVerified?: boolean;
              message?: string;
            };
            if (msg.type === 'status' && msg.state === 'connected') resolve(msg);
            if (msg.type === 'status' && msg.state === 'error') reject(new Error(msg.message));
          });
          ws.on('error', reject);
        });

        assert.equal(connectedFrame.expedienteId, grantData.expedienteId);
        assert.equal(connectedFrame.journeyRevision, 1);
        assert.equal(connectedFrame.manifestSha256, grantData.manifestSha256);
        assert.equal(connectedFrame.receiptVerified, true);
        assert.ok((connectedFrame.materializedFiles ?? 0) >= 8);

        // Verify ssh2 received OpenSSH format private key (NOT PKCS#8)
        const usedSshClient = createdSshClients[createdSshClients.length - 1];
        assert.ok(usedSshClient?.lastConnectConfig?.privateKey);
        const usedPrivateKey = String(usedSshClient.lastConnectConfig.privateKey);
        assert.ok(usedPrivateKey.startsWith('-----BEGIN OPENSSH PRIVATE KEY-----'));

        // Verify strict ordering before PTY
        assert.equal(events[0], 'provision');
        assert.ok(events[1].startsWith(`materialize:${grantData.manifestSha256.slice(0, 8)}:rev1`));
        assert.equal(events[2], 'install-key');
        assert.equal(events[3], 'pty-connect');

        // Advance journey WHILE VM is running -> MUST defer and NOT mutate active manifest!
        const advResp = await fetch(`${mainBase}/api/world/advance-journey`, {
          method: 'POST',
          headers: authHeader,
          body: JSON.stringify({ sessionId }),
        });
        assert.equal(advResp.status, 200);
        const advData = (await advResp.json()) as {
          deferredUntilVmRestart: boolean;
          world: { journeyRevision: number; pendingJourneyRevision: number | null };
          activeManifestSha256: string;
          queuedManifestSha256: string | null;
        };
        assert.equal(advData.deferredUntilVmRestart, true);
        assert.equal(advData.world.journeyRevision, 1);
        assert.equal(advData.world.pendingJourneyRevision, 2);
        assert.equal(advData.activeManifestSha256, grantData.manifestSha256);
        assert.ok(advData.queuedManifestSha256 && advData.queuedManifestSha256 !== grantData.manifestSha256);

        // Close WS -> triggers revoke-key + restore-clean -> slot returns to available
        const teardownDone = new Promise<void>((resolve) => {
          teardownResolve = resolve;
        });
        ws.close(1000, 'done');
        await teardownDone;

        assert.ok(events.includes('revoke-key'));
        assert.ok(events.includes('restore-clean'));
        assert.ok(events.indexOf('revoke-key') < events.indexOf('restore-clean'));

        // Querying /api/world/state (with member worldToken) promotes journeyRevision=2 cleanly
        const stateAfterResp = await fetch(`${mainBase}/api/world/state?sessionId=${encodeURIComponent(sessionId)}`, {
          headers: { Authorization: `Bearer ${worldToken}` },
        });
        assert.equal(stateAfterResp.status, 200);
        const stateAfter = (await stateAfterResp.json()) as {
          world: {
            journeyRevision: number;
            pendingJourneyRevision: number | null;
            vmRunning: boolean;
            manifestSummary: { manifestSha256: string; evidenceIds: string[] };
          };
        };
        assert.equal(stateAfter.world.vmRunning, false);
        assert.equal(stateAfter.world.journeyRevision, 2);
        assert.equal(stateAfter.world.pendingJourneyRevision, null);
        assert.equal(stateAfter.world.manifestSummary.manifestSha256, advData.queuedManifestSha256);
        assert.ok(stateAfter.world.manifestSummary.evidenceIds.includes('C_J2_HDR'));

        // Fail materialize-subroot -> quarantine
        failMode = 'materialize';
        const failMatManifest = buildSealedSubrootManifest({
          sessionId: 'fail-mat-01',
          journeyRevision: 1,
          sealSecret: TEST_SECRET,
        });
        const failMatAuthority = new CamelotVmLifecycleAuthority(slots, driver);
        const rMat = await failMatAuthority.reserveSlot({
          vmId: 'psicodelica',
          sessionId: 'fail-mat-01',
          leaseTtlMs: 30_000,
          manifest: failMatManifest,
        });
        assert.equal(rMat.ok, true);
        if (rMat.ok) {
          const actMat = await failMatAuthority.activateSessionOnSlot({
            slotId: rMat.slot.slotId,
            vmId: 'psicodelica',
            sessionId: 'fail-mat-01',
            grantId: 'g-mat-fail',
            expectedManifestSha256: failMatManifest.manifestSha256,
            maxSessionMs: 60_000,
          });
          assert.equal(actMat.ok, false);
          const snap = await failMatAuthority.getSnapshot();
          assert.equal(snap.slots[0].state, 'quarantined');
        }

        // Fail revoke-key -> quarantine
        failMode = 'revoke';
        const failRevManifest = buildSealedSubrootManifest({
          sessionId: 'fail-rev-01',
          journeyRevision: 1,
          sealSecret: TEST_SECRET,
        });
        const failRevAuthority = new CamelotVmLifecycleAuthority(slots, driver);
        const rRev = await failRevAuthority.reserveSlot({
          vmId: 'psicodelica',
          sessionId: 'fail-rev-01',
          leaseTtlMs: 30_000,
          manifest: failRevManifest,
        });
        assert.equal(rRev.ok, true);
        if (rRev.ok) {
          const actRev = await failRevAuthority.activateSessionOnSlot({
            slotId: rRev.slot.slotId,
            vmId: 'psicodelica',
            sessionId: 'fail-rev-01',
            grantId: 'g-rev-fail',
            expectedManifestSha256: failRevManifest.manifestSha256,
            maxSessionMs: 60_000,
          });
          assert.equal(actRev.ok, true);
          const relRev = await failRevAuthority.releaseReservation({
            slotId: rRev.slot.slotId,
            sessionId: 'fail-rev-01',
            reason: 'test_revoke_fail',
          });
          assert.equal(relRev.ok, false);
          assert.equal(relRev.state, 'quarantined');
        }

        // Fail restore-clean -> quarantine
        failMode = 'restore';
        const failRestManifest = buildSealedSubrootManifest({
          sessionId: 'fail-rest-01',
          journeyRevision: 1,
          sealSecret: TEST_SECRET,
        });
        const failRestAuthority = new CamelotVmLifecycleAuthority(slots, driver);
        const rRest = await failRestAuthority.reserveSlot({
          vmId: 'psicodelica',
          sessionId: 'fail-rest-01',
          leaseTtlMs: 30_000,
          manifest: failRestManifest,
        });
        assert.equal(rRest.ok, true);
        if (rRest.ok) {
          const actRest = await failRestAuthority.activateSessionOnSlot({
            slotId: rRest.slot.slotId,
            vmId: 'psicodelica',
            sessionId: 'fail-rest-01',
            grantId: 'g-rest-fail',
            expectedManifestSha256: failRestManifest.manifestSha256,
            maxSessionMs: 60_000,
          });
          assert.equal(actRest.ok, true);
          const relRest = await failRestAuthority.releaseReservation({
            slotId: rRest.slot.slotId,
            sessionId: 'fail-rest-01',
            reason: 'test_restore_fail',
          });
          assert.equal(relRest.ok, false);
          assert.equal(relRest.state, 'quarantined');
        }
      } finally {
        await mainSrv.close();
        gwHandle.close();
        await gwSrv.close();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('6. Modo exportable offline JSON/HTML permanece independiente del servidor y de las VMs', () => {
    const offlineState = createPhase2Session({
      roomCode: 'OFFLINE-01',
      assignedBranch: 'sys',
      journeyNumber: 1,
    });
    const jsonText = exportPhase2SaveJson(offlineState);
    assert.ok(jsonText.includes('OFFLINE-01'));

    const freshFallback = createPhase2Session({ roomCode: 'TMP', assignedBranch: 'sys' });
    const imported = importPhase2SaveJson(jsonText, freshFallback);
    assert.equal(imported.ok, true);
    assert.equal(imported.state.roomCode, 'OFFLINE-01');

    const html = generatePortableOfflineHtml(offlineState);
    assert.ok(html.startsWith('<!DOCTYPE html>'));
    assert.ok(html.includes('Cliente Portátil Offline'));
    assert.ok(!html.includes('CAMELOT_SSH_GRANT_SECRET'));
  });
});
