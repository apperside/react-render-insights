/**
 * History management functions for render cycles
 * Pure functions for managing render cycle history state
 */

import type { ComponentRenderInfo } from '../../../types';
import type { RenderCycleHistoryState } from './types';

/**
 * Create initial history state
 */
export function createInitialHistoryState(maxSize = 10): RenderCycleHistoryState {
  return {
    renderCycleHistory: [],
    bailedOutHistory: [],
    currentCycleIndex: 0,
    maxHistorySize: maxSize,
  };
}

/**
 * Add a new cycle to history
 * Returns new state (immutable update)
 */
export function addCycleToHistory(
  state: RenderCycleHistoryState,
  cycle: ComponentRenderInfo[],
  bailedOut: ComponentRenderInfo[]
): RenderCycleHistoryState {
  const newHistory = [...state.renderCycleHistory, [...cycle]];
  const newBailedOut = [...state.bailedOutHistory, [...bailedOut]];

  // Trim if exceeds max size
  if (newHistory.length > state.maxHistorySize) {
    newHistory.shift();
    newBailedOut.shift();
  }

  return {
    ...state,
    renderCycleHistory: newHistory,
    bailedOutHistory: newBailedOut,
    currentCycleIndex: newHistory.length - 1,
  };
}

/**
 * Navigate to a specific cycle index
 * Returns new state or null if invalid index
 */
export function navigateHistory(
  state: RenderCycleHistoryState,
  index: number
): RenderCycleHistoryState | null {
  if (index < 0 || index >= state.renderCycleHistory.length) {
    return null;
  }
  return { ...state, currentCycleIndex: index };
}

/**
 * Get the current cycle data
 */
export function getCurrentCycle(state: RenderCycleHistoryState): {
  cycle: ComponentRenderInfo[];
  bailedOut: ComponentRenderInfo[];
} {
  return {
    cycle: state.renderCycleHistory[state.currentCycleIndex] || [],
    bailedOut: state.bailedOutHistory[state.currentCycleIndex] || [],
  };
}

/**
 * Clear all history
 */
export function clearHistory(state: RenderCycleHistoryState): RenderCycleHistoryState {
  return {
    ...state,
    renderCycleHistory: [],
    bailedOutHistory: [],
    currentCycleIndex: 0,
  };
}

/**
 * Check if can navigate to previous cycle
 */
export function canGoPrevious(state: RenderCycleHistoryState): boolean {
  return state.renderCycleHistory.length > 1 && state.currentCycleIndex > 0;
}

/**
 * Check if can navigate to next cycle
 */
export function canGoNext(state: RenderCycleHistoryState): boolean {
  return (
    state.renderCycleHistory.length > 1 &&
    state.currentCycleIndex < state.renderCycleHistory.length - 1
  );
}

/**
 * Check if viewing history (more than one cycle)
 */
export function isViewingHistory(state: RenderCycleHistoryState): boolean {
  return state.renderCycleHistory.length > 1;
}
