// Type definitions for React internals

/** Context dependency linked list node */
export interface ContextDependency {
  context: {
    displayName?: string;
    _currentValue: unknown;
  };
  next: ContextDependency | null;
}

/**
 * Structural shape of the values React stores in fiber.type/elementType:
 * function and class components, plus memo/forwardRef wrappers. Lets the
 * library probe display names without claiming React's full internals.
 */
export interface ComponentTypeLike {
  displayName?: string;
  name?: string;
  render?: ComponentTypeLike;
  type?: ComponentTypeLike;
}

export interface Fiber {
  tag: number;
  type: unknown;
  stateNode: unknown;
  memoizedState: unknown;
  memoizedProps: Record<string, unknown> | null;
  pendingProps: Record<string, unknown> | null;
  child: Fiber | null;
  sibling: Fiber | null;
  return: Fiber | null;
  alternate: Fiber | null;
  key: string | null;
  index: number;
  elementType: unknown;
  flags?: number;
  effectTag?: number;
  _debugSource?: {
    fileName: string;
    lineNumber: number;
  };
  dependencies?: {
    firstContext: ContextDependency | null;
  } | null;
}

export interface Hook {
  memoizedState: any;
  baseState: any;
  queue: any;
  baseQueue: any;
  next: Hook | null;
}

export interface FiberRoot {
  current: Fiber;
  containerInfo: any;
}

export interface ExtractedHook {
  index: number;
  type: string;
  /** Hook variable name (null for hooks without assignment like useEffect()) */
  name?: string | null;
  value: unknown;
  dependencies?: unknown[];
  fileName?: string;
  lineNumber?: number;
}

export interface DependencyChange {
  index: number;
  prevValue: unknown;
  nextValue: unknown;
}

export interface RenderChange {
  type: 'props' | 'state' | 'hook' | 'context' | 'parent';
  hookName?: string | null;
  hookType?: string;
  hookIndex?: number;
  prevValue?: unknown;
  nextValue?: unknown;
  propName?: string;
  contextName?: string;
  fileName?: string;
  lineNumber?: number;
  /** For context changes: true if from user code (via Babel plugin), false if third-party */
  isUserContext?: boolean;
  /** For hooks with dependencies (useMemo, useCallback, useEffect), tracks which deps changed */
  prevDependencies?: unknown[];
  nextDependencies?: unknown[];
  changedDependencies?: DependencyChange[];
  /** True if prop changed by reference but not by value (unstable reference) */
  isUnstableReference?: boolean;
}

export interface ComponentRenderInfo {
  fiber: Fiber;
  componentName: string;
  changes: RenderChange[];
  renderCount: number;
  timestamp: number;
  didWork?: boolean;
  reRenderReason?: 'self' | 'parent' | 'bailout';
  /** Indicates this component was visited but bailed out (used for UI display) */
  isBailedOut?: boolean;
  /** The component directly containing the DOM element (may be a library component) */
  immediateComponent?: string;
  /** Full hierarchy from user component to the picked element */
  componentPath?: string[];
  /** True if component could benefit from React.memo() */
  isMemoCandidate?: boolean;
  /** True if the picked item is a native DOM element (not a React component) */
  isNativeElement?: boolean;
  /** The tag name of the native element (e.g., 'button', 'div') */
  nativeElementType?: string;
  /** Source location from data-rri-source attribute (format: "filename:line") */
  nativeElementSource?: string;
}

export interface ReactDebugOptions {
  enabled?: boolean;
  showToolbar?: boolean;
  highlightRenders?: boolean;
  logToConsole?: boolean;
  logLevel?: 'error' | 'warn' | 'info' | 'debug' | 'silent';
  maxCacheSize?: number;
  /**
   * How the debug UI stylesheet is delivered.
   * - 'auto' (default): injected into document.head by init()
   * - 'external': you import the stylesheet yourself
   */
  styles?: 'auto' | 'external';
  /** Called after every tracked component render */
  onRender?: (info: ComponentRenderInfo) => void;
}

export interface ReactDevToolsGlobalHook {
  checkDCE: (fn: (...args: unknown[]) => unknown) => void;
  supportsFiber: boolean;
  renderers: Map<number, any>;
  onScheduleFiberRoot: ((rendererID: number, root: FiberRoot, children: any) => void) | null;
  onCommitFiberRoot: ((rendererID: number, root: FiberRoot, priorityLevel?: any) => void) | null;
  onCommitFiberUnmount: ((rendererID: number, fiber: Fiber) => void) | null;
  inject: (renderer: any) => number;
}

/**
 * Registration API exposed on globalThis via Symbol.for('react-render-insights')
 * for code emitted by the babel plugin. Only registration functions are
 * exposed - the data Maps are kept private.
 */
export interface ReactRenderInsightsAPI {
  registerHook: (hookName: string | null, hookType: string, hookIndex: number, componentName: string, fileName?: string, lineNumber?: number) => void;
  registerProp: (componentName: string, propName: string, fileName: string, lineNumber: number) => void;
  registerComponent: (componentName: string, fileName: string, lineNumber: number) => void;
  registerContext: (contextObj: object, name: string, fileName: string, lineNumber: number) => void;
}

declare global {
  interface Window {
    __REACT_DEVTOOLS_GLOBAL_HOOK__?: ReactDevToolsGlobalHook;
  }
}
