// Type definitions for React internals

/** Context dependency linked list node */
export interface ContextDependency {
  context: {
    displayName?: string;
    _currentValue: unknown;
  };
  next: ContextDependency | null;
}

export interface Fiber {
  tag: number;
  type: any;
  stateNode: any;
  memoizedState: any;
  memoizedProps: any;
  pendingProps: any;
  child: Fiber | null;
  sibling: Fiber | null;
  return: Fiber | null;
  alternate: Fiber | null;
  key: string | null;
  index: number;
  elementType: any;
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
  value: any;
  dependencies?: any[];
  fileName?: string;
  lineNumber?: number;
}

export interface DependencyChange {
  index: number;
  prevValue: any;
  nextValue: any;
}

export interface RenderChange {
  type: 'props' | 'state' | 'hook' | 'context' | 'parent';
  hookName?: string | null;
  hookType?: string;
  hookIndex?: number;
  prevValue?: any;
  nextValue?: any;
  propName?: string;
  contextName?: string;
  fileName?: string;
  lineNumber?: number;
  /** For hooks with dependencies (useMemo, useCallback, useEffect), tracks which deps changed */
  prevDependencies?: any[];
  nextDependencies?: any[];
  changedDependencies?: DependencyChange[];
}

export interface ComponentRenderInfo {
  fiber: Fiber;
  componentName: string;
  changes: RenderChange[];
  renderCount: number;
  timestamp: number;
  didWork?: boolean;
  reRenderReason?: 'self' | 'parent';
}

export interface ReactDebugOptions {
  enabled?: boolean;
  showToolbar?: boolean;
  highlightRenders?: boolean;
  logToConsole?: boolean;
  logLevel?: 'error' | 'warn' | 'info' | 'debug' | 'silent';
  maxCacheSize?: number;
}

export interface ReactDevToolsGlobalHook {
  checkDCE: (fn: Function) => void;
  supportsFiber: boolean;
  renderers: Map<number, any>;
  onScheduleFiberRoot: ((rendererID: number, root: FiberRoot, children: any) => void) | null;
  onCommitFiberRoot: ((rendererID: number, root: FiberRoot, priorityLevel?: any) => void) | null;
  onCommitFiberUnmount: ((rendererID: number, fiber: Fiber) => void) | null;
  inject: (renderer: any) => number;
}

declare global {
  interface Window {
    __REACT_DEVTOOLS_GLOBAL_HOOK__?: ReactDevToolsGlobalHook;
    __REACT_RENDER_INSIGHTS__?: {
      trackHook: (hookResult: any, name: string, type: string, index: number, fiber?: any) => any;
      hookRegistry: Map<any, Map<number, string>>;
      componentHookNames: Map<string, Map<number, string | { name: string | null; fileName?: string; lineNumber?: number }>>;
      componentPropSources: Map<string, Map<string, { fileName: string; lineNumber: number }>>;
      componentSources: Map<string, { fileName: string; lineNumber: number }>;
      registerHook: (hookName: string | null, hookType: string, hookIndex: number, componentName: string, fileName?: string, lineNumber?: number) => void;
      registerProp: (componentName: string, propName: string, fileName: string, lineNumber: number) => void;
      registerComponent: (componentName: string, fileName: string, lineNumber: number) => void;
    };
  }
}
