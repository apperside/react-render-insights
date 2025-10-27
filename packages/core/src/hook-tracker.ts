import type { Fiber, Hook, ExtractedHook } from './types';

export function extractHooks(fiber: Fiber): ExtractedHook[] {
  const hooks: ExtractedHook[] = [];

  if (!fiber.memoizedState) return hooks;

  let currentHook: Hook | null = fiber.memoizedState;
  let index = 0;

  while (currentHook) {
    const hookInfo: ExtractedHook = {
      index,
      type: inferHookType(currentHook),
      value: currentHook.memoizedState
    };

    // Try to get custom name and source location from our babel plugin
    const customData = getCustomHookData(fiber, index);
    if (customData) {
      hookInfo.name = customData.name;
      hookInfo.fileName = customData.fileName;
      hookInfo.lineNumber = customData.lineNumber;
    }

    // Extract dependencies for effect hooks
    if (hookInfo.type === 'useEffect' || hookInfo.type === 'useLayoutEffect') {
      const effectState = currentHook.memoizedState;
      if (effectState && typeof effectState === 'object' && 'deps' in effectState) {
        hookInfo.dependencies = effectState.deps;
      }
    }

    // For useMemo/useCallback, extract dependencies
    if (Array.isArray(currentHook.memoizedState) && currentHook.memoizedState.length === 2) {
      hookInfo.value = currentHook.memoizedState[0];
      hookInfo.dependencies = currentHook.memoizedState[1];
    }

    hooks.push(hookInfo);
    currentHook = currentHook.next;
    index++;
  }

  return hooks;
}

function inferHookType(hook: Hook): string {
  const state = hook.memoizedState;

  // useState / useReducer - has a queue with dispatch
  if (hook.queue?.dispatch) {
    return 'useState';
  }

  // useEffect / useLayoutEffect - has effect object with tag
  if (state && typeof state === 'object' && 'tag' in state && 'create' in state) {
    return 'useEffect';
  }

  // useMemo / useCallback - array with [value, deps]
  if (Array.isArray(state) && state.length === 2) {
    if (typeof state[0] === 'function') {
      return 'useCallback';
    }
    return 'useMemo';
  }

  // useRef - object with current property
  if (state && typeof state === 'object' && 'current' in state && Object.keys(state).length === 1) {
    return 'useRef';
  }

  // useContext
  if (!hook.queue && state !== undefined) {
    return 'useContext';
  }

  return 'unknown';
}

function getCustomHookData(fiber: Fiber, index: number): { name: string; fileName?: string; lineNumber?: number } | undefined {
  if (!window.__REACT_RENDER_INSIGHTS__?.componentHookNames) return undefined;

  // Get component name from fiber
  const componentName = getComponentName(fiber);

  // Look up hook data by component name + index
  const componentHooks = window.__REACT_RENDER_INSIGHTS__.componentHookNames.get(componentName);
  const hookData = componentHooks?.get(index);

  if (typeof hookData === 'string') {
    // Legacy format - just the name
    return { name: hookData };
  }

  return hookData;
}

function getComponentName(fiber: Fiber): string {
  if (!fiber) return 'Unknown';

  const { type } = fiber;

  // Function component
  if (typeof type === 'function') {
    return type.displayName || type.name || 'Anonymous';
  }

  // Class component
  if (typeof type === 'object' && type !== null) {
    return type.displayName || 'Component';
  }

  return 'Unknown';
}

export function registerHookName(fiber: Fiber, index: number, name: string): void {
  if (!window.__REACT_RENDER_INSIGHTS__) {
    window.__REACT_RENDER_INSIGHTS__ = {
      trackHook: () => {},
      hookRegistry: new Map()
    };
  }

  const registry = window.__REACT_RENDER_INSIGHTS__.hookRegistry;

  if (!registry.has(fiber)) {
    registry.set(fiber, new Map());
  }

  registry.get(fiber)!.set(index, name);
}

export function compareHooks(prevHooks: ExtractedHook[], nextHooks: ExtractedHook[]): ExtractedHook[] {
  const changedHooks: ExtractedHook[] = [];

  for (let i = 0; i < Math.min(prevHooks.length, nextHooks.length); i++) {
    const prev = prevHooks[i];
    const next = nextHooks[i];

    // More robust comparison that handles different types
    const hasChanged = compareValues(prev.value, next.value);

    if (hasChanged) {
      console.log(`[React Render Insights] Hook ${i} changed:`, {
        name: next.name || `Hook ${i}`,
        type: next.type,
        prev: prev.value,
        next: next.value
      });
      changedHooks.push(next);
    }
  }

  return changedHooks;
}

function compareValues(prev: any, next: any): boolean {
  // Handle null/undefined
  if (prev === next) return false;
  if (prev === null || prev === undefined) return next !== null && next !== undefined;
  if (next === null || next === undefined) return true;

  // Handle different types
  if (typeof prev !== typeof next) return true;

  // Handle primitives
  if (typeof prev !== 'object') {
    return prev !== next;
  }

  // Handle arrays
  if (Array.isArray(prev) && Array.isArray(next)) {
    if (prev.length !== next.length) return true;
    return prev.some((item, index) => compareValues(item, next[index]));
  }

  // Handle objects
  if (typeof prev === 'object' && typeof next === 'object') {
    const prevKeys = Object.keys(prev);
    const nextKeys = Object.keys(next);

    if (prevKeys.length !== nextKeys.length) return true;

    return prevKeys.some(key => compareValues(prev[key], next[key]));
  }

  // Handle functions (always consider different unless same reference)
  if (typeof prev === 'function') {
    return prev !== next;
  }

  return prev !== next;
}

// Extract context consumers from a fiber
export function extractContextValues(fiber: Fiber): Array<{ name: string; value: any }> {
  const contexts: Array<{ name: string; value: any }> = [];

  try {
    // Check if fiber has dependencies (context consumers)
    if (fiber.dependencies) {
      let dependency = fiber.dependencies.firstContext;

      while (dependency) {
        try {
          // Get context object
          const context = dependency.context;

          if (context && context._currentValue !== undefined) {
            // Try to get a meaningful name for the context
            let contextName = 'Context';

            // Check if context has a displayName
            if (context.displayName) {
              contextName = context.displayName;
            } else if (context._currentValue && typeof context._currentValue === 'object') {
              // Try to infer name from the value shape
              const keys = Object.keys(context._currentValue);
              if (keys.length > 0) {
                contextName = `Context (${keys.slice(0, 2).join(', ')})`;
              }
            }

            contexts.push({
              name: contextName,
              value: context._currentValue
            });
          }

          dependency = dependency.next;
        } catch (e) {
          // Skip this dependency if we can't read it
          break;
        }
      }
    }
  } catch (error) {
    // Context extraction failed, return empty array
  }

  return contexts;
}
