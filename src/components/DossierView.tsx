import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  ExternalLink,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  buildGuildProtocolProfileV2,
  buildThreeTomesAndProfile,
  renderGuildProtocolProfileJson,
  renderTrilogyHtml,
  renderTrilogyMarkdown,
} from '../engine/livingLabyrinth';
import { TRAINING_PROFILES } from '../data/trainingProfiles';
import { formatRound42Clock } from '../engine/mateo';
import type { GameState } from '../types/game';

interface DossierViewProps {
  state: GameState;
  onGoToTerminal: () => void;
}

export function DossierView({ state, onGoToTerminal }: DossierViewProps) {
  const report = buildThreeTomesAndProfile(state);
  const guildData = buildGuildProtocolProfileV2(state);
  const { profile, tomo1, tomo2, tomo3 } = report;

  const fase1Done = state.foxAccess.verified || state.ipxeCompleted || state.round42.preliminaryCompleted;
  const fase2Done = state.parteAusencia.verified || state.guardias.exitedSubroot || state.expedition.dayNumber >= 2;
  const fase3Done = state.phase3.verifiedMateo || state.mode === 'VICTORY';

  const guildRank = fase3Done
    ? 'Estás dentro · Miembro de la Guild (malapinta.es)'
    : fase2Done
      ? 'Candidato · Tomo II avanzado'
      : fase1Done
        ? 'Candidato · Tomo I acreditado'
        : 'Aspirante · Iniciando trilogía';

  const slugAlias = (state.foxAccess.travelerAlias || state.helpProfile.alias || 'viajero')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'viajero';

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const tomes = [
    { key: 'tomo1', badge: 'Tomo I', data: tomo1 },
    { key: 'tomo2', badge: 'Tomo II', data: tomo2 },
    { key: 'tomo3', badge: 'Tomo III', data: tomo3 },
  ] as const;

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 space-y-7">
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#454d40] pb-5">
        <div className="max-w-3xl">
          <p className="font-terminal text-xs text-[#e1be7a]">
            ◎ La saga del Laberinto · miniyo.v2 · {state.livingBook.rewriteCount} reescrituras · {state.foxCompanion.guidedMovesCount} pasos guiando a Mariane · Ronda {formatRound42Clock(state.round42.elapsedMinutes)} / 42:00
          </p>
          <h1 className="mt-1.5 font-editorial text-3xl font-normal text-[#f3eddc] sm:text-4xl">
            Los Tres Tomos y tu Perfil de Partida
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#c6c8b6]">
            Cada jugada tuya y cada indicación a Mariane en la pasarela SSH de{' '}
            <code className="text-[#f3eddc]">miniyo.v2</code> reescribe el laberinto e inscribe tu trazo en tres
            volúmenes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `Trilogia-t42-${slugAlias}.html`,
                renderTrilogyHtml(state),
                'text/html;charset=utf-8',
              )
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-3.5 py-1.5 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#edd096] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Descargar Trilogía (.html)
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `Trilogia-t42-${slugAlias}.md`,
                renderTrilogyMarkdown(state),
                'text/markdown;charset=utf-8',
              )
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#454d40] bg-[#1c231b] px-3.5 py-1.5 text-xs font-medium text-[#f3eddc] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a] whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Exportar (.md)
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `FoxMalapinta-Guild-v2-${slugAlias}.json`,
                renderGuildProtocolProfileJson(state),
                'application/json;charset=utf-8',
              )
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#e1be7a]/60 bg-[#252c22] px-3.5 py-1.5 text-xs font-semibold text-[#e1be7a] transition-colors hover:bg-[#e1be7a] hover:text-[#141914] whitespace-nowrap shrink-0"
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            Perfil Guild v2 (.json)
          </button>
          <button
            type="button"
            onClick={onGoToTerminal}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#a7dca4]/50 bg-[#18241a] px-3.5 py-1.5 text-xs font-semibold text-[#a7dca4] transition-colors hover:border-[#a7dca4] whitespace-nowrap shrink-0"
          >
            Volver con Mariane
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Open Parchment Edition: Player Profile */}
      <section className="fox-book-frame overflow-hidden">
        <div className="fox-parchment p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#8a6837]/40 pb-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 font-terminal text-xs font-semibold text-[#75441e]">
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>Perfil de esta partida (sin diagnóstico del lector) · Trilogía al {profile.completionPercent}%</span>
              </div>
              <h2 className="font-editorial text-2xl font-normal text-[#302517] sm:text-3xl">
                {profile.archetype}
              </h2>
              <p className="text-sm text-[#5b3214]">{profile.subtitle}</p>
              <p className="font-terminal text-[11px] text-[#75441e]">
                Continuidad honorífica: Fox Malapinta · IT Breach Intelligence Guild (distinción literaria local)
              </p>
            </div>
            <div className="text-right font-terminal text-xs text-[#75441e]">
              <p>Eje dominante</p>
              <p className="mt-0.5 font-semibold text-[#302517]">{profile.dominantAxisLabel}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-6 space-y-3 text-[15px] leading-relaxed text-[#302517]">
              {profile.portraitParagraphs.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </div>

            <div className="lg:col-span-6 space-y-3">
              {profile.axes.map((axis) => (
                <div
                  key={axis.id}
                  className="rounded-lg border border-[#8a6837]/45 bg-[#f7eed4]/80 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 font-terminal text-xs tabular-nums">
                    <span className="font-semibold text-[#302517]">{axis.label}</span>
                    <span className="font-semibold text-[#75441e]">{axis.score} / 100</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#d8c498]">
                    <div
                      className="h-full bg-[#5b3214] transition-all duration-300"
                      style={{ width: `${axis.score}%` }}
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#5b3214]">{axis.reading}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Protocol v2 · Fox Malapinta Guild Profile Panel */}
      <section className="rounded-xl border border-[#e1be7a]/45 bg-[#1c231b] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#343c30] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-terminal text-xs text-[#e1be7a]">
              <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Protocolo v2 · Jefa de Protocolo · Fox Malapinta Guild (Resumen de Partida)</span>
            </div>
            <h2 className="font-editorial text-2xl font-normal text-[#f3eddc]">
              {guildData.recruitmentAssessment.readinessTier}
            </h2>
            <p className="text-xs text-[#c6c8b6]">
              Entrenamiento específico:{' '}
              <strong className="text-[#e1be7a]">{TRAINING_PROFILES[state.trainingProfile].label}</strong> · Pista
              recomendada:{' '}
              <strong className="text-[#a7dca4]">{guildData.recruitmentAssessment.recommendedGuildTrack}</strong> ·
              Huella <code className="text-[#e1be7a]">{guildData.recruitmentAssessment.playthroughDigest}</code>
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `FoxMalapinta-Guild-v2-${slugAlias}.json`,
                renderGuildProtocolProfileJson(state),
                'application/json;charset=utf-8',
              )
            }
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#e1be7a] px-3.5 py-1.5 font-terminal text-xs font-semibold text-[#141914] transition-colors hover:bg-[#edd096] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Exportar vector JSON v2
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#343c30] bg-[#141914] p-3.5 space-y-1">
            <p className="font-terminal text-[11px] text-[#c6c8b6]">Índice compuesto</p>
            <p className="font-terminal text-lg font-semibold text-[#e1be7a] tabular-nums">
              {guildData.competencyVector.compositeScore} / 100
            </p>
          </div>
          <div className="rounded-lg border border-[#343c30] bg-[#141914] p-3.5 space-y-1">
            <p className="font-terminal text-[11px] text-[#c6c8b6]">Motores IA contrastados</p>
            <p className="font-terminal text-lg font-semibold text-[#a7dca4] tabular-nums">
              {guildData.behavioralSignals.aiEnginesUsed.length}
            </p>
            <p className="font-terminal text-[10px] text-[#9fa392] truncate">
              {guildData.behavioralSignals.aiEnginesUsed.join(', ') || 'Pendiente de consulta IA'}
            </p>
          </div>
          <div className="rounded-lg border border-[#343c30] bg-[#141914] p-3.5 space-y-1">
            <p className="font-terminal text-[11px] text-[#c6c8b6]">Media consulta (≤8K)</p>
            <p className="font-terminal text-lg font-semibold text-[#f3eddc] tabular-nums">
              {guildData.behavioralSignals.avgQueryTokens > 0
                ? `${guildData.behavioralSignals.avgQueryTokens} tok`
                : '≤ 450 tok'}
            </p>
            <p className="font-terminal text-[10px] text-[#a7dca4]">
              {guildData.behavioralSignals.within8kBudgetPercent}% bajo techo 8000 tok
            </p>
          </div>
          <div className="rounded-lg border border-[#343c30] bg-[#141914] p-3.5 space-y-1">
            <p className="font-terminal text-[11px] text-[#c6c8b6]">Reinventos e imágenes IA</p>
            <p className="font-terminal text-lg font-semibold text-[#f3eddc] tabular-nums">
              {guildData.behavioralSignals.reinventedScenesCount} esc. / {guildData.behavioralSignals.generatedImagesCount} img
            </p>
            <p className="font-terminal text-[10px] text-[#9fa392]">
              Fase 1 reflejada: {guildData.behavioralSignals.phase1HesitationSignals} señal(es) · OPSEC{' '}
              {guildData.behavioralSignals.reversibleContainmentCount} med.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-lg border border-[#343c30] bg-[#141914] p-4 space-y-2">
            <div className="flex items-center gap-1.5 font-terminal text-[11px] text-[#a7dca4]">
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Señales verificables de reclutamiento</span>
            </div>
            <ul className="space-y-1.5 text-[#f3eddc]">
              {guildData.recruitmentAssessment.strengths.map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-[#343c30] bg-[#141914] p-4 space-y-2">
            <p className="font-terminal text-[11px] text-[#e1be7a]">Puntos a reforzar en la siguiente partida</p>
            {guildData.recruitmentAssessment.watchouts.length > 0 ? (
              <ul className="space-y-1.5 text-[#c6c8b6]">
                {guildData.recruitmentAssessment.watchouts.map((w) => (
                  <li key={w}>• {w}</li>
                ))}
              </ul>
            ) : (
              <p className="text-[#a7dca4]">Sin alertas abiertas: partida limpia lista para evaluación de la Guild.</p>
            )}
          </div>
        </div>
      </section>

      {/* Puck Multidisciplinary Training Tree Ledger (144×144 · Fox Malapinta) */}
      <section className="rounded-xl border border-[#454d40] bg-[#1c231b] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#343c30] pb-4">
          <div className="space-y-1">
            <p className="font-terminal text-xs text-[#e1be7a]">
              Árbol formativo dirigido de Puck · Matriz 144×144 (Fox Malapinta)
            </p>
            <h2 className="font-editorial text-2xl font-normal text-[#f3eddc]">
              Elecciones multidisciplinarias guardadas en tu Libro y Ficha
            </h2>
            <p className="text-xs text-[#c6c8b6]">
              Cada cuarteto (Datos · Sistemas · Monitorización · Análisis de Riesgos) y cada decisión de rama se inscriben automáticamente en el Tomo II y en el vector JSON v2 de la Guild.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-terminal text-xs text-[#c6c8b6] tabular-nums">
            <span>
              Árboles: <strong className="text-[#f3eddc]">{guildData.puckTrainingTree.totalTreesChosen}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Completados: <strong className="text-[#a7dca4]">{guildData.puckTrainingTree.completedTreesCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Piezas Linux: <strong className="text-[#e1be7a]">{guildData.puckTrainingTree.uniqueLinuxPiecesCount}/144</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Alertas: <strong className="text-[#e1be7a]">{guildData.puckTrainingTree.uniqueCriticalAlertsCount}/144</strong>
            </span>
          </div>
        </div>

        {guildData.puckTrainingTree.choices.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#454d40] bg-[#141914] p-4 text-xs leading-relaxed text-[#c6c8b6]">
            Todavía no has iniciado ningún árbol multidisciplinario de Puck. Abre{' '}
            <strong className="text-[#f3eddc]">Central / Mama Office → Matriz 144×144 · Árbol de Puck</strong> en la Consola Unificada para recibir una propuesta dirigida adaptada a tus ejes y guardarla aquí.
          </div>
        ) : (
          <div className="space-y-4">
            {guildData.puckTrainingTree.choices
              .slice()
              .reverse()
              .map((rec) => (
                <article
                  key={rec.id}
                  className="rounded-lg border border-[#343c30] bg-[#141914] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#262d23] pb-2.5">
                    <div className="space-y-0.5">
                      <h3 className="font-editorial text-lg font-normal text-[#f3eddc]">{rec.treeTitle}</h3>
                      <p className="font-terminal text-[11px] text-[#9fa392]">
                        {rec.seed} · {rec.cohortIndex > 0 ? `Cohorte #${rec.cohortIndex}/36` : 'Selección manual'} · Foco {rec.focusBranch} · {rec.recordedAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    </div>
                    <span
                      className={`font-terminal text-xs font-semibold tabular-nums ${
                        rec.status === 'completado' ? 'text-[#a7dca4]' : 'text-[#e1be7a]'
                      }`}
                    >
                      {rec.status === 'completado'
                        ? 'Completado (4/4 ramas)'
                        : `En curso (${rec.completedBranchesCount}/4 ramas)`}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-[#c6c8b6]">{rec.rationale}</p>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                    {(
                      [
                        { id: 'data', label: 'Datos' },
                        { id: 'sys', label: 'Sistemas' },
                        { id: 'monitor', label: 'Monitorización' },
                        { id: 'risk_analysis', label: 'Análisis de Riesgos' },
                      ] as const
                    ).map(({ id, label }) => {
                      const pair = rec.quartetCodes[id];
                      return (
                        <div key={id} className="rounded-md border border-[#2b3328] bg-[#192018] p-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-1 font-terminal text-[11px] text-[#e1be7a]">
                            <span>{label}</span>
                            <span className="tabular-nums text-[#9fa392]">BF {pair.busFactor}</span>
                          </div>
                          <p className="font-medium text-[#f3eddc] truncate" title={pair.linuxName}>
                            {pair.linuxCode} · {pair.linuxName}
                          </p>
                          <p className="text-[11px] text-[#c6c8b6] truncate" title={pair.alertTitle}>
                            {pair.alertCode} ({pair.prioridad}) · {pair.alertTitle}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {rec.branchDecisions.length > 0 && (
                    <div className="border-t border-[#262d23] pt-2.5 space-y-1">
                      <p className="font-terminal text-[11px] text-[#9fa392]">
                        Elecciones registradas ({rec.branchDecisions.length})
                        {rec.directedRagCitations.length > 0
                          ? ` · RAG dirigido: ${rec.directedRagCitations.length} citas`
                          : ''}
                      </p>
                      <ul className="space-y-1 text-xs text-[#dfdfd0]">
                        {rec.branchDecisions.slice(-4).map((d, idx) => (
                          <li key={`${rec.id}_dec_${idx}`} className="flex items-baseline gap-2">
                            <span className="font-terminal text-[10px] text-[#a7dca4] shrink-0">[{d.branch}]</span>
                            <span>{d.summary}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              ))}
          </div>
        )}
      </section>

      {/* Three Volumes Side-by-Side */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#e1be7a]" aria-hidden="true" />
          <h2 className="font-editorial text-2xl font-normal text-[#f3eddc]">
            Los Tres Tomos escritos por vuestras jugadas
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-start">
          {tomes.map(({ key, badge, data }) => {
            const statusText =
              data.status === 'sellado'
                ? 'Sellado'
                : data.status === 'en_curso'
                  ? 'Escribiéndose'
                  : 'Pendiente';
            const statusColor =
              data.status === 'sellado'
                ? 'text-[#a7dca4]'
                : data.status === 'en_curso'
                  ? 'text-[#e1be7a]'
                  : 'text-[#9fa392]';

            return (
              <article
                key={key}
                className={`rounded-xl border p-5 space-y-4 ${
                  data.status === 'sellado'
                    ? 'border-[#a7dca4]/45 bg-[#18241a]'
                    : 'border-[#454d40] bg-[#1c231b]'
                }`}
              >
                <div className="space-y-1 border-b border-[#343c30] pb-3">
                  <div className="flex items-center justify-between gap-2 font-terminal text-[11px]">
                    <span className="text-[#e1be7a]">{badge}</span>
                    <span className={`inline-flex items-center gap-1 ${statusColor}`}>
                      {data.status === 'sellado' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : data.status === 'en_curso' ? (
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {statusText}
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl font-normal text-[#f3eddc]">{data.title}</h3>
                  <p className="text-xs text-[#c6c8b6]">{data.subtitle}</p>
                </div>

                <p className="text-xs leading-relaxed text-[#dfdfd0]">{data.summary}</p>

                {data.entries.length > 0 ? (
                  <ol className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                    {data.entries.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-lg border border-[#343c30] bg-[#141914] p-3 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 font-terminal text-[11px] text-[#c6c8b6]">
                          <span className="text-[#e1be7a]">Jugada #{entry.moveNumber}</span>
                          <span>{entry.timestamp}</span>
                        </div>
                        <p className="font-terminal text-[11px] text-[#a7dca4] break-all">{entry.action}</p>
                        <p className="leading-relaxed text-[#f3eddc]">{entry.stanza}</p>
                        {(entry.engineLabel || typeof entry.tokensUsed === 'number') && (
                          <p className="font-terminal text-[10px] text-[#9fa392] tabular-nums">
                            {entry.engineLabel ?? 'Motor IA'}
                            {typeof entry.tokensUsed === 'number' ? ` · ~${entry.tokensUsed} / 8000 tok` : ''}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="rounded-lg border border-dashed border-[#454d40] bg-[#141914] p-4 text-xs text-[#9fa392]">
                    Aún no se ha inscrito ninguna jugada en este volumen. Cada paso con Mariane lo irá redactando.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Guild & AlaWise Post-reading */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="rounded-xl border border-[#454d40] bg-[#1c231b] p-5 space-y-3">
          <div className="flex items-center gap-2 font-terminal text-xs text-[#e1be7a]">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>Escalera de admisión · malapinta.es</span>
          </div>
          <p className="text-sm text-[#f3eddc]">
            Estado actual: <strong className={fase3Done ? 'text-[#a7dca4]' : 'text-[#e1be7a]'}>{guildRank}</strong>
          </p>
          <a
            href="https://malapinta.es"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[#454d40] bg-[#141914] px-3.5 py-1.5 font-terminal text-xs text-[#f3eddc] hover:border-[#e1be7a] hover:text-[#e1be7a]"
          >
            malapinta.es
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </section>

        <section
          className={`rounded-xl border p-5 space-y-3 ${
            state.postReadingUnlocked || fase3Done
              ? 'border-[#a7dca4]/50 bg-[#18241a]'
              : 'border-[#454d40] bg-[#1c231b]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className={`h-4 w-4 ${state.postReadingUnlocked || fase3Done ? 'text-[#a7dca4]' : 'text-[#9fa392]'}`}
                aria-hidden="true"
              />
              <h2 className="font-editorial text-lg font-normal text-[#f3eddc]">Lectura posterior en AlaWise</h2>
            </div>
            <span className="font-terminal text-[11px] text-[#c6c8b6]">
              {state.postReadingUnlocked || fase3Done ? 'Desbloqueada' : 'Al cerrar Tomo III'}
            </span>
          </div>
          {state.postReadingUnlocked || fase3Done ? (
            <a
              href="https://alawise.es"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-2 rounded-lg bg-[#a7dca4] px-4 py-1.5 text-xs font-semibold text-[#141914] hover:bg-[#bde6ba]"
            >
              Abrir lectura posterior en AlaWise
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <p className="text-xs leading-relaxed text-[#c6c8b6]">
              Completa el Tomo III (verificación independiente en cari o cierre de Audiencia) para abrir el epílogo.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
