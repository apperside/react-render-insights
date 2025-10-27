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

    // Try to get custom name from our babel plugin
    const customName = getCustomHookName(fiber, index);
    if (customName) {
      hookInfo.name = customName;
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

function getCustomHookName(fiber: Fiber, index: number): string | undefined {
  if (!window.__REACT_RENDER_INSIGHTS__) return undefined;

  const registry = window.__REACT_RENDER_INSIGHTS__.hookRegistry;
  return registry.get(fiber)?.get(index);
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

    // Simple equality check (can be improved with deep comparison)
    if (prev.value !== next.value) {
      changedHooks.push(next);
    }
  }

  return changedHooks;
}
