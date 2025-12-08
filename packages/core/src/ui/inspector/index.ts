/**
 * Inspector module exports
 *
 * Re-exports all extracted inspector functionality for convenient imports.
 */

// Value inspection utilities
export {
  getValueType,
  getObjectSchema,
  safeStringify,
  buildInspectionTree,
} from './renderers/ValueInspector';

// Component details rendering
export {
  buildComponentDetailsHtml,
  getSourceLocation,
  buildChangesHtml,
  buildDiffHtml,
  buildDetailedDiffHtml,
  buildPropsHtml,
  buildHooksHtml,
  buildContextHtml,
  getChangeDescription,
  formatCompactDiff,
} from './renderers/ComponentDetailsRenderer';

// State management
export type {
  FilterState,
  RenderCycleHistoryState,
  PickedModeState,
  ViewModeState,
  FilterKey,
} from './state/types';

export {
  createInitialHistoryState,
  addCycleToHistory,
  navigateHistory,
  getCurrentCycle,
  clearHistory,
  canGoPrevious,
  canGoNext,
  isViewingHistory,
} from './state/history-manager';

// Event handling
export {
  handleSimpleAction,
  isSimpleAction,
  isComplexAction,
  complexActions,
  type InspectorActions,
  type ComplexAction,
} from './event-handlers';
