/*
 * Timestamp: 2026-12-20
 * Version: 2.9.2
 * Go board saturation and pruning logic for Phase 2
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
