/*
 * Timestamp: 2026-12-20
 * Version: 2.9.2
 * Go board saturation semaphore and pruning contract for Phase 2 & /subroot
 * Author and Credits: https://www.alawise.es/1-s
 */

export type Semaphore = 'green' | 'amber' | 'red';

export interface GoBoardState {
  size: number;
  saturation: number;
  semaphore: Semaphore;
  mirrorReshufflesRemaining: number;
  prunedBranchIds: string[];
}

export interface PrunableBranchCandidate {
  id: string;
  label: string;
  hasConsolidatedReceipt: boolean;
  isReturnToRoot: boolean;
  isMimeticEcho: boolean;
}

export function computeSemaphore(saturation: number): Semaphore {
  if (saturation >= 0.85) return 'red';
  if (saturation >= 0.6) return 'amber';
  return 'green';
}

export function canBranch(state: GoBoardState): boolean {
  return state.semaphore === 'green';
}

export function requiresChatWithMiniyo(state: GoBoardState): boolean {
  return state.semaphore === 'red';
}

/**
 * Contract guardrail: NEVER prune nodes with a consolidated receipt or valid return to root.
 */
export function selectPrunableCandidates(
  candidates: PrunableBranchCandidate[],
  criterion: 'without_receipt' | 'mimetic_echoes',
): {
  proposed: PrunableBranchCandidate[];
  protectedNodes: PrunableBranchCandidate[];
} {
  const protectedNodes = candidates.filter((c) => c.hasConsolidatedReceipt || c.isReturnToRoot);
  const eligible = candidates.filter((c) => !c.hasConsolidatedReceipt && !c.isReturnToRoot);
  const proposed =
    criterion === 'mimetic_echoes'
      ? eligible.filter((c) => c.isMimeticEcho)
      : eligible;
  return { proposed, protectedNodes };
}
