import { useState } from 'react';
import { ChevronDown, ChevronUp, Compass, MessageSquare, RefreshCw, Sparkles } from 'lucide-react';
import type { GameState } from '../types/game';

interface PuckCompanionBarProps {
  state: GameState;
  context: 'laberinto' | 'alpine';
  onSuggestCommand?: (cmd: string) => void;
  onAskPuckInVoices?: () => void;
}

interface PuckTip {
  stageTag: string;
  headline: string;
  message: string;
  suggestedCmd?: string;
}

function buildPuckTips(state: GameState, context: 'laberinto' | 'alpine'): PuckTip[] {
  const tips: PuckTip[] = [];
  const exitedSubroot = state.guardias.exitedSubroot;
  const day = state.expedition.dayNumber;
  const cycleCount = state.closedChronicles.length + 1;
  const lsFixed = state.neutralizedAliases.includes('ls');
  const parteDone = state.parteAusencia.verified;
  const hardeningCount = state.alpineHardening.length;

  if (!exitedSubroot) {
    tips.push({
      stageTag: 'Tramo ~2 h · Sacar a Mariane de /subroot',
      headline: 'Guía primero a Mariane fuera de /subroot; después empieza el viaje en Alpine.',
      message: !lsFixed
        ? 'El laberinto oculta rutas con un alias en .ashrc. Indícale a Mariane que revise «alias» o «\\ls -la» sin alterar el disco; cada jugada reescribe folio_vivo.txt.'
        : 'Ya veis las ramas reales de /subroot. Recorred Guardias, revisad «El_parte_de_ausencia» y cuando queráis probar la salida ejecutad «salir_de_subroot».',
      suggestedCmd: !lsFixed ? 'alias' : 'salir_de_subroot',
    });

    tips.push({
      stageTag: `Ciclo entrada/salida #${cycleCount}`,
      headline: 'Volver al campamento reescribe el pergamino al amanecer.',
      message:
        'Conservad al menos 2 ops de margen y usad «volver_campamento»: salir y volver a entrar en /subroot consolida pruebas y abre nuevas cabeceras en la siguiente jornada.',
      suggestedCmd: 'volver_campamento',
    });
  } else if (!state.phase3.verifiedMateo) {
    tips.push({
      stageTag: `Tramo ~38 h · Ciclo #${cycleCount} (entrar y salir hasta escapar del Alpine)`,
      headline:
        context === 'alpine'
          ? 'Mariane salió de /subroot, pero seguís dentro del contenedor Alpine (miniyo.v2).'
          : 'Entrad y salid con calma: cada incursión acerca a Mariane a la salida del Alpine.',
      message: !parteDone
        ? 'Para dominar la salida del Alpine necesitáis probar por qué bebe y cari no dialogan en vivo: volved al campamento (Jornada 2) y ordenad «El parte de ausencia» en el Cuaderno.'
        : hardeningCount < 3
          ? `Lleváis ${hardeningCount}/3 medidas reversibles en Alpine. Guía a Mariane para aplicar «unalias ls», «alpine_check_net» y «alpine_lock_ro» antes de cruzar hacia cari.`
          : 'Ya tenéis pruebas y contención reversible en Alpine. En Canal (Tomo III), descartad el eco instantáneo de 14 ms y verificad la entrega real en cari (Fedora).',
      suggestedCmd: !parteDone && day < 2 ? 'volver_campamento' : hardeningCount < 3 ? 'alpine_check_net' : undefined,
    });

    tips.push({
      stageTag: 'Regla de Puck · Reescritura viva',
      headline: 'Caminar, volver y leer de nuevo.',
      message:
        'Son unas 2 horas para sacar a Mariane de /subroot y el resto de las ~40 horas consiste en entrar y salir entre /subroot y Alpine, leyendo qué cambia en folio_vivo.txt hasta dominar la salida.',
      suggestedCmd: 'cat /subroot/folio_vivo.txt',
    });
  } else {
    tips.push({
      stageTag: 'Salida del Alpine completada · Tomo III sellado',
      headline: 'Mariane y tú habéis salido del Alpine sin destruir ninguna prueba.',
      message:
        'Vuestros Tres Tomos ya reflejan cómo guiasteis a Mariane y contrastasteis cada fuente. Abre «Tomos» para leer y descargar la trilogía en pergamino con tu Perfil de Partida.',
    });
  }

  return tips;
}

export function PuckCompanionBar({
  state,
  context,
  onSuggestCommand,
  onAskPuckInVoices,
}: PuckCompanionBarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);

  const tips = buildPuckTips(state, context);
  const activeTip = tips[tipIndex % tips.length];
  const cyclesCompleted = state.closedChronicles.length;

  return (
    <section
      aria-label="Ayuda constante de Puck"
      className="rounded-xl border border-[#454d40] bg-[#1c231b] px-4 py-3.5 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Sparkles className="h-4 w-4 shrink-0 text-[#a7d3f6]" aria-hidden="true" />
          <span className="font-terminal text-xs font-semibold text-[#a7d3f6]">Puck · Guía constante</span>
          <span aria-hidden="true" className="text-[#5a6553]">·</span>
          <span className="font-terminal text-[11px] text-[#c6c8b6]">
            {activeTip.stageTag}
          </span>
          <span aria-hidden="true" className="hidden text-[#5a6553] sm:inline">·</span>
          <span className="hidden font-terminal text-[11px] text-[#c6c8b6] tabular-nums sm:inline">
            Entradas/salidas: {cyclesCompleted + 1} · Reescritura #{state.livingBook.rewriteCount}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {tips.length > 1 && !collapsed && (
            <button
              type="button"
              onClick={() => setTipIndex((i) => (i + 1) % tips.length)}
              className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#c6c8b6] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Otra pista
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex items-center gap-1 font-terminal text-[11px] text-[#c6c8b6] hover:text-[#f3eddc] whitespace-nowrap shrink-0"
          >
            {collapsed ? (
              <>
                Mostrar a Puck
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                Plegar
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="mt-2.5 flex flex-wrap items-end justify-between gap-4 border-t border-[#343c30] pt-2.5">
          <div className="max-w-3xl space-y-1">
            <p className="text-xs font-semibold text-[#f3eddc]">{activeTip.headline}</p>
            <p className="text-xs leading-relaxed text-[#c6c8b6]">«{activeTip.message}»</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeTip.suggestedCmd && onSuggestCommand && (
              <button
                type="button"
                onClick={() => onSuggestCommand(activeTip.suggestedCmd!)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#a7d3f6]/45 bg-[#141914] px-3 py-1 font-terminal text-xs text-[#a7d3f6] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
              >
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                Probar: {activeTip.suggestedCmd}
              </button>
            )}
            {onAskPuckInVoices && (
              <button
                type="button"
                onClick={onAskPuckInVoices}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#454d40] bg-[#141914] px-3 py-1 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#a7d3f6] hover:text-[#a7d3f6] whitespace-nowrap shrink-0"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#a7d3f6]" aria-hidden="true" />
                Hablar con Puck
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
