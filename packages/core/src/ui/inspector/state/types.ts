/**
 * State types for HookInspector
 * Extracted to enable cleaner state management and testing
 */

import type { ComponentRenderInfo, Fiber } from '../../../types';
import type { TreeNode } from '../../tree-builder';

/**
 * Filter state for showing/hiding different types of content
 */
export interface FilterState {
  showBailedOut: boolean;
  showInternalHooks: boolean;
  showInternalContexts: boolean;
  showFullTree: boolean;
}

/**
 * Render cycle history state
 */
export interface RenderCycleHistoryState {
  renderCycleHistory: ComponentRenderInfo[][];
  bailedOutHistory: ComponentRenderInfo[][];
  currentCycleIndex: number;
  maxHistorySize: number;
}

/**
 * Picked mode state (when inspecting a single component)
 */
export interface PickedModeState {
  pickedMode: boolean;
  pickedComponentInfo: ComponentRenderInfo | null;
  savedRenderCycle: ComponentRenderInfo[];
  savedCurrentInfo: ComponentRenderInfo | null;
}

/**
 * View mode state (list vs tree view)
 */
export interface ViewModeState {
  viewMode: 'list' | 'tree' | 'flamegraph';
  lastViewMode: 'list' | 'tree' | 'flamegraph' | null;
  treeRoots: TreeNode[];
  fiberIndexMap: Map<number, Fiber>;
  flamegraphZoomNodeIndex: number | null;
}

/**
 * Keys for filter toggles
 */
export type FilterKey = keyof FilterState;
