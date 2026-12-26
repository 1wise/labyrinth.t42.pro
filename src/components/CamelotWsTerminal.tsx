import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  KeyRound,
  Plug,
  Power,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';

export type CamelotVmId = 'psicodelica' | 'taller';

export interface CamelotVmPublicInfo {
  id: CamelotVmId;
  label: string;
  subtitle: string;
  system?: string;
  libvirtDomain?: string;
  resources?: string;
  networkIsolation?: string;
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

interface CamelotWsTerminalProps {
  status: CamelotSshStatusPayload | null;
  statusLoading?: boolean;
  onRefreshStatus?: () => void;
  onSwitchToSimulated?: () => void;
  onSwitchToFullSsh?: () => void;
}

type ConnectionPhase = 'idle' | 'connecting' | 'connected' | 'closed' | 'error';

const MAX_BUFFER_CHARS = 48_000;

/**
 * Strips ANSI/VT100 CSI, OSC, and control sequences so remote PTY output
 * renders cleanly and safely as plain React text (zero innerHTML).
 */
function sanitizeTerminalChunk(raw: string): string {
  // Remove OSC sequences: ESC ] ... (BEL or ST)
  let clean = raw.replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '');
  // Remove CSI sequences: ESC [ ... final byte
  clean = clean.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '');
  // Remove 2-byte ESC sequences
  clean = clean.replace(/\u001b[@-Z\\-_]/g, '');
  // Normalize CRLF -> LF, drop bare CR except overwrite hint, drop BEL
  clean = clean.replace(/\r\n/g, '\n').replace(/\r/g, '').replace(/\u0007/g, '');
  return clean;
}

function appendTerminalOutput(previous: string, rawChunk: string): string {
  const sanitized = sanitizeTerminalChunk(rawChunk);
  if (!sanitized) return previous;
  let next = previous;
  for (let i = 0; i < sanitized.length; i += 1) {
    const ch = sanitized[i];
    if (ch === '\b') {
      if (next.length > 0 && next[next.length - 1] !== '\n') {
        next = next.slice(0, -1);
      }
    } else {
      next += ch;
    }
  }
  if (next.length > MAX_BUFFER_CHARS) {
    next = next.slice(next.length - MAX_BUFFER_CHARS);
  }
  return next;
}

export function CamelotWsTerminal({
  status,
  statusLoading = false,
  onRefreshStatus,
  onSwitchToSimulated,
  onSwitchToFullSsh,
}: CamelotWsTerminalProps) {
  const [selectedVmId, setSelectedVmId] = useState<CamelotVmId>('psicodelica');
  const [accessToken, setAccessToken] = useState('');
  const [phase, setPhase] = useState<ConnectionPhase>('idle');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Selecciona una de las 2 VMs KVM de Camelot y pulsa «Conectar WebSocket SSH».',
  );
  const [terminalText, setTerminalText] = useState<string>('');
  const [commandInput, setCommandInput] = useState<string>('');
  const [connectedVmLabel, setConnectedVmLabel] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const terminalViewportRef = useRef<HTMLDivElement | null>(null);
  const pingIntervalRef = useRef<number | null>(null);

  const selectedVm = status?.vms.find((v) => v.id === selectedVmId) ?? status?.vms[0] ?? null;
  const wsEnabled = Boolean(status?.wsSshEnabled);

  const clearSocket = useCallback((sendClose = true) => {
    if (pingIntervalRef.current !== null) {
      window.clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
    const existing = wsRef.current;
    wsRef.current = null;
    if (existing) {
      try {
        existing.onopen = null;
        existing.onmessage = null;
        existing.onerror = null;
        existing.onclose = null;
        if (sendClose && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
          existing.close(1000, 'client_disconnect');
        }
      } catch {
        // ignore cleanup error
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSocket(true);
    };
  }, [clearSocket]);

  useEffect(() => {
    const el = terminalViewportRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [terminalText]);

  const sendRawInput = useCallback((data: string) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !data) return;
    ws.send(JSON.stringify({ type: 'input', data }));
  }, []);

  const handleDisconnect = useCallback(() => {
    clearSocket(true);
    setPhase('closed');
    setConnectedVmLabel(null);
    setStatusMessage('Sesión WebSocket SSH desconectada por el usuario.');
    onRefreshStatus?.();
  }, [clearSocket, onRefreshStatus]);

  const handleConnect = useCallback(() => {
    if (!status || !status.wsSshEnabled) {
      setPhase('error');
      setStatusMessage(
        'Este servidor no tiene el puente WebSocket SSH habilitado. Abre camelot.t42.pro o activa CAMELOT_WS_SSH_ENABLED=1.',
      );
      return;
    }
    if (status.tokenRequired && !accessToken.trim()) {
      setPhase('error');
      setStatusMessage('Introduce la clave de acceso del puente WebSocket SSH (CAMELOT_WS_SSH_TOKEN).');
      return;
    }

    clearSocket(true);
    setPhase('connecting');
    setConnectedVmLabel(null);
    setStatusMessage(`Abriendo túnel WSS hacia ${selectedVm?.label ?? selectedVmId}...`);
    setTerminalText(
      `[camelot-ws-ssh] Iniciando conexión cifrada hacia ${selectedVm?.label ?? selectedVmId}...\n`,
    );

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsPath = status.wsPath || '/ws/camelot-ssh';
    const wsUrl = `${wsProtocol}//${window.location.host}${wsPath}`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      setPhase('error');
      setStatusMessage('No se pudo inicializar el socket WebSocket en el navegador.');
      return;
    }

    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'connect',
          vmId: selectedVmId,
          cols: 110,
          rows: 30,
          ...(accessToken.trim() ? { token: accessToken.trim() } : {}),
        }),
      );
      pingIntervalRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25_000);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          state?: ConnectionPhase;
          data?: string;
          message?: string;
          vmLabel?: string;
        };
        if (msg.type === 'output' && typeof msg.data === 'string') {
          setTerminalText((prev) => appendTerminalOutput(prev, msg.data!));
          return;
        }
        if (msg.type === 'status') {
          if (msg.state === 'connected') {
            setPhase('connected');
            setConnectedVmLabel(msg.vmLabel || selectedVm?.label || selectedVmId);
            setStatusMessage(msg.message || 'Sesión SSH activa.');
            onRefreshStatus?.();
            window.setTimeout(() => {
              terminalViewportRef.current?.focus();
            }, 60);
          } else if (msg.state === 'connecting') {
            setPhase('connecting');
            setStatusMessage(msg.message || 'Conectando con la VM...');
          } else if (msg.state === 'error') {
            setPhase('error');
            setConnectedVmLabel(null);
            setStatusMessage(msg.message || 'Error en el puente WebSocket SSH.');
            setTerminalText((prev) => `${prev}\n[error] ${msg.message || 'Conexión rechazada.'}\n`);
            onRefreshStatus?.();
          } else if (msg.state === 'closed') {
            setPhase('closed');
            setConnectedVmLabel(null);
            setStatusMessage(msg.message || 'Sesión SSH finalizada.');
            setTerminalText((prev) => `${prev}\n[closed] ${msg.message || 'Sesión cerrada.'}\n`);
            onRefreshStatus?.();
          }
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onerror = () => {
      setPhase('error');
      setStatusMessage(
        'Error de transporte WebSocket. Verifica que Nginx en Camelot proxya /ws/camelot-ssh con Upgrade.',
      );
    };

    ws.onclose = () => {
      clearSocket(false);
      setConnectedVmLabel(null);
      setPhase((prev) => (prev === 'error' ? 'error' : 'closed'));
      onRefreshStatus?.();
    };
  }, [accessToken, clearSocket, onRefreshStatus, selectedVm?.label, selectedVmId, status]);

  const handleTerminalKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (phase !== 'connected') return;
    if (event.metaKey) return;

    if (event.ctrlKey) {
      const lower = event.key.toLowerCase();
      if (lower === 'c') {
        event.preventDefault();
        sendRawInput('\x03');
        return;
      }
      if (lower === 'd') {
        event.preventDefault();
        sendRawInput('\x04');
        return;
      }
      if (lower === 'l') {
        event.preventDefault();
        sendRawInput('\x0c');
        return;
      }
      if (lower === 'z') {
        event.preventDefault();
        sendRawInput('\x1a');
        return;
      }
      return;
    }

    const specialMap: Record<string, string> = {
      Enter: '\r',
      Backspace: '\x7f',
      Tab: '\t',
      Escape: '\x1b',
      ArrowUp: '\x1b[A',
      ArrowDown: '\x1b[B',
      ArrowRight: '\x1b[C',
      ArrowLeft: '\x1b[D',
      Home: '\x1b[H',
      End: '\x1b[F',
      Delete: '\x1b[3~',
    };

    if (event.key in specialMap) {
      event.preventDefault();
      sendRawInput(specialMap[event.key]);
      return;
    }

    if (event.key.length === 1) {
      event.preventDefault();
      sendRawInput(event.key);
    }
  };

  const handleSubmitCommandBar = () => {
    if (phase !== 'connected') return;
    sendRawInput(`${commandInput}\r`);
    setCommandInput('');
  };

  return (
    <div className="space-y-4">
      {/* Node Status & VM Selector */}
      <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-terminal text-[11px] uppercase tracking-wider text-[#52B788]">
              Edición 2 · Bare-Metal WebSocket SSH (Camelot KVM/QEMU)
            </p>
            <h2 className="mt-1 text-base font-semibold text-[#E8E6E1]">
              Terminal SSH real en navegador contra las 2 VMs de Camelot
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#939DA7]">
              Conecta mediante <code className="text-[#E8E6E1]">wss://camelot.t42.pro/ws/camelot-ssh</code> directamente
              a la VM KVM elegida sin exponer claves privadas al navegador ni permitir destinos arbitrarios.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-md border px-2.5 py-1 font-terminal text-[11px] ${
                wsEnabled
                  ? 'border-[#52B788]/50 bg-[#52B788]/10 text-[#52B788]'
                  : 'border-[#E5A93C]/50 bg-[#E5A93C]/10 text-[#E5A93C]'
              }`}
            >
              {wsEnabled
                ? `Puente activo · ${status?.activeSessions ?? 0}/${status?.maxSessions ?? 10} sesiones`
                : `Nodo actual: ${status?.hostLabel || 'excalibur'} (simulado)`}
            </span>
            {onRefreshStatus && (
              <button
                type="button"
                onClick={onRefreshStatus}
                disabled={statusLoading}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#2E3841] bg-[#111519] px-2.5 py-1 text-xs text-[#C8CFD6] hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-50"
                title="Comprobar estado del puente WebSocket SSH"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${statusLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Actualizar
              </button>
            )}
          </div>
        </div>

        {/* Notice when WS SSH bridge is disabled or pending key configuration */}
        {status && !status.wsSshEnabled && (
          <div className="rounded-lg border border-[#E5A93C]/40 bg-[#E5A93C]/10 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" aria-hidden="true" />
              <div className="space-y-1 text-xs text-[#F2DFB4]">
                <p className="font-semibold text-[#F6D58E]">
                  {status.platformMode === 'ovh_baremetal' || status.platformMode === 'camelot_ws_ssh'
                    ? `Camelot (${status.platformMode}) está activo, pero falta activar el puente WebSocket SSH.`
                    : `Este servidor (${status.hostLabel} · modo ${status.platformMode}) sirve la edición Web Simulada.`}
                </p>
                <p className="leading-relaxed text-[#E5D4AF]">
                  {status.platformMode === 'ovh_baremetal' || status.platformMode === 'camelot_ws_ssh' ? (
                    <>
                      Activa <code className="text-[#FFF3D6]">CAMELOT_WS_SSH_ENABLED=1</code> y apunta{' '}
                      <code className="text-[#FFF3D6]">CAMELOT_SSH_PRIVATE_KEY_PATH</code> a la clave autorizada en{' '}
                      <code className="text-[#FFF3D6]">t42-psicodelica</code> (172.31.42.2) y{' '}
                      <code className="text-[#FFF3D6]">t42-fedora</code> (172.31.43.2), y reinicia{' '}
                      <code className="text-[#FFF3D6]">t42-labyrinth.service</code>.
                    </>
                  ) : (
                    <>
                      El puente WebSocket SSH está apagado aquí por diseño para mantener aislados Excalibur (simulado) y
                      Camelot (bare-metal KVM). Para abrir sesiones PTY reales en el navegador, entra en{' '}
                      <code className="text-[#FFF3D6]">https://camelot.t42.pro</code> con{' '}
                      <code className="text-[#FFF3D6]">CAMELOT_WS_SSH_ENABLED=1</code>.
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href="https://camelot.t42.pro"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-[#E5A93C] px-3 py-1.5 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955]"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Abrir camelot.t42.pro
              </a>
              {onSwitchToSimulated && (
                <button
                  type="button"
                  onClick={onSwitchToSimulated}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#37424D] bg-[#111519] px-3 py-1.5 text-xs font-medium text-[#E8E6E1] hover:border-[#E5A93C] hover:text-[#E5A93C]"
                >
                  Usar SSH simulado (Excalibur)
                </button>
              )}
              {onSwitchToFullSsh && (
                <button
                  type="button"
                  onClick={onSwitchToFullSsh}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#37424D] bg-[#111519] px-3 py-1.5 text-xs font-medium text-[#E8E6E1] hover:border-[#52B788] hover:text-[#52B788]"
                >
                  Ver Full Bare-Metal · Solo SSH
                </button>
              )}
            </div>
          </div>
        )}

        {/* Two KVM VMs selector */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            status?.vms ?? [
              {
                id: 'psicodelica' as const,
                label: 'VM Psicodélica · Alpine 3.25.1',
                subtitle: 'Entorno /subroot · snapshot clean-tea-zero · red aislada sin ruta a Internet',
                system: 'Alpine 3.25.1',
                libvirtDomain: 't42-psicodelica',
                resources: '2 vCPU · 2 GiB RAM',
                networkIsolation: 'Red aislada · sin ruta a Internet',
                user: 'angelito',
                publicPort: 2222,
                wsReady: false,
                directSshCmd: 'ssh -p 2222 angelito@camelot.t42.pro',
              },
              {
                id: 'taller' as const,
                label: 'VM Taller · Fedora 45',
                subtitle: 'Laboratorio general KVM · red aislada separada de Psicodélica',
                system: 'Fedora 45',
                libvirtDomain: 't42-fedora',
                resources: '2 vCPU · 4 GiB RAM',
                networkIsolation: 'Red aislada · separada de Psicodélica',
                user: 't42admin',
                publicPort: 2223,
                wsReady: false,
                directSshCmd: 'ssh -p 2223 t42admin@camelot.t42.pro',
              },
            ]
          ).map((vm) => {
            const isSelected = selectedVmId === vm.id;
            return (
              <button
                key={vm.id}
                type="button"
                disabled={phase === 'connected' || phase === 'connecting'}
                onClick={() => setSelectedVmId(vm.id)}
                className={`rounded-lg border p-3.5 text-left transition-colors disabled:opacity-60 ${
                  isSelected
                    ? 'border-[#52B788] bg-[#13221C]'
                    : 'border-[#262E35] bg-[#111519] hover:border-[#3A4652]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8E6E1]">
                    <Server className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                    {vm.label}
                  </span>
                  <span
                    className={`font-terminal text-[10px] ${
                      vm.wsReady ? 'text-[#52B788]' : 'text-[#939DA7]'
                    }`}
                  >
                    {vm.wsReady ? 'LISTA WSS' : vm.libvirtDomain || `TCP :${vm.publicPort}`}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#939DA7]">{vm.subtitle}</p>
                <p className="mt-2 font-terminal text-[11px] text-[#C8CFD6]">
                  {vm.resources ? `${vm.resources} · ` : ''}
                  Usuario: <span className="text-[#E5A93C]">{vm.user}</span> · Directo:{' '}
                  <span className="text-[#52B788]">:{vm.publicPort}</span>
                </p>
              </button>
            );
          })}
        </div>

        {/* Optional Bridge Token + Action Controls */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#222A31] pt-3">
          {status?.tokenRequired ? (
            <label className="flex-1 min-w-[220px] space-y-1">
              <span className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#E5A93C]">
                <KeyRound className="h-3 w-3" aria-hidden="true" />
                Clave de acceso WebSocket SSH
              </span>
              <input
                type="password"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder="Introduce el token del puente Camelot"
                disabled={phase === 'connected' || phase === 'connecting'}
                className="w-full rounded-md border border-[#313B44] bg-[#0D1013] px-3 py-1.5 font-terminal text-xs text-[#E8E6E1] placeholder:text-[#66717C] focus:border-[#52B788] focus:outline-none"
              />
            </label>
          ) : (
            <div className="inline-flex items-center gap-2 text-[11px] text-[#939DA7]">
              <ShieldCheck className="h-4 w-4 text-[#52B788]" aria-hidden="true" />
              <span>
                Destinos fijos del servidor · clave SSH solo en Camelot · límite {status?.maxSessions ?? 10} sesiones
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {phase !== 'connected' ? (
              <button
                type="button"
                onClick={handleConnect}
                disabled={!wsEnabled || phase === 'connecting'}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#52B788] px-3.5 py-1.5 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#65C798] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plug className="h-3.5 w-3.5" aria-hidden="true" />
                {phase === 'connecting' ? 'Conectando...' : 'Conectar WebSocket SSH'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#D96B52] px-3.5 py-1.5 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#E57D65]"
              >
                <Power className="h-3.5 w-3.5" aria-hidden="true" />
                Desconectar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live PTY Terminal Console */}
      <div className="overflow-hidden rounded-xl border border-[#262E35] bg-[#0C0F12]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222A31] bg-[#14191E] px-4 py-2.5">
          <div className="flex items-center gap-2 font-terminal text-xs">
            <Terminal className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
            <span className="text-[#E8E6E1]">
              {connectedVmLabel ? `PTY activa · ${connectedVmLabel}` : 'Consola WebSocket SSH · Camelot'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={phase !== 'connected'}
              onClick={() => sendRawInput('\x03')}
              className="rounded border border-[#2E3841] bg-[#0F1317] px-2 py-1 font-terminal text-[11px] text-[#C8CFD6] hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-40"
            >
              Ctrl+C
            </button>
            <button
              type="button"
              disabled={phase !== 'connected'}
              onClick={() => sendRawInput('\x04')}
              className="rounded border border-[#2E3841] bg-[#0F1317] px-2 py-1 font-terminal text-[11px] text-[#C8CFD6] hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-40"
            >
              Ctrl+D
            </button>
            <button
              type="button"
              onClick={() => setTerminalText('')}
              className="inline-flex items-center gap-1 rounded border border-[#2E3841] bg-[#0F1317] px-2 py-1 font-terminal text-[11px] text-[#939DA7] hover:text-[#E8E6E1]"
              title="Limpiar pantalla local"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Limpiar
            </button>
          </div>
        </div>

        <div className="border-b border-[#1D232A] bg-[#101418] px-4 py-2 font-terminal text-[11px] text-[#939DA7]">
          Estado:{' '}
          <span
            className={
              phase === 'connected'
                ? 'text-[#52B788]'
                : phase === 'error'
                  ? 'text-[#E57D65]'
                  : 'text-[#E5A93C]'
            }
          >
            {statusMessage}
          </span>
        </div>

        <div
          ref={terminalViewportRef}
          tabIndex={0}
          onKeyDown={handleTerminalKeyDown}
          aria-label="Terminal interactiva WebSocket SSH hacia Camelot"
          className="h-[340px] overflow-y-auto p-4 font-terminal text-xs leading-relaxed text-[#D8E2DC] whitespace-pre-wrap break-words focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#52B788]/60"
        >
          {terminalText ||
            'Haz clic en «Conectar WebSocket SSH» para abrir una PTY real en la VM KVM seleccionada.\nUna vez conectado, haz clic aquí para escribir directamente o usa la barra de comandos inferior.'}
        </div>

        {/* Mobile / Paste-friendly command bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmitCommandBar();
          }}
          className="flex items-center gap-2 border-t border-[#222A31] bg-[#13181C] px-3 py-2.5"
        >
          <span className="font-terminal text-xs text-[#52B788]" aria-hidden="true">
            $
          </span>
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            disabled={phase !== 'connected'}
            placeholder={
              phase === 'connected'
                ? 'Escribe un comando y pulsa Enter (o teclea directamente en la consola)...'
                : 'Conecta primero a una VM de Camelot para enviar comandos...'
            }
            className="flex-1 bg-transparent font-terminal text-xs text-[#E8E6E1] placeholder:text-[#66717C] focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={phase !== 'connected'}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#313B44] bg-[#1A2127] px-2.5 py-1 font-terminal text-[11px] text-[#E8E6E1] hover:border-[#52B788] hover:text-[#52B788] disabled:opacity-40"
          >
            <Send className="h-3 w-3" aria-hidden="true" />
            Enviar
          </button>
        </form>
      </div>
    </div>
  );
}
