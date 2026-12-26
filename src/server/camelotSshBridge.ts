/**
 * camelotSshBridge.ts — Puente WebSocket -> SSH real para Camelot Bare-Metal (KVM/QEMU)
 *
 * Arquitectura de 3 ediciones de labyrinth.t42.pro / camelot.t42.pro:
 *   1) Excalibur Web (`excalibur_web`)      : SSH simulado en navegador (sin abrir sockets SSH).
 *   2) Camelot Bare-Metal (`camelot_ws_ssh`): Puente WebSocket (/ws/camelot-ssh) hacia las 2 VMs KVM reales
 *                                             de Camelot (`psicodelica` y `fedora_general`).
 *   3) Full Bare-Metal (Solo SSH)           : Conexion directa desde terminal nativa (`ssh -p 2222/2223`).
 *
 * Controles de seguridad integrados:
 *   - Desactivado por defecto salvo `CAMELOT_WS_SSH_ENABLED=1` en el `.env` de Camelot.
 *   - Lista blanca estricta de destinos (`psicodelica` | `fedora_general`): el cliente NUNCA envia
 *     host, IP, puerto, usuario ni clave privada; todo se resuelve exclusivamente desde `process.env`.
 *   - Validacion de cabecera `Origin` en el handshake HTTP Upgrade.
 *   - Token opcional `CAMELOT_WS_SSH_TOKEN` validado en tiempo constante (`crypto.timingSafeEqual`).
 *   - Limite de sesiones simultaneas (por defecto 10), timeout de inactividad (15 min) y duracion maxima (60 min).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import type http from 'node:http';
import type { Duplex } from 'node:stream';
import { Client as SshClient, type ClientChannel } from 'ssh2';
import { WebSocketServer, type WebSocket } from 'ws';

export type CamelotVmId = 'psicodelica' | 'taller';

export interface CamelotVmPublicInfo {
  id: CamelotVmId;
  label: string;
  subtitle: string;
  system: string;
  libvirtDomain: string;
  resources: string;
  networkIsolation: string;
  user: string;
  publicPort: number;
  wsReady: boolean;
  directSshCmd: string;
}

export interface CamelotSshStatusPayload {
  ok: true;
  platformMode: string;
  hostLabel: string;
  wsSshEnabled: boolean;
  wsPath: string;
  tokenRequired: boolean;
  activeSessions: number;
  maxSessions: number;
  sshPublicHost: string;
  privateKeyConfigured: boolean;
  vms: CamelotVmPublicInfo[];
}

interface InternalVmTarget {
  id: CamelotVmId;
  label: string;
  subtitle: string;
  system: string;
  libvirtDomain: string;
  resources: string;
  networkIsolation: string;
  host: string;
  port: number;
  user: string;
  publicPort: number;
}

function normalizeVmId(raw: string): CamelotVmId | null {
  if (raw === 'psicodelica') return 'psicodelica';
  if (raw === 'taller' || raw === 'fedora_general') return 'taller';
  return null;
}
const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_SESSION_MS = 60 * 60 * 1000;
const MAX_INPUT_BYTES = 4096;

let activeWsSshSessions = 0;

function parseBoundedPort(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  if (Number.isInteger(n) && n >= 1 && n <= 65535) return n;
  return fallback;
}

function getMaxSessions(): number {
  const n = Number(process.env.CAMELOT_WS_SSH_MAX_SESSIONS);
  if (Number.isInteger(n) && n >= 1 && n <= 32) return n;
  return 10;
}

function isWsSshFlagEnabled(): boolean {
  const raw = (process.env.CAMELOT_WS_SSH_ENABLED || '').trim().toLowerCase();
  return raw === '1' || raw === 'true' || raw === 'yes' || raw === 'on';
}

function getPublicSshHost(): string {
  return (
    process.env.CAMELOT_SSH_PUBLIC_HOST ||
    process.env.T42_SSH_HOST ||
    'camelot.t42.pro'
  ).trim();
}

function getConfiguredPrivateKeyPath(): string {
  return (process.env.CAMELOT_SSH_PRIVATE_KEY_PATH || '').trim();
}

function hasReadablePrivateKey(): boolean {
  const keyPath = getConfiguredPrivateKeyPath();
  if (!keyPath) return false;
  try {
    const stat = fs.statSync(keyPath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}

function getConfiguredVmTargets(): Record<CamelotVmId, InternalVmTarget> {
  return {
    psicodelica: {
      id: 'psicodelica',
      label: 'VM Psicodélica · Alpine 3.25.1',
      subtitle: 'Entorno /subroot · snapshot clean-tea-zero · red aislada sin ruta a Internet',
      system: 'Alpine 3.25.1',
      libvirtDomain: 't42-psicodelica',
      resources: '2 vCPU · 2 GiB RAM',
      networkIsolation: 'Red aislada · sin ruta a Internet',
      host: (process.env.CAMELOT_VM_PSICODELICA_HOST || '172.31.42.2').trim(),
      port: parseBoundedPort(process.env.CAMELOT_VM_PSICODELICA_PORT, 22),
      user: (process.env.CAMELOT_VM_PSICODELICA_USER || 'angelito').trim() || 'angelito',
      publicPort: parseBoundedPort(process.env.CAMELOT_VM_PSICODELICA_PUBLIC_PORT, 2222),
    },
    taller: {
      id: 'taller',
      label: 'VM Taller · Fedora 45',
      subtitle: 'Laboratorio general KVM · red aislada separada de Psicodélica',
      system: 'Fedora 45',
      libvirtDomain: 't42-fedora',
      resources: '2 vCPU · 4 GiB RAM',
      networkIsolation: 'Red aislada · separada de Psicodélica',
      host: (
        process.env.CAMELOT_VM_TALLER_HOST ||
        process.env.CAMELOT_VM_FEDORA_HOST ||
        '172.31.43.2'
      ).trim(),
      port: parseBoundedPort(
        process.env.CAMELOT_VM_TALLER_PORT || process.env.CAMELOT_VM_FEDORA_PORT,
        22,
      ),
      user:
        (
          process.env.CAMELOT_VM_TALLER_USER ||
          process.env.CAMELOT_VM_FEDORA_USER ||
          't42admin'
        ).trim() || 't42admin',
      publicPort: parseBoundedPort(
        process.env.CAMELOT_VM_TALLER_PUBLIC_PORT || process.env.CAMELOT_VM_FEDORA_PUBLIC_PORT,
        2223,
      ),
    },
  };
}

function constantTimeTokenMatch(expected: string, candidate: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(candidate, 'utf8');
  if (a.length !== b.length) {
    // Still run timingSafeEqual on equal-length dummy buffer to avoid timing leak
    crypto.timingSafeEqual(a, Buffer.alloc(a.length));
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function isAllowedWsOrigin(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // Non-browser CLI or same-origin tool without Origin header
  try {
    const parsed = new URL(origin);
    const reqHostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '')
      .toString()
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (reqHostHeader && parsed.host.toLowerCase() === reqHostHeader) {
      return true;
    }
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 't42.pro' ||
        parsed.hostname.endsWith('.t42.pro') ||
        parsed.hostname === 'malapinta.es' ||
        parsed.hostname.endsWith('.malapinta.es') ||
        parsed.hostname === '1wise.es' ||
        parsed.hostname.endsWith('.1wise.es'))
    ) {
      return true;
    }
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function getCamelotSshStatus(params: {
  platformMode: string;
  hostLabel: string;
}): CamelotSshStatusPayload {
  const enabledFlag = isWsSshFlagEnabled();
  const keyReady = hasReadablePrivateKey();
  const publicHost = getPublicSshHost();
  const targets = getConfiguredVmTargets();
  const tokenRequired = Boolean((process.env.CAMELOT_WS_SSH_TOKEN || '').trim());

  const vms: CamelotVmPublicInfo[] = (['psicodelica', 'taller'] as CamelotVmId[]).map((id) => {
    const t = targets[id];
    const wsReady = Boolean(enabledFlag && keyReady && t.host);
    return {
      id: t.id,
      label: t.label,
      subtitle: t.subtitle,
      system: t.system,
      libvirtDomain: t.libvirtDomain,
      resources: t.resources,
      networkIsolation: t.networkIsolation,
      user: t.user,
      publicPort: t.publicPort,
      wsReady,
      directSshCmd: `ssh -p ${t.publicPort} ${t.user}@${publicHost}`,
    };
  });

  return {
    ok: true,
    platformMode: params.platformMode,
    hostLabel: params.hostLabel,
    wsSshEnabled: Boolean(enabledFlag && keyReady && vms.some((v) => v.wsReady)),
    wsPath: '/ws/camelot-ssh',
    tokenRequired,
    activeSessions: activeWsSshSessions,
    maxSessions: getMaxSessions(),
    sshPublicHost: publicHost,
    privateKeyConfigured: keyReady,
    vms,
  };
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function attachCamelotSshWebSocket(httpServer: http.Server): void {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024,
  });

  httpServer.on('upgrade', (req: http.IncomingMessage, socket: Duplex, head: Buffer) => {
    let pathname = '';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      return;
    }

    if (pathname !== '/ws/camelot-ssh') {
      return;
    }

    if (!isAllowedWsOrigin(req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws: WebSocket) => {
    let sshClient: SshClient | null = null;
    let shellStream: ClientChannel | null = null;
    let sessionCounted = false;
    let cleanedUp = false;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    let maxLifeTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = (reason?: string) => {
      if (cleanedUp) return;
      cleanedUp = true;
      if (idleTimer) clearTimeout(idleTimer);
      if (maxLifeTimer) clearTimeout(maxLifeTimer);
      if (sessionCounted) {
        activeWsSshSessions = Math.max(0, activeWsSshSessions - 1);
        sessionCounted = false;
      }
      if (shellStream) {
        try {
          shellStream.end();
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
      if (reason && ws.readyState === ws.OPEN) {
        sendJson(ws, { type: 'status', state: 'closed', message: reason });
      }
    };

    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        cleanup('Sesión SSH cerrada por inactividad (15 min).');
        try {
          ws.close(1000, 'idle_timeout');
        } catch {
          // ignore
        }
      }, IDLE_TIMEOUT_MS);
    };

    ws.on('close', () => cleanup());
    ws.on('error', () => cleanup());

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
        if (sshClient || shellStream) {
          sendJson(ws, { type: 'status', state: 'error', message: 'Ya hay una sesión SSH activa en este socket.' });
          return;
        }

        if (!isWsSshFlagEnabled()) {
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message:
              'El puente WebSocket SSH no está activo en este nodo (este servidor opera en modo Excalibur simulado). Abre camelot.t42.pro o activa CAMELOT_WS_SSH_ENABLED=1 en Camelot.',
          });
          ws.close(1008, 'ws_ssh_disabled');
          return;
        }

        const expectedToken = (process.env.CAMELOT_WS_SSH_TOKEN || '').trim();
        if (expectedToken) {
          const suppliedToken = typeof msg.token === 'string' ? msg.token.trim() : '';
          if (!suppliedToken || !constantTimeTokenMatch(expectedToken, suppliedToken)) {
            sendJson(ws, {
              type: 'status',
              state: 'error',
              message: 'Clave de acceso al puente WebSocket SSH incorrecta o ausente.',
            });
            ws.close(1008, 'unauthorized');
            return;
          }
        }

        const requestedVmId = typeof msg.vmId === 'string' ? msg.vmId.trim() : '';
        const vmId = normalizeVmId(requestedVmId);
        if (!vmId) {
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: 'VM destino no permitida. Solo se admiten psicodelica (t42-psicodelica) o taller (t42-fedora).',
          });
          ws.close(1008, 'invalid_vm');
          return;
        }
        const target = getConfiguredVmTargets()[vmId];
        if (!target.host) {
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: `La VM «${target.label}» no tiene IP/host configurado en el .env de Camelot.`,
          });
          ws.close(1011, 'vm_not_configured');
          return;
        }

        const keyPath = getConfiguredPrivateKeyPath();
        let privateKey: Buffer;
        try {
          privateKey = fs.readFileSync(keyPath);
        } catch {
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: 'No se pudo leer la clave SSH privada configurada en CAMELOT_SSH_PRIVATE_KEY_PATH.',
          });
          ws.close(1011, 'key_unreadable');
          return;
        }

        const maxSessions = getMaxSessions();
        if (activeWsSshSessions >= maxSessions) {
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: `Límite de sesiones WebSocket SSH simultáneas alcanzado (${maxSessions}). Intenta de nuevo en unos minutos.`,
          });
          ws.close(1013, 'capacity_reached');
          return;
        }

        activeWsSshSessions += 1;
        sessionCounted = true;
        resetIdleTimer();
        maxLifeTimer = setTimeout(() => {
          cleanup('Duración máxima de sesión WebSocket SSH alcanzada (60 min).');
          try {
            ws.close(1000, 'max_lifetime');
          } catch {
            // ignore
          }
        }, MAX_SESSION_MS);

        const cols = clampInt(msg.cols, 40, 240, 100);
        const rows = clampInt(msg.rows, 12, 80, 28);

        sendJson(ws, {
          type: 'status',
          state: 'connecting',
          vmId,
          vmLabel: target.label,
          message: `Conectando por SSH hacia ${target.label} (${target.user}@${vmId})...`,
        });

        const client = new SshClient();
        sshClient = client;

        client.on('ready', () => {
          if (cleanedUp) {
            client.end();
            return;
          }
          client.shell(
            {
              term: 'xterm-256color',
              cols,
              rows,
            },
            (err, stream) => {
              if (err || !stream) {
                sendJson(ws, {
                  type: 'status',
                  state: 'error',
                  message: `No se pudo abrir PTY en ${target.label}: ${err?.message || 'error desconocido'}`,
                });
                cleanup();
                ws.close(1011, 'shell_failed');
                return;
              }
              shellStream = stream;
              sendJson(ws, {
                type: 'status',
                state: 'connected',
                vmId,
                vmLabel: target.label,
                message: `Conectado a ${target.label} (${target.user}) vía WebSocket SSH en Camelot.`,
              });

              stream.on('data', (chunk: Buffer) => {
                resetIdleTimer();
                sendJson(ws, { type: 'output', data: chunk.toString('utf8') });
              });
              stream.stderr?.on('data', (chunk: Buffer) => {
                resetIdleTimer();
                sendJson(ws, { type: 'output', data: chunk.toString('utf8') });
              });
              stream.on('close', () => {
                cleanup(`Sesión SSH finalizada en ${target.label}.`);
                try {
                  ws.close(1000, 'ssh_closed');
                } catch {
                  // ignore
                }
              });
            },
          );
        });

        client.on('error', (err) => {
          sendJson(ws, {
            type: 'status',
            state: 'error',
            message: `Error de conexión SSH con ${target.label}: ${err.message}`,
          });
          cleanup();
          try {
            ws.close(1011, 'ssh_error');
          } catch {
            // ignore
          }
        });

        client.on('end', () => {
          cleanup(`Conexión cerrada por ${target.label}.`);
        });

        const passphrase = process.env.CAMELOT_SSH_PRIVATE_KEY_PASSPHRASE;
        client.connect({
          host: target.host,
          port: target.port,
          username: target.user,
          privateKey,
          ...(passphrase ? { passphrase } : {}),
          readyTimeout: 12_000,
          keepaliveInterval: 20_000,
          keepaliveCountMax: 3,
        });
        return;
      }

      if (type === 'input') {
        if (!shellStream) return;
        const data = typeof msg.data === 'string' ? msg.data : '';
        if (!data || Buffer.byteLength(data, 'utf8') > MAX_INPUT_BYTES) return;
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
}
