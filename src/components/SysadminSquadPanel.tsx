import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { InvariantBranch } from '../engine/phase2Engine';
import type {
  ActiveSquadSelection,
  RecruitingTeamPublic,
  TeamOriginSource,
} from '../types/teams';

const BRANCH_OPTIONS: Array<{ id: InvariantBranch; label: string; short: string }> = [
  { id: 'sys', label: 'Sistemas', short: 'sys' },
  { id: 'data', label: 'Datos', short: 'data' },
  { id: 'monitor', label: 'Monitorización', short: 'monitor' },
  { id: 'risk_analysis', label: 'Análisis de Riesgo', short: 'risk' },
];

const BRANCH_LABEL: Record<InvariantBranch, string> = {
  sys: 'Sistemas',
  data: 'Datos',
  monitor: 'Monitorización',
  risk_analysis: 'Análisis de Riesgo',
};

const ORIGIN_LABEL: Record<TeamOriginSource, string> = {
  fox_pasarela: 'Pasarela Fox',
  labyrinth_gate: 'Puerta del Laberinto',
  ipxe_bridge: 'Pasarela SSH / iPXE',
};

function formatRelativeAge(isoDate: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'ahora mismo';
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `hace ${days} d`;
}

export interface SysadminSquadPanelProps {
  originSource: TeamOriginSource;
  defaultAlias?: string;
  defaultTeamName?: string;
  activeSquad?: ActiveSquadSelection | null;
  compact?: boolean;
  onAttachSquad?: (squad: ActiveSquadSelection) => void;
  onLaunchSquadRoom?: (squad: ActiveSquadSelection) => void;
}

export function SysadminSquadPanel({
  originSource,
  defaultAlias = '',
  defaultTeamName = '',
  activeSquad = null,
  compact = false,
  onAttachSquad,
  onLaunchSquadRoom,
}: SysadminSquadPanelProps) {
  const [panelTab, setPanelTab] = useState<'browse' | 'publish'>('browse');
  const [teams, setTeams] = useState<RecruitingTeamPublic[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Filters
  const [branchFilter, setBranchFilter] = useState<'all' | InvariantBranch>('all');
  const [onlyOpen, setOnlyOpen] = useState<boolean>(true);

  // Inline join state
  const [joiningTeamId, setJoiningTeamId] = useState<string | null>(null);
  const [joinAlias, setJoinAlias] = useState<string>(defaultAlias);
  const [joinBranch, setJoinBranch] = useState<InvariantBranch>('sys');
  const [joinNote, setJoinNote] = useState<string>('');
  const [isSubmittingJoin, setIsSubmittingJoin] = useState<boolean>(false);

  // Publish new recruiting team form
  const [teamName, setTeamName] = useState<string>(defaultTeamName);
  const [leaderAlias, setLeaderAlias] = useState<string>(defaultAlias);
  const [leaderBranch, setLeaderBranch] = useState<InvariantBranch>('sys');
  const [neededBranches, setNeededBranches] = useState<InvariantBranch[]>(['data', 'monitor', 'risk_analysis']);
  const [maxMembers, setMaxMembers] = useState<number>(4);
  const [roomCodeInput, setRoomCodeInput] = useState<string>('');
  const [motto, setMotto] = useState<string>('');
  const [scheduleHint, setScheduleHint] = useState<string>('');
  const [publicChannel, setPublicChannel] = useState<string>('');
  const [isSubmittingCreate, setIsSubmittingCreate] = useState<boolean>(false);

  // Creator manage tokens held strictly in React memory (never persisted to browser storage)
  const [manageTokensByTeamId, setManageTokensByTeamId] = useState<Record<string, string>>({});
  const [lastCreatedTokenNotice, setLastCreatedTokenNotice] = useState<{
    teamId: string;
    teamName: string;
    token: string;
  } | null>(null);
  const [manualTokenTeamId, setManualTokenTeamId] = useState<string | null>(null);
  const [manualTokenInput, setManualTokenInput] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [updatingTeamId, setUpdatingTeamId] = useState<string | null>(null);

  useEffect(() => {
    if (defaultAlias && !joinAlias) setJoinAlias(defaultAlias);
    if (defaultAlias && !leaderAlias) setLeaderAlias(defaultAlias);
  }, [defaultAlias, joinAlias, leaderAlias]);

  useEffect(() => {
    if (defaultTeamName && !teamName) setTeamName(defaultTeamName);
  }, [defaultTeamName, teamName]);

  const fetchTeams = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (onlyOpen) params.set('openOnly', 'true');
      if (branchFilter !== 'all') params.set('branch', branchFilter);
      const res = await fetch(`/api/teams/recruiting?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { ok?: boolean; teams?: RecruitingTeamPublic[] };
      setTeams(Array.isArray(data.teams) ? data.teams : []);
    } catch {
      setLoadError(
        'No se pudo consultar el tablón en el servidor en este momento. Puedes reintentar o continuar en modo local.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [onlyOpen, branchFilter]);

  useEffect(() => {
    void fetchTeams();
  }, [fetchTeams]);

  const openTeamsCount = useMemo(
    () => teams.filter((t) => t.openToRecruit && t.members.length < t.maxMembers).length,
    [teams],
  );

  const handleToggleNeededBranch = (branch: InvariantBranch) => {
    if (branch === leaderBranch) return;
    setNeededBranches((prev) =>
      prev.includes(branch) ? prev.filter((b) => b !== branch) : [...prev, branch],
    );
  };

  const handleSelectLeaderBranch = (branch: InvariantBranch) => {
    setLeaderBranch(branch);
    setNeededBranches((prev) => {
      const filtered = prev.filter((b) => b !== branch);
      if (filtered.length > 0) return filtered;
      return BRANCH_OPTIONS.map((b) => b.id).filter((b) => b !== branch);
    });
  };

  const handleCopyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard blocked in sandboxed iframe
    }
  };

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setActionFeedback(null);
    setIsSubmittingCreate(true);

    try {
      const res = await fetch('/api/teams/recruiting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamName,
          leaderAlias,
          leaderBranch,
          neededBranches,
          maxMembers,
          roomCode: roomCodeInput.trim() || undefined,
          motto: motto.trim() || undefined,
          scheduleHint: scheduleHint.trim() || undefined,
          publicChannel: publicChannel.trim() || undefined,
          originSource,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        team?: RecruitingTeamPublic;
        manageToken?: string;
      };
      if (!res.ok || !data.ok || !data.team) {
        setActionError(data.error || 'No se pudo publicar el equipo.');
        return;
      }

      if (data.manageToken) {
        setManageTokensByTeamId((prev) => ({ ...prev, [data.team!.id]: data.manageToken! }));
        setLastCreatedTokenNotice({
          teamId: data.team.id,
          teamName: data.team.teamName,
          token: data.manageToken,
        });
      }

      const selection: ActiveSquadSelection = {
        teamId: data.team.id,
        teamName: data.team.teamName,
        roomCode: data.team.roomCode,
        alias: data.team.members[0]?.alias || leaderAlias.trim(),
        branch: leaderBranch,
        members: data.team.members,
      };
      onAttachSquad?.(selection);

      setTeamName('');
      setMotto('');
      setRoomCodeInput('');
      setScheduleHint('');
      setPublicChannel('');
      setPanelTab('browse');
      setActionFeedback(
        `Equipo «${data.team.teamName}» abierto a reclutamiento en la sala ${data.team.roomCode}.`,
      );
      await fetchTeams();
    } catch {
      setActionError('Error de red al publicar el equipo. Comprueba que el servidor está activo.');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleOpenJoinForm = (team: RecruitingTeamPublic) => {
    setActionError(null);
    setActionFeedback(null);
    if (joiningTeamId === team.id) {
      setJoiningTeamId(null);
      return;
    }
    const taken = new Set(team.members.map((m) => m.branch));
    const suggestedBranch =
      team.neededBranches.find((b) => !taken.has(b)) ||
      BRANCH_OPTIONS.find((b) => !taken.has(b.id))?.id ||
      'sys';
    setJoinBranch(suggestedBranch);
    setJoiningTeamId(team.id);
    setJoinNote('');
  };

  const handleConfirmJoin = async (e: FormEvent, team: RecruitingTeamPublic) => {
    e.preventDefault();
    setActionError(null);
    setActionFeedback(null);
    setIsSubmittingJoin(true);

    try {
      const res = await fetch(`/api/teams/recruiting/${encodeURIComponent(team.id)}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alias: joinAlias,
          branch: joinBranch,
          note: joinNote.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        team?: RecruitingTeamPublic;
        member?: { alias: string; branch: InvariantBranch };
      };
      if (!res.ok || !data.ok || !data.team || !data.member) {
        setActionError(data.error || 'No se pudo completar la incorporación al equipo.');
        return;
      }

      const selection: ActiveSquadSelection = {
        teamId: data.team.id,
        teamName: data.team.teamName,
        roomCode: data.team.roomCode,
        alias: data.member.alias,
        branch: data.member.branch,
        members: data.team.members,
      };
      onAttachSquad?.(selection);
      setJoiningTeamId(null);
      setJoinNote('');
      setActionFeedback(
        `Te has unido a «${data.team.teamName}» como ${data.member.alias} (${BRANCH_LABEL[data.member.branch]}) · Sala ${data.team.roomCode}.`,
      );
      await fetchTeams();
    } catch {
      setActionError('No se pudo contactar con el servidor para unirte al equipo.');
    } finally {
      setIsSubmittingJoin(false);
    }
  };

  const handleToggleRecruitStatus = async (team: RecruitingTeamPublic, nextOpen: boolean) => {
    const token =
      manageTokensByTeamId[team.id] ||
      (manualTokenTeamId === team.id ? manualTokenInput.trim() : '');
    if (!token) {
      setManualTokenTeamId(team.id);
      return;
    }

    setUpdatingTeamId(team.id);
    setActionError(null);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/teams/recruiting/${encodeURIComponent(team.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ openToRecruit: nextOpen }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; team?: RecruitingTeamPublic };
      if (!res.ok || !data.ok || !data.team) {
        setActionError(data.error || 'No se pudo actualizar el estado de reclutamiento.');
        return;
      }
      setManageTokensByTeamId((prev) => ({ ...prev, [team.id]: token }));
      setManualTokenTeamId(null);
      setManualTokenInput('');
      setActionFeedback(
        nextOpen
          ? `Reclutamiento reabierto para «${data.team.teamName}».`
          : `Reclutamiento pausado para «${data.team.teamName}».`,
      );
      await fetchTeams();
    } catch {
      setActionError('Error de conexión al actualizar el equipo.');
    } finally {
      setUpdatingTeamId(null);
    }
  };

  return (
    <section
      id="equipos-reclutamiento"
      aria-labelledby="sysadmin-squads-title"
      className={`rounded-xl border border-[#3a4236] bg-[#182017] ${compact ? 'p-5 space-y-5' : 'p-6 sm:p-7 space-y-6'}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#343c30] pb-5">
        <div className="max-w-3xl space-y-1.5">
          <p className="font-terminal text-xs text-[#e1be7a]">
            Puente entre Pasarela Fox y el Laberinto · Tablón de guardias compartidas
          </p>
          <h2
            id="sysadmin-squads-title"
            className="font-editorial text-xl sm:text-2xl font-semibold text-[#f3eddc] text-balance"
          >
            Equipos dispuestos a reclutar
          </h2>
          <p className="text-sm leading-relaxed text-[#c6c8b6]">
            La vida de sysadmin suele ser muy solitaria. Antes de cruzar hacia <code className="text-[#f3eddc]">/subroot</code>{' '}
            o la Mesa de Cerco, puedes sumarte a un equipo abierto o abrir el tuyo para compartir sala y repartiros las
            cuatro ramas invariantes.
          </p>
        </div>

        {/* Interactive Mode Switcher */}
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#3a4236] bg-[#121712] p-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setPanelTab('browse');
              setActionError(null);
            }}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              panelTab === 'browse'
                ? 'bg-[#e1be7a] text-[#141914]'
                : 'text-[#c6c8b6] hover:text-[#f3eddc]'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            Equipos abiertos ({openTeamsCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setPanelTab('publish');
              setActionError(null);
            }}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              panelTab === 'publish'
                ? 'bg-[#e1be7a] text-[#141914]'
                : 'text-[#c6c8b6] hover:text-[#f3eddc]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Publicar mi equipo
          </button>
        </div>
      </div>

      {/* Active Squad Banner (when user already joined or created a team) */}
      {activeSquad && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#343c30] pb-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 font-terminal text-xs text-[#a7dca4]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Guardia vinculada a tu pasarela</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Sala {activeSquad.roomCode}</span>
              <span aria-hidden="true">·</span>
              <span>Rama {BRANCH_LABEL[activeSquad.branch]}</span>
            </div>
            <p className="text-sm font-semibold text-[#f3eddc]">
              {activeSquad.teamName}{' '}
              <span className="font-normal text-[#c6c8b6]">
                — entras como {activeSquad.alias} ({activeSquad.members.length} integrante
                {activeSquad.members.length === 1 ? '' : 's'})
              </span>
            </p>
          </div>

          {onLaunchSquadRoom && (
            <button
              type="button"
              onClick={() => onLaunchSquadRoom(activeSquad)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
            >
              <span>Entrar a la sala del equipo</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* One-time captain key notice (held in memory only) */}
      {lastCreatedTokenNotice && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e1be7a]/45 bg-[#201d14] px-4 py-3 text-xs">
          <div className="space-y-0.5 text-[#f3eddc]">
            <p className="font-semibold text-[#e1be7a]">
              Clave de capitanía de «{lastCreatedTokenNotice.teamName}» (solo en memoria de esta sesión)
            </p>
            <p className="text-[#c6c8b6]">
              Guárdala si quieres pausar o reabrir el reclutamiento tras recargar la pestaña:{' '}
              <code className="font-terminal text-[#f3eddc]">{lastCreatedTokenNotice.token}</code>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyText('captain-token', lastCreatedTokenNotice.token)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#e1be7a]/50 bg-[#141914] px-3 py-1.5 font-terminal text-xs text-[#e1be7a] hover:bg-[#242116] whitespace-nowrap shrink-0"
          >
            {copiedId === 'captain-token' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copiada
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copiar clave
              </>
            )}
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-[#D96B52]/55 bg-[#291916] px-4 py-3 text-xs text-[#F5CFC5]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B52]" aria-hidden="true" />
          <p>{actionError}</p>
        </div>
      )}

      {actionFeedback && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-[#a7dca4]/45 bg-[#152216] px-4 py-3 text-xs text-[#d7ecd5]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#a7dca4]" aria-hidden="true" />
          <p>{actionFeedback}</p>
        </div>
      )}

      {panelTab === 'browse' ? (
        <div className="space-y-5">
          {/* Branch Filter Bar + Refresh */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBranchFilter('all')}
                className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  branchFilter === 'all'
                    ? 'bg-[#2a3328] text-[#f3eddc]'
                    : 'text-[#9fa392] hover:text-[#f3eddc]'
                }`}
              >
                Todas las ramas
              </button>
              {BRANCH_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBranchFilter(b.id)}
                  className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    branchFilter === b.id
                      ? 'bg-[#2a3328] text-[#e1be7a]'
                      : 'text-[#9fa392] hover:text-[#f3eddc]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#c6c8b6]">
                <input
                  type="checkbox"
                  checked={onlyOpen}
                  onChange={(e) => setOnlyOpen(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#e1be7a]"
                />
                <span>Solo con plazas abiertas</span>
              </label>
              <button
                type="button"
                onClick={() => void fetchTeams()}
                disabled={isLoading}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#3a4236] bg-[#141914] px-3 py-1.5 font-terminal text-xs text-[#c6c8b6] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Actualizar
              </button>
            </div>
          </div>

          {loadError ? (
            <div className="rounded-lg border border-[#3a4236] bg-[#141914] p-5 text-xs text-[#c6c8b6]">
              {loadError}
            </div>
          ) : isLoading ? (
            <div className="rounded-lg border border-[#3a4236] bg-[#141914] p-6 text-center text-xs text-[#9fa392]">
              Consultando guardias disponibles...
            </div>
          ) : teams.length === 0 ? (
            <div className="rounded-lg border border-[#3a4236] bg-[#141914] p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <p className="font-editorial text-lg font-semibold text-[#f3eddc]">
                  Aún no hay equipos abiertos con este filtro
                </p>
                <p className="text-xs leading-relaxed text-[#c6c8b6]">
                  Si acabas de salir de la pasarela de Fox y prefieres no entrar solo al Laberinto, abre tu equipo
                  aquí: cualquier sysadmin podrá ver tu sala y cubrir una de las ramas vacantes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPanelTab('publish')}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#e1be7a] px-4 py-2 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Abrir el primer equipo
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#2d352a] border-t border-b border-[#2d352a]">
              {teams.map((team) => {
                const slotsLeft = Math.max(0, team.maxMembers - team.members.length);
                const isRecruiting = team.openToRecruit && slotsLeft > 0;
                const isJoinExpanded = joiningTeamId === team.id;
                const hasLocalManageToken = Boolean(manageTokensByTeamId[team.id]);
                const takenBranches = new Set(team.members.map((m) => m.branch));

                return (
                  <article key={team.id} className="py-5 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        {/* Quiet unboxed metadata kicker */}
                        <div className="flex flex-wrap items-center gap-2 font-terminal text-xs text-[#9fa392] tabular-nums">
                          <span className={isRecruiting ? 'text-[#a7dca4] font-semibold' : 'text-[#9fa392]'}>
                            {isRecruiting ? 'Reclutando' : 'Cupo cerrado'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {team.members.length}/{team.maxMembers} plazas
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#e1be7a]">Sala {team.roomCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ORIGIN_LABEL[team.originSource]}</span>
                          {team.scheduleHint && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{team.scheduleHint}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeAge(team.updatedAt)}</span>
                        </div>

                        <h3 className="font-editorial text-lg font-semibold text-[#f3eddc]">
                          {team.teamName}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#c6c8b6] max-w-3xl">{team.motto}</p>

                        {/* Clean unboxed roster & open branches line */}
                        <div className="pt-1 space-y-1 text-xs">
                          <p className="text-[#c6c8b6]">
                            <span className="text-[#9fa392]">En guardia: </span>
                            {team.members.map((m, idx) => (
                              <span key={`${m.alias}-${m.branch}-${idx}`}>
                                {idx > 0 ? ', ' : ''}
                                <span className="text-[#f3eddc] font-medium">{m.alias}</span>{' '}
                                <span className="font-terminal text-[11px] text-[#9fa392]">
                                  ({BRANCH_LABEL[m.branch]}
                                  {m.role === 'leader' ? ' · cap.' : ''})
                                </span>
                              </span>
                            ))}
                          </p>
                          {team.neededBranches.length > 0 && isRecruiting && (
                            <p className="text-[#c6c8b6]">
                              <span className="text-[#9fa392]">Buscan cubrir: </span>
                              <span className="text-[#e1be7a]">
                                {team.neededBranches.map((b) => BRANCH_LABEL[b]).join(' · ')}
                              </span>
                            </p>
                          )}
                          {team.publicChannel && (
                            <p className="font-terminal text-[11px] text-[#9fa392]">
                              Canal público: <span className="text-[#c6c8b6]">{team.publicChannel}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Row actions */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isRecruiting && (
                          <button
                            type="button"
                            onClick={() => handleOpenJoinForm(team)}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              isJoinExpanded
                                ? 'border border-[#e1be7a] bg-[#242116] text-[#e1be7a]'
                                : 'bg-[#e1be7a] text-[#141914] hover:bg-[#ecd097]'
                            }`}
                          >
                            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                            {isJoinExpanded ? 'Cerrar formulario' : 'Unirme al equipo'}
                          </button>
                        )}

                        {hasLocalManageToken ? (
                          <button
                            type="button"
                            disabled={updatingTeamId === team.id}
                            onClick={() => void handleToggleRecruitStatus(team, !team.openToRecruit)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#3a4236] bg-[#141914] px-3 py-2 text-xs font-medium text-[#c6c8b6] transition-colors hover:border-[#e1be7a] hover:text-[#e1be7a] disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            {team.openToRecruit ? (
                              <>
                                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Pausar reclutamiento
                              </>
                            ) : (
                              <>
                                <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                Reabrir reclutamiento
                              </>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setManualTokenTeamId((prev) => (prev === team.id ? null : team.id))
                            }
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#3a4236] bg-[#141914] px-3 py-2 text-xs font-medium text-[#9fa392] transition-colors hover:border-[#e1be7a] hover:text-[#f3eddc] whitespace-nowrap shrink-0"
                          >
                            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                            Gestionar
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Join Form */}
                    {isJoinExpanded && (
                      <form
                        onSubmit={(e) => void handleConfirmJoin(e, team)}
                        className="rounded-lg border border-[#3a4236] bg-[#141914] p-4 space-y-3"
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                          <div className="sm:col-span-4 space-y-1">
                            <label
                              htmlFor={`join-alias-${team.id}`}
                              className="block text-xs font-medium text-[#f3eddc]"
                            >
                              Tu alias *
                            </label>
                            <input
                              id={`join-alias-${team.id}`}
                              type="text"
                              required
                              maxLength={32}
                              value={joinAlias}
                              onChange={(e) => setJoinAlias(e.target.value)}
                              placeholder="Ej. root_errante, Ana"
                              className="w-full min-h-[40px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                            />
                          </div>

                          <div className="sm:col-span-3 space-y-1">
                            <label
                              htmlFor={`join-branch-${team.id}`}
                              className="block text-xs font-medium text-[#f3eddc]"
                            >
                              Rama que cubres *
                            </label>
                            <select
                              id={`join-branch-${team.id}`}
                              value={joinBranch}
                              onChange={(e) => setJoinBranch(e.target.value as InvariantBranch)}
                              className="w-full min-h-[40px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] focus:border-[#e1be7a] focus:outline-none"
                            >
                              {BRANCH_OPTIONS.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.label}
                                  {takenBranches.has(b.id) ? ' (ya cubierta)' : ''}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-5 space-y-1">
                            <label
                              htmlFor={`join-note-${team.id}`}
                              className="block text-xs font-medium text-[#c6c8b6]"
                            >
                              Nota breve para el equipo (opcional)
                            </label>
                            <input
                              id={`join-note-${team.id}`}
                              type="text"
                              maxLength={100}
                              value={joinNote}
                              onChange={(e) => setJoinNote(e.target.value)}
                              placeholder="Ej. Llevo logs, systemd y cotejo de B17/R17"
                              className="w-full min-h-[40px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9fa392]">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />
                            Solo alias y rama técnica; no escribas correos ni datos personales.
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setJoiningTeamId(null)}
                              className="min-h-[38px] rounded-lg border border-[#3a4236] px-3 py-1.5 text-xs text-[#c6c8b6] hover:text-[#f3eddc]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={isSubmittingJoin}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#a7dca4] px-4 py-1.5 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#bee8bc] disabled:opacity-50 whitespace-nowrap shrink-0"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              {isSubmittingJoin ? 'Uniéndome...' : 'Confirmar incorporación'}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {/* Manual Captain Key Prompt (after reload) */}
                    {manualTokenTeamId === team.id && !hasLocalManageToken && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#3a4236] bg-[#141914] p-3 text-xs">
                        <input
                          type="password"
                          value={manualTokenInput}
                          onChange={(e) => setManualTokenInput(e.target.value)}
                          placeholder="Pega la clave de capitanía del equipo"
                          className="min-w-[220px] flex-1 min-h-[36px] rounded-md border border-[#454d40] bg-[#0f1410] px-3 py-1.5 font-terminal text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!manualTokenInput.trim() || updatingTeamId === team.id}
                          onClick={() => void handleToggleRecruitStatus(team, !team.openToRecruit)}
                          className="min-h-[36px] rounded-md bg-[#e1be7a] px-3.5 py-1.5 text-xs font-semibold text-[#141914] hover:bg-[#ecd097] disabled:opacity-50 whitespace-nowrap shrink-0"
                        >
                          {team.openToRecruit ? 'Pausar reclutamiento' : 'Reabrir reclutamiento'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Publish New Recruiting Team Form */
        <form onSubmit={(e) => void handleCreateTeam(e)} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="sq-team-name" className="block text-xs font-medium text-[#f3eddc]">
                Nombre del equipo *
              </label>
              <input
                id="sq-team-name"
                type="text"
                required
                maxLength={56}
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Ej. Guardia Nocturna Camelot"
                className="w-full min-h-[42px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3.5 py-2 text-sm text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sq-leader-alias" className="block text-xs font-medium text-[#f3eddc]">
                Tu alias de sysadmin *
              </label>
              <input
                id="sq-leader-alias"
                type="text"
                required
                maxLength={32}
                value={leaderAlias}
                onChange={(e) => setLeaderAlias(e.target.value)}
                placeholder="Ej. sys_andorra"
                className="w-full min-h-[42px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3.5 py-2 text-sm text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sq-leader-branch" className="block text-xs font-medium text-[#f3eddc]">
                Rama que cubres tú *
              </label>
              <select
                id="sq-leader-branch"
                value={leaderBranch}
                onChange={(e) => handleSelectLeaderBranch(e.target.value as InvariantBranch)}
                className="w-full min-h-[42px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3.5 py-2 text-sm text-[#f3eddc] focus:border-[#e1be7a] focus:outline-none"
              >
                {BRANCH_OPTIONS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label} ({b.short})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-1.5">
              <span className="block text-xs font-medium text-[#f3eddc]">
                Ramas que queréis reclutar
              </span>
              <div className="flex flex-wrap gap-2">
                {BRANCH_OPTIONS.map((b) => {
                  const isMine = b.id === leaderBranch;
                  const active = neededBranches.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={isMine}
                      onClick={() => handleToggleNeededBranch(b.id)}
                      className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isMine
                          ? 'border-[#343c30] bg-[#121712] text-[#7c8475] cursor-not-allowed'
                          : active
                            ? 'border-[#e1be7a] bg-[#242116] text-[#e1be7a]'
                            : 'border-[#3a4236] bg-[#141914] text-[#c6c8b6] hover:border-[#e1be7a]/60'
                      }`}
                    >
                      {isMine ? `${b.label} (tuya)` : active ? `✓ ${b.label}` : b.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-3 space-y-1">
              <label htmlFor="sq-max-members" className="block text-xs font-medium text-[#f3eddc]">
                Plazas totales
              </label>
              <select
                id="sq-max-members"
                value={maxMembers}
                onChange={(e) => setMaxMembers(Number(e.target.value))}
                className="w-full min-h-[40px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] focus:border-[#e1be7a] focus:outline-none"
              >
                <option value={2}>2 sysadmins</option>
                <option value={3}>3 sysadmins</option>
                <option value={4}>4 sysadmins (4 ramas)</option>
              </select>
            </div>

            <div className="lg:col-span-3 space-y-1">
              <label htmlFor="sq-room-code" className="block text-xs font-medium text-[#c6c8b6]">
                Código de sala (opcional)
              </label>
              <input
                id="sq-room-code"
                type="text"
                maxLength={20}
                value={roomCodeInput}
                onChange={(e) =>
                  setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                }
                placeholder="Auto (ej. SALA-A1B2)"
                className="w-full min-h-[40px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 font-terminal text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6 space-y-1">
              <label htmlFor="sq-motto" className="block text-xs font-medium text-[#c6c8b6]">
                Lema o plan de guardia
              </label>
              <input
                id="sq-motto"
                type="text"
                maxLength={140}
                value={motto}
                onChange={(e) => setMotto(e.target.value)}
                placeholder="Ej. Revisamos la pasarela B17/R17 sin prisas y repartimos las 4 ramas"
                className="w-full min-h-[40px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label htmlFor="sq-schedule" className="block text-xs font-medium text-[#c6c8b6]">
                Horario habitual (opcional)
              </label>
              <input
                id="sq-schedule"
                type="text"
                maxLength={60}
                value={scheduleHint}
                onChange={(e) => setScheduleHint(e.target.value)}
                placeholder="Ej. Tardes CET · Ahora"
                className="w-full min-h-[40px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label htmlFor="sq-channel" className="block text-xs font-medium text-[#c6c8b6]">
                Canal público (opcional)
              </label>
              <input
                id="sq-channel"
                type="text"
                maxLength={64}
                value={publicChannel}
                onChange={(e) => setPublicChannel(e.target.value)}
                placeholder="Ej. #guardia-t42 (sin email)"
                className="w-full min-h-[40px] rounded-lg border border-[#454d40] bg-[#0f1410] px-3 py-2 text-xs text-[#f3eddc] placeholder:text-[#7c8475] focus:border-[#e1be7a] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#343c30] pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#9fa392]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#a7dca4]" aria-hidden="true" />
              Privacidad local: solo alias y sala de juego, nunca datos personales.
            </span>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPanelTab('browse')}
                className="min-h-[42px] rounded-lg border border-[#3a4236] px-4 py-2 text-xs font-medium text-[#c6c8b6] hover:text-[#f3eddc]"
              >
                Volver al listado
              </button>
              <button
                type="submit"
                disabled={isSubmittingCreate}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#e1be7a] px-5 py-2 text-xs font-semibold text-[#141914] transition-colors hover:bg-[#ecd097] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                {isSubmittingCreate ? 'Publicando...' : 'Abrir equipo a reclutamiento'}
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
