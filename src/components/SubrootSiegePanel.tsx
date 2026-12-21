import React from 'react';
import { ShieldAlert, Sparkles, Compass, Layers, ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  BRANCH_META,
  EI_GO_RELEASE,
  GO_BOARD_PROFILES,
  INVARIANT_BRANCHES,
  type GoBoardSize,
  type InvariantBranch,
} from '../engine/phase2Engine';

interface SubrootSiegePanelProps {
  boardSize?: GoBoardSize;
  activeBranch?: InvariantBranch;
  stepCount?: number;
  hallucinationAlerts?: number;
  verifiedEvidences?: string[];
  onOpenFase2Go?: () => void;
  onSelectBranchCommand?: (branch: InvariantBranch) => void;
}

/**
 * Panel alegórico de cerco y desacreditación para /subroot (Ei-go-1).
 * No renderiza ningún tablero literal de Go: traduce la escala lógica N×N
 * y la reacción mimética de Miniyo.v2 a presión de variables generables
 * y cerco de falsos hechos sobre las 4 ramas invariantes.
 */
export const SubrootSiegePanel: React.FC<SubrootSiegePanelProps> = ({
  boardSize = 9,
  activeBranch = 'sys',
  stepCount = 0,
  hallucinationAlerts = 0,
  verifiedEvidences = [],
  onOpenFase2Go,
  onSelectBranchCommand,
}) => {
  const profile = GO_BOARD_PROFILES[boardSize];
  const estimatedVars = Math.min(profile.saturationCeiling, Math.max(4, stepCount * 3 + hallucinationAlerts * 4));
  const saturationPct = Math.round((estimatedVars / profile.saturationCeiling) * 100);
  const semaphoreLabel =
    saturationPct >= 85
      ? 'Rojo · Bosque Encantado (requiere poda con Miniyo.v2)'
      : saturationPct >= 60
        ? 'Ámbar · Linde del Bosque (reorganización del espejo)'
        : 'Verde · La Finca (margen estable de variables)';

  const semaphoreTone =
    saturationPct >= 85
      ? 'text-rose-300 border-rose-500/40 bg-rose-950/30'
      : saturationPct >= 60
        ? 'text-amber-300 border-amber-500/40 bg-amber-950/30'
        : 'text-emerald-300 border-emerald-500/40 bg-emerald-950/30';

  return (
    <section className="rounded-xl border border-stone-700/70 bg-stone-950/90 p-5 text-stone-100 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-800 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-amber-300/90">
            <Compass className="h-3.5 w-3.5" />
            <span>Alegoría de cerco · {EI_GO_RELEASE}</span>
          </div>
          <h3 className="mt-1 font-serif text-xl font-semibold text-stone-50">
            Reacción mimética de Miniyo.v2 en /subroot
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-stone-400">
            No hay tablero visual de Go: la escala lógica {profile.size}×{profile.size} fija el techo de variables generables (
            {profile.saturationCeiling}) y el reflejo mimético de Miniyo.v2 ante cada orden. Tu tarea es rodear y
            desacreditar falsos hechos y alucinaciones en las 4 ramas invariantes.
          </p>
        </div>

        {onOpenFase2Go && (
          <button
            type="button"
            onClick={onOpenFase2Go}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
          >
            <span>Abrir Mesa de Cerco ({EI_GO_RELEASE})</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Presupuesto lógico de variables generables */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className={`rounded-lg border px-3.5 py-2.5 ${semaphoreTone}`}>
          <div className="text-[11px] uppercase tracking-wider opacity-80">Semáforo narrativo</div>
          <div className="mt-1 text-xs font-semibold">{semaphoreLabel}</div>
        </div>
        <div className="rounded-lg border border-stone-800 bg-stone-900/70 px-3.5 py-2.5">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-stone-400">
            <span>Variables generables ({profile.size}×{profile.size})</span>
            <span className="font-mono text-stone-200">
              {estimatedVars}/{profile.saturationCeiling} ({saturationPct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-800">
            <div
              className={`h-full transition-all duration-300 ${
                saturationPct >= 85 ? 'bg-rose-500' : saturationPct >= 60 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.min(100, saturationPct)}%` }}
            />
          </div>
        </div>
        <div className="rounded-lg border border-stone-800 bg-stone-900/70 px-3.5 py-2.5">
          <div className="text-[11px] uppercase tracking-wider text-stone-400">Evidencias contrastadas</div>
          <div className="mt-1 flex items-center gap-2 text-xs text-stone-200">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {verifiedEvidences.length > 0
                ? verifiedEvidences.slice(0, 5).join(', ')
                : 'Aún sin pruebas fijadas en cuaderno'}
            </span>
          </div>
        </div>
      </div>

      {/* 4 Ramas Invariantes */}
      <div className="mt-4">
        <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-stone-400">
          <Layers className="h-3.5 w-3.5" />
          <span>4 Ramas Invariantes (1 Usuario las completa todas · Multijugador una por pestaña)</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {INVARIANT_BRANCHES.map((branch) => {
            const meta = BRANCH_META[branch];
            const isSelected = activeBranch === branch;
            return (
              <button
                key={branch}
                type="button"
                onClick={() => onSelectBranchCommand?.(branch)}
                className={`rounded-lg border p-3 text-left transition ${
                  isSelected
                    ? 'border-amber-400/70 bg-amber-950/25 text-stone-50'
                    : 'border-stone-800 bg-stone-900/50 text-stone-300 hover:border-stone-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-amber-300">{meta.shortCode}</span>
                  <span className="text-[10px] text-stone-400">{meta.id}</span>
                </div>
                <div className="mt-1 text-xs font-semibold text-stone-100">{meta.label}</div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-stone-400">{meta.focus}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-800/80 bg-stone-900/40 px-3.5 py-2.5 text-xs text-stone-400">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-400" />
          <span>
            Cada eco mimético comparte <code className="font-mono text-amber-200">originId</code>: cotejarlo evita el
            doble conteo y desacredita la alucinación sin penalizar tu defensa.
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-stone-300">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span>Tope ecos ~15% ({profile.maxMimeticEchoes})</span>
        </div>
      </div>
    </section>
  );
};
