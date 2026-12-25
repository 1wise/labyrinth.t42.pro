import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from 'lucide-react';

export type ForgeEngineStatus = 'pending' | 'running' | 'done' | 'fallback';

export interface LabyrinthTransitionBookSummary {
  handoffId?: string | null;
  bookTitle?: string | null;
  bookKey?: string | null;
  bookChars: number;
  chaptersCount: number;
  teamName?: string | null;
  teamMembers: string[];
  extraDataKeys: string[];
}

export interface LabyrinthTransitionOverlayProps {
  open: boolean;
  status: 'running' | 'completed' | 'failed';
  stage: string;
  progressPct: number;
  elapsedSec: number;
  engineMode: 'gemma_local' | 'gemini_api' | 'guion_local';
  engineStates: {
    mariane: ForgeEngineStatus;
    puck: ForgeEngineStatus;
    miniyo: ForgeEngineStatus;
    image: ForgeEngineStatus;
  };
  stagesLog: Array<{ atSec: number; message: string }>;
  bookSummary: LabyrinthTransitionBookSummary;
  travelerAlias: string;
  trainingProfileLabel: string;
  error?: string | null;
  onRetryWithEngine: (engine: 'gemma_local' | 'guion_local') => void;
  onEnterWithoutReforge: () => void;
  onCancel: () => void;
}

function formatElapsed(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function LabyrinthTransitionOverlay({
  open,
  status,
  stage,
  progressPct,
  elapsedSec,
  engineMode,
  engineStates,
  stagesLog,
  bookSummary,
  travelerAlias,
  trainingProfileLabel,
  error,
  onRetryWithEngine,
  onEnterWithoutReforge,
  onCancel,
}: LabyrinthTransitionOverlayProps) {
  if (!open) return null;

  const engines = [
    {
      key: 'mariane' as const,
      name: 'Mariane · Gemma 3 12B (:17001)',
      role: 'Motor de Historias + RAG completo + libro íntegro',
      st: engineStates.mariane,
    },
    {
      key: 'puck' as const,
      name: 'Puck · GPT-OSS 20B (:17005)',
      role: 'Pruebas F31/A31/R31 y cuaderno del equipo',
      st: engineStates.puck,
    },
    {
      key: 'miniyo' as const,
      name: 'Miniyo.v2 · DeepSeek R1 7B (:17003)',
      role: 'Salas, archivos, cerco mimético y reflejos de /subroot',
      st: engineStates.miniyo,
    },
  ];

  const renderStatusLabel = (st: ForgeEngineStatus) => {
    if (st === 'done') {
      return (
        <span className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#a7dca4]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Listo
        </span>
      );
    }
    if (st === 'running') {
      return (
        <span className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#e1be7a]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Forjando...
        </span>
      );
    }
    if (st === 'fallback') {
      return (
        <span className="font-terminal text-[11px] text-[#939DA7]">Respaldo coherente</span>
      );
    }
    return <span className="font-terminal text-[11px] text-[#7c8475]">En espera</span>;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="labyrinth-transition-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0b0f0c]/92 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#454d40] bg-[#141914] shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[#343c30] bg-[#182017] px-5 py-3.5">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#e1be7a]">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Transición Pasarela iPXE → /subroot · Protocolo t42-fox-handoff-v2</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#c6c8b6] tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#e1be7a]" aria-hidden="true" />
              {formatElapsed(elapsedSec)}
            </span>
            {status !== 'running' && (
              <button
                type="button"
                onClick={onCancel}
                aria-label="Cerrar transición"
                className="rounded-md p-1 text-[#939DA7] transition-colors hover:bg-[#232b22] hover:text-[#f3eddc]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="space-y-5 p-6">
          <div className="space-y-2">
            <h2
              id="labyrinth-transition-title"
              className="font-editorial text-2xl font-semibold text-[#f3eddc]"
            >
              {status === 'failed'
                ? 'No se pudo completar la forja con este motor'
                : status === 'completed'
                  ? 'Guion auténtico listo · Abriendo /subroot'
                  : 'Forjando un guion nuevo y auténtico para tu equipo'}
            </h2>
            <p className="text-xs leading-relaxed text-[#c6c8b6]">
              {status === 'failed'
                ? 'Puedes reintentar con los 3 motores locales de Excalibur o generar ahora mismo el guion adaptado en modo Guion local sin perder tu libro ni tu progreso.'
                : 'Al cruzar desde la pasarela al laberinto, el servidor lee el libro completo transmitido, tu equipo y el perfil de entrenamiento. Esta transición usa trabajo asíncrono para tomarse el tiempo que necesiten los modelos locales sin cortes de proxy.'}
            </p>
          </div>

          {/* Progress bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#f3eddc]">{stage}</span>
              <span className="font-terminal text-[#e1be7a] tabular-nums">{Math.min(100, Math.round(progressPct))}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#242c22]">
              <div
                className={`h-full transition-all duration-500 ${
                  status === 'failed'
                    ? 'bg-[#D96B52]'
                    : status === 'completed'
                      ? 'bg-[#52B788]'
                      : 'bg-[#e1be7a]'
                }`}
                style={{ width: `${Math.max(5, Math.min(100, progressPct))}%` }}
              />
            </div>
          </div>

          {/* Transmitted Book & Team Packet Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#343c30] bg-[#101510] p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 font-terminal text-[11px] text-[#e1be7a]">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Libro transmitido</span>
              </div>
              <p className="font-medium text-[#f3eddc]">
                {bookSummary.bookTitle || bookSummary.bookKey || 'Pasarela fox.t42.pro'}
              </p>
              <p className="font-terminal text-[11px] text-[#9aa8a0]">
                {bookSummary.bookChars > 0
                  ? `${bookSummary.bookChars.toLocaleString('es-ES')} caracteres íntegros`
                  : 'Clave verificada (sin texto completo adjunto)'}
                {bookSummary.chaptersCount > 0 ? ` · ${bookSummary.chaptersCount} capítulos` : ''}
              </p>
              {bookSummary.handoffId && (
                <p className="font-terminal text-[10px] text-[#7c8475]">
                  Transferencia: {bookSummary.handoffId}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#343c30] bg-[#101510] p-3.5 space-y-1.5 text-xs">
              <div className="flex items-center gap-2 font-terminal text-[11px] text-[#a7dca4]">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Usuario, equipo y perfil</span>
              </div>
              <p className="font-medium text-[#f3eddc]">
                {travelerAlias || 'Viajero'}
                {bookSummary.teamName ? ` · Equipo ${bookSummary.teamName}` : ''}
              </p>
              <p className="font-terminal text-[11px] text-[#9aa8a0]">
                Perfil: {trainingProfileLabel}
                {bookSummary.teamMembers.length > 0
                  ? ` · ${bookSummary.teamMembers.join(', ')}`
                  : ''}
              </p>
              {bookSummary.extraDataKeys.length > 0 && (
                <p className="inline-flex items-center gap-1 font-terminal text-[10px] text-[#c6c8b6]">
                  <Layers className="h-3 w-3 text-[#e1be7a]" aria-hidden="true" />
                  Datos extra: {bookSummary.extraDataKeys.slice(0, 5).join(', ')}
                </p>
              )}
            </div>
          </div>

          {/* 3-Engine Live Checklist */}
          <div className="rounded-xl border border-[#343c30] bg-[#101510] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-terminal text-[#9aa8a0]">
              <span className="inline-flex items-center gap-1.5 text-[#f3eddc]">
                <Cpu className="h-3.5 w-3.5 text-[#e1be7a]" aria-hidden="true" />
                Motor activo: {engineMode === 'gemma_local' ? 'Tríada local Excalibur' : engineMode === 'guion_local' ? 'Guion local determinista' : 'API configurada'}
              </span>
              <span>Sin límite de proxy 504</span>
            </div>
            <div className="divide-y divide-[#232b22]">
              {engines.map((eng) => (
                <div key={eng.key} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <div>
                    <p className="font-medium text-[#f3eddc]">{eng.name}</p>
                    <p className="text-[11px] text-[#9aa8a0]">{eng.role}</p>
                  </div>
                  {renderStatusLabel(eng.st)}
                </div>
              ))}
            </div>
          </div>

          {/* Stages log */}
          {stagesLog.length > 0 && (
            <div className="max-h-28 overflow-y-auto rounded-lg border border-[#2a3228] bg-[#0c100d] px-3.5 py-2.5 font-terminal text-[11px] space-y-1 text-[#9aa8a0]">
              {stagesLog.slice(-6).map((item, idx) => (
                <div key={`${item.atSec}-${idx}`} className="flex items-start gap-2">
                  <span className="shrink-0 text-[#7c8475] tabular-nums">[{formatElapsed(item.atSec)}]</span>
                  <span className="text-[#c6c8b6]">{item.message}</span>
                </div>
              ))}
            </div>
          )}

          {/* Error banner */}
          {status === 'failed' && error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-[#D96B52]/50 bg-[#D96B52]/10 p-3.5 text-xs leading-relaxed text-[#F1C5B9]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
              <p>{error}</p>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#343c30] pt-4">
            {status === 'failed' ? (
              <>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onRetryWithEngine('gemma_local')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e1be7a]/60 bg-[#232116] px-3.5 py-1.5 text-xs font-medium text-[#e1be7a] transition-colors hover:bg-[#2d291b]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reintentar 3 motores
                  </button>
                  <button
                    type="button"
                    onClick={() => onRetryWithEngine('guion_local')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#52B788] px-3.5 py-1.5 text-xs font-semibold text-[#0B120E] transition-colors hover:bg-[#66C799]"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Forjar con Guion local adaptado
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onEnterWithoutReforge}
                  className="inline-flex items-center gap-1 font-terminal text-xs text-[#9aa8a0] hover:text-[#f3eddc]"
                >
                  Entrar sin esperar
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            ) : status === 'running' ? (
              <>
                <p className="text-[11px] text-[#9aa8a0]">
                  Puedes dejar esta ventana abierta el tiempo que necesite tu servidor Excalibur.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {engineMode !== 'guion_local' && (
                    <button
                      type="button"
                      onClick={() => onRetryWithEngine('guion_local')}
                      className="font-terminal text-[11px] text-[#e1be7a] hover:underline"
                    >
                      Cambiar a Guion local (inmediato)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onEnterWithoutReforge}
                    className="font-terminal text-[11px] text-[#9aa8a0] hover:text-[#f3eddc]"
                  >
                    Omitir y entrar
                  </button>
                </div>
              </>
            ) : (
              <div className="flex w-full items-center justify-end">
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#52B788] px-4 py-1.5 text-xs font-semibold text-[#0B120E]"
                >
                  Entrar en /subroot
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
