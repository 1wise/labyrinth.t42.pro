import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { InvariantBranch } from '../engine/phase2Engine.ts';
import type {
  CreateRecruitingTeamInput,
  JoinRecruitingTeamInput,
  RecruitingTeamMember,
  RecruitingTeamPublic,
  TeamOriginSource,
} from '../types/teams.ts';

const ALLOWED_BRANCHES = new Set<InvariantBranch>(['data', 'sys', 'monitor', 'risk_analysis']);
const ALLOWED_ORIGINS = new Set<TeamOriginSource>(['fox_pasarela', 'labyrinth_gate', 'ipxe_bridge']);
const MAX_STORED_TEAMS = 80;

interface StoredRecruitingTeam extends RecruitingTeamPublic {
  manageTokenHash: string;
}

interface PersistedTeamsPayload {
  schemaVersion: 1;
  updatedAt: string;
  teams: StoredRecruitingTeam[];
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function safeTimingEqualHex(aHex: string, bHex: string): boolean {
  if (aHex.length !== bHex.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(aHex, 'hex'), Buffer.from(bHex, 'hex'));
  } catch {
    return false;
  }
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function containsObviousEmail(value: string): boolean {
  return /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value);
}

export function sanitizeSquadRoomCode(raw: unknown): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 20);
  if (cleaned.length >= 3) return cleaned;
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SALA-${suffix}`;
}

function normalizeBranch(raw: unknown): InvariantBranch | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim() as InvariantBranch;
  return ALLOWED_BRANCHES.has(trimmed) ? trimmed : null;
}

function toPublicTeam(team: StoredRecruitingTeam): RecruitingTeamPublic {
  return {
    id: team.id,
    teamName: team.teamName,
    motto: team.motto,
    roomCode: team.roomCode,
    originSource: team.originSource,
    neededBranches: [...team.neededBranches],
    maxMembers: team.maxMembers,
    openToRecruit: team.openToRecruit,
    scheduleHint: team.scheduleHint,
    publicChannel: team.publicChannel,
    members: team.members.map((m) => ({ ...m })),
    createdAt: team.createdAt,
    updatedAt: team.updatedAt,
  };
}

export class RecruitingTeamsStore {
  private readonly filePath: string;
  private teams: StoredRecruitingTeam[] = [];
  private loaded = false;

  constructor(baseDir: string) {
    const resolvedBase = path.resolve(baseDir);
    const dataDir = path.resolve(resolvedBase, 'data');
    if (!dataDir.startsWith(resolvedBase + path.sep)) {
      throw new Error('Invalid recruiting teams data directory.');
    }
    this.filePath = path.resolve(dataDir, 'recruiting-teams.json');
  }

  private ensureLoaded(): void {
    if (this.loaded) return;
    this.loaded = true;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedTeamsPayload>;
      if (Array.isArray(parsed.teams)) {
        this.teams = parsed.teams
          .filter(
            (t): t is StoredRecruitingTeam =>
              Boolean(t) &&
              typeof t.id === 'string' &&
              typeof t.teamName === 'string' &&
              typeof t.roomCode === 'string' &&
              typeof t.manageTokenHash === 'string' &&
              Array.isArray(t.members),
          )
          .slice(0, MAX_STORED_TEAMS);
      }
    } catch {
      this.teams = [];
    }
  }

  private persist(): void {
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const payload: PersistedTeamsPayload = {
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
        teams: this.teams,
      };
      const tmpPath = `${this.filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      // Keep in-memory state if filesystem is read-only
    }
  }

  list(filters?: { openOnly?: boolean; branch?: string }): RecruitingTeamPublic[] {
    this.ensureLoaded();
    const branchFilter = filters?.branch ? normalizeBranch(filters.branch) : null;
    const openOnly = Boolean(filters?.openOnly);

    return this.teams
      .filter((team) => {
        if (openOnly && (!team.openToRecruit || team.members.length >= team.maxMembers)) {
          return false;
        }
        if (branchFilter) {
          const hasNeeded = team.neededBranches.includes(branchFilter);
          const takenByMember = team.members.some((m) => m.branch === branchFilter);
          if (!hasNeeded || takenByMember) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.openToRecruit !== b.openToRecruit) return a.openToRecruit ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      })
      .map(toPublicTeam);
  }

  create(
    input: Partial<CreateRecruitingTeamInput>,
  ): { ok: true; team: RecruitingTeamPublic; manageToken: string } | { ok: false; status: number; error: string } {
    this.ensureLoaded();

    const teamName = sanitizeText(input.teamName, 56);
    if (teamName.length < 2) {
      return { ok: false, status: 400, error: 'Indica un nombre de equipo de al menos 2 caracteres.' };
    }
    const leaderAlias = sanitizeText(input.leaderAlias, 32);
    if (leaderAlias.length < 2) {
      return { ok: false, status: 400, error: 'Indica un alias de sysadmin de al menos 2 caracteres.' };
    }
    if (containsObviousEmail(leaderAlias) || containsObviousEmail(teamName)) {
      return {
        ok: false,
        status: 400,
        error: 'Por privacidad, usa solo un alias o nombre de guardia (sin direcciones de correo).',
      };
    }

    const leaderBranch = normalizeBranch(input.leaderBranch);
    if (!leaderBranch) {
      return { ok: false, status: 400, error: 'Selecciona una rama válida (data, sys, monitor o risk_analysis).' };
    }

    const rawNeeded = Array.isArray(input.neededBranches) ? input.neededBranches : [];
    const neededSet = new Set<InvariantBranch>();
    for (const candidate of rawNeeded) {
      const normalized = normalizeBranch(candidate);
      if (normalized && normalized !== leaderBranch) {
        neededSet.add(normalized);
      }
    }
    if (neededSet.size === 0) {
      // Default to recruiting the remaining 3 invariant branches if none explicitly checked
      for (const b of ALLOWED_BRANCHES) {
        if (b !== leaderBranch) neededSet.add(b);
      }
    }

    const rawMax = Number(input.maxMembers ?? 4);
    const maxMembers = Number.isFinite(rawMax) ? Math.max(2, Math.min(4, Math.round(rawMax))) : 4;
    const motto =
      sanitizeText(input.motto, 140) ||
      'Guardia compartida para cruzar /subroot y la Mesa de Cerco sin hacerlo solo.';
    const scheduleHint = sanitizeText(input.scheduleHint, 60) || undefined;
    const publicChannel = sanitizeText(input.publicChannel, 64) || undefined;
    if (
      (motto && containsObviousEmail(motto)) ||
      (publicChannel && containsObviousEmail(publicChannel))
    ) {
      return {
        ok: false,
        status: 400,
        error: 'Evita escribir correos electrónicos; indica solo un lema, franja horaria o canal público (ej. #guardia-t42).',
      };
    }

    const originSource: TeamOriginSource =
      typeof input.originSource === 'string' && ALLOWED_ORIGINS.has(input.originSource as TeamOriginSource)
        ? (input.originSource as TeamOriginSource)
        : 'fox_pasarela';

    const roomCode = sanitizeSquadRoomCode(input.roomCode);
    const nowIso = new Date().toISOString();
    const id = `sq_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const manageToken = crypto.randomBytes(24).toString('base64url');

    const leader: RecruitingTeamMember = {
      alias: leaderAlias,
      branch: leaderBranch,
      role: 'leader',
      joinedAt: nowIso,
    };

    const stored: StoredRecruitingTeam = {
      id,
      teamName,
      motto,
      roomCode,
      originSource,
      neededBranches: Array.from(neededSet),
      maxMembers,
      openToRecruit: true,
      scheduleHint,
      publicChannel,
      members: [leader],
      createdAt: nowIso,
      updatedAt: nowIso,
      manageTokenHash: hashToken(manageToken),
    };

    this.teams.unshift(stored);
    if (this.teams.length > MAX_STORED_TEAMS) {
      this.teams = this.teams.slice(0, MAX_STORED_TEAMS);
    }
    this.persist();

    return { ok: true, team: toPublicTeam(stored), manageToken };
  }

  join(
    teamIdRaw: string,
    input: Partial<JoinRecruitingTeamInput>,
  ): { ok: true; team: RecruitingTeamPublic; member: RecruitingTeamMember } | { ok: false; status: number; error: string } {
    this.ensureLoaded();
    const teamId = sanitizeText(teamIdRaw, 64);
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) {
      return { ok: false, status: 404, error: 'Equipo no encontrado.' };
    }
    if (!team.openToRecruit || team.members.length >= team.maxMembers) {
      return { ok: false, status: 409, error: 'Este equipo ya cerró su reclutamiento o completó todas sus plazas.' };
    }

    const alias = sanitizeText(input.alias, 32);
    if (alias.length < 2) {
      return { ok: false, status: 400, error: 'Escribe tu alias (mínimo 2 caracteres) para unirte a la guardia.' };
    }
    if (containsObviousEmail(alias)) {
      return { ok: false, status: 400, error: 'Usa un alias sin correo electrónico por privacidad.' };
    }

    const branch = normalizeBranch(input.branch);
    if (!branch) {
      return { ok: false, status: 400, error: 'Elige una rama válida (data, sys, monitor o risk_analysis).' };
    }

    const existingSameAlias = team.members.find(
      (m) => m.alias.toLowerCase() === alias.toLowerCase(),
    );
    if (existingSameAlias) {
      return { ok: true, team: toPublicTeam(team), member: { ...existingSameAlias } };
    }

    const note = sanitizeText(input.note, 100) || undefined;
    if (note && containsObviousEmail(note)) {
      return { ok: false, status: 400, error: 'Evita incluir correos electrónicos en la nota.' };
    }

    const nowIso = new Date().toISOString();
    const member: RecruitingTeamMember = {
      alias,
      branch,
      role: 'member',
      note,
      joinedAt: nowIso,
    };

    team.members.push(member);
    team.neededBranches = team.neededBranches.filter((b) => b !== branch);
    if (team.members.length >= team.maxMembers) {
      team.openToRecruit = false;
    }
    team.updatedAt = nowIso;
    this.persist();

    return { ok: true, team: toPublicTeam(team), member };
  }

  updateStatus(
    teamIdRaw: string,
    bearerToken: string,
    patch: { openToRecruit?: boolean; motto?: string; neededBranches?: unknown },
  ): { ok: true; team: RecruitingTeamPublic } | { ok: false; status: number; error: string } {
    this.ensureLoaded();
    const teamId = sanitizeText(teamIdRaw, 64);
    const team = this.teams.find((t) => t.id === teamId);
    if (!team) {
      return { ok: false, status: 404, error: 'Equipo no encontrado.' };
    }
    const cleanToken = bearerToken.trim();
    if (!cleanToken || !safeTimingEqualHex(hashToken(cleanToken), team.manageTokenHash)) {
      return {
        ok: false,
        status: 403,
        error: 'Clave de capitanía no válida para modificar el estado de este equipo.',
      };
    }

    if (typeof patch.openToRecruit === 'boolean') {
      if (patch.openToRecruit && team.members.length >= team.maxMembers) {
        return {
          ok: false,
          status: 409,
          error: 'El equipo ya tiene el cupo completo; no se puede reabrir sin plazas libres.',
        };
      }
      team.openToRecruit = patch.openToRecruit;
    }

    if (typeof patch.motto === 'string') {
      const nextMotto = sanitizeText(patch.motto, 140);
      if (nextMotto && !containsObviousEmail(nextMotto)) {
        team.motto = nextMotto;
      }
    }

    if (Array.isArray(patch.neededBranches)) {
      const taken = new Set(team.members.map((m) => m.branch));
      const nextNeeded = new Set<InvariantBranch>();
      for (const b of patch.neededBranches) {
        const norm = normalizeBranch(b);
        if (norm && !taken.has(norm)) nextNeeded.add(norm);
      }
      team.neededBranches = Array.from(nextNeeded);
    }

    team.updatedAt = new Date().toISOString();
    this.persist();
    return { ok: true, team: toPublicTeam(team) };
  }
}
