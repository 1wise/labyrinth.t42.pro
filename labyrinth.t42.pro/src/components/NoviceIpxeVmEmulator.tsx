import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  HardDrive,
  Monitor,
  Radio,
  RotateCcw,
  Server,
  Terminal,
} from 'lucide-react';

interface DaemonWireEvent {
  id: string;
  timestamp: string;
  daemon: 'aux-pasarela-d' | 'cronista-espejo-d';
  level: 'info' | 'ok' | 'warn';
  message: string;
}

interface DaemonSessionSnapshot {
  sessionId: string;
  lookCount: number;
  inspectedR17: boolean;
  d1Token: string | null;
  d2Ticket: string | null;
  d1Status: 'esperando' | 'cotejando' | 'sello_emitido';
  d2Status: 'vigilando' | 'interviniendo' | 'puerta_abierta';
  lastStep: string;
  events: DaemonWireEvent[];
}

interface NoviceIpxeVmEmulatorProps {
  sessionId: string;
  resolutionCode: string | null;
  onOpenExpediente: () => void;
  onUnlockRecipeFromEmulator: () => void;
  onSshConnectedToSubroot: () => void;
}

type EmulatorStage = 'ipxe_menu' | 'daemon_response' | 'booting_alpine' | 'alpine_vm' | 'ssh_connecting';

interface T42MenuEntry {
  id: 'mirar2' | 'acuse_r17' | 'aux_r1' | 'aux_r2' | 'aux_r3';
  keyHint: string;
  label: string;
  daemonHint: string;
  step: string;
  receta?: string;
}

const T42_IPXE_ENTRIES: T42MenuEntry[] = [
  {
    id: 'mirar2',
    keyHint: '1',
    label: 'Volver a mirar el expediente (07:36 B17 → 07:42 P22)',
    daemonHint: 'aux-pasarela-d + espejo',
    step: 'mirar2',
  },
  {
    id: 'acuse_r17',
    keyHint: '2',
    label: 'Pedir Acuse R17 (07:39) y Ficha T-02 para obtener el sello de Daemon 1',
    daemonHint: 'aux-pasarela-d',
    step: 'acuse_r17',
  },
  {
    id: 'aux_r1',
    keyHint: '3',
    label: 'Probar arranque AUX-R1 · Debian 12 Netboot Minimal (x86_64 · glibc)',
    daemonHint: 'cronista-espejo-d',
    step: 'validar',
    receta: 'AUX-R1',
  },
  {
    id: 'aux_r2',
    keyHint: '4',
    label: 'Probar arranque AUX-R2 · Alpine Linux 3.20 Virt Netboot (x86_64 · musl/ash)',
    daemonHint: 'handshake D1 ↔ D2',
    step: 'validar',
    receta: 'AUX-R2',
  },
  {
    id: 'aux_r3',
    keyHint: '5',
    label: 'Probar arranque AUX-R3 · Void Linux Live ISO (x86_64 · 850 MB)',
    daemonHint: 'cronista-espejo-d',
    step: 'validar',
    receta: 'AUX-R3',
  },
];

const ALPINE_BOOT_LOG = [
  'iPXE> chain /t42.ipxe?step=validar&receta=AUX-R2 ... handshake OK',
  'Fetching vmlinuz-virt (6.6 MB) ... 100% ok',
  'Fetching initramfs-virt (11.4 MB) ... 100% ok',
  '[    0.18] Linux version 6.6.32-0-virt (alpine-virt x86_64 · 512 MB RAM)',
  '[    0.44] udhcpc: lease of 10.42.0.54/24 obtained (gw 10.42.0.1)',
  '[    0.61] Alpine Linux 3.20.2 (musl libc + BusyBox ash) montado en RAM.',
  'Puerta SSH 2222 autorizada por cronista-espejo-d. Ejecuta los 2 pasos SSH abajo.',
];

interface VmLine {
  id: string;
  kind: 'info' | 'cmd' | 'ok' | 'err';
  text: string;
}

export function NoviceIpxeVmEmulator({
  sessionId,
  resolutionCode,
  onOpenExpediente,
  onUnlockRecipeFromEmulator,
  onSshConnectedToSubroot,
}: NoviceIpxeVmEmulatorProps) {
  const [stage, setStage] = useState<EmulatorStage>('ipxe_menu');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [isCallingDaemons, setIsCallingDaemons] = useState<boolean>(false);
  const [daemonSnapshot, setDaemonSnapshot] = useState<DaemonSessionSnapshot | null>(null);
  const [lastResponse, setLastResponse] = useState<{
    ok: boolean;
    headline: string;
    detailLines: string[];
  } | null>(null);
  const [bootProgressCount, setBootProgressCount] = useState<number>(0);

  // Alpine VM interactive shell state
  const [sshInstalled, setSshInstalled] = useState<boolean>(false);
  const [vmLines, setVmLines] = useState<VmLine[]>([]);
  const [vmInput, setVmInput] = useState<string>('');
  const [sshHandshakeLines, setSshHandshakeLines] = useState<string[]>([]);
  const vmOutputRef = useRef<HTMLDivElement | null>(null);

  // Load initial status from the two real Express daemons
  useEffect(() => {
    let active = true;
    fetch(`/api/daemons/status?session=${encodeURIComponent(sessionId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.session) {
          setDaemonSnapshot(data.session as DaemonSessionSnapshot);
        }
      })
      .catch(() => {
        // Keep silent if offline
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  useEffect(() => {
    if (vmOutputRef.current) {
      vmOutputRef.current.scrollTop = vmOutputRef.current.scrollHeight;
    }
  }, [vmLines, bootProgressCount, sshHandshakeLines]);

  // Animate Alpine Virt netboot sequence
  useEffect(() => {
    if (stage !== 'booting_alpine') return;
    if (bootProgressCount >= ALPINE_BOOT_LOG.length) {
      const done = window.setTimeout(() => {
        setVmLines([
          {
            id: 'motd_1',
            kind: 'ok',
            text: `Alpine Linux 3.20 Virt en RAM (512 MB) · IP 10.42.0.54/24 · Ticket D2: ${daemonSnapshot?.d2Ticket ?? 'SSH2222-OK'}.`,
          },
          {
            id: 'motd_2',
            kind: 'info',
            text: 'Pasos para cruzar la puerta abierta por cronista-espejo-d: 1) apk add openssh-client   2) ssh -p 2222 angelito@pasarela.t42.vps',
          },
        ]);
        setStage('alpine_vm');
        onUnlockRecipeFromEmulator();
      }, 380);
      return () => window.clearTimeout(done);
    }
    const timer = window.setTimeout(() => {
      setBootProgressCount((prev) => prev + 1);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [stage, bootProgressCount, daemonSnapshot?.d2Ticket, onUnlockRecipeFromEmulator]);

  // Animate SSH handshake into Phase II /subroot
  useEffect(() => {
    if (stage !== 'ssh_connecting') return;
    const steps = [
      'angelito@pasarela.t42.vps:2222 — Conectando con cronista-espejo-d (ED25519)...',
      `Verificando handshake: ${daemonSnapshot?.d1Token ?? 'D1-OK'} ↔ ${daemonSnapshot?.d2Ticket ?? 'SSH2222-OK'}`,
      `Credencial de sesión: ${resolutionCode ?? daemonSnapshot?.d2Ticket ?? 'NOVICIO-EMU-AUX-R2'} · Autenticado.`,
      'Chroot asignado: /subroot (espejo Alpine de Cronista-IA). Abriendo Fase II...',
    ];
    if (sshHandshakeLines.length >= steps.length) {
      const enterTimer = window.setTimeout(() => {
        onSshConnectedToSubroot();
      }, 650);
      return () => window.clearTimeout(enterTimer);
    }
    const timer = window.setTimeout(() => {
      setSshHandshakeLines((prev) => [...prev, steps[prev.length]]);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [stage, sshHandshakeLines.length, resolutionCode, daemonSnapshot?.d1Token, daemonSnapshot?.d2Ticket, onSshConnectedToSubroot]);

  const handleActivateMenuEntry = async (entry: T42MenuEntry) => {
    if (isCallingDaemons) return;
    setIsCallingDaemons(true);
    try {
      const res = await fetch('/api/daemons/step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          step: entry.step,
          receta: entry.receta,
        }),
      });
      const data = await res.json();
      if (data?.session) {
        setDaemonSnapshot(data.session as DaemonSessionSnapshot);
      }
      if (data?.bootAllowed) {
        setLastResponse(null);
        setBootProgressCount(1);
        setStage('booting_alpine');
      } else {
        setLastResponse({
          ok: Boolean(data?.ok),
          headline: data?.headline || 'Respuesta de t42.ipxe',
          detailLines: Array.isArray(data?.detailLines) ? data.detailLines : [],
        });
        setStage('daemon_response');
      }
    } catch {
      setLastResponse({
        ok: false,
        headline: 'No se pudo consultar a los daemons de t42.ipxe',
        detailLines: ['Comprueba la conexión con el servidor local y vuelve a intentarlo.'],
      });
      setStage('daemon_response');
    } finally {
      setIsCallingDaemons(false);
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (stage !== 'ipxe_menu') return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % T42_IPXE_ENTRIES.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + T42_IPXE_ENTRIES.length) % T42_IPXE_ENTRIES.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void handleActivateMenuEntry(T42_IPXE_ENTRIES[selectedIndex]);
    }
  };

  const runVmCommand = (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;

    const pushLines = (added: Array<{ kind: VmLine['kind']; text: string }>) => {
      setVmLines((prev) => [
        ...prev,
        { id: `c_${Date.now()}_${Math.random()}`, kind: 'cmd', text: `alpine-novicio:~# ${cmd}` },
        ...added.map((line, i) => ({
          id: `o_${Date.now()}_${i}_${Math.random()}`,
          kind: line.kind,
          text: line.text,
        })),
      ]);
    };

    if (cmd === 'help' || cmd === 'cat /etc/motd') {
      pushLines([
        {
          kind: 'info',
          text: 'Comandos disponibles en la VM Alpine emulada: ip a | apk add openssh-client | ssh -p 2222 angelito@pasarela.t42.vps | reboot',
        },
      ]);
      return;
    }

    if (cmd === 'ip a' || cmd === 'ifconfig') {
      pushLines([
        {
          kind: 'info',
          text: '2: eth0: <BROADCAST,MULTICAST,UP> mtu 1500 · inet 10.42.0.54/24 · ruta activa hacia cronista-espejo-d (puerto 2222)',
        },
      ]);
      return;
    }

    if (cmd === 'reboot' || cmd === 'exit') {
      setSshInstalled(false);
      setVmLines([]);
      setStage('ipxe_menu');
      return;
    }

    if (cmd.startsWith('apk add') && cmd.includes('openssh')) {
      setSshInstalled(true);
      pushLines([
        { kind: 'info', text: 'fetch https://dl-cdn.alpinelinux.org/alpine/v3.20/main/x86_64/APKINDEX.tar.gz' },
        {
          kind: 'ok',
          text: '(1/2) Installing openssh-client-common (9.7_p1) · (2/2) Installing openssh-client-default (9.7_p1)',
        },
        { kind: 'ok', text: 'OK: 19 MiB en RAM. Ya puedes ejecutar: ssh -p 2222 angelito@pasarela.t42.vps' },
      ]);
      return;
    }

    if (cmd.startsWith('ssh ')) {
      if (!sshInstalled) {
        pushLines([
          {
            kind: 'err',
            text: 'ash: ssh: not found — Alpine Virt arranca mínimo en RAM. Instala el cliente primero con: apk add openssh-client',
          },
        ]);
        return;
      }
      pushLines([
        {
          kind: 'ok',
          text: 'Conectando con cronista-espejo-d (puerto 2222) desde la VM Alpine emulada...',
        },
      ]);
      setSshHandshakeLines([]);
      setStage('ssh_connecting');
      return;
    }

    pushLines([
      {
        kind: 'err',
        text: `ash: ${cmd.split(/\s+/)[0]}: comando no necesario en el cliente VM. Prueba «help», «apk add openssh-client» o «ssh -p 2222 angelito@pasarela.t42.vps».`,
      },
    ]);
  };

  const handleVmFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVmCommand(vmInput);
    setVmInput('');
  };

  const stepStatus = {
    ipxe: stage === 'ipxe_menu' || stage === 'daemon_response' ? 'active' : 'done',
    vm: stage === 'booting_alpine' || stage === 'alpine_vm' ? 'active' : stage === 'ssh_connecting' ? 'done' : 'pending',
    ssh: stage === 'ssh_connecting' ? 'active' : 'pending',
  };

  return (
    <div className="space-y-4">
      {/* 3-Step Visual Progress Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            num: 'Paso 1',
            title: 'Caza en t42.ipxe (2 daemons)',
            desc: 'Consigue el sello de aux-pasarela-d y supera cronista-espejo-d',
            state: stepStatus.ipxe,
          },
          {
            num: 'Paso 2',
            title: 'VM Alpine Virt (512 MB)',
            desc: 'Instala openssh-client en el cliente arrancado en RAM',
            state: stepStatus.vm,
          },
          {
            num: 'Paso 3',
            title: 'Túnel SSH 2222 → /subroot',
            desc: 'Cruza la puerta abierta por cronista-espejo-d hacia Fase II',
            state: stepStatus.ssh,
          },
        ].map((step) => (
          <div
            key={step.num}
            className={`rounded-xl border p-3.5 transition-colors ${
              step.state === 'done'
                ? 'border-[#52B788]/45 bg-[#121D18]'
                : step.state === 'active'
                  ? 'border-[#E5A93C]/70 bg-[#181E24]'
                  : 'border-[#262E35] bg-[#111519]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
              <span className={step.state === 'done' ? 'text-[#52B788]' : 'text-[#E5A93C]'}>{step.num}</span>
              <span
                className={
                  step.state === 'done'
                    ? 'text-[#52B788]'
                    : step.state === 'active'
                      ? 'text-[#E8E6E1]'
                      : 'text-[#7C8792]'
                }
              >
                {step.state === 'done' ? 'Completado' : step.state === 'active' ? 'En curso' : 'Pendiente'}
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#E8E6E1]">{step.title}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#939DA7]">{step.desc}</p>
          </div>
        ))}
      </div>

      {/* Main Web Emulator Console */}
      <div
        tabIndex={stage === 'ipxe_menu' ? 0 : -1}
        onKeyDown={handleMenuKeyDown}
        className="overflow-hidden rounded-xl border border-[#262E35] bg-[#0B0E11] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93C]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262E35] bg-[#151A1E] px-4 py-3 font-terminal text-xs">
          <div className="flex items-center gap-2 text-[#E8E6E1]">
            <Monitor className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
            <span>
              Emulador Novicios ·{' '}
              {stage === 'ipxe_menu' || stage === 'daemon_response'
                ? 't42.ipxe (Caza del tesoro · 2 daemons en vivo)'
                : stage === 'booting_alpine'
                  ? 'Cargando kernel Alpine Virt (AUX-R2)...'
                  : stage === 'alpine_vm'
                    ? 'VM Alpine 3.20 Virt (512 MB RAM)'
                    : 'Túnel SSH 2222 activo → /subroot'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#939DA7] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Cpu className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
              x86_64 · 512 MB RAM
            </span>
            <button
              type="button"
              onClick={() => {
                setSshInstalled(false);
                setVmLines([]);
                setLastResponse(null);
                setStage('ipxe_menu');
              }}
              className="inline-flex items-center gap-1 text-[#939DA7] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Volver a t42.ipxe
            </button>
          </div>
        </div>

        {/* STAGE 1: Interactive t42.ipxe Menu */}
        {stage === 'ipxe_menu' && (
          <div className="p-5 font-terminal text-xs space-y-4">
            <div className="space-y-1 text-[#939DA7]">
              <p className="text-[#E5A93C]">
                iPXE 1.21.1+ · chain /t42.ipxe?session={sessionId.slice(0, 14)}
              </p>
              <p>
                Daemon 1 (<span className="text-[#E8E6E1]">aux-pasarela-d</span>):{' '}
                <span className={daemonSnapshot?.d1Token ? 'text-[#52B788]' : 'text-[#E5A93C]'}>
                  {daemonSnapshot?.d1Token ?? 'pendiente de sello B17/R17'}
                </span>
                {' · '}Daemon 2 (<span className="text-[#E8E6E1]">cronista-espejo-d</span>):{' '}
                <span className={daemonSnapshot?.d2Ticket ? 'text-[#52B788]' : 'text-[#939DA7]'}>
                  {daemonSnapshot?.d2Ticket ?? 'puerta SSH 2222 cerrada'}
                </span>
              </p>
            </div>

            <div className="rounded-lg border border-[#262E35] bg-[#101419] p-2 space-y-1">
              {T42_IPXE_ENTRIES.map((entry, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    disabled={isCallingDaemons}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => void handleActivateMenuEntry(entry)}
                    className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2.5 text-left transition-colors disabled:opacity-60 ${
                      isSelected
                        ? 'bg-[#E5A93C] text-[#0E1113] font-semibold'
                        : 'text-[#D4D8DC] hover:bg-[#192028]'
                    }`}
                  >
                    <span>
                      [{entry.keyHint}] {entry.label}
                    </span>
                    <span className={isSelected ? 'text-[#0E1113]/80' : 'text-[#7C8792]'}>{entry.daemonHint}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#939DA7]">
              <span>Navega con ↑ / ↓ y Enter o haz clic. Cada opción consulta ambos daemons en el servidor.</span>
              <button
                type="button"
                onClick={onOpenExpediente}
                className="text-[#E5A93C] hover:underline whitespace-nowrap shrink-0"
              >
                Abrir vista documental completa B17 / R17 / P22
              </button>
            </div>
          </div>
        )}

        {/* STAGE 1b: Live Dual-Daemon Response Screen */}
        {stage === 'daemon_response' && lastResponse && (
          <div className="p-5 font-terminal text-xs space-y-4">
            <div
              className={`flex items-center gap-2 font-semibold ${
                lastResponse.ok ? 'text-[#52B788]' : 'text-[#D96B52]'
              }`}
            >
              {lastResponse.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{lastResponse.headline}</span>
            </div>
            <div
              className={`rounded-lg border p-4 space-y-2 leading-relaxed ${
                lastResponse.ok
                  ? 'border-[#52B788]/40 bg-[#121D18] text-[#D7ECE0]'
                  : 'border-[#D96B52]/40 bg-[#1A1212] text-[#F3C8BC]'
              }`}
            >
              {lastResponse.detailLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setStage('ipxe_menu')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#0E1113] hover:bg-[#EEB955] whitespace-nowrap shrink-0"
              >
                Volver al menú de t42.ipxe
              </button>
              {!daemonSnapshot?.d1Token && (
                <button
                  type="button"
                  onClick={() => void handleActivateMenuEntry(T42_IPXE_ENTRIES[1])}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#52B788]/60 bg-[#14201A] px-4 py-2 text-xs font-medium text-[#52B788] hover:bg-[#192A22] whitespace-nowrap shrink-0"
                >
                  Pedir sello R17 + T-02 a aux-pasarela-d
                </button>
              )}
              <button
                type="button"
                onClick={onOpenExpediente}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#37424D] bg-[#151A1E] px-4 py-2 text-xs font-medium text-[#E8E6E1] hover:border-[#E5A93C] whitespace-nowrap shrink-0"
              >
                Ver fichas B17 / R17 / P22
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2a: Booting Alpine Virt Kernel */}
        {stage === 'booting_alpine' && (
          <div ref={vmOutputRef} className="min-h-[240px] p-5 font-terminal text-xs leading-6 space-y-1">
            {ALPINE_BOOT_LOG.slice(0, bootProgressCount).map((line, idx) => (
              <p
                key={idx}
                className={
                  line.includes('ok') || line.includes('OK') || line.includes('autorizada')
                    ? 'text-[#52B788]'
                    : 'text-[#C8CFD6]'
                }
              >
                {line}
              </p>
            ))}
          </div>
        )}

        {/* STAGE 2b: Interactive Alpine Virt VM Shell */}
        {stage === 'alpine_vm' && (
          <div className="flex flex-col">
            <div
              ref={vmOutputRef}
              className="max-h-[250px] min-h-[180px] overflow-y-auto p-5 font-terminal text-xs leading-6 space-y-2"
            >
              {vmLines.map((line) => (
                <p
                  key={line.id}
                  className={
                    line.kind === 'cmd'
                      ? 'text-[#E5A93C]'
                      : line.kind === 'ok'
                        ? 'text-[#52B788]'
                        : line.kind === 'err'
                          ? 'text-[#D96B52]'
                          : 'text-[#C8CFD6]'
                  }
                >
                  {line.text}
                </p>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[#222A31] bg-[#111519] px-4 py-2.5">
              <span className="font-terminal text-[11px] text-[#939DA7]">Atajos novicios:</span>
              <button
                type="button"
                onClick={() => runVmCommand('ip a')}
                className="rounded-md border border-[#2C353E] bg-[#151A1E] px-2.5 py-1 font-terminal text-[11px] text-[#D4D8DC] hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
              >
                ip a
              </button>
              <button
                type="button"
                onClick={() => runVmCommand('apk add openssh-client')}
                disabled={sshInstalled}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-terminal text-[11px] whitespace-nowrap shrink-0 ${
                  sshInstalled
                    ? 'border-[#52B788]/40 bg-[#14201A] text-[#52B788]'
                    : 'border-[#E5A93C]/60 bg-[#1B2229] text-[#E5A93C] hover:bg-[#232C35]'
                }`}
              >
                {sshInstalled && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                1. apk add openssh-client
              </button>
              <button
                type="button"
                onClick={() => runVmCommand('ssh -p 2222 angelito@pasarela.t42.vps')}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1 font-terminal text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                  sshInstalled
                    ? 'bg-[#52B788] text-[#0E1113] hover:bg-[#65C798]'
                    : 'border border-[#2C353E] bg-[#151A1E] text-[#939DA7] hover:text-[#E8E6E1]'
                }`}
              >
                2. ssh -p 2222 angelito@pasarela.t42.vps
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleVmFormSubmit}
              className="flex items-center gap-2 border-t border-[#262E35] bg-[#0B0E11] px-4 py-3 font-terminal text-xs"
            >
              <Terminal className="h-3.5 w-3.5 shrink-0 text-[#52B788]" aria-hidden="true" />
              <span className="shrink-0 text-[#52B788]">alpine-novicio:~#</span>
              <input
                type="text"
                value={vmInput}
                onChange={(e) => setVmInput(e.target.value)}
                placeholder={
                  sshInstalled ? 'ssh -p 2222 angelito@pasarela.t42.vps' : 'apk add openssh-client'
                }
                aria-label="Comando en la máquina virtual Alpine emulada"
                className="w-full bg-transparent text-[#E8E6E1] placeholder-[#68737E] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-md border border-[#37424D] bg-[#151A1E] px-3 py-1 text-xs font-medium text-[#E8E6E1] hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
              >
                Ejecutar
              </button>
            </form>
          </div>
        )}

        {/* STAGE 3: SSH Tunnel Handshake */}
        {stage === 'ssh_connecting' && (
          <div className="min-h-[220px] p-5 font-terminal text-xs leading-6 space-y-2">
            <div className="flex items-center gap-2 text-[#52B788] font-semibold">
              <HardDrive className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Puente SSH 2222 verificado · Transfiriendo sesión a /subroot (Fase II)</span>
            </div>
            {sshHandshakeLines.map((line, i) => (
              <p key={i} className={i === sshHandshakeLines.length - 1 ? 'text-[#52B788]' : 'text-[#C8CFD6]'}>
                {line}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Live Dual-Daemon Wire Monitor (aux-pasarela-d <-> cronista-espejo-d) */}
      <div className="rounded-xl border border-[#262E35] bg-[#151A1E] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#222A31] pb-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#E8E6E1]">
            <Radio className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
            <span>Arquitectura de dos daemons en vivo para t42.ipxe</span>
          </div>
          <span className="font-terminal text-[11px] text-[#939DA7] tabular-nums">
            Miradas registradas: {daemonSnapshot?.lookCount ?? 1}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[#242C33] bg-[#111519] p-3 font-terminal text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8E6E1]">
                <Server className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
                Daemon 1 · aux-pasarela-d
              </span>
              <span className={daemonSnapshot?.d1Token ? 'text-[#52B788]' : 'text-[#E5A93C]'}>
                {daemonSnapshot?.d1Token ? 'Sello emitido' : 'Esperando cotejo'}
              </span>
            </div>
            <p className="text-[11px] text-[#939DA7]">
              Sirve t42.ipxe, muta B17 → P22 y firma el sello tras R17 + T-02.
            </p>
            <p className="text-[11px] text-[#C8CFD6]">
              Sello D1: <span className="text-[#E5A93C]">{daemonSnapshot?.d1Token ?? 'pendiente'}</span>
            </p>
          </div>

          <div className="rounded-lg border border-[#242C33] bg-[#111519] p-3 font-terminal text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8E6E1]">
                <Server className="h-3.5 w-3.5 text-[#52B788]" aria-hidden="true" />
                Daemon 2 · cronista-espejo-d
              </span>
              <span
                className={
                  daemonSnapshot?.d2Ticket
                    ? 'text-[#52B788]'
                    : daemonSnapshot?.d2Status === 'interviniendo'
                      ? 'text-[#D96B52]'
                      : 'text-[#939DA7]'
                }
              >
                {daemonSnapshot?.d2Ticket
                  ? 'Puerta 2222 abierta'
                  : daemonSnapshot?.d2Status === 'interviniendo'
                    ? 'Interviniendo'
                    : 'Vigilando espejo'}
              </span>
            </div>
            <p className="text-[11px] text-[#939DA7]">
              Observa el bus de pasarela, valida el handshake D1 + AUX-R2 y abre SSH 2222.
            </p>
            <p className="text-[11px] text-[#C8CFD6]">
              Ticket D2: <span className="text-[#52B788]">{daemonSnapshot?.d2Ticket ?? 'retenido'}</span>
            </p>
          </div>
        </div>

        {/* Inter-Daemon Wire Trace */}
        {daemonSnapshot && daemonSnapshot.events.length > 0 && (
          <div className="max-h-[120px] overflow-y-auto rounded-lg border border-[#222A31] bg-[#0B0E11] p-3 font-terminal text-[11px] leading-5 space-y-1">
            {daemonSnapshot.events.slice(-6).map((ev) => (
              <p key={ev.id} className="text-[#B6BEC6]">
                <span className="text-[#6F7A85] tabular-nums">[{ev.timestamp}]</span>{' '}
                <span className={ev.daemon === 'aux-pasarela-d' ? 'text-[#E5A93C]' : 'text-[#52B788]'}>
                  {ev.daemon}
                </span>
                :{' '}
                <span
                  className={
                    ev.level === 'warn'
                      ? 'text-[#F3C8BC]'
                      : ev.level === 'ok'
                        ? 'text-[#B8E6CE]'
                        : 'text-[#C8CFD6]'
                  }
                >
                  {ev.message}
                </span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
