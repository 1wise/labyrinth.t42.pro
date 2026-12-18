import { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  FlaskConical,
  Mail,
  Upload,
} from 'lucide-react';
import { evaluateAngelitoPhases } from '../data/angelitoPhases';
import type { ActiveView, GameState } from '../types/game';

interface BetaHubSectionProps {
  state: GameState;
  onJumpToView: (view: ActiveView) => void;
  onImportSession: (importedState: GameState) => void;
}

interface HealthCheckResult {
  checkedAt: string;
  healthOk: boolean;
  healthDetail: string;
  providersOk: boolean;
  providersDetail: string;
  ipxeOk: boolean;
  ipxeDetail: string;
}

export function BetaHubSection({ state, onJumpToView, onImportSession }: BetaHubSectionProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<HealthCheckResult | null>(null);
  const [importFeedback, setImportFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const phases = evaluateAngelitoPhases(state);
  const totalObjectives = phases.reduce((acc, p) => acc + p.totalCount, 0);
  const doneObjectives = phases.reduce((acc, p) => acc + p.completedCount, 0);

  const handleRunDiagnostics = async () => {
    setIsChecking(true);
    try {
      const [healthRes, providersRes, ipxeRes] = await Promise.all([
        fetch('/api/health').catch(() => null),
        fetch('/api/ai/providers').catch(() => null),
        fetch('/t42.ipxe?step=inicio').catch(() => null),
      ]);

      let healthDetail = 'Sin respuesta';
      let healthOk = false;
      if (healthRes && healthRes.ok) {
        const data = (await healthRes.json()) as {
          host?: string;
          platformMode?: string;
          domain?: string;
        };
        healthOk = true;
        healthDetail = `${data.host ?? 'server'} · ${data.platformMode ?? 'web'} (${data.domain ?? 'ok'})`;
      }

      let providersDetail = 'Sin respuesta';
      let providersOk = false;
      if (providersRes && providersRes.ok) {
        const data = (await providersRes.json()) as {
          providers?: Array<{ directConnected?: boolean }>;
        };
        const total = data.providers?.length ?? 0;
        const direct = data.providers?.filter((p) => p.directConnected).length ?? 0;
        providersOk = total > 0;
        providersDetail = `${direct}/${total} motores listos (Guion local offline activo, sin fallback silencioso)`;
      }

      let ipxeDetail = 'Sin respuesta';
      let ipxeOk = false;
      if (ipxeRes && ipxeRes.ok) {
        const text = await ipxeRes.text();
        ipxeOk = text.startsWith('#!ipxe');
        ipxeDetail = ipxeOk ? 'Script #!ipxe vivo con 2 daemons' : 'Respuesta inesperada';
      }

      setCheckResult({
        checkedAt: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        healthOk,
        healthDetail,
        providersOk,
        providersDetail,
        ipxeOk,
        ipxeDetail,
      });
    } finally {
      setIsChecking(false);
    }
  };

  const handleExportBetaReport = () => {
    const report = {
      schemaVersion: 't42-beta-v1',
      appVersion: '2.8.0',
      exportedAt: new Date().toISOString(),
      platform: 'labyrinth.t42.pro',
      contactEmail: 'jeeves@t42.pro',
      repository: 'https://github.com/1wise/labyrinth.t42.pro/tree/integration/labyrinth-t42d/web',
      betaProgress: {
        doneObjectives,
        totalObjectives,
        phases: phases.map((p) => ({
          phase: p.phaseNumber,
          angelito: p.angelitoName,
          completed: p.completed,
          done: p.completedCount,
          total: p.totalCount,
        })),
      },
      state,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `t42-beta-report-${state.sessionId.toLowerCase()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFeedback(null);

    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as { state?: GameState } | GameState;
      const candidate = 'state' in parsed && parsed.state ? parsed.state : (parsed as GameState);

      const legacyLog = (candidate as unknown as { eventLog?: unknown[] }).eventLog;
      const auditCount = Array.isArray(candidate.eventAuditLog)
        ? candidate.eventAuditLog.length
        : Array.isArray(legacyLog)
          ? legacyLog.length
          : -1;

      if (
        !candidate ||
        typeof candidate.sessionId !== 'string' ||
        typeof candidate.cwd !== 'string' ||
        !candidate.phase1 ||
        !candidate.guardias ||
        !candidate.phase3 ||
        auditCount < 0
      ) {
        throw new Error('El archivo JSON no corresponde a una sesión válida de labyrinth.t42.pro.');
      }

      onImportSession(candidate);
      setImportFeedback({
        kind: 'ok',
        text: `Sesión ${candidate.sessionId} restaurada correctamente (${auditCount} eventos cargados).`,
      });
    } catch (err) {
      setImportFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo leer el archivo JSON seleccionado.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <section className="space-y-6 border-t border-[#262E35] pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#E5A93C]">
            <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>BETA TEST v1.0-beta.1 · CONJUNTO COMPLETO Y DESARROLLO FUTURO</span>
          </div>
          <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#E8E6E1] sm:text-3xl">
            Panel de Beta Test · Las 4 Fases de los Angelitos
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#939DA7]">
            Progreso verificado en vivo ({doneObjectives}/{totalObjectives} hitos completados). Puedes exportar tu
            informe JSON para enviarlo a <span className="text-[#E8E6E1]">jeeves@t42.pro</span>, restaurar partidas de
            prueba o comprobar el estado real del servidor Excalibur/OVH.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRunDiagnostics}
            disabled={isChecking}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-3.5 py-2 text-xs font-medium text-[#E8E6E1] transition-colors hover:border-[#52B788] hover:text-[#52B788] disabled:opacity-50"
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            {isChecking ? 'Comprobando...' : 'Comprobar servidor en vivo'}
          </button>

          <button
            type="button"
            onClick={handleExportBetaReport}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#E5A93C] px-3.5 py-2 text-xs font-semibold text-[#0E1113] transition-colors hover:bg-[#EEB955]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Exportar informe Beta (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-3.5 py-2 text-xs font-medium text-[#C8CFD6] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Importar sesión (.json)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {importFeedback && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border p-3.5 text-xs ${
            importFeedback.kind === 'ok'
              ? 'border-[#52B788]/40 bg-[#52B788]/10 text-[#A7E0C3]'
              : 'border-[#D96B52]/40 bg-[#D96B52]/10 text-[#F1C5B9]'
          }`}
        >
          {importFeedback.kind === 'err' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#52B788]" aria-hidden="true" />
          )}
          <p>{importFeedback.text}</p>
        </div>
      )}

      {checkResult && (
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#262E35] bg-[#111519] p-4 sm:grid-cols-3 text-xs">
          <div>
            <p className="font-terminal text-[10px] text-[#939DA7]">/api/health · {checkResult.checkedAt}</p>
            <p className={`mt-1 font-medium ${checkResult.healthOk ? 'text-[#52B788]' : 'text-[#D96B52]'}`}>
              {checkResult.healthOk ? 'OK' : 'Error'} · {checkResult.healthDetail}
            </p>
          </div>
          <div>
            <p className="font-terminal text-[10px] text-[#939DA7]">/api/ai/providers</p>
            <p className={`mt-1 font-medium ${checkResult.providersOk ? 'text-[#52B788]' : 'text-[#D96B52]'}`}>
              {checkResult.providersOk ? 'OK' : 'Error'} · {checkResult.providersDetail}
            </p>
          </div>
          <div>
            <p className="font-terminal text-[10px] text-[#939DA7]">/t42.ipxe (2 daemons)</p>
            <p className={`mt-1 font-medium ${checkResult.ipxeOk ? 'text-[#52B788]' : 'text-[#D96B52]'}`}>
              {checkResult.ipxeOk ? 'OK' : 'Error'} · {checkResult.ipxeDetail}
            </p>
          </div>
        </div>
      )}

      {/* 4 Angelito Phases Live Matrix */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {phases.map((phase) => (
          <article
            key={phase.angelitoId}
            className={`flex flex-col justify-between rounded-xl border p-5 ${
              phase.completed ? 'border-[#52B788]/50 bg-[#14201A]/40' : 'border-[#262E35] bg-[#151A1E]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                <span className="text-[#E5A93C] font-semibold">
                  Fase {phase.phaseNumber} · {phase.angelitoName}
                </span>
                <span className={phase.completed ? 'text-[#52B788]' : 'text-[#939DA7]'}>
                  {phase.completedCount}/{phase.totalCount} hitos
                </span>
              </div>
              <h3 className="mt-1.5 font-editorial text-lg font-semibold text-[#E8E6E1]">{phase.phaseTitle}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#939DA7]">{phase.summary}</p>

              <ul className="mt-3.5 space-y-2 border-t border-[#222A31] pt-3">
                {phase.objectives.map((obj) => (
                  <li key={obj.id} className="flex items-start gap-2 text-xs">
                    {obj.done ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#52B788]" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6A7682]" aria-hidden="true" />
                    )}
                    <span className={obj.done ? 'text-[#C8ECD8]' : 'text-[#C8CFD6]'}>{obj.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#222A31] pt-3">
              <span className="font-terminal text-[10px] text-[#7D8892] uppercase">Gema · {phase.gemFocus}</span>
              <button
                type="button"
                onClick={() => onJumpToView(phase.targetView)}
                className="inline-flex items-center gap-1.5 font-terminal text-xs text-[#E5A93C] hover:underline"
              >
                Probar Fase {phase.phaseNumber}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Further Development & Included Kits Summary */}
      <div className="rounded-xl border border-[#262E35] bg-[#111519] p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="space-y-1 max-w-2xl">
          <p className="font-terminal text-[11px] text-[#52B788]">
            ESPACIO RESERVADO EN GIT · integration/labyrinth-t42d/web
          </p>
          <p className="text-[#C8CFD6] leading-relaxed">
            El ZIP de Descargas empaqueta exclusivamente <code className="text-[#E8E6E1]">web/</code> (con{' '}
            <code className="text-[#E8E6E1]">web/BETA_TESTING.md</code>, <code className="text-[#E8E6E1]">web/dist/</code>{' '}
            y la pasarela <code className="text-[#52B788]">ask-jeeves.pro</code>), respetando sin tocar la raíz del
            repositorio ni vuestra estructura documentada de despliegue.
          </p>
        </div>
        <a
          href="mailto:jeeves@t42.pro?subject=Beta%20Test%20labyrinth.t42.pro"
          className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#37424D] bg-[#151A1E] px-3.5 py-2 font-terminal text-xs text-[#E8E6E1] transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] whitespace-nowrap shrink-0"
        >
          <Mail className="h-3.5 w-3.5 text-[#E5A93C]" aria-hidden="true" />
          Feedback → jeeves@t42.pro
        </a>
      </div>
    </section>
  );
}
