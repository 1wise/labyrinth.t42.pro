/**
 * camelotWsGateway.ts — Pasarela WebSocket SSH dedicada y sin privilegios para Camelot.
 *
 * Separada del proceso narrativo (`server.ts`):
 *   - Sin acceso a WireGuard ni a los modelos IA.
 *   - Sin acceso a claves SSH personales del anfitrión (Enki/root).
 *   - Validación exacta de `Origin` HTTPS (`CAMELOT_WS_ALLOWED_ORIGINS`, sin comodines).
 *   - Autorización obligatoria mediante grant HMAC-SHA256 de un solo uso y expiración corta.
 *   - Fijación obligatoria de clave de anfitrión SSH (`hostVerifier` contra SHA256:<fingerprint>).
 *   - Credenciales efímeras o específicas por sesión/slot, con revocación y limpieza al cerrar.
 *   - Cuotas de conexiones pendientes, sesiones activas, expiración de auth/sesión y bytes de E/S.
 *   - Registro técnico mínimo estructurado (jamás registra contraseñas, tokens ni contenido PTY).
 */

import fs from 'node:fs';
import http from 'node:http';
import type { Duplex } from 'node:stream';
import { Client as SshClient, type ClientChannel, type ConnectConfig } from 'ssh2';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  CamelotVmSlotCoordinator,
  SingleUseGrantVerifier,
  computeOpenSshSha256Fingerprint,
  isAllowedUnprivilegedPlayerUser,
  isValidHostKeyFingerprint,
  loadVmSlotsFromEnv,
  type CamelotSshGrantClaims,
  type CamelotVmSlotConfig,
} from './camelotSshGrants.ts';

export interface EphemeralSshCredential {
  privateKey: Buffer;
  passphrase?: string;
  /** Optional cleanup/revocation callback invoked unconditionally on session teardown. */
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
  maxPendingConnections?: number;
  maxActiveSessions?: number;
  authTimeoutMs?: number;
  idleTimeoutMs?: number;
  maxSessionMs?: number;
  maxInputBytesPerMessage?: number;
  maxInputBytesPerMinute?: number;
  maxOutputBytesPerSession?: number;
  /** Provider returning per-session ephemeral SSH credentials (never host personal keys). */
  acquireCredential: (claims: CamelotSshGrantClaims, slot: CamelotVmSlotConfig) => Promise<EphemeralSshCredential>;
  /** Optional lifecycle hook invoked when a session closes to reset/clean disposable VM state. */
  onSessionTeardown?: (info: {
    claims: CamelotSshGrantClaims;
    slot: CamelotVmSlotConfig;
    reason: string;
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
  coordinator: CamelotVmSlotCoordinator;
  getMetrics: () => {
    pendingConnections: number;
    activeSessions: number;
    maxPendingConnections: number;
    maxActiveSessions: number;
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
    // Reject non-HTTPS origins unless explicitly whitelisted for loopback test harness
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
  const coordinator = new CamelotVmSlotCoordinator(config.slots);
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

    // Strict exact HTTPS Origin validation (rejects missing or non-exact origins)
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
    let activeCredential: EphemeralSshCredential | null = null;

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

      const credToRevoke = activeCredential;
      activeCredential = null;
      if (credToRevoke?.revoke) {
        void Promise.resolve(credToRevoke.revoke()).catch(() => undefined);
      }

      const claimsSnapshot = activeClaims;
      const slotSnapshot = activeSlot;
      activeClaims = null;
      activeSlot = null;

      if (claimsSnapshot && slotSnapshot) {
        coordinator.releaseSlot(slotSnapshot.slotId, claimsSnapshot.sessionId);
        log({
          ts: new Date().toISOString(),
          event: 'ssh_session_closed',
          grantPrefix: claimsSnapshot.grantId.slice(0, 8),
          vmId: claimsSnapshot.vmId,
          slotId: slotSnapshot.slotId,
          reason,
        });
        if (config.onSessionTeardown) {
          void Promise.resolve(
            config.onSessionTeardown({ claims: claimsSnapshot, slot: slotSnapshot, reason }),
          ).catch(() => undefined);
        }
      }

      if (ws.readyState === ws.OPEN) {
        sendJson(ws, { type: 'status', state: 'closed', message: reason });
      }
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
        const slot = coordinator.getSlot(claims.slotId);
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

        // Enforce exclusive per-game isolation on the slot inside the gateway
        const leaseCheck = coordinator.acquireSlot({
          vmId: slot.vmId,
          sessionId: claims.sessionId,
          teamId: claims.teamId,
          leaseTtlMs: maxSessionMs,
        });
        if (!leaseCheck.ok || leaseCheck.lease.slot.slotId !== slot.slotId) {
          log({
            ts: new Date().toISOString(),
            event: 'ssh_connect_rejected',
            grantPrefix: claims.grantId.slice(0, 8),
            vmId: claims.vmId,
            slotId: slot.slotId,
            reason: 'slot_isolated_busy',
          });
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: 'La instancia aislada ya está ocupada por otra partida. No se comparten terminales entre partidas.',
          });
          cleanup('slot_isolated_busy');
          ws.close(1013, 'slot_busy');
          return;
        }

        if (activeSessions >= maxActive) {
          coordinator.releaseSlot(slot.slotId, claims.sessionId);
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
        activeClaims = claims;
        activeSlot = slot;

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
          message: `Verificando identidad SSH y abriendo PTY aislada (${claims.vmId})...`,
        });

        void (async () => {
          let credential: EphemeralSshCredential;
          try {
            credential = await config.acquireCredential(claims, slot);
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

          if (cleanedUp) {
            if (credential.revoke) {
              void Promise.resolve(credential.revoke()).catch(() => undefined);
            }
            return;
          }
          activeCredential = credential;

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
                message: `PTY aislada abierta (${claims.vmId} · usuario ${slot.user}).`,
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
            privateKey: credential.privateKey,
            ...(credential.passphrase ? { passphrase: credential.passphrase } : {}),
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
    coordinator,
    getMetrics: () => ({
      pendingConnections,
      activeSessions,
      maxPendingConnections: maxPending,
      maxActiveSessions: maxActive,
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
 * Default file-based credential loader for the dedicated gateway daemon:
 * reads ONLY a dedicated ephemeral/per-slot player credential configured via env,
 * never touching user/host SSH directories (~/.ssh).
 */
export function buildDefaultGatewayFromEnv(env: NodeJS.ProcessEnv = process.env): CamelotWsGatewayConfig {
  const grantSecret = (env.CAMELOT_SSH_GRANT_SECRET || '').trim();
  const allowedOrigins = (env.CAMELOT_WS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const slots = loadVmSlotsFromEnv(env);
  const credDir = (env.CAMELOT_SSH_EPHEMERAL_CRED_DIR || '').trim();
  const dedicatedKeyPath = (env.CAMELOT_SSH_PLAYER_KEY_PATH || '').trim();

  return {
    wsPath: '/ws/camelot-ssh',
    grantSecret,
    allowedOrigins,
    slots,
    maxPendingConnections: Number(env.CAMELOT_WS_MAX_PENDING || 4),
    maxActiveSessions: Number(env.CAMELOT_WS_MAX_SESSIONS || 5),
    authTimeoutMs: Number(env.CAMELOT_WS_AUTH_TIMEOUT_MS || 10_000),
    idleTimeoutMs: Number(env.CAMELOT_WS_IDLE_TIMEOUT_MS || 10 * 60 * 1000),
    maxSessionMs: Number(env.CAMELOT_WS_MAX_SESSION_MS || 45 * 60 * 1000),
    acquireCredential: async (claims, slot) => {
      // Prefer per-grant ephemeral key file provisioned into dedicated runtime dir (e.g. /run/t42-ssh-gw)
      if (credDir) {
        const ephemeralPath = `${credDir.replace(/\/+$/, '')}/${claims.grantId}.key`;
        if (fs.existsSync(ephemeralPath)) {
          const privateKey = fs.readFileSync(ephemeralPath);
          return {
            privateKey,
            revoke: () => {
              try {
                fs.unlinkSync(ephemeralPath);
              } catch {
                // ignore already removed
              }
            },
          };
        }
      }
      // Fallback: per-slot isolated player key (explicitly refusing paths under /root or /home)
      const slotKeyPath = env[`CAMELOT_SSH_SLOT_KEY_${slot.slotId.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}`] || dedicatedKeyPath;
      if (!slotKeyPath || slotKeyPath.startsWith('/root/') || slotKeyPath.startsWith('/home/')) {
        throw new Error('No dedicated non-personal SSH player credential configured.');
      }
      const privateKey = fs.readFileSync(slotKeyPath);
      return {
        privateKey,
        ...(env.CAMELOT_SSH_PLAYER_KEY_PASSPHRASE
          ? { passphrase: env.CAMELOT_SSH_PLAYER_KEY_PASSPHRASE }
          : {}),
      };
    },
  };
}
