/**
 * unified-world-vm.test.ts — Pruebas de aceptación para la unificación de partida,
 * mundo persistente (t42-subroot-v1) y ciclo de vida de VM en LSDLaberinto 2.9.2.
 *
 * Criterios cubiertos:
 *   1. Contrato versionado t42-subroot-v1: integridad SHA-256, sello HMAC y rechazo
 *      duro de código ejecutable, shebangs, rutas arbitrarias o manipulación.
 *   2. Misma partida en Web, WebSocket SSH y SSH nativo: mismo expediente, revisión,
 *      manifiesto y evidencias; cambiar de canal no recrea el mundo.
 *   3. Dos partidas distintas: mundos, manifiestos, slots y credenciales efímeras separados.
 *   4. Salir y volver no reinicia ni duplica pruebas; rechazo de pruebas por texto
 *      impreso en consola y de ecos miméticos del mismo origen.
 *   5. Integración completa servidor ↔ pasarela WS ↔ autoridad única de ciclo de vida:
 *      orden estricto provision → materialize-subroot (antes de PTY) → install-key → PTY
 *      → close → revoke-key → restore-clean → available; nunca mutar disco de VM en
 *      ejecución (diferir nueva jornada); cuarentena fail-closed si falla materializar,
 *      revocar o restaurar.
 *   6. El modo exportable offline JSON/HTML sigue funcionando de forma independiente.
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
  createLifecycleControlHttpHandler,
  type CamelotVmLifecycleDriver,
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

describe('LSDLaberinto 2.9.2 · Unificación de partida, mundo y VM (t42-subroot-v1)', () => {
  test('1. Contrato t42-subroot-v1: sella texto ficticio y rechaza código ejecutable, shebangs, traversal y hashes alterados', () => {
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

    // Must contain visible and hidden evidence files, plus mimetic echo flagged explicitly
    assert.ok(manifest.files.some((f) => f.evidenceId === 'G41' && f.visible && !f.isMimeticEcho));
    assert.ok(manifest.files.some((f) => f.evidenceId === 'F31' && !f.isMimeticEcho && f.originId === 'orig_f31_cabecera'));
    assert.ok(manifest.files.some((f) => f.evidenceId === 'ECHO_F31' && f.isMimeticEcho && f.originId === 'orig_f31_cabecera'));
    assert.ok(manifest.files.some((f) => !f.visible && f.relativePath === '.alpine_admin/manual_contencion.txt'));

    // Reject path traversal
    const traversalTamper: SubrootManifestV1 = structuredClone(manifest);
    traversalTamper.files[0].relativePath = '../../etc/passwd';
    assert.equal(validateSubrootManifestV1(traversalTamper).ok, false);

    // Reject executable extension
    const execExtTamper: SubrootManifestV1 = structuredClone(manifest);
    execExtTamper.files[0].relativePath = 'scripts/backdoor.sh';
    assert.equal(validateSubrootManifestV1(execExtTamper).ok, false);

    // Reject shebang content
    const shebangTamper: SubrootManifestV1 = structuredClone(manifest);
    shebangTamper.files[0].content = '#!/bin/sh\nid\n';
    assert.equal(validateSubrootManifestV1(shebangTamper).ok, false);

    // Reject tampered content without matching SHA-256
    const hashTamper: SubrootManifestV1 = structuredClone(manifest);
    hashTamper.files[0].content = `${hashTamper.files[0].content}\nalterado`;
    assert.equal(validateSubrootManifestV1(hashTamper).ok, false);
  });

  test('2. Misma partida en Web, WebSocket SSH y SSH nativo: mismo expediente, revisión y evidencias sin recrear el mundo', async () => {
    const tmpDir = makeTempDir('t42-unified-same-');
    try {
      const slots: CamelotVmSlotConfig[] = [
        {
          slotId: 'psico-unified-1',
          vmId: 'psicodelica',
          host: '172.31.42.2',
          port: 22,
          user: 'angelito',
          hostKeySha256: MOCK_HOST_FP,
        },
      ];
      const materializedManifests: SubrootManifestV1[] = [];
      const driver: CamelotVmLifecycleDriver = {
        driverName: 'test-unified-driver',
        async provisionDisposableVm({ slot, grantId }) {
          return { ok: true, instanceId: `inst-${slot.slotId}-${grantId.slice(0, 6)}` };
        },
        async materializeSubrootOnVm({ manifest }) {
          materializedManifests.push(manifest);
          return { ok: true, materializedFiles: manifest.files.length, manifestSha256: manifest.manifestSha256 };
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
      const authority = new CamelotVmLifecycleAuthority(slots, driver);

      const app = await createT42ExpressApp({
        lifecycleAuthority: authority,
        camelotGrantSecretOverride: TEST_SECRET,
        camelotWsSshEnabledOverride: true,
        privateStateDirOverride: tmpDir,
      });
      const srv = await listenHttp(http.createServer(app));
      const base = `http://127.0.0.1:${srv.port}`;

      try {
        const sessionId = 'partida-unificada-01';

        // 1) Puck/triad forges world via /api/reinvent-scene-v3 (guion_local)
        const forgeResp = await fetch(`${base}/api/reinvent-scene-v3`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            trainingProfile: 'forense',
            engine: 'guion_local',
            generateImage: false,
          }),
        });
        assert.equal(forgeResp.status, 200);
        const forgeJson = (await forgeResp.json()) as {
          ok: boolean;
          worldState: { expedienteId: string; journeyRevision: number; manifestSummary: { manifestSha256: string } };
          manifestSha256: string;
        };
        assert.equal(forgeJson.ok, true);
        assert.ok(forgeJson.worldState?.expedienteId);

        // 2) Web interface queries /api/world/state -> exact same expediente & manifest
        const webResp = await fetch(`${base}/api/world/state?sessionId=${encodeURIComponent(sessionId)}`);
        assert.equal(webResp.status, 200);
        const webJson = (await webResp.json()) as {
          ok: boolean;
          world: { expedienteId: string; journeyRevision: number; activeAccessMode: string; accreditedEvidenceIds: string[] };
          manifest: SubrootManifestV1;
        };
        assert.equal(webJson.world.expedienteId, forgeJson.worldState.expedienteId);
        assert.equal(webJson.manifest.manifestSha256, forgeJson.manifestSha256);

        // 3) Accredit real proof G41 via SHA-256 (Web channel)
        const g41File = webJson.manifest.files.find((f) => f.evidenceId === 'G41');
        assert.ok(g41File);
        const accResp = await fetch(`${base}/api/world/accredit-evidence`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            evidenceId: 'G41',
            fileSha256: g41File.sha256,
            channel: 'web',
          }),
        });
        assert.equal(accResp.status, 200);

        // 4) Switch to WebSocket SSH -> gets identical expediente, manifestSha256 and accredited G41
        const grantResp = await fetch(`${base}/api/camelot/ssh-grant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            vmId: 'psicodelica',
            accessMode: 'ws_ssh',
          }),
        });
        assert.equal(grantResp.status, 201);
        const grantJson = (await grantResp.json()) as {
          ok: boolean;
          slotId: string;
          expedienteId: string;
          journeyRevision: number;
          manifestSha256: string;
          world: { accreditedEvidenceIds: string[]; activeAccessMode: string };
        };
        assert.equal(grantJson.expedienteId, webJson.world.expedienteId);
        assert.equal(grantJson.manifestSha256, webJson.manifest.manifestSha256);
        assert.deepEqual(grantJson.world.accreditedEvidenceIds, ['G41']);
        assert.equal(grantJson.world.activeAccessMode, 'ws_ssh');

        // Release WS SSH reservation cleanly
        await fetch(`${base}/api/camelot/ssh-release`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, slotId: grantJson.slotId }),
        });

        // 5) Switch to Native SSH -> exact same expediente, manifestSha256 and proofs, no public SSH
        const nativeResp = await fetch(`${base}/api/world/native-ssh-handoff`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, vmId: 'psicodelica' }),
        });
        assert.equal(nativeResp.status, 200);
        const nativeJson = (await nativeResp.json()) as {
          ok: boolean;
          accessMode: string;
          manifestSha256: string;
          world: { expedienteId: string; journeyRevision: number; accreditedEvidenceIds: string[] };
          sshPolicy: { publicSshExposed: boolean; privateNetworkOnly: boolean; auth: string };
        };
        assert.equal(nativeJson.accessMode, 'native_ssh');
        assert.equal(nativeJson.world.expedienteId, webJson.world.expedienteId);
        assert.equal(nativeJson.manifestSha256, webJson.manifest.manifestSha256);
        assert.deepEqual(nativeJson.world.accreditedEvidenceIds, ['G41']);
        assert.equal(nativeJson.sshPolicy.publicSshExposed, false);
        assert.equal(nativeJson.sshPolicy.privateNetworkOnly, true);
        assert.equal(nativeJson.sshPolicy.auth, 'ephemeral_ed25519_openssh');
      } finally {
        await srv.close();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('3. Dos partidas distintas poseen mundos, manifiestos, slots y credenciales efímeras completamente separados', async () => {
    const tmpDir = makeTempDir('t42-unified-two-');
    try {
      const slots: CamelotVmSlotConfig[] = [
        {
          slotId: 'psico-a',
          vmId: 'psicodelica',
          host: '172.31.42.2',
          port: 22,
          user: 'angelito',
          hostKeySha256: MOCK_HOST_FP,
        },
        {
          slotId: 'psico-b',
          vmId: 'psicodelica',
          host: '172.31.42.3',
          port: 22,
          user: 'angelito',
          hostKeySha256: MOCK_HOST_FP,
        },
      ];
      const installedKeysBySlot = new Map<string, string>();
      const driver: CamelotVmLifecycleDriver = {
        driverName: 'test-two-sessions',
        async provisionDisposableVm({ slot, grantId }) {
          return { ok: true, instanceId: `inst-${slot.slotId}-${grantId.slice(0, 6)}` };
        },
        async materializeSubrootOnVm({ manifest }) {
          return { ok: true, materializedFiles: manifest.files.length, manifestSha256: manifest.manifestSha256 };
        },
        async installEphemeralKeyOnVm({ slot, publicKeyOpenSsh }) {
          installedKeysBySlot.set(slot.slotId, publicKeyOpenSsh);
          return { ok: true };
        },
        async revokeCredentialOnVm() {
          return { ok: true };
        },
        async restoreVmToCleanState() {
          return { ok: true };
        },
      };
      const authority = new CamelotVmLifecycleAuthority(slots, driver);

      const app = await createT42ExpressApp({
        lifecycleAuthority: authority,
        camelotGrantSecretOverride: TEST_SECRET,
        camelotWsSshEnabledOverride: true,
        privateStateDirOverride: tmpDir,
      });
      const srv = await listenHttp(http.createServer(app));
      const base = `http://127.0.0.1:${srv.port}`;

      try {
        const g1Resp = await fetch(`${base}/api/camelot/ssh-grant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'equipo-alfa-01', vmId: 'psicodelica', profileId: 'forense' }),
        });
        const g2Resp = await fetch(`${base}/api/camelot/ssh-grant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId: 'equipo-beta-02', vmId: 'psicodelica', profileId: 'arquitecto' }),
        });
        assert.equal(g1Resp.status, 201);
        assert.equal(g2Resp.status, 201);
        const g1 = (await g1Resp.json()) as {
          slotId: string;
          expedienteId: string;
          manifestSha256: string;
          grant: string;
        };
        const g2 = (await g2Resp.json()) as {
          slotId: string;
          expedienteId: string;
          manifestSha256: string;
          grant: string;
        };

        assert.notEqual(g1.slotId, g2.slotId);
        assert.notEqual(g1.expedienteId, g2.expedienteId);
        assert.notEqual(g1.manifestSha256, g2.manifestSha256);

        // Activate both sessions and confirm distinct ephemeral Ed25519 keys
        const a1 = await authority.activateSessionOnSlot({
          slotId: g1.slotId,
          vmId: 'psicodelica',
          sessionId: 'equipo-alfa-01',
          grantId: 'grant-a',
          expectedManifestSha256: g1.manifestSha256,
          maxSessionMs: 60_000,
        });
        const a2 = await authority.activateSessionOnSlot({
          slotId: g2.slotId,
          vmId: 'psicodelica',
          sessionId: 'equipo-beta-02',
          grantId: 'grant-b',
          expectedManifestSha256: g2.manifestSha256,
          maxSessionMs: 60_000,
        });
        assert.equal(a1.ok, true);
        assert.equal(a2.ok, true);
        assert.notEqual(installedKeysBySlot.get(g1.slotId), installedKeysBySlot.get(g2.slotId));

        await authority.releaseReservation({ slotId: g1.slotId, sessionId: 'equipo-alfa-01', reason: 'test_done' });
        await authority.releaseReservation({ slotId: g2.slotId, sessionId: 'equipo-beta-02', reason: 'test_done' });
      } finally {
        await srv.close();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('4. Salir y volver no reinicia ni duplica pruebas; rechaza texto de consola y ecos miméticos del mismo origen', () => {
    const tmpDir = makeTempDir('t42-unified-reentry-');
    try {
      const store1 = new UnifiedWorldStore({ storageDir: tmpDir, sealSecret: TEST_SECRET });
      const created = store1.getOrCreateWorld({ sessionId: 'reentry-game-01', branch: 'explorador' });

      // Console stdout text alone MUST be rejected
      const consoleOnlyRes = store1.accreditEvidence({
        sessionId: 'reentry-game-01',
        evidenceId: 'G41',
        fileSha256: '',
        channel: 'ws_ssh',
        consoleTextOnly: true,
      });
      assert.equal(consoleOnlyRes.ok, false);
      if (!consoleOnlyRes.ok) {
        assert.equal(consoleOnlyRes.reason, 'console_text_not_authoritative');
      }

      // Mimetic echo ECHO_F31 MUST be rejected even with its real SHA-256
      const echoFile = created.manifest.files.find((f) => f.evidenceId === 'ECHO_F31');
      assert.ok(echoFile);
      const echoRes = store1.accreditEvidence({
        sessionId: 'reentry-game-01',
        evidenceId: 'ECHO_F31',
        fileSha256: echoFile.sha256,
        channel: 'ws_ssh',
      });
      assert.equal(echoRes.ok, false);
      if (!echoRes.ok) {
        assert.equal(echoRes.reason, 'mimetic_echo_not_independent_proof');
      }

      // Valid F31 proof accredited once
      const f31File = created.manifest.files.find((f) => f.evidenceId === 'F31');
      assert.ok(f31File);
      const firstAcc = store1.accreditEvidence({
        sessionId: 'reentry-game-01',
        evidenceId: 'F31',
        fileSha256: f31File.sha256,
        channel: 'web',
      });
      assert.equal(firstAcc.ok, true);
      if (firstAcc.ok) {
        assert.equal(firstAcc.duplicate, false);
        assert.equal(firstAcc.record.accreditedOriginIds.length, 1);
      }

      // Re-entering (brand new store instance reading persisted state) preserves everything & never duplicates
      const store2 = new UnifiedWorldStore({ storageDir: tmpDir, sealSecret: TEST_SECRET });
      const reopened = store2.getOrCreateWorld({ sessionId: 'reentry-game-01', branch: 'explorador' });
      assert.equal(reopened.expedienteId, created.expedienteId);
      assert.equal(reopened.manifest.manifestSha256, created.manifest.manifestSha256);
      assert.deepEqual(Object.keys(reopened.accreditedEvidences), ['F31']);

      const repeatAcc = store2.accreditEvidence({
        sessionId: 'reentry-game-01',
        evidenceId: 'F31',
        fileSha256: f31File.sha256,
        channel: 'native_ssh',
      });
      assert.equal(repeatAcc.ok, true);
      if (repeatAcc.ok) {
        assert.equal(repeatAcc.duplicate, true);
        assert.equal(repeatAcc.record.accreditedOriginIds.length, 1);
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('5. Integración ciclo de vida VM: materializa /subroot antes de PTY, difiere nueva jornada mientras VM corre y cuarentena ante fallo', async () => {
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
          return { ok: true, materializedFiles: manifest.files.length, manifestSha256: manifest.manifestSha256 };
        },
        async installEphemeralKeyOnVm() {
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

      // Start dedicated WS gateway server + internal loopback HMAC lifecycle control server
      const controlHandler = createLifecycleControlHttpHandler({
        authority,
        secret: TEST_SECRET,
      });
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
          return new MockPtySshClient();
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
        // 5A. Happy path: grant -> WS connect -> materialize BEFORE install-key & PTY -> advance journey while running (deferred!) -> close -> restore -> promoted!
        const sessionId = 'life-unified-01';
        const grantResp = await fetch(`${mainBase}/api/camelot/ssh-grant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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

        // Verify strict ordering before PTY
        assert.equal(events[0], 'provision');
        assert.ok(events[1].startsWith(`materialize:${grantData.manifestSha256.slice(0, 8)}:rev1`));
        assert.equal(events[2], 'install-key');
        assert.equal(events[3], 'pty-connect');

        // Advance journey WHILE VM is running -> MUST defer and NOT mutate active manifest!
        const advResp = await fetch(`${mainBase}/api/world/advance-journey`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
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

        // Querying /api/world/state detects idle/restored slot and promotes journeyRevision=2 cleanly
        const stateAfterResp = await fetch(`${mainBase}/api/world/state?sessionId=${encodeURIComponent(sessionId)}`);
        const stateAfter = (await stateAfterResp.json()) as {
          world: { journeyRevision: number; pendingJourneyRevision: number | null; vmRunning: boolean };
          manifest: SubrootManifestV1;
        };
        assert.equal(stateAfter.world.vmRunning, false);
        assert.equal(stateAfter.world.journeyRevision, 2);
        assert.equal(stateAfter.world.pendingJourneyRevision, null);
        assert.equal(stateAfter.manifest.manifestSha256, advData.queuedManifestSha256);
        assert.ok(
          stateAfter.manifest.files.some(
            (f) => f.evidenceId === 'C_J2_HDR' && f.relativePath.endsWith('02_cabeceras_escritura_jornada2.txt'),
          ),
        );

        // 5B. Fail materialize-subroot -> slot MUST be quarantined and block subsequent reservations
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
          if (!actMat.ok) {
            assert.equal(actMat.reason, 'vm_materialize_failed');
          }
          const snap = await failMatAuthority.getSnapshot();
          assert.equal(snap.slots[0].state, 'quarantined');
          const nextTry = await failMatAuthority.reserveSlot({
            vmId: 'psicodelica',
            sessionId: 'next-after-mat-fail',
            leaseTtlMs: 30_000,
          });
          assert.equal(nextTry.ok, false);
        }

        // 5C. Fail revoke-key -> slot MUST be quarantined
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

        // 5D. Fail restore-clean -> slot MUST be quarantined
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
