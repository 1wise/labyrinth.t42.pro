import type { InvariantBranch } from '../engine/phase2Engine';

export type TeamOriginSource = 'fox_pasarela' | 'labyrinth_gate' | 'ipxe_bridge';

export interface RecruitingTeamMember {
  alias: string;
  branch: InvariantBranch;
  role: 'leader' | 'member';
  note?: string;
  joinedAt: string;
}

export interface RecruitingTeamPublic {
  id: string;
  teamName: string;
  motto: string;
  roomCode: string;
  originSource: TeamOriginSource;
  neededBranches: InvariantBranch[];
  maxMembers: number;
  openToRecruit: boolean;
  scheduleHint?: string;
  publicChannel?: string;
  members: RecruitingTeamMember[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateRecruitingTeamInput {
  teamName: string;
  leaderAlias: string;
  leaderBranch: InvariantBranch;
  motto?: string;
  neededBranches: InvariantBranch[];
  maxMembers?: number;
  roomCode?: string;
  scheduleHint?: string;
  publicChannel?: string;
  originSource?: TeamOriginSource;
}

export interface JoinRecruitingTeamInput {
  alias: string;
  branch: InvariantBranch;
  note?: string;
}

export interface ActiveSquadSelection {
  teamId: string;
  teamName: string;
  roomCode: string;
  alias: string;
  branch: InvariantBranch;
  members: RecruitingTeamMember[];
}
