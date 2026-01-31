/**
 * Event handler registry for HookInspector
 * Replaces large switch statement with action map pattern
 */

import type { FilterKey } from './state/types';

/**
 * Interface for inspector methods needed by event handlers
 * Used to avoid circular dependency with HookInspector
 */
export interface InspectorActions {
  hide(): void;
  navigateToPreviousCycle(): void;
  navigateToNextCycle(): void;
  navigateToLatestCycle(): void;
  exitPickedMode(): void;
  toggleFilter(key: FilterKey): void;
  switchViewMode(mode: 'list' | 'tree' | 'flamegraph'): void;
  expandAllTreeNodes(): void;
  collapseAllTreeNodes(): void;
  dumpComponentInfo(): void;
  fixWithAI(): void;
  inspectParentComponent(): void;
  toggleMaximize(): void;
}

/**
 * Action handler function type
 */
type ActionHandler = (inspector: InspectorActions) => void;

/**
 * Map of action names to their handlers
 * Handlers that need additional data from the element are handled separately
 */
const simpleActionHandlers: Record<string, ActionHandler> = {
  'close': (inspector) => inspector.hide(),
  'prev-cycle': (inspector) => inspector.navigateToPreviousCycle(),
  'next-cycle': (inspector) => inspector.navigateToNextCycle(),
  'latest-cycle': (inspector) => inspector.navigateToLatestCycle(),
  'exit-picked': (inspector) => inspector.exitPickedMode(),
  'toggle-bailout': (inspector) => inspector.toggleFilter('showBailedOut'),
  'toggle-internal-hooks': (inspector) => inspector.toggleFilter('showInternalHooks'),
  'toggle-internal-contexts': (inspector) => inspector.toggleFilter('showInternalContexts'),
  'toggle-full-tree': (inspector) => inspector.toggleFilter('showFullTree'),
  'switch-view-list': (inspector) => inspector.switchViewMode('list'),
  'switch-view-tree': (inspector) => inspector.switchViewMode('tree'),
  'switch-view-flamegraph': (inspector) => inspector.switchViewMode('flamegraph'),
  'expand-all': (inspector) => inspector.expandAllTreeNodes(),
  'collapse-all': (inspector) => inspector.collapseAllTreeNodes(),
  'dump-component': (inspector) => inspector.dumpComponentInfo(),
  'fix-with-ai': (inspector) => inspector.fixWithAI(),
  'inspect-parent': (inspector) => inspector.inspectParentComponent(),
  'toggle-maximize': (inspector) => inspector.toggleMaximize(),
};

/**
 * Handle a simple action (no element data needed)
 * Returns true if action was handled, false if action needs additional data
 */
export function handleSimpleAction(action: string, inspector: InspectorActions): boolean {
  const handler = simpleActionHandlers[action];
  if (handler) {
    handler(inspector);
    return true;
  }
  return false;
}

/**
 * Check if an action exists in the simple handlers
 */
export function isSimpleAction(action: string): boolean {
  return action in simpleActionHandlers;
}

/**
 * List of actions that require element data
 * These are handled inline in the click handler
 */
export const complexActions = [
  'select-tree-node',
  'toggle-tree-node',
  'select-component',
  'open-source',
  'select-cycle',
  'select-flamegraph-node',
] as const;

export type ComplexAction = typeof complexActions[number];

/**
 * Check if action requires element data
 */
export function isComplexAction(action: string): action is ComplexAction {
  return complexActions.includes(action as ComplexAction);
}
