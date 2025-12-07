/**
 * Centralized constants for react-render-insights
 *
 * This file contains all magic numbers and configuration values
 * to improve maintainability and make the codebase self-documenting.
 */

// =============================================================================
// CACHE & STORAGE LIMITS
// =============================================================================

/** Default size for LRU caches (render tracker, component cache) */
export const DEFAULT_CACHE_SIZE = 1000;

/** Maximum number of render cycles to keep in history */
export const MAX_RENDER_CYCLE_HISTORY = 10;

/** Default buffer size for virtual list (items rendered above/below viewport) */
export const DEFAULT_VIRTUAL_LIST_BUFFER_SIZE = 8;

// =============================================================================
// PROCESSING & PERFORMANCE
// =============================================================================

/** Number of fibers to process before yielding to main thread */
export const FIBER_PROCESSING_CHUNK_SIZE = 50;

/** Safety limit to prevent infinite loops in hook extraction */
export const MAX_HOOKS_SAFETY_LIMIT = 100;

/** Timeout for yielding to event loop (0 = next tick) */
export const YIELD_TIMEOUT_MS = 0;

// =============================================================================
// TREE & DEPTH LIMITS
// =============================================================================

/** Maximum depth when building stable component IDs or finding parent context */
export const MAX_PARENT_CONTEXT_DEPTH = 3;

/** Maximum depth for inspection tree rendering */
export const MAX_INSPECTION_TREE_DEPTH = 3;

/** Default maximum depth for object schema generation */
export const DEFAULT_SCHEMA_MAX_DEPTH = 2;

// =============================================================================
// DISPLAY & TRUNCATION LIMITS
// =============================================================================

/** Maximum array items to show when stringifying for display */
export const MAX_ARRAY_ITEMS_TO_STRINGIFY = 10;

/** Maximum array items to show in inspection tree view */
export const MAX_ARRAY_ITEMS_IN_TREE = 20;

/** Maximum object entries to show when stringifying for display */
export const MAX_OBJECT_ENTRIES_TO_STRINGIFY = 10;

/** Maximum object keys to show in inspection tree view */
export const MAX_OBJECT_KEYS_IN_TREE = 20;

/** Maximum schema keys to show in object representation */
export const MAX_SCHEMA_KEYS_TO_SHOW = 6;

/** Maximum context keys to show in inferred context name */
export const MAX_CONTEXT_KEYS_IN_NAME = 2;

/** Maximum change parts to show before "+N more" */
export const MAX_CHANGE_PARTS_TO_SHOW = 2;

/** Character threshold for inline vs detailed diff display */
export const SMALL_DIFF_THRESHOLD_CHARS = 100;

// =============================================================================
// TIMING & ANIMATION (milliseconds)
// =============================================================================

/** How long overlay stays visible before fading */
export const OVERLAY_VISIBLE_DURATION_MS = 1500;

/** Duration of overlay fade-out animation */
export const OVERLAY_FADE_DURATION_MS = 300;

/** Small delay before scrolling to component details */
export const SCROLL_TO_DETAILS_DELAY_MS = 10;

// =============================================================================
// UI DIMENSIONS (pixels)
// =============================================================================

/** Height of each component item in virtual list */
export const COMPONENT_LIST_ITEM_HEIGHT_PX = 52;

/** Minimum space above element to show picker label on top */
export const PICKER_LABEL_MIN_TOP_SPACE_PX = 50;

/** Offset for picker/hover label above element */
export const LABEL_OFFSET_PX = 24;

/** Border width for overlay elements */
export const OVERLAY_BORDER_WIDTH_PX = 2;

/** Border radius for overlay labels */
export const LABEL_BORDER_RADIUS_PX = 4;

/** Font size for overlay labels */
export const LABEL_FONT_SIZE_PX = 11;

/** Label padding: vertical */
export const LABEL_PADDING_VERTICAL_PX = 4;

/** Label padding: horizontal */
export const LABEL_PADDING_HORIZONTAL_PX = 10;

// =============================================================================
// CHART THRESHOLDS (ratios 0-1)
// =============================================================================

/** Ratio threshold for green color in commit bar chart */
export const CHART_GREEN_THRESHOLD = 0.25;

/** Ratio threshold for yellow color in commit bar chart */
export const CHART_YELLOW_THRESHOLD = 0.5;

/** Ratio threshold for orange color in commit bar chart */
export const CHART_ORANGE_THRESHOLD = 0.75;

/** Minimum bar height percentage to ensure visibility */
export const MIN_CHART_BAR_HEIGHT_PERCENT = 15;

// =============================================================================
// HOOK STATE STRUCTURE (React internals)
// =============================================================================

/** Length of useMemo/useCallback state array [value, deps] */
export const MEMO_CALLBACK_STATE_LENGTH = 2;

/** Index of memoized value in [value, deps] array */
export const MEMO_VALUE_INDEX = 0;

/** Index of dependencies in [value, deps] array */
export const MEMO_DEPS_INDEX = 1;

/** Length of useTransition state array [isPending, startTransition] */
export const USE_TRANSITION_STATE_LENGTH = 2;

/** Number of keys expected in useRef object ({ current }) */
export const REF_OBJECT_KEY_COUNT = 1;

// =============================================================================
// EFFECT TAGS (React internal flags)
// These are from react-reconciler/src/ReactHookEffectTags.js
// =============================================================================

export const EFFECT_TAGS = {
  /** useInsertionEffect (React 18+) */
  Insertion: 2,
  /** useLayoutEffect (synchronous) */
  Layout: 4,
  /** useEffect (asynchronous/deferred) */
  Passive: 8,
} as const;

// =============================================================================
// LOCALSTORAGE KEYS
// =============================================================================

export const STORAGE_KEYS = {
  HIGHLIGHT_ENABLED: 'rri-highlight-enabled',
  TRACKING_PAUSED: 'rri-tracking-paused',
  SELECTED_IDE: 'rri-selected-ide',
  TOOLBAR_MINIMIZED: 'rri-toolbar-minimized',
} as const;

// =============================================================================
// IDE URL SCHEMES
// =============================================================================

export const IDE_URL_SCHEMES: Record<string, (file: string, line: number, column?: number) => string> = {
  vscode: (file, line, col = 1) => `vscode://file/${file}:${line}:${col}`,
  cursor: (file, line, col = 1) => `cursor://file/${file}:${line}:${col}`,
  webstorm: (file, line) => `webstorm://open?file=${file}&line=${line}`,
  phpstorm: (file, line) => `phpstorm://open?file=${file}&line=${line}`,
  idea: (file, line) => `idea://open?file=${file}&line=${line}`,
  sublime: (file, line) => `subl://open?url=file://${file}&line=${line}`,
};

/** Default IDE when none is selected */
export const DEFAULT_IDE = 'vscode';

/** Default column number when opening files in IDE */
export const DEFAULT_COLUMN_NUMBER = 1;
