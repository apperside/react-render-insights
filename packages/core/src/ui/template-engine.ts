/**
 * Eta template engine wrapper for React Render Insights UI
 * Templates are imported at build-time via Vite's ?raw suffix
 */
import { Eta } from 'eta';
import { logger } from '../utils/logger';

// Import templates at build-time (the eta-raw-loader vite plugin inlines .eta files as strings)
import toolbarTemplate from './templates/toolbar.eta';
import inspectorEmptyTemplate from './templates/inspector/empty.eta';
import inspectorMainTemplate from './templates/inspector/main.eta';
import componentListTemplate from './templates/inspector/component-list.eta';
import componentDetailsTemplate from './templates/inspector/component-details.eta';
import changesTemplate from './templates/inspector/changes.eta';
import propsTemplate from './templates/inspector/props.eta';
import hooksTemplate from './templates/inspector/hooks.eta';
import hookItemTemplate from './templates/inspector/hook-item.eta';
import contextTemplate from './templates/inspector/context.eta';
import diffTemplate from './templates/inspector/diff.eta';
import diffDetailTemplate from './templates/inspector/diff-detail.eta';
import treeViewTemplate from './templates/inspector/tree-view.eta';
import treeNodeTemplate from './templates/inspector/tree-node.eta';
import flamegraphViewTemplate from './templates/inspector/flamegraph-view.eta';
import commitBarChartTemplate from './templates/inspector/commit-bar-chart.eta';

// Initialize Eta
const eta = new Eta({
  autoEscape: true,
  autoTrim: false,
});

// Template registry for named templates
const templates: Record<string, string> = {
  'toolbar': toolbarTemplate,
  'inspector/empty': inspectorEmptyTemplate,
  'inspector/main': inspectorMainTemplate,
  'inspector/component-list': componentListTemplate,
  'inspector/component-details': componentDetailsTemplate,
  'inspector/changes': changesTemplate,
  'inspector/props': propsTemplate,
  'inspector/hooks': hooksTemplate,
  'inspector/hook-item': hookItemTemplate,
  'inspector/context': contextTemplate,
  'inspector/diff': diffTemplate,
  'inspector/diff-detail': diffDetailTemplate,
  'inspector/tree-view': treeViewTemplate,
  'inspector/tree-node': treeNodeTemplate,
  'inspector/flamegraph-view': flamegraphViewTemplate,
  'inspector/commit-bar-chart': commitBarChartTemplate,
};

/**
 * Render a template with data
 */
export function renderTemplate<T extends Record<string, unknown>>(name: string, data: T): string {
  const template = templates[name];
  if (!template) {
    logger.error(`Template not found: ${name}`);
    return '';
  }
  try {
    return eta.renderString(template, data);
  } catch (error) {
    logger.error(`Error rendering template ${name}`, error);
    return '';
  }
}

// ============================================================================
// Toolbar Types and Render Functions
// ============================================================================

export interface ToolbarData {
  [key: string]: unknown;
  isMinimized: boolean;
  highlightEnabled: boolean;
  pickerEnabled: boolean;
  isTrackingPaused: boolean;
  selectedIDE: string;
  ideOptions: Array<{ value: string; label: string }>;
  totalRenders: number;
}

export function renderToolbar(data: ToolbarData): string {
  return renderTemplate('toolbar', data);
}

// ============================================================================
// Inspector Types and Render Functions
// ============================================================================

export function renderInspectorEmpty(): string {
  return renderTemplate('inspector/empty', {});
}

export interface InspectorMainData {
  [key: string]: unknown;
  canGoPrevious: boolean;
  canGoNext: boolean;
  isViewingHistory: boolean;
  currentCycleIndex: number;
  historyLength: number;
  renderCycleCount: number;
  selectedInfo: boolean;
  componentListHtml: string;
  componentDetailsHtml: string;
  commitBarChartHtml: string;
  pickedMode: boolean;
  showBailedOut: boolean;
  bailedOutCount: number;
  viewMode: 'list' | 'tree' | 'flamegraph';
}

export function renderInspectorMain(data: InspectorMainData): string {
  return renderTemplate('inspector/main', data);
}

export interface ComponentListData {
  [key: string]: unknown;
  count: number;
  components: Array<{
    componentName: string;
    isSelected: boolean;
    hasChanges: boolean;
    changeCount: number;
    changeDesc: string;
    changeDetails: string;
    changes: unknown[];
    didWork: boolean | undefined;
  }>;
}

export function renderComponentList(data: ComponentListData): string {
  return renderTemplate('inspector/component-list', data);
}

export interface ComponentDetailsData {
  [key: string]: unknown;
  componentName: string;
  sourceLocation: {
    fileName: string;
    lineNumber: number;
    shortFileName: string;
    title: string;
    isDefinition: boolean;
  } | null;
  changesHtml: string;
  propsHtml: string;
  hooksHtml: string;
  contextHtml: string;
  pickedMode: boolean;
  /** True if the picked item is a native DOM element */
  isNativeElement?: boolean;
  /** The tag name of the native element (e.g., 'button', 'div') */
  nativeElementType?: string;
  /** Name of the parent React component that renders this native element */
  parentComponentName?: string;
  /** Source location of the parent component (for native elements) */
  parentSourceLocation?: {
    fileName: string;
    lineNumber: number;
    shortFileName: string;
    title: string;
  } | null;
}

export function renderComponentDetails(data: ComponentDetailsData): string {
  return renderTemplate('inspector/component-details', data);
}

export interface ChangesData {
  [key: string]: unknown;
  changes: Array<{
    type: string;
    label: string;
    changeClass: string;
    hasSource: boolean;
    fileName?: string;
    lineNumber?: number;
    shortFileName?: string;
    hasDiff: boolean;
    diffHtml?: string;
    changedDependencies?: Array<{
      index: number;
      prevValue: string;
      nextValue: string;
    }>;
    nextDependenciesLength?: number;
    isUnstableReference?: boolean;
  }>;
  didWork: boolean | undefined;
  reRenderReason: string | undefined;
  isMemoCandidate?: boolean;
}

export function renderChanges(data: ChangesData): string {
  return renderTemplate('inspector/changes', data);
}

export interface PropsData {
  [key: string]: unknown;
  props: Array<{
    name: string;
    formattedValue: string;
    isChanged: boolean;
    hasSource: boolean;
    fileName?: string;
    lineNumber?: number;
    shortFileName?: string;
    change?: {
      prevValue: string;
      nextValue: string;
    };
  }>;
}

export function renderProps(data: PropsData): string {
  return renderTemplate('inspector/props', data);
}

export interface HooksData {
  [key: string]: unknown;
  hooks: Array<{
    html: string;
  }>;
  changedHooks: Array<{
    html: string;
  }>;
  showInternalHooks: boolean;
  internalHookCount: number;
  userHookCount: number;
}

export function renderHooks(data: HooksData): string {
  return renderTemplate('inspector/hooks', data);
}

export interface HookItemData {
  [key: string]: unknown;
  index: number;
  name: string;
  type: string;
  isChanged: boolean;
  isChangedSection: boolean;
  hasSource: boolean;
  /** True if this hook is from a library (no source file info from Babel plugin) */
  isInternal: boolean;
  /** True for useEffect/useLayoutEffect - these hooks don't have meaningful before/after values */
  isEffectHook: boolean;
  fileName?: string;
  lineNumber?: number;
  shortFileName?: string;
  formattedValue: string;
  /** True if the formatted value exceeds the threshold and should be collapsed */
  isLargeValue: boolean;
  /** Human-readable summary for large values */
  valueSummary: string;
  change?: {
    prevValue: string;
    nextValue: string;
  };
  changedDependencies?: Array<{
    index: number;
    prevValue: string;
    nextValue: string;
  }>;
  nextDependenciesLength?: number;
  dependencies?: string;
  /** True if dependencies value is large and should be collapsed */
  isLargeDeps?: boolean;
  /** Summary for large dependencies */
  depsSummary?: string;
}

export function renderHookItem(data: HookItemData): string {
  return renderTemplate('inspector/hook-item', data);
}

export interface ContextData {
  [key: string]: unknown;
  contexts: Array<{
    name: string;
    value: string;
    isInternal: boolean;
    isLargeValue: boolean;
    valueSummary: string;
  }>;
  changedContexts?: Array<{
    name: string;
    prevValue: string;
    nextValue: string;
  }>;
  showInternalContexts: boolean;
  internalContextCount: number;
  userContextCount: number;
}

export function renderContext(data: ContextData): string {
  return renderTemplate('inspector/context', data);
}

/**
 * Detect if a context is likely from a library (not user code).
 * Uses heuristics based on value structure (primary) and known library names (secondary).
 */
export function isLibraryContext(name: string, formattedValue: string): boolean {
  // PRIMARY: Value contains React/library internals (most reliable detection)
  // User code rarely contains these internal properties
  if (formattedValue.includes('__reactFiber') ||
      formattedValue.includes('__react') ||
      formattedValue.includes('[Circular]') ||
      formattedValue.includes('stateNode') ||
      formattedValue.includes('_currentValue') ||
      formattedValue.includes('$$typeof')) {
    return true;
  }

  // SECONDARY: Very specific library context names (avoid false positives)
  // Only match exact known library patterns, not generic words like "Theme" or "Provider"
  const exactLibraryNames = [
    'MotionContext', 'PresenceContext', 'LazyContext', 'MotionConfigContext',
    'SwitchTransitionContext', 'AnimateSharedLayout',
    '__RouterContext', 'LocationContext', 'NavigationContext',
    'ReactReduxContext', 'StoreContext'
  ];
  if (exactLibraryNames.some(n => name.includes(n))) {
    return true;
  }

  return false;
}

export interface DiffData {
  [key: string]: unknown;
  type: 'inline' | 'array' | 'object';
  prevValue?: string;
  nextValue?: string;
  prevLength?: number;
  nextLength?: number;
  lengthChanged?: boolean;
  added?: number;
  changedCount?: number;
  detailHtml?: string;
}

export function renderDiff(data: DiffData): string {
  return renderTemplate('inspector/diff', data);
}

export interface DiffDetailData {
  [key: string]: unknown;
  isSmall: boolean;
  prevStr: string;
  nextStr: string;
}

export function renderDiffDetail(data: DiffDetailData): string {
  return renderTemplate('inspector/diff-detail', data);
}

// ============================================================================
// Tree View Types and Render Functions
// ============================================================================

export interface TreeViewData {
  [key: string]: unknown;
  nodeCount: number;
  treeNodesHtml: string;
  showFullTree?: boolean;
}

export function renderTreeView(data: TreeViewData): string {
  return renderTemplate('inspector/tree-view', data);
}

export interface TreeNodeData {
  [key: string]: unknown;
  fiberIndex: number;
  componentName: string;
  isSelected: boolean;
  isExpanded: boolean;
  isRenderRoot: boolean;
  isBailedOut: boolean;
  hasChildren: boolean;
  childCount: number;
  guides: string[];
  changeBadges: Array<{ class: string; label: string }>;
  changeCount: number;
  changeSummary: string;
  /** Whether this component rendered in the current cycle (for full tree mode) */
  didRender?: boolean;
}

export function renderTreeNode(data: TreeNodeData): string {
  return renderTemplate('inspector/tree-node', data);
}

// ============================================================================
// Flamegraph View Types and Render Functions
// ============================================================================

export interface FlamegraphViewData {
  [key: string]: unknown;
  nodeCount: number;
  isZoomed: boolean;
  rowsHtml: string;
}

export function renderFlamegraphView(data: FlamegraphViewData): string {
  return renderTemplate('inspector/flamegraph-view', data);
}

// ============================================================================
// Commit Bar Chart Types and Render Functions
// ============================================================================

export interface CommitBarData {
  componentCount: number;
  heightPercent: number;
  color: string;
  isSelected: boolean;
}

export interface CommitBarChartData {
  [key: string]: unknown;
  cycles: CommitBarData[];
}

export function renderCommitBarChart(data: CommitBarChartData): string {
  return renderTemplate('inspector/commit-bar-chart', data);
}

// ============================================================================
// Utility Functions (moved from templates.ts)
// ============================================================================

/**
 * Format a value for display in the inspector
 * Handles circular references gracefully
 */
export function formatValue(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'function') return '[Function]';

  try {
    // Try standard JSON.stringify first
    return JSON.stringify(value, null, 2);
  } catch {
    // Handle circular references with a custom replacer
    try {
      const seen = new WeakSet();
      return JSON.stringify(value, (_key, val) => {
        if (typeof val === 'object' && val !== null) {
          if (seen.has(val)) {
            return '[Circular]';
          }
          seen.add(val);
        }
        if (typeof val === 'function') {
          return '[Function]';
        }
        return val;
      }, 2);
    } catch {
      // Final fallback
      if (Array.isArray(value)) {
        return `[Array(${value.length})]`;
      }
      if (typeof value === 'object') {
        const name = value?.constructor?.name || 'Object';
        return `[${name}]`;
      }
      return String(value);
    }
  }
}

/**
 * Format a short value for compact display
 */
export function formatShortValue(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return value.length > 20 ? `"${value.slice(0, 20)}..."` : `"${value}"`;
  if (typeof value === 'boolean') return String(value);
  if (typeof value === 'number') return String(value);
  if (typeof value === 'function') return '[Function]';
  if (Array.isArray(value)) return `[${value.length} items]`;
  if (typeof value === 'object') return '{...}';
  return String(value);
}

/** Threshold for considering a value "large" (in characters) */
const LARGE_VALUE_THRESHOLD = 200;

/**
 * Check if a formatted value should be collapsed
 */
export function isLargeValue(formattedValue: string): boolean {
  return formattedValue.length > LARGE_VALUE_THRESHOLD;
}

/**
 * Generate a human-readable summary for a value
 */
export function getValueSummary(value: unknown, formattedValue: string): string {
  // Check for React internals indicators
  if (formattedValue.includes('__reactFiber') || formattedValue.includes('[Circular]')) {
    return '{ React internals - click to expand }';
  }

  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'function') return '[Function]';

  if (Array.isArray(value)) {
    return `[ Array with ${value.length} item${value.length !== 1 ? 's' : ''} ]`;
  }

  if (typeof value === 'object' && value !== null) {
    const keys = Object.keys(value);
    if (keys.length <= 3) {
      return `{ ${keys.join(', ')} }`;
    }
    return `{ Object with ${keys.length} keys }`;
  }

  if (typeof value === 'string' && value.length > 50) {
    return `"${value.slice(0, 50)}..." (${value.length} chars)`;
  }

  return formatShortValue(value);
}
