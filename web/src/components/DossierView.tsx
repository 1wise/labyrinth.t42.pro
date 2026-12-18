import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  buildThreeTomesAndProfile,
  renderTrilogyHtml,
  renderTrilogyMarkdown,
} from '../engine/livingLabyrinth';
import { formatRound42Clock } from '../engine/mateo';
import type { GameState } from '../types/game';

interface DossierViewProps {
  state: GameState;
  onGoToTerminal: () => void;
}

export function DossierView({ state, onGoToTerminal }: DossierViewProps) {
  const report = buildThreeTomesAndProfile(state);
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
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="rounded-lg border border-dashed border-[#454d40] bg-[#141914] p-4 text-xs text-[#9fa392]">
                    Aún no se ha inscrito ninguna jugada en este volumen. Cada paso con el Zorro lo irá redactando.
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
