import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Lock,
  Plug,
  Power,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { RecreatedWorldContent } from '../types/game';

export type CamelotVmId = 'psicodelica' | 'taller';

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

export interface CamelotSshStatusPayload {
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
  lifecycleAuthorityMode?: 'single_authority';
  lifecycleDriverReady?: boolean;
  serverSessionTallerAuthorized?: boolean;
  vms: CamelotVmPublicCatalogEntry[];
}

interface CamelotWsTerminalProps {
  status: CamelotSshStatusPayload | null;
  statusLoading?: boolean;
  sessionId: string;
  teamId?: string;
  worldToken?: string | null;
  onWorldTokenIssued?: (token: string) => void;
  recreatedWorld?: RecreatedWorldContent | null;
  journeyRevision?: number;
  profileId?: string;
  tallerUnlocked: boolean;
  phase2Completed: boolean;
  onRefreshStatus?: () => void;
  onSwitchToSimulated?: () => void;
  onSwitchToFullSsh?: () => void;
}

type ConnectionPhase = 'idle' | 'requesting_grant' | 'connecting' | 'connected' | 'closed' | 'error';

const MAX_BUFFER_CHARS = 48_000;

/**
 * Strips ANSI/VT100 CSI, OSC, and control sequences so remote PTY output
 * renders cleanly and safely as plain React text (zero innerHTML).
 */
function sanitizeTerminalChunk(raw: string): string {
  let clean = raw.replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '');
  clean = clean.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '');
  clean = clean.replace(/\u001b[@-Z\\-_]/g, '');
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
  sessionId,
  teamId,
  worldToken = null,
  onWorldTokenIssued,
  recreatedWorld,
  journeyRevision,
  profileId,
  tallerUnlocked,
  phase2Completed,
  onRefreshStatus,
  onSwitchToSimulated,
  onSwitchToFullSsh,
}: CamelotWsTerminalProps) {
  const [selectedVmId, setSelectedVmId] = useState<CamelotVmId>('psicodelica');
  const [phase, setPhase] = useState<ConnectionPhase>('idle');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Solicita un pase efímero de un solo uso para abrir una PTY aislada en Psicodélica.',
  );
  const [terminalText, setTerminalText] = useState<string>('');
  const [commandInput, setCommandInput] = useState<string>('');
  const [connectedSlotLabel, setConnectedSlotLabel] = useState<string | null>(null);
  const [manifestBadge, setManifestBadge] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const activeSlotIdRef = useRef<string | null>(null);
  const terminalViewportRef = useRef<HTMLDivElement | null>(null);
  const pingIntervalRef = useRef<number | null>(null);

  const vms: CamelotVmPublicCatalogEntry[] = status?.vms ?? [
    {
      id: 'psicodelica',
      label: 'VM Psicodélica · Alpine',
      subtitle: 'Instancia descartable no privilegiada en red aislada sin ruta a Internet (snapshot limpio al cierre)',
      system: 'Alpine Linux (aislada)',
      playerUser: 'angelito',
      requiresPhaseUnlock: false,
      phaseRequirementLabel: 'Disponible con partida autorizada (Fase I / II)',
      isolationMode: 'disposable_single',
      availableSlots: 0,
      totalSlots: 0,
      wsReady: false,
    },
    {
      id: 'taller',
      label: 'VM Taller · Fedora',
      subtitle: 'Habilitada únicamente al superar la fase correspondiente · cuenta no administrativa dedicada',
      system: 'Fedora (aislada, separada de Psicodélica)',
      playerUser: 'tallerista',
      requiresPhaseUnlock: true,
      phaseRequirementLabel: 'Requiere superar la fase previa antes de desbloquear Taller',
      isolationMode: 'disposable_single',
      availableSlots: 0,
      totalSlots: 0,
      wsReady: false,
    },
  ];

  const selectedVm = vms.find((v) => v.id === selectedVmId) ?? vms[0];
  const serverVerifiedTaller =
    typeof status?.serverSessionTallerAuthorized === 'boolean'
      ? status.serverSessionTallerAuthorized
      : tallerUnlocked && phase2Completed;
  const isSelectedVmLocked = selectedVm.id === 'taller' && !serverVerifiedTaller;
  const wsEnabled = Boolean(status?.wsSshEnabled);

  const releaseSlotOnServer = useCallback(
    (slotId: string | null) => {
      if (!slotId) return;
      void fetch('/api/camelot/ssh-release', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, teamId, slotId }),
      }).catch(() => undefined);
    },
    [sessionId, teamId],
  );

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
      const slotId = activeSlotIdRef.current;
      activeSlotIdRef.current = null;
      clearSocket(true);
      releaseSlotOnServer(slotId);
    };
  }, [clearSocket, releaseSlotOnServer]);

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
    const slotId = activeSlotIdRef.current;
    activeSlotIdRef.current = null;
    clearSocket(true);
    releaseSlotOnServer(slotId);
    setPhase('closed');
    setConnectedSlotLabel(null);
    setStatusMessage('Sesión SSH cerrada, credencial efímera revocada e instancia liberada.');
    onRefreshStatus?.();
  }, [clearSocket, onRefreshStatus, releaseSlotOnServer]);

  const handleConnect = useCallback(async () => {
    if (!status || !status.wsSshEnabled) {
      setPhase('error');
      setStatusMessage(
        'La pasarela WebSocket SSH dedicada no está activa en este nodo. Usa Excalibur (simulado) o la beta validada de Camelot.',
      );
      return;
    }
    if (isSelectedVmLocked) {
      setPhase('error');
      setStatusMessage('El Taller Fedora solo se habilita tras superar la fase previa.');
      return;
    }

    clearSocket(true);
    setPhase('requesting_grant');
    setConnectedSlotLabel(null);
    setManifestBadge(null);
    setStatusMessage(`Solicitando autorización de un solo uso para ${selectedVm.label}...`);
    setTerminalText(
      `[camelot-ws-gw] Solicitando pase efímero HMAC vinculado a la partida y manifiesto t42-subroot-v1 (${selectedVm.id})...\n`,
    );

    let grantResponse: {
      ok?: boolean;
      grant?: string;
      slotId?: string;
      allowedUser?: string;
      wsPath?: string;
      expedienteId?: string;
      journeyRevision?: number;
      manifestSha256?: string;
      worldToken?: string;
      error?: string;
    };
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (worldToken) {
        headers.Authorization = `Bearer ${worldToken}`;
      }
      const resp = await fetch(status.grantEndpoint || '/api/camelot/ssh-grant', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          sessionId,
          teamId,
          vmId: selectedVmId,
          recreatedWorld: recreatedWorld ?? null,
          journeyRevision,
          profileId,
          accessMode: 'ws_ssh',
        }),
      });
      grantResponse = (await resp.json()) as typeof grantResponse;
      if (grantResponse.worldToken) {
        onWorldTokenIssued?.(grantResponse.worldToken);
      }
      if (!resp.ok || !grantResponse.ok || !grantResponse.grant) {
        setPhase('error');
        setStatusMessage(grantResponse.error || 'Autorización rechazada por el servidor.');
        setTerminalText((prev) => `${prev}[denegado] ${grantResponse.error || 'Sin pase autorizado.'}\n`);
        return;
      }
    } catch {
      setPhase('error');
      setStatusMessage('No se pudo obtener la autorización temporal desde /api/camelot/ssh-grant.');
      return;
    }

    activeSlotIdRef.current = grantResponse.slotId || null;
    if (grantResponse.expedienteId) {
      const revSuffix = grantResponse.journeyRevision ? ` · j.${grantResponse.journeyRevision}` : '';
      const shaSuffix = grantResponse.manifestSha256 ? ` · ${grantResponse.manifestSha256.slice(0, 10)}` : '';
      setManifestBadge(`${grantResponse.expedienteId}${revSuffix}${shaSuffix}`);
    }
    setPhase('connecting');
    setStatusMessage(`Materializando /subroot y conectando a la pasarela dedicada (${grantResponse.slotId})...`);

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsPath = grantResponse.wsPath || status.wsPath || '/ws/camelot-ssh';
    const wsUrl = `${wsProtocol}//${window.location.host}${wsPath}`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      releaseSlotOnServer(activeSlotIdRef.current);
      activeSlotIdRef.current = null;
      setPhase('error');
      setStatusMessage('No se pudo inicializar el socket WebSocket.');
      return;
    }

    wsRef.current = ws;
    const oneTimeGrant = grantResponse.grant;

    ws.onopen = () => {
      // Browser sends ONLY the single-use grant + PTY dimensions (NEVER host/port/user/key)
      ws.send(
        JSON.stringify({
          type: 'connect',
          grant: oneTimeGrant,
          cols: 110,
          rows: 30,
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
          slotId?: string;
          expedienteId?: string;
          journeyRevision?: number;
          manifestSha256?: string;
        };
        if (msg.type === 'output' && typeof msg.data === 'string') {
          setTerminalText((prev) => appendTerminalOutput(prev, msg.data!));
          return;
        }
        if (msg.type === 'status') {
          if (msg.state === 'connected') {
            setPhase('connected');
            setConnectedSlotLabel(`${selectedVm.label} · ${msg.slotId || grantResponse.slotId || 'aislada'}`);
            if (msg.expedienteId) {
              const revSuffix = msg.journeyRevision ? ` · j.${msg.journeyRevision}` : '';
              const shaSuffix = msg.manifestSha256 ? ` · ${msg.manifestSha256.slice(0, 10)}` : '';
              setManifestBadge(`${msg.expedienteId}${revSuffix}${shaSuffix}`);
            }
            setStatusMessage(msg.message || 'PTY aislada conectada.');
            onRefreshStatus?.();
            window.setTimeout(() => terminalViewportRef.current?.focus(), 60);
          } else if (msg.state === 'connecting') {
            setPhase('connecting');
            setStatusMessage(msg.message || 'Verificando identidad SSH de la VM...');
          } else if (msg.state === 'error') {
            const slotToRelease = activeSlotIdRef.current;
            activeSlotIdRef.current = null;
            releaseSlotOnServer(slotToRelease);
            setPhase('error');
            setConnectedSlotLabel(null);
            setStatusMessage(msg.message || 'Conexión rechazada por la pasarela.');
            setTerminalText((prev) => `${prev}\n[error] ${msg.message || 'Conexión rechazada.'}\n`);
            onRefreshStatus?.();
          } else if (msg.state === 'closed') {
            const slotToRelease = activeSlotIdRef.current;
            activeSlotIdRef.current = null;
            releaseSlotOnServer(slotToRelease);
            setPhase('closed');
            setConnectedSlotLabel(null);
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
        'Error de transporte WebSocket hacia la pasarela dedicada (/ws/camelot-ssh).',
      );
    };

    ws.onclose = () => {
      const slotToRelease = activeSlotIdRef.current;
      activeSlotIdRef.current = null;
      clearSocket(false);
      releaseSlotOnServer(slotToRelease);
      setConnectedSlotLabel(null);
      setPhase((prev) => (prev === 'error' ? 'error' : 'closed'));
      onRefreshStatus?.();
    };
  }, [
    clearSocket,
    isSelectedVmLocked,
    journeyRevision,
    onRefreshStatus,
    onWorldTokenIssued,
    profileId,
    recreatedWorld,
    releaseSlotOnServer,
    selectedVm.id,
    selectedVm.label,
    selectedVmId,
    sessionId,
    status,
    teamId,
    worldToken,
  ]);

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
      <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-terminal text-[11px] uppercase tracking-wider text-[#52B788]">
              Edición 2 · Pasarela WebSocket SSH Dedicada (sin privilegios)
            </p>
            <h2 className="mt-1 text-base font-semibold text-[#E8E6E1]">
              Terminal PTY aislada por partida en Camelot
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#939DA7]">
              Servicio independiente del motor narrativo: autorización obligatoria de un solo uso vinculada a tu
              partida, verificación estricta de clave de anfitrión SSH, credenciales efímeras y limpieza al cerrar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md border px-2.5 py-1 font-terminal text-[11px] ${
                wsEnabled
                  ? 'border-[#52B788]/50 bg-[#52B788]/10 text-[#52B788]'
                  : 'border-[#E5A93C]/50 bg-[#E5A93C]/10 text-[#E5A93C]'
              }`}
            >
              {wsEnabled
                ? `Pasarela dedicada · ${status?.activeSessions ?? 0}/${status?.maxSessions ?? 5} sesiones`
                : `Nodo actual: ${status?.hostLabel || 'excalibur'} (sin pasarela WS)`}
            </span>
            {onRefreshStatus && (
              <button
                type="button"
                onClick={onRefreshStatus}
                disabled={statusLoading}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[#2E3841] bg-[#111519] px-2.5 py-1 text-xs text-[#C8CFD6] hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${statusLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Actualizar
              </button>
            )}
          </div>
        </div>

        {status && !status.wsSshEnabled && (
          <div className="rounded-lg border border-[#E5A93C]/40 bg-[#E5A93C]/10 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A93C]" aria-hidden="true" />
              <div className="space-y-1 text-xs text-[#F2DFB4]">
                <p className="font-semibold text-[#F6D58E]">
                  {status.platformMode === 'ovh_baremetal' || status.platformMode === 'camelot_ws_ssh'
                    ? 'La pasarela WebSocket SSH dedicada aún no está habilitada en Camelot.'
                    : `Este nodo (${status.hostLabel} · ${status.platformMode}) sirve el recorrido web simulado.`}
                </p>
                <p className="leading-relaxed text-[#E5D4AF]">
                  La terminal real corre en un servicio separado sin privilegios (sin acceso a WireGuard ni a claves del
                  anfitrión) y solo se habilita tras validar la configuración local de slots aislados y claves de
                  anfitrión fijadas.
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
                  Usar SSH simulado (Guion local)
                </button>
              )}
              {onSwitchToFullSsh && (
                <button
                  type="button"
                  onClick={onSwitchToFullSsh}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#37424D] bg-[#111519] px-3 py-1.5 text-xs font-medium text-[#E8E6E1] hover:border-[#52B788] hover:text-[#52B788]"
                >
                  Ver arquitectura Bare-Metal
                </button>
              )}
            </div>
          </div>
        )}

        {/* Two isolated VMs + Gentoo phase pending note */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {vms.map((vm) => {
            const isSelected = selectedVmId === vm.id;
            const lockedByProgression = vm.id === 'taller' && !serverVerifiedTaller;
            return (
              <button
                key={vm.id}
                type="button"
                disabled={phase === 'connected' || phase === 'connecting' || phase === 'requesting_grant'}
                onClick={() => setSelectedVmId(vm.id)}
                className={`rounded-lg border p-3.5 text-left transition-colors disabled:opacity-60 ${
                  isSelected
                    ? lockedByProgression
                      ? 'border-[#E5A93C] bg-[#1F1A12]'
                      : 'border-[#52B788] bg-[#13221C]'
                    : 'border-[#262E35] bg-[#111519] hover:border-[#3A4652]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8E6E1]">
                    {lockedByProgression ? (
                      <Lock className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                    ) : (
                      <Server className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                    )}
                    {vm.label}
                  </span>
                  <span
                    className={`font-terminal text-[10px] ${
                      lockedByProgression
                        ? 'text-[#E5A93C]'
                        : vm.wsReady
                          ? 'text-[#52B788]'
                          : 'text-[#939DA7]'
                    }`}
                  >
                    {lockedByProgression
                      ? 'BLOQUEADA POR FASE'
                      : vm.wsReady
                        ? `${vm.availableSlots}/${vm.totalSlots} LIBRE`
                        : 'PENDIENTE'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#939DA7]">{vm.subtitle}</p>
                <p className="mt-2 font-terminal text-[11px] text-[#C8CFD6]">
                  Usuario no admin: <span className="text-[#E5A93C]">{vm.playerUser}</span> ·{' '}
                  <span className="text-[#939DA7]">{vm.phaseRequirementLabel}</span>
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222A31] pt-3">
          <div className="inline-flex flex-wrap items-center gap-2 text-[11px] text-[#939DA7]">
            <ShieldCheck className="h-4 w-4 text-[#52B788] shrink-0" aria-hidden="true" />
            <span>
              Pase HMAC de un solo uso · clave de anfitrión fijada · aislamiento por partida · Fase Gentoo separada y
              pendiente
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {phase !== 'connected' ? (
              <button
                type="button"
                onClick={() => void handleConnect()}
                disabled={!wsEnabled || isSelectedVmLocked || phase === 'connecting' || phase === 'requesting_grant'}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#52B788] px-3.5 py-1.5 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#65C798] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plug className="h-3.5 w-3.5" aria-hidden="true" />
                {phase === 'requesting_grant'
                  ? 'Autorizando pase...'
                  : phase === 'connecting'
                    ? 'Conectando...'
                    : isSelectedVmLocked
                      ? 'Supera la fase previa'
                      : 'Conectar WebSocket SSH'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDisconnect}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#D96B52] px-3.5 py-1.5 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#E57D65]"
              >
                <Power className="h-3.5 w-3.5" aria-hidden="true" />
                Desconectar y limpiar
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
              {connectedSlotLabel ? `PTY aislada · ${connectedSlotLabel}` : 'Consola WebSocket SSH · Camelot'}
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
          {manifestBadge && (
            <span className="ml-2 text-[#C8CFD6]">· /subroot: {manifestBadge}</span>
          )}
        </div>

        <div
          ref={terminalViewportRef}
          tabIndex={0}
          onKeyDown={handleTerminalKeyDown}
          aria-label="Terminal interactiva WebSocket SSH hacia Camelot"
          className="h-[340px] overflow-y-auto p-4 font-terminal text-xs leading-relaxed text-[#D8E2DC] whitespace-pre-wrap break-words focus:outline-none focus:ring-1 focus:ring-inset focus:ring-[#52B788]/60"
        >
          {terminalText ||
            'Pulsa «Conectar WebSocket SSH» para solicitar un pase de un solo uso y abrir una PTY aislada.\nUna vez conectado, haz clic aquí para escribir directamente o usa la barra inferior.'}
        </div>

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
                : 'Conecta primero con un pase autorizado para enviar comandos...'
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
