/**
 * camelotWsGateway.ts — Pasarela WebSocket SSH dedicada y sin privilegios para Camelot.
 *
 * Separada del proceso narrativo (`server.ts`):
 *   - Sin acceso a WireGuard ni a los modelos IA.
 *   - Sin acceso a claves SSH personales del anfitrión (Enki/root).
 *   - Autoridad única de ciclo de vida (`CamelotVmLifecycleAuthority`): reserva, creación
 *     de VM descartable, generación e instalación de clave Ed25519 efímera dentro de la VM,
 *     revocación efectiva en la VM y restauración limpia antes de devolver el slot al pool.
 *   - Validación exacta de `Origin` HTTPS (`CAMELOT_WS_ALLOWED_ORIGINS`, sin comodines).
 *   - Autorización obligatoria mediante grant HMAC-SHA256 de un solo uso y expiración corta.
 *   - Fijación obligatoria de clave de anfitrión SSH (`hostVerifier` contra SHA256:<fingerprint>).
 *   - Cuotas de conexiones pendientes, sesiones activas, expiración de auth/sesión y bytes de E/S.
 *   - Registro técnico mínimo estructurado (jamás registra contraseñas, tokens ni contenido PTY).
 */

import http from 'node:http';
import type { Duplex } from 'node:stream';
import { Client as SshClient, type ConnectConfig } from 'ssh2';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  SingleUseGrantVerifier,
  computeOpenSshSha256Fingerprint,
  isAllowedUnprivilegedPlayerUser,
  isValidHostKeyFingerprint,
  loadVmSlotsFromEnv,
  type CamelotSshGrantClaims,
  type CamelotVmSlotConfig,
} from './camelotSshGrants.ts';
import {
  CamelotVmLifecycleAuthority,
  buildDefaultLifecycleDriverFromEnv,
  type CamelotVmLifecycleDriver,
} from './camelotVmLifecycle.ts';

export interface EphemeralSshCredential {
  privateKey: Buffer;
  passphrase?: string;
  /** Cleanup/revocation callback invoked unconditionally on session teardown. */
  revoke?: () => Promise<void> | void;
}

export interface GatewaySshChannelLike {
  on(event: 'data', listener: (chunk: Buffer) => void): this;
  on(event: 'close', listener: () => void): this;
  stderr?: { on(event: 'data', listener: (chunk: Buffer) => void): unknown };
  write(data: string | Buffer): unknown;
  setWindow(rows: number, cols: number, height: number, width: number): unknown;
  close(): unknown;
}

export interface GatewaySshClientLike {
  on(event: 'ready', listener: () => void): this;
  on(event: 'error', listener: (err: Error) => void): this;
  on(event: 'end', listener: () => void): this;
  connect(config: ConnectConfig): void;
  shell(
    window: { term: string; cols: number; rows: number },
    cb: (err: Error | undefined, stream: GatewaySshChannelLike) => void,
  ): void;
  end(): void;
}

export interface CamelotWsGatewayConfig {
  wsPath?: string;
  grantSecret: string;
  /** Exact allowed HTTPS origins (e.g. ['https://camelot.t42.pro']). Never wildcards. */
  allowedOrigins: string[];
  slots: CamelotVmSlotConfig[];
  /** Preferred: shared single lifecycle authority managing provision, in-VM key revoke & restore. */
  authority?: CamelotVmLifecycleAuthority;
  /** Lifecycle driver used if `authority` is not injected directly. */
  lifecycleDriver?: CamelotVmLifecycleDriver;
  maxPendingConnections?: number;
  maxActiveSessions?: number;
  authTimeoutMs?: number;
  idleTimeoutMs?: number;
  maxSessionMs?: number;
  maxInputBytesPerMessage?: number;
  maxInputBytesPerMinute?: number;
  maxOutputBytesPerSession?: number;
  /**
   * Optional test hook overriding credential provisioning while still running through
   * the single lifecycle authority. Never used in default production env config.
   */
  acquireCredential?: (claims: CamelotSshGrantClaims, slot: CamelotVmSlotConfig) => Promise<EphemeralSshCredential>;
  /** Optional lifecycle hook invoked after teardown & clean VM restore complete. */
  onSessionTeardown?: (info: {
    claims: CamelotSshGrantClaims;
    slot: CamelotVmSlotConfig;
    reason: string;
    finalSlotState: string;
  }) => Promise<void> | void;
  /** Optional custom SSH client factory (for deterministic tests). */
  createSshClient?: () => GatewaySshClientLike;
  /** Optional minimal technical logger (never receives secrets or terminal content). */
  logEvent?: (event: {
    ts: string;
    event: string;
    grantPrefix?: string;
    vmId?: string;
    slotId?: string;
    reason?: string;
  }) => void;
}

export interface CamelotWsGatewayHandle {
  authority: CamelotVmLifecycleAuthority;
  getMetrics: () => {
    pendingConnections: number;
    activeSessions: number;
    maxPendingConnections: number;
    maxActiveSessions: number;
    driverName: string;
    driverReady: boolean;
  };
  close: () => Promise<void>;
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function isExactAllowedOrigin(originHeader: string | undefined, allowedOrigins: string[]): boolean {
  if (!originHeader || allowedOrigins.length === 0) return false;
  let parsedOrigin: string;
  try {
    const parsed = new URL(originHeader.trim());
    const isLoopback = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
      return false;
    }
    parsedOrigin = parsed.origin.toLowerCase();
  } catch {
    return false;
  }
  return allowedOrigins.some((allowed) => {
    try {
      return new URL(allowed.trim()).origin.toLowerCase() === parsedOrigin;
    } catch {
      return false;
    }
  });
}

function createInMemoryTestDriver(): CamelotVmLifecycleDriver {
  return {
    driverName: 'in_memory_test_driver',
    async provisionDisposableVm({ slot, grantId }) {
      return { ok: true, instanceId: `${slot.slotId}-${grantId.slice(0, 8)}` };
    },
    async materializeSubrootOnVm({ manifest }) {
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
}

/**
 * Attaches the hardened dedicated WebSocket SSH gateway to an HTTP server.
 * Intended to run inside the standalone unprivileged `camelot-ws-gateway.ts` service.
 */
export function attachHardenedCamelotWsGateway(
  httpServer: http.Server,
  config: CamelotWsGatewayConfig,
): CamelotWsGatewayHandle {
  const wsPath = config.wsPath || '/ws/camelot-ssh';
  const maxPending = Math.max(1, config.maxPendingConnections ?? 4);
  const maxActive = Math.max(1, config.maxActiveSessions ?? 5);
  const authTimeoutMs = Math.max(2_000, config.authTimeoutMs ?? 10_000);
  const idleTimeoutMs = Math.max(10_000, config.idleTimeoutMs ?? 10 * 60 * 1000);
  const maxSessionMs = Math.max(30_000, config.maxSessionMs ?? 45 * 60 * 1000);
  const maxInputBytesPerMessage = Math.max(256, config.maxInputBytesPerMessage ?? 2048);
  const maxInputBytesPerMinute = Math.max(4096, config.maxInputBytesPerMinute ?? 32 * 1024);
  const maxOutputBytesPerSession = Math.max(64 * 1024, config.maxOutputBytesPerSession ?? 2 * 1024 * 1024);

  const verifier = new SingleUseGrantVerifier();
  const authority =
    config.authority ??
    new CamelotVmLifecycleAuthority(
      config.slots,
      config.lifecycleDriver ??
        (config.acquireCredential ? createInMemoryTestDriver() : buildDefaultLifecycleDriverFromEnv()),
    );

  const log =
    config.logEvent ??
    ((entry) => {
      console.info(JSON.stringify(entry));
    });

  let pendingConnections = 0;
  let activeSessions = 0;

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 8 * 1024,
  });

  const upgradeHandler = (req: http.IncomingMessage, socket: Duplex, head: Buffer) => {
    let pathname = '';
    try {
      pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname !== wsPath) {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (!isExactAllowedOrigin(req.headers.origin, config.allowedOrigins)) {
      log({ ts: new Date().toISOString(), event: 'ws_upgrade_rejected', reason: 'origin_not_allowed' });
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (pendingConnections >= maxPending || activeSessions >= maxActive) {
      log({ ts: new Date().toISOString(), event: 'ws_upgrade_rejected', reason: 'capacity_or_queue_full' });
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  };

  httpServer.on('upgrade', upgradeHandler);

  wss.on('connection', (ws: WebSocket) => {
    pendingConnections += 1;
    let isPending = true;
    let isActive = false;
    let cleanedUp = false;

    let sshClient: GatewaySshClientLike | null = null;
    let shellStream: GatewaySshChannelLike | null = null;
    let activeClaims: CamelotSshGrantClaims | null = null;
    let activeSlot: CamelotVmSlotConfig | null = null;
    let activeKeyBuffer: Buffer | null = null;
    let activeCustomCred: EphemeralSshCredential | null = null;

    let idleTimer: NodeJS.Timeout | null = null;
    let maxLifeTimer: NodeJS.Timeout | null = null;

    let inputWindowStart = Date.now();
    let inputBytesInWindow = 0;
    let totalOutputBytes = 0;

    const releasePending = () => {
      if (isPending) {
        isPending = false;
        pendingConnections = Math.max(0, pendingConnections - 1);
      }
    };

    const cleanup = (reason: string) => {
      if (cleanedUp) return;
      cleanedUp = true;

      clearTimeout(authTimer);
      if (idleTimer) clearTimeout(idleTimer);
      if (maxLifeTimer) clearTimeout(maxLifeTimer);
      releasePending();

      if (isActive) {
        isActive = false;
        activeSessions = Math.max(0, activeSessions - 1);
      }

      if (shellStream) {
        try {
          shellStream.close();
        } catch {
          // ignore
        }
        shellStream = null;
      }
      if (sshClient) {
        try {
          sshClient.end();
        } catch {
          // ignore
        }
        sshClient = null;
      }

      const keyBuf = activeKeyBuffer;
      activeKeyBuffer = null;
      if (keyBuf) {
        keyBuf.fill(0);
      }

      const customCred = activeCustomCred;
      activeCustomCred = null;

      const claimsSnapshot = activeClaims;
      const slotSnapshot = activeSlot;
      activeClaims = null;
      activeSlot = null;

      if (ws.readyState === ws.OPEN) {
        sendJson(ws, { type: 'status', state: 'closed', message: reason });
      }

      void (async () => {
        if (customCred?.revoke) {
          try {
            await customCred.revoke();
          } catch {
            // ignore
          }
        }
        if (claimsSnapshot && slotSnapshot) {
          const finalSlotState = await authority.teardownAndRestoreSlot({
            slotId: slotSnapshot.slotId,
            sessionId: claimsSnapshot.sessionId,
            reason,
          });
          log({
            ts: new Date().toISOString(),
            event: 'ssh_session_closed',
            grantPrefix: claimsSnapshot.grantId.slice(0, 8),
            vmId: claimsSnapshot.vmId,
            slotId: slotSnapshot.slotId,
            reason: `${reason}:${finalSlotState}`,
          });
          if (config.onSessionTeardown) {
            try {
              await config.onSessionTeardown({
                claims: claimsSnapshot,
                slot: slotSnapshot,
                reason,
                finalSlotState,
              });
            } catch {
              // ignore
            }
          }
        }
      })();
    };

    const authTimer = setTimeout(() => {
      if (isPending && !cleanedUp) {
        log({ ts: new Date().toISOString(), event: 'ws_auth_timeout', reason: 'auth_timeout' });
        sendJson(ws, {
          type: 'status',
          state: 'error',
          message: 'Tiempo de autenticación expirado.',
        });
        cleanup('auth_timeout');
        try {
          ws.close(1008, 'auth_timeout');
        } catch {
          // ignore
        }
      }
    }, authTimeoutMs);

    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        cleanup('Sesión SSH cerrada por inactividad.');
        try {
          ws.close(1000, 'idle_timeout');
        } catch {
          // ignore
        }
      }, idleTimeoutMs);
    };

    ws.on('close', () => cleanup('ws_closed'));
    ws.on('error', () => cleanup('ws_error'));

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        msg = JSON.parse(text) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'status', state: 'error', message: 'Mensaje WebSocket inválido.' });
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (type === 'connect') {
        if (activeClaims || sshClient || shellStream) {
          sendJson(ws, { type: 'status', state: 'error', message: 'Sesión ya inicializada en este canal.' });
          return;
        }

        // Explicitly reject any attempt by browser to supply host, port, user, or privateKey
        if ('host' in msg || 'port' in msg || 'user' in msg || 'username' in msg || 'privateKey' in msg) {
          log({ ts: new Date().toISOString(), event: 'ssh_connect_rejected', reason: 'forbidden_client_target_fields' });
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: 'Parámetros de destino no permitidos desde el navegador.',
          });
          cleanup('forbidden_client_target_fields');
          ws.close(1008, 'forbidden_params');
          return;
        }

        const grantToken = typeof msg.grant === 'string' ? msg.grant.trim() : '';
        const verified = verifier.verifyAndConsume({
          token: grantToken,
          secret: config.grantSecret,
        });
        if (!verified.ok) {
          log({ ts: new Date().toISOString(), event: 'ssh_connect_rejected', reason: verified.reason });
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: 'Autorización WebSocket SSH inválida, caducada o ya consumida.',
          });
          cleanup(verified.reason);
          ws.close(1008, 'unauthorized');
          return;
        }

        const claims = verified.claims;
        const slot = authority.getSlot(claims.slotId);
        if (!slot || slot.vmId !== claims.vmId) {
          log({
            ts: new Date().toISOString(),
            event: 'ssh_connect_rejected',
            grantPrefix: claims.grantId.slice(0, 8),
            vmId: claims.vmId,
            slotId: claims.slotId,
            reason: 'slot_not_assigned',
          });
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: 'La instancia VM asignada al pase no está disponible en esta pasarela.',
          });
          cleanup('slot_not_assigned');
          ws.close(1008, 'slot_unavailable');
          return;
        }

        if (
          !isAllowedUnprivilegedPlayerUser(slot.user) ||
          slot.user !== claims.allowedUser ||
          !isValidHostKeyFingerprint(slot.hostKeySha256)
        ) {
          log({
            ts: new Date().toISOString(),
            event: 'ssh_connect_rejected',
            grantPrefix: claims.grantId.slice(0, 8),
            vmId: claims.vmId,
            slotId: slot.slotId,
            reason: 'policy_violation',
          });
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: 'Configuración de seguridad de la VM rechazada por política de mínimo privilegio.',
          });
          cleanup('policy_violation');
          ws.close(1008, 'policy_violation');
          return;
        }

        if (activeSessions >= maxActive) {
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: 'Límite de sesiones SSH simultáneas alcanzado.',
          });
          cleanup('capacity_reached');
          ws.close(1013, 'capacity_reached');
          return;
        }

        clearTimeout(authTimer);
        releasePending();
        activeSessions += 1;
        isActive = true;

        const cols = clampInt(msg.cols, 40, 240, 100);
        const rows = clampInt(msg.rows, 12, 80, 28);

        resetIdleTimer();
        maxLifeTimer = setTimeout(() => {
          cleanup('Duración máxima de sesión SSH alcanzada.');
          try {
            ws.close(1000, 'max_lifetime');
          } catch {
            // ignore
          }
        }, maxSessionMs);

        sendJson(ws, {
          type: 'status',
          state: 'connecting',
          vmId: claims.vmId,
          slotId: slot.slotId,
          message: `Preparando instancia descartable, credencial efímera e identidad SSH (${claims.vmId})...`,
        });

        void (async () => {
          // Single-authority lifecycle: provision disposable VM + materialize t42-subroot-v1 + install ephemeral Ed25519 key in VM
          const activated = await authority.activateSessionOnSlot({
            slotId: slot.slotId,
            vmId: slot.vmId,
            sessionId: claims.sessionId,
            teamId: claims.teamId,
            grantId: claims.grantId,
            expectedManifestSha256: claims.manifestSha256,
            maxSessionMs,
          });
          if (!activated.ok) {
            log({
              ts: new Date().toISOString(),
              event: 'ssh_connect_rejected',
              grantPrefix: claims.grantId.slice(0, 8),
              vmId: claims.vmId,
              slotId: slot.slotId,
              reason: activated.reason,
            });
            sendJson(ws, {
              type: 'status',
              state: 'error',
              message: activated.message,
            });
            cleanup(activated.reason);
            ws.close(activated.reason === 'slot_isolated_busy' ? 1013 : 1011, activated.reason);
            return;
          }

          // Gateway explicitly verifies the real materialization receipt (NEVER assumes it succeeded)
          if (claims.manifestSha256 && authority.supportsSubrootMaterialization()) {
            const receipt = activated.materializationReceipt;
            const receiptValid =
              Boolean(receipt) &&
              receipt!.ok === true &&
              receipt!.manifestSha256 === claims.manifestSha256 &&
              receipt!.writtenFiles > 0 &&
              receipt!.verifiedFiles === receipt!.writtenFiles &&
              Object.keys(receipt!.filesSha256).length === receipt!.verifiedFiles;
            if (!receiptValid) {
              log({
                ts: new Date().toISOString(),
                event: 'ssh_connect_rejected',
                grantPrefix: claims.grantId.slice(0, 8),
                vmId: claims.vmId,
                slotId: slot.slotId,
                reason: 'materialization_receipt_unverified',
              });
              await authority.teardownAndRestoreSlot({
                slotId: activated.slot.slotId,
                sessionId: claims.sessionId,
                reason: 'materialization_receipt_unverified',
                privateKeyBufferToZero: activated.privateKeyPem,
              });
              sendJson(ws, {
                type: 'status',
                state: 'error',
                message: 'La pasarela rechazó abrir la PTY porque no se verificó el recibo real de /subroot.',
              });
              cleanup('materialization_receipt_unverified');
              ws.close(1011, 'materialization_receipt_unverified');
              return;
            }
          }

          activeClaims = claims;
          activeSlot = activated.slot;
          activeKeyBuffer = activated.privateKeyPem;

          let privateKeyToUse = activated.privateKeyPem;
          let passphraseToUse: string | undefined;

          if (config.acquireCredential) {
            try {
              const customCred = await config.acquireCredential(claims, activated.slot);
              activeCustomCred = customCred;
              privateKeyToUse = customCred.privateKey;
              passphraseToUse = customCred.passphrase;
            } catch {
              sendJson(ws, {
                type: 'status',
                state: 'error',
                message: 'No se pudo emitir la credencial SSH efímera para esta partida.',
              });
              cleanup('credential_acquire_failed');
              ws.close(1011, 'credential_error');
              return;
            }
          }

          if (cleanedUp) {
            await authority.teardownAndRestoreSlot({
              slotId: activated.slot.slotId,
              sessionId: claims.sessionId,
              reason: 'closed_during_provision',
              privateKeyBufferToZero: activated.privateKeyPem,
            });
            return;
          }

          const client: GatewaySshClientLike = config.createSshClient
            ? config.createSshClient()
            : (new SshClient() as unknown as GatewaySshClientLike);
          sshClient = client;

          client.on('ready', () => {
            if (cleanedUp) {
              client.end();
              return;
            }
            client.shell({ term: 'xterm-256color', cols, rows }, (err, stream) => {
              if (err || !stream) {
                sendJson(ws, {
                  type: 'status',
                  state: 'error',
                  message: 'No se pudo abrir la PTY remota.',
                });
                cleanup('shell_failed');
                ws.close(1011, 'shell_failed');
                return;
              }
              shellStream = stream;
              log({
                ts: new Date().toISOString(),
                event: 'ssh_session_connected',
                grantPrefix: claims.grantId.slice(0, 8),
                vmId: claims.vmId,
                slotId: slot.slotId,
              });
              sendJson(ws, {
                type: 'status',
                state: 'connected',
                vmId: claims.vmId,
                slotId: slot.slotId,
                ...(claims.expedienteId ? { expedienteId: claims.expedienteId } : {}),
                ...(claims.journeyRevision ? { journeyRevision: claims.journeyRevision } : {}),
                ...(activated.materializedManifestSha256 || claims.manifestSha256
                  ? { manifestSha256: activated.materializedManifestSha256 || claims.manifestSha256 }
                  : {}),
                ...(activated.materializationReceipt
                  ? {
                      materializedFiles: activated.materializationReceipt.verifiedFiles,
                      receiptVerified: true,
                    }
                  : {}),
                message: `PTY aislada abierta (${claims.vmId} · usuario ${slot.user}${
                  claims.expedienteId ? ` · ${claims.expedienteId} rev.${claims.journeyRevision ?? 1}` : ''
                }).`,
              });

              const forwardOutput = (chunk: Buffer) => {
                resetIdleTimer();
                totalOutputBytes += chunk.byteLength;
                if (totalOutputBytes > maxOutputBytesPerSession) {
                  cleanup('Cuota de salida de la sesión SSH excedida.');
                  try {
                    ws.close(1009, 'output_quota_exceeded');
                  } catch {
                    // ignore
                  }
                  return;
                }
                sendJson(ws, { type: 'output', data: chunk.toString('utf8') });
              };

              stream.on('data', forwardOutput);
              stream.stderr?.on('data', forwardOutput);
              stream.on('close', () => {
                cleanup('Sesión SSH finalizada.');
                try {
                  ws.close(1000, 'ssh_closed');
                } catch {
                  // ignore
                }
              });
            });
          });

          client.on('error', () => {
            sendJson(ws, {
              type: 'status',
              state: 'error',
              message: 'Error de conexión o verificación de clave de anfitrión SSH.',
            });
            cleanup('ssh_connection_or_hostkey_error');
            try {
              ws.close(1011, 'ssh_error');
            } catch {
              // ignore
            }
          });

          client.on('end', () => {
            cleanup('Conexión cerrada por la VM.');
          });

          const expectedFingerprint = slot.hostKeySha256.trim().replace(/=+$/, '');
          client.connect({
            host: slot.host,
            port: slot.port,
            username: slot.user,
            privateKey: privateKeyToUse,
            ...(passphraseToUse ? { passphrase: passphraseToUse } : {}),
            readyTimeout: 12_000,
            keepaliveInterval: 20_000,
            keepaliveCountMax: 3,
            // Mandatory host key pinning (fail-closed)
            hostVerifier: (key: Buffer | string) => {
              const keyBuf = Buffer.isBuffer(key) ? key : Buffer.from(key, 'binary');
              const actualFp = computeOpenSshSha256Fingerprint(keyBuf);
              const matched = actualFp === expectedFingerprint;
              if (!matched) {
                log({
                  ts: new Date().toISOString(),
                  event: 'ssh_hostkey_mismatch',
                  grantPrefix: claims.grantId.slice(0, 8),
                  vmId: claims.vmId,
                  slotId: slot.slotId,
                  reason: 'hostkey_pin_mismatch',
                });
              }
              return matched;
            },
          });
        })();
        return;
      }

      if (type === 'input') {
        if (!shellStream) return;
        const data = typeof msg.data === 'string' ? msg.data : '';
        if (!data) return;
        const chunkBytes = Buffer.byteLength(data, 'utf8');
        if (chunkBytes > maxInputBytesPerMessage) {
          sendJson(ws, { type: 'status', state: 'error', message: 'Bloque de entrada excede el tamaño máximo.' });
          return;
        }
        const now = Date.now();
        if (now - inputWindowStart >= 60_000) {
          inputWindowStart = now;
          inputBytesInWindow = 0;
        }
        inputBytesInWindow += chunkBytes;
        if (inputBytesInWindow > maxInputBytesPerMinute) {
          cleanup('Cuota de entrada por minuto excedida.');
          ws.close(1008, 'input_quota_exceeded');
          return;
        }
        resetIdleTimer();
        shellStream.write(data);
        return;
      }

      if (type === 'resize') {
        if (!shellStream) return;
        const cols = clampInt(msg.cols, 40, 240, 100);
        const rows = clampInt(msg.rows, 12, 80, 28);
        try {
          shellStream.setWindow(rows, cols, 0, 0);
        } catch {
          // ignore
        }
      }
    });
  });

  return {
    authority,
    getMetrics: () => ({
      pendingConnections,
      activeSessions,
      maxPendingConnections: maxPending,
      maxActiveSessions: maxActive,
      driverName: authority.getDriverName(),
      driverReady: authority.isDriverReady(),
    }),
    close: async () => {
      httpServer.off('upgrade', upgradeHandler);
      for (const client of wss.clients) {
        try {
          client.close(1001, 'gateway_shutdown');
        } catch {
          // ignore
        }
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()));
    },
  };
}

/**
 * Default environment builder for the dedicated unprivileged gateway daemon.
 * Uses the fail-closed lifecycle driver unless CAMELOT_VM_LIFECYCLE_HELPER_BIN is configured,
 * ensuring credential revocation happens inside the VM and snapshot restore completes before reuse.
 */
export function buildDefaultGatewayFromEnv(env: NodeJS.ProcessEnv = process.env): CamelotWsGatewayConfig {
  const grantSecret = (env.CAMELOT_SSH_GRANT_SECRET || '').trim();
  const allowedOrigins = (env.CAMELOT_WS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const slots = loadVmSlotsFromEnv(env);
  const lifecycleDriver = buildDefaultLifecycleDriverFromEnv(env);

  return {
    wsPath: '/ws/camelot-ssh',
    grantSecret,
    allowedOrigins,
    slots,
    lifecycleDriver,
    maxPendingConnections: Number(env.CAMELOT_WS_MAX_PENDING || 4),
    maxActiveSessions: Number(env.CAMELOT_WS_MAX_SESSIONS || 5),
    authTimeoutMs: Number(env.CAMELOT_WS_AUTH_TIMEOUT_MS || 10_000),
    idleTimeoutMs: Number(env.CAMELOT_WS_IDLE_TIMEOUT_MS || 10 * 60 * 1000),
    maxSessionMs: Number(env.CAMELOT_WS_MAX_SESSION_MS || 45 * 60 * 1000),
  };
}
