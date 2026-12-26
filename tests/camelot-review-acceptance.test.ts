/**
 * camelot-review-acceptance.test.ts — Suite de pruebas de aceptación para la
 * revisión WebSocket SSH y endurecimiento de Camelot (26/12/2026).
 *
 * Cubre los criterios de aceptación del informe:
 *   1. Cuatro pruebas de regresión del parche narrativo final-only (T42-2.9.2-final-only.patch)
 *      y preservación de roles (Puck crea y guía, Miniyo.v2 controla, Mariane coteja).
 *   2. Apertura PTY no privilegiada en Psicodélica vía WebSocket con origen HTTPS exacto y grant
 *      de un solo uso; rechazo de sesiones no autorizadas, origen inválido, replay, destinos
 *      arbitrarios del navegador, huella SSH incorrecta y cuentas administrativas.
 *   3. Aislamiento entre dos partidas (sin compartir slot, credenciales ni evidencias), revocación
 *      de credenciales efímeras y liberación/teardown al cierre; sin fugas de secretos en logs.
 *   4. Persistencia de borrador ficticio del Despacho en T42_PRIVATE_STATE_DIR entre actualizaciones
 *      y rechazo 404 para navegador anónimo en /expedientes/* y /public/expedientes/*.
 */

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import express from 'express';
import type { ConnectConfig } from 'ssh2';
import WebSocket from 'ws';

import {
  TRIAD_ROLE_CONTRACT,
  extractFinalAnswerOnly,
  parseFinalOnlyCompletionBody,
  resolveStructuredOrLocalFallback,
} from '../src/server/narrativeFinalOnly.ts';
import {
  CamelotVmSlotCoordinator,
  computeOpenSshSha256Fingerprint,
  isAllowedUnprivilegedPlayerUser,
  signCamelotSshGrant,
  type CamelotVmSlotConfig,
} from '../src/server/camelotSshGrants.ts';
import {
  attachHardenedCamelotWsGateway,
  isExactAllowedOrigin,
  type GatewaySshChannelLike,
  type GatewaySshClientLike,
} from '../src/server/camelotWsGateway.ts';
import { DespachoPrivateStore } from '../src/server/despachoPrivateStore.ts';

const TEST_GRANT_SECRET = 'camelot-review-test-hmac-secret-0123456789abcdef';
const ALLOWED_ORIGIN = 'https://camelot.t42.pro';
const MOCK_PSICO_HOST_KEY = Buffer.from('ssh-ed25519-mock-host-key-psicodelica-v1', 'utf8');
const MOCK_PSICO_FP = computeOpenSshSha256Fingerprint(MOCK_PSICO_HOST_KEY);
const WRONG_HOST_KEY = Buffer.from('ssh-ed25519-rogue-mitm-host-key-invalid', 'utf8');

class MockSshChannel extends EventEmitter implements GatewaySshChannelLike {
  public readonly writtenChunks: string[] = [];
  public closed = false;
  public stderr = new EventEmitter();

  public write(data: string | Buffer): boolean {
    const text = typeof data === 'string' ? data : data.toString('utf8');
    this.writtenChunks.push(text);
    // Echo simulated unprivileged Alpine PTY output
    setImmediate(() => {
      if (!this.closed) {
        this.emit('data', Buffer.from(`angelito@psicodelica:~$ ${text}`, 'utf8'));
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

class MockSshClient extends EventEmitter implements GatewaySshClientLike {
  public lastConnectConfig: ConnectConfig | null = null;
  public channel: MockSshChannel | null = null;
  private readonly hostKeyToPresent: Buffer;

  constructor(hostKeyToPresent: Buffer) {
    super();
    this.hostKeyToPresent = hostKeyToPresent;
  }

  public connect(config: ConnectConfig): void {
    this.lastConnectConfig = config;
    setImmediate(() => {
      const verifier = config.hostVerifier as ((key: Buffer) => boolean) | undefined;
      if (!verifier || !verifier(this.hostKeyToPresent)) {
        this.emit('error', new Error('Host key verification failed'));
        return;
      }
      this.emit('ready');
    });
  }

  public shell(
    _window: { term: string; cols: number; rows: number },
    cb: (err: Error | undefined, stream: GatewaySshChannelLike) => void,
  ): void {
    this.channel = new MockSshChannel();
    cb(undefined, this.channel);
    setImmediate(() => {
      this.channel?.emit('data', Buffer.from('Alpine 3.25.1 · angelito (sin privilegios)\r\n', 'utf8'));
    });
  }

  public end(): void {
    this.channel?.close();
    this.emit('end');
  }
}

function extractSimpleJson(raw: string): Record<string, unknown> | null {
  try {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function startTestGateway(options?: {
  slots?: CamelotVmSlotConfig[];
  presentedHostKey?: Buffer;
  onTeardown?: (info: { sessionId: string; slotId: string; reason: string }) => void;
  onRevoke?: (grantId: string) => void;
  logs?: Array<Record<string, unknown>>;
}) {
  const server = http.createServer((_req, res) => {
    res.writeHead(404);
    res.end();
  });

  const defaultSlots: CamelotVmSlotConfig[] = options?.slots ?? [
    {
      slotId: 'psicodelica-01',
      vmId: 'psicodelica',
      host: '198.51.100.10', // RFC 5737 TEST-NET-2 placeholder only
      port: 22,
      user: 'angelito',
      hostKeySha256: MOCK_PSICO_FP,
      instanceLabel: 'psicodelica-disposable-test',
    },
  ];

  const createdClients: MockSshClient[] = [];
  const gateway = attachHardenedCamelotWsGateway(server, {
    wsPath: '/ws/camelot-ssh',
    grantSecret: TEST_GRANT_SECRET,
    allowedOrigins: [ALLOWED_ORIGIN],
    slots: defaultSlots,
    maxPendingConnections: 4,
    maxActiveSessions: 4,
    authTimeoutMs: 5_000,
    idleTimeoutMs: 30_000,
    maxSessionMs: 60_000,
    acquireCredential: async (claims) => ({
      privateKey: Buffer.from(`-----BEGIN EPHEMERAL KEY ${claims.grantId}-----`, 'utf8'),
      revoke: () => {
        options?.onRevoke?.(claims.grantId);
      },
    }),
    onSessionTeardown: ({ claims, slot, reason }) => {
      options?.onTeardown?.({ sessionId: claims.sessionId, slotId: slot.slotId, reason });
    },
    createSshClient: () => {
      const client = new MockSshClient(options?.presentedHostKey ?? MOCK_PSICO_HOST_KEY);
      createdClients.push(client);
      return client;
    },
    logEvent: (entry) => {
      options?.logs?.push(entry);
    },
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/camelot-ssh`;

  return {
    wsUrl,
    gateway,
    createdClients,
    close: async () => {
      await gateway.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

function waitForJsonMessage(
  ws: WebSocket,
  predicate: (msg: Record<string, unknown>) => boolean,
  timeoutMs = 3_000,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMsg);
      reject(new Error('Timed out waiting for expected WebSocket JSON message'));
    }, timeoutMs);
    const onMsg = (raw: WebSocket.RawData) => {
      try {
        const parsed = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
        if (predicate(parsed)) {
          clearTimeout(timer);
          ws.off('message', onMsg);
          resolve(parsed);
        }
      } catch {
        // ignore non-json
      }
    };
    ws.on('message', onMsg);
  });
}

// ============================================================================
// 1. MOTOR NARRATIVO: 4 PRUEBAS DE REGRESIÓN DEL PARCHE T42-2.9.2-final-only
// ============================================================================
describe('1. Parche narrativo final-only (T42-2.9.2-final-only.patch)', () => {
  test('1.1 Acepta únicamente respuesta final válida y preserva atribución Puck / Miniyo.v2 / Mariane', () => {
    assert.equal(TRIAD_ROLE_CONTRACT.puck.character, 'Puck');
    assert.equal(TRIAD_ROLE_CONTRACT.puck.responsibility, 'crea y guía');
    assert.equal(TRIAD_ROLE_CONTRACT.miniyo.character, 'Miniyo.v2');
    assert.equal(TRIAD_ROLE_CONTRACT.miniyo.responsibility, 'controla');
    assert.equal(TRIAD_ROLE_CONTRACT.mariane.character, 'Mariane');
    assert.equal(TRIAD_ROLE_CONTRACT.mariane.responsibility, 'coteja');

    const body = JSON.stringify({
      choices: [
        {
          finish_reason: 'stop',
          message: {
            reasoning_content: 'Razonamiento interno que jamas debe llegar al jugador.',
            content: '<think>borrador interno</think>\n{"titulo":"El reloj de las 07:36","pista":"Comprueba el sello R17"}',
          },
        },
      ],
    });

    const parsed = parseFinalOnlyCompletionBody(body, 100, (t) => Math.ceil(t.length / 4));
    assert.equal(parsed.parsedOk, true);
    assert.equal(parsed.hadDirectContent, true);
    assert.equal(parsed.hadReasoningOnly, false);
    assert.equal(parsed.rawText.includes('Razonamiento interno'), false);
    assert.equal(parsed.rawText.includes('borrador interno'), false);

    const resolved = resolveStructuredOrLocalFallback({
      llmOk: true,
      rawText: parsed.rawText,
      extractJson: extractSimpleJson,
      validate: (obj) => (typeof obj.titulo === 'string' ? { titulo: obj.titulo } : null),
      localFallback: () => ({ titulo: 'Guion local de respaldo' }),
      engineLabel: 'Mariane (Gemma 3 12B)',
    });

    assert.equal(resolved.usedLocalFallback, false);
    assert.equal(resolved.value.titulo, 'El reloj de las 07:36');
  });

  test('1.2 Rechaza reasoning_content sin respuesta final (y canales Harmony analysis / <think> sin cierre) activando Guion local', () => {
    const reasoningOnlyBody = JSON.stringify({
      choices: [
        {
          finish_reason: 'length',
          message: {
            content: '',
            reasoning_content: 'Estoy pensando el relato paso a paso pero no termine la respuesta final...',
          },
        },
      ],
    });

    const parsed = parseFinalOnlyCompletionBody(reasoningOnlyBody, 80, (t) => Math.ceil(t.length / 4));
    assert.equal(parsed.hadDirectContent, false);
    assert.equal(parsed.hadReasoningOnly, true);
    assert.equal(parsed.rawText, '');
    assert.equal(parsed.rejectReason, 'reasoning_without_final_content');

    // Harmony analysis-only & unclosed <think> must also yield empty string
    assert.equal(
      extractFinalAnswerOnly('<|channel|>analysis<|message|>Solo analisis sin canal final'),
      '',
    );
    assert.equal(extractFinalAnswerOnly('<think>Razonamiento truncado por limite de tokens'), '');

    const resolved = resolveStructuredOrLocalFallback({
      llmOk: false,
      rawText: parsed.rawText,
      rejectReason: parsed.rejectReason,
      extractJson: extractSimpleJson,
      validate: (obj) => (typeof obj.titulo === 'string' ? { titulo: obj.titulo } : null),
      localFallback: () => ({ titulo: 'Guion local · respaldo seguro' }),
      engineLabel: 'Miniyo.v2 (DeepSeek R1 7B)',
    });

    assert.equal(resolved.usedLocalFallback, true);
    assert.equal(resolved.fallbackReason, 'reasoning_without_final_content');
    assert.match(resolved.fallbackNotice ?? '', /Respaldo de motor activo/i);
    assert.equal(resolved.value.titulo, 'Guion local · respaldo seguro');
  });

  test('1.3 Rechaza texto libre no estructurado y activa Guion local con aviso expreso', () => {
    const resolved = resolveStructuredOrLocalFallback({
      llmOk: true,
      rawText: 'Claro, aqui tienes una historia suelta sin ningun bloque JSON valido.',
      extractJson: extractSimpleJson,
      validate: (obj) => (typeof obj.titulo === 'string' ? { titulo: obj.titulo } : null),
      localFallback: () => ({ titulo: 'Guion local · texto estructurado' }),
      engineLabel: 'Puck (GPT-OSS 20B)',
    });

    assert.equal(resolved.usedLocalFallback, true);
    assert.equal(resolved.fallbackReason, 'unstructured_non_json');
    assert.match(resolved.fallbackNotice ?? '', /Guion local/i);
    assert.equal(resolved.value.titulo, 'Guion local · texto estructurado');
  });

  test('1.4 Ante timeout del modelo activa Guion local y señala expresamente timeout', () => {
    const resolved = resolveStructuredOrLocalFallback({
      llmOk: false,
      timedOut: true,
      extractJson: extractSimpleJson,
      validate: (obj) => (typeof obj.titulo === 'string' ? { titulo: obj.titulo } : null),
      localFallback: () => ({ titulo: 'Guion local · continuidad sin espera' }),
      engineLabel: 'Mariane (Gemma 3 12B)',
    });

    assert.equal(resolved.usedLocalFallback, true);
    assert.equal(resolved.fallbackReason, 'timeout');
    assert.match(resolved.fallbackNotice ?? '', /timeout/i);
    assert.equal(resolved.value.titulo, 'Guion local · continuidad sin espera');
  });
});

// ============================================================================
// 2. PASARELA WEBSOCKET SSH: AUTORIZACIÓN, ORIGEN, PROGRESIÓN Y HOST-KEY PINNING
// ============================================================================
describe('2. Pasarela WebSocket SSH dedicada: autorización, origen, mínimo privilegio y host-key', () => {
  test('2.1 Partida autorizada abre PTY de Psicodélica (angelito) con origen exacto y host-key fijada', async () => {
    const logs: Array<Record<string, unknown>> = [];
    const env = await startTestGateway({ logs });
    try {
      const { token } = signCamelotSshGrant({
        secret: TEST_GRANT_SECRET,
        sessionId: 'game-session-001',
        vmId: 'psicodelica',
        slotId: 'psicodelica-01',
        allowedUser: 'angelito',
        ttlSeconds: 45,
      });

      const ws = new WebSocket(env.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve, reject) => {
        ws.once('open', () => resolve());
        ws.once('error', reject);
      });

      const connectedPromise = waitForJsonMessage(
        ws,
        (m) => m.type === 'status' && m.state === 'connected',
      );
      ws.send(JSON.stringify({ type: 'connect', grant: token, cols: 100, rows: 30 }));
      const connectedMsg = await connectedPromise;
      assert.equal(connectedMsg.vmId, 'psicodelica');
      assert.equal(connectedMsg.slotId, 'psicodelica-01');

      // Verify PTY I/O works with unprivileged user and no secret/content leaks in technical logs
      const outputPromise = waitForJsonMessage(
        ws,
        (m) => m.type === 'output' && String(m.data || '').includes('whoami'),
      );
      ws.send(JSON.stringify({ type: 'input', data: 'whoami\n' }));
      const outputMsg = await outputPromise;
      assert.match(String(outputMsg.data), /angelito@psicodelica/);
      assert.equal(env.createdClients[0]?.lastConnectConfig?.username, 'angelito');

      const serializedLogs = JSON.stringify(logs);
      assert.equal(serializedLogs.includes(token), false, 'logs must never contain full grant token');
      assert.equal(serializedLogs.includes('whoami'), false, 'logs must never contain PTY input/content');

      ws.close();
      await new Promise<void>((resolve) => ws.once('close', () => resolve()));
    } finally {
      await env.close();
    }
  });

  test('2.2 Rechaza origen no autorizado (HTTP 403), grant reutilizado, campos de destino del navegador y huella SSH errónea', async () => {
    assert.equal(isExactAllowedOrigin('https://camelot.t42.pro', [ALLOWED_ORIGIN]), true);
    assert.equal(isExactAllowedOrigin('https://evil.camelot.t42.pro', [ALLOWED_ORIGIN]), false);
    assert.equal(isExactAllowedOrigin('http://camelot.t42.pro', [ALLOWED_ORIGIN]), false);
    assert.equal(isExactAllowedOrigin(undefined, [ALLOWED_ORIGIN]), false);

    // 2.2a Wrong origin rejected with 403
    const env = await startTestGateway();
    try {
      const statusCode = await new Promise<number>((resolve, reject) => {
        const ws = new WebSocket(env.wsUrl, { headers: { Origin: 'https://attacker.example' } });
        ws.once('unexpected-response', (_req, res) => {
          resolve(res.statusCode ?? 0);
          res.resume();
        });
        ws.once('open', () => {
          ws.close();
          reject(new Error('Should not have opened with untrusted Origin'));
        });
        ws.once('error', () => {
          // expected after unexpected-response
        });
      });
      assert.equal(statusCode, 403);

      // 2.2b Client-supplied host/port/user rejected immediately
      const { token: targetTestToken } = signCamelotSshGrant({
        secret: TEST_GRANT_SECRET,
        sessionId: 'game-session-002',
        vmId: 'psicodelica',
        slotId: 'psicodelica-01',
        allowedUser: 'angelito',
      });
      const wsBadFields = new WebSocket(env.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve) => wsBadFields.once('open', () => resolve()));
      const badFieldClose = new Promise<number>((resolve) =>
        wsBadFields.once('close', (code) => resolve(code)),
      );
      wsBadFields.send(
        JSON.stringify({
          type: 'connect',
          grant: targetTestToken,
          host: '127.0.0.1',
          port: 22,
          user: 'root',
        }),
      );
      assert.equal(await badFieldClose, 1008);

      // 2.2c Single-use grant replay rejected
      const { token: oneShotToken } = signCamelotSshGrant({
        secret: TEST_GRANT_SECRET,
        sessionId: 'game-session-003',
        vmId: 'psicodelica',
        slotId: 'psicodelica-01',
        allowedUser: 'angelito',
      });
      const ws1 = new WebSocket(env.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve) => ws1.once('open', () => resolve()));
      const ws1Connected = waitForJsonMessage(ws1, (m) => m.type === 'status' && m.state === 'connected');
      ws1.send(JSON.stringify({ type: 'connect', grant: oneShotToken }));
      await ws1Connected;
      ws1.close();
      await new Promise<void>((resolve) => ws1.once('close', () => resolve()));

      // Attempt to replay the exact same grant
      const wsReplay = new WebSocket(env.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve) => wsReplay.once('open', () => resolve()));
      const replayErrorPromise = waitForJsonMessage(wsReplay, (m) => m.type === 'status' && m.state === 'error');
      wsReplay.send(JSON.stringify({ type: 'connect', grant: oneShotToken }));
      const replayErr = await replayErrorPromise;
      assert.match(String(replayErr.message), /caducada o ya consumida/i);
      wsReplay.close();
      await new Promise<void>((resolve) => wsReplay.once('close', () => resolve()));
    } finally {
      await env.close();
    }

    // 2.2d Host key pinning failure (MITM / wrong fingerprint) rejected fail-closed
    const rogueEnv = await startTestGateway({ presentedHostKey: WRONG_HOST_KEY });
    try {
      const { token } = signCamelotSshGrant({
        secret: TEST_GRANT_SECRET,
        sessionId: 'game-session-004',
        vmId: 'psicodelica',
        slotId: 'psicodelica-01',
        allowedUser: 'angelito',
      });
      const ws = new WebSocket(rogueEnv.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve) => ws.once('open', () => resolve()));
      const errPromise = waitForJsonMessage(ws, (m) => m.type === 'status' && m.state === 'error');
      ws.send(JSON.stringify({ type: 'connect', grant: token }));
      const errMsg = await errPromise;
      assert.match(String(errMsg.message), /clave de anfitrión SSH/i);
      await new Promise<void>((resolve) => ws.once('close', () => resolve()));
    } finally {
      await rogueEnv.close();
    }
  });

  test('2.3 Política de mínimo privilegio: bloquea cuentas administrativas (root, t42admin, enki) y destino no asignado', async () => {
    for (const forbidden of ['root', 't42admin', 'enki', 'admin', 'sudo', 'wheel']) {
      assert.equal(isAllowedUnprivilegedPlayerUser(forbidden), false, `${forbidden} must be blocked`);
      assert.throws(() =>
        signCamelotSshGrant({
          secret: TEST_GRANT_SECRET,
          sessionId: 'game-session-priv',
          vmId: 'taller',
          slotId: 'taller-01',
          allowedUser: forbidden,
        }),
      );
    }
    assert.equal(isAllowedUnprivilegedPlayerUser('angelito'), true);
    assert.equal(isAllowedUnprivilegedPlayerUser('tallerista'), true);

    // Grant referencing an unassigned VM slot is rejected by the gateway
    const env = await startTestGateway();
    try {
      const { token } = signCamelotSshGrant({
        secret: TEST_GRANT_SECRET,
        sessionId: 'game-session-unassigned',
        vmId: 'taller',
        slotId: 'taller-99-unassigned',
        allowedUser: 'tallerista',
      });
      const ws = new WebSocket(env.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve) => ws.once('open', () => resolve()));
      const errPromise = waitForJsonMessage(ws, (m) => m.type === 'status' && m.state === 'error');
      ws.send(JSON.stringify({ type: 'connect', grant: token }));
      const errMsg = await errPromise;
      assert.match(String(errMsg.message), /no está disponible/i);
      await new Promise<void>((resolve) => ws.once('close', () => resolve()));
    } finally {
      await env.close();
    }
  });
});

// ============================================================================
// 3. AISLAMIENTO ENTRE PARTIDAS, REVOCACIÓN DE CREDENCIALES Y TEARDOWN
// ============================================================================
describe('3. Aislamiento por partida, revocación y restauración al cierre', () => {
  test('3.1 Dos partidas no comparten instancia ni credenciales; el cierre revoca la credencial y libera el slot', async () => {
    const revokedGrantIds: string[] = [];
    const teardowns: Array<{ sessionId: string; slotId: string; reason: string }> = [];
    const env = await startTestGateway({
      onRevoke: (gid) => revokedGrantIds.push(gid),
      onTeardown: (info) => teardowns.push(info),
    });

    try {
      // Coordinator-level check: two games cannot share a single disposable slot
      const coord = new CamelotVmSlotCoordinator([
        {
          slotId: 'psicodelica-01',
          vmId: 'psicodelica',
          host: '198.51.100.10',
          port: 22,
          user: 'angelito',
          hostKeySha256: MOCK_PSICO_FP,
        },
      ]);
      const leaseA = coord.acquireSlot({ vmId: 'psicodelica', sessionId: 'game-alpha' });
      assert.equal(leaseA.ok, true);
      const leaseB = coord.acquireSlot({ vmId: 'psicodelica', sessionId: 'game-beta' });
      assert.equal(leaseB.ok, false);
      if (!leaseB.ok) {
        assert.equal(leaseB.reason, 'all_slots_busy');
      }

      // Gateway-level check: game-alpha connects to psicodelica-01
      const grantA = signCamelotSshGrant({
        secret: TEST_GRANT_SECRET,
        sessionId: 'game-alpha',
        vmId: 'psicodelica',
        slotId: 'psicodelica-01',
        allowedUser: 'angelito',
      });
      const wsA = new WebSocket(env.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve) => wsA.once('open', () => resolve()));
      const wsAConnected = waitForJsonMessage(wsA, (m) => m.type === 'status' && m.state === 'connected');
      wsA.send(JSON.stringify({ type: 'connect', grant: grantA.token }));
      await wsAConnected;

      // game-beta attempts to connect to the same slot while game-alpha is active -> MUST be rejected
      const grantB = signCamelotSshGrant({
        secret: TEST_GRANT_SECRET,
        sessionId: 'game-beta',
        vmId: 'psicodelica',
        slotId: 'psicodelica-01',
        allowedUser: 'angelito',
      });
      const wsB = new WebSocket(env.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve) => wsB.once('open', () => resolve()));
      const wsBErrPromise = waitForJsonMessage(wsB, (m) => m.type === 'status' && m.state === 'error');
      wsB.send(JSON.stringify({ type: 'connect', grant: grantB.token }));
      const wsBErr = await wsBErrPromise;
      assert.match(String(wsBErr.message), /No se comparten terminales entre partidas/i);
      await new Promise<void>((resolve) => wsB.once('close', () => resolve()));

      // Close game-alpha -> ephemeral credential MUST be revoked & teardown fired
      wsA.close();
      await new Promise<void>((resolve) => wsA.once('close', () => resolve()));
      // Give cleanup tick
      await new Promise((r) => setTimeout(r, 30));

      assert.equal(revokedGrantIds.includes(grantA.claims.grantId), true, 'ephemeral credential must be revoked');
      assert.equal(teardowns.length, 1);
      assert.equal(teardowns[0]?.sessionId, 'game-alpha');
      assert.equal(teardowns[0]?.slotId, 'psicodelica-01');

      // Now game-gamma can cleanly acquire the released slot
      const grantC = signCamelotSshGrant({
        secret: TEST_GRANT_SECRET,
        sessionId: 'game-gamma',
        vmId: 'psicodelica',
        slotId: 'psicodelica-01',
        allowedUser: 'angelito',
      });
      const wsC = new WebSocket(env.wsUrl, { headers: { Origin: ALLOWED_ORIGIN } });
      await new Promise<void>((resolve) => wsC.once('open', () => resolve()));
      const wsCConnected = waitForJsonMessage(wsC, (m) => m.type === 'status' && m.state === 'connected');
      wsC.send(JSON.stringify({ type: 'connect', grant: grantC.token }));
      await wsCConnected;
      wsC.close();
      await new Promise<void>((resolve) => wsC.once('close', () => resolve()));
    } finally {
      await env.close();
    }
  });
});

// ============================================================================
// 4. BORRADORES PRIVADOS DEL DESPACHO: PERSISTENCIA Y CERO EXPOSICIÓN PÚBLICA
// ============================================================================
describe('4. Separación entre borradores privados del Despacho y expedientes públicos', () => {
  test('4.1 Un borrador ficticio persiste al reiniciar/sustituir versión y devuelve 404 en /expedientes y /public/expedientes', async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 't42-camelot-private-state-'));
    const privateStateDir = path.join(tmpRoot, 'persistent-private-state');
    const publicExpedientesDir = path.join(tmpRoot, 'release-v2', 'public', 'expedientes');
    fs.mkdirSync(publicExpedientesDir, { recursive: true });
    fs.writeFileSync(
      path.join(publicExpedientesDir, 'index.json'),
      JSON.stringify({ schemaVersion: 't42-public-index-v1', expedientes: [] }),
      'utf8',
    );

    try {
      const slug = 'borrador-ficticio-camelot-001';
      // Release 1 saves fictional draft into persistent private state dir
      const storeRelease1 = new DespachoPrivateStore(privateStateDir);
      const saved = storeRelease1.saveDraft({
        meta: {
          id: 'draft-fict-1',
          slug,
          title: 'Borrador ficticio de prueba privada',
          subtitle: 'Solo visible para el autor con token',
          focusBranch: 'data',
          boardSize: 9,
          opBudget: 12,
          authorEngine: 'Guion local',
          respondingModel: 'local-script',
          fallbackUsed: true,
          fallbackReason: 'manual_local',
          paidApiCalled: false,
          createdAt: new Date().toISOString(),
          sourceContext: 'test-ficticio',
          ownerSessionId: 'session-draft-owner',
        },
        tree: { id: 'draft-fict-1', title: 'Borrador ficticio de prueba privada', nodes: [] },
        markdown: '# Borrador ficticio privado\nNo debe publicarse en /expedientes.\n',
      });

      assert.equal(saved.meta.visibility, 'private_draft');
      assert.equal(saved.meta.privateJsonUrl, `/api/despacho/borradores/${slug}.json`);

      // Simulate app release replacement: brand-new store instance pointed at the same persistent private dir
      const storeRelease2 = new DespachoPrivateStore(privateStateDir);
      const listedOwner = storeRelease2.listDraftsForToken(saved.draftToken);
      assert.equal(listedOwner.length, 1);
      assert.equal(listedOwner[0]?.slug, slug);

      // Anonymous / wrong-token access denied
      assert.equal(storeRelease2.listDraftsForToken('').length, 0);
      assert.equal(storeRelease2.listDraftsForToken('wrong-token-value-1234567890').length, 0);
      const unauthorizedRead = storeRelease2.readAuthorizedDraftFile({
        slug,
        ext: 'json',
        draftToken: 'wrong-token-value-1234567890',
      });
      assert.equal(unauthorizedRead.ok, false);
      if (!unauthorizedRead.ok) {
        assert.equal(unauthorizedRead.status, 401);
      }

      // Authorized owner reads persisted draft cleanly after release swap
      const authorizedRead = storeRelease2.readAuthorizedDraftFile({
        slug,
        ext: 'json',
        draftToken: saved.draftToken,
      });
      assert.equal(authorizedRead.ok, true);
      if (authorizedRead.ok) {
        assert.match(authorizedRead.content, /Borrador ficticio de prueba privada/);
      }

      // Mount both static public expedientes routes and verify anonymous browser gets 404 on BOTH
      const app = express();
      app.use('/expedientes', express.static(publicExpedientesDir));
      app.use('/public/expedientes', express.static(publicExpedientesDir));
      const httpServer = http.createServer(app);
      await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
      const addr = httpServer.address();
      assert(addr && typeof addr === 'object');
      const base = `http://127.0.0.1:${addr.port}`;

      try {
        const res1 = await fetch(`${base}/expedientes/${slug}.json`);
        const res2 = await fetch(`${base}/public/expedientes/${slug}.json`);
        const res3 = await fetch(`${base}/expedientes/${slug}.md`);
        const res4 = await fetch(`${base}/public/expedientes/${slug}.md`);
        assert.equal(res1.status, 404, '/expedientes/<draft>.json must return 404 anonymously');
        assert.equal(res2.status, 404, '/public/expedientes/<draft>.json must return 404 anonymously');
        assert.equal(res3.status, 404, '/expedientes/<draft>.md must return 404 anonymously');
        assert.equal(res4.status, 404, '/public/expedientes/<draft>.md must return 404 anonymously');

        const idxRes = await fetch(`${base}/expedientes/index.json`);
        assert.equal(idxRes.status, 200);
        const idxText = await idxRes.text();
        assert.equal(idxText.includes(slug), false, 'private draft must not appear in public expedientes/index.json');
      } finally {
        await new Promise<void>((resolve) => httpServer.close(() => resolve()));
      }
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
