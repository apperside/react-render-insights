/**
 * Hook extraction and tracking utilities
 * Detects React hooks from fiber nodes and tracks changes
 */

import type { Fiber, Hook, ExtractedHook } from './types';
import { isValidFiber, isHookLike } from './utils/type-guards';
import { compareValues } from './utils/comparison';
import { HookExtractionError } from './errors';
import { logger } from './utils/logger';
import { getPrivateStorage, getRegisteredContextInfo } from './private-storage';
import { getComponentName } from './fiber-utils';
import { getReactVersion, isReact18OrNewer } from './react-version';
import {
  MAX_HOOKS_SAFETY_LIMIT,
  MEMO_CALLBACK_STATE_LENGTH,
  MEMO_VALUE_INDEX,
  MEMO_DEPS_INDEX,
  USE_TRANSITION_STATE_LENGTH,
  REF_OBJECT_KEY_COUNT,
  MAX_CONTEXT_KEYS_IN_NAME,
  EFFECT_TAGS,
} from './constants';

/**
 * Extract all hooks from a fiber node
 * Walks the hook linked list and extracts information about each hook
 *
 * @param fiber - Fiber node containing hooks
 * @returns Array of extracted hook information. Returns empty array if:
 *   - Fiber is invalid (logs warning)
 *   - Component has no hooks
 *   - Extraction encounters non-fatal errors
 *
 * @remarks
 * This function returns empty array on failure (does not throw) because:
 * - Hook extraction is best-effort functionality
 * - Partial failures shouldn't block render tracking
 * - Called in hot path during every render cycle
 *
 * Only throws HookExtractionError on catastrophic failures that indicate
 * corrupted internal state.
 *
 * @example
 * ```typescript
 * const hooks = extractHooks(fiber);
 * hooks.forEach(hook => {
 *   console.log(`${hook.name || hook.type}: ${hook.value}`);
 * });
 * ```
 */
export function extractHooks(fiber: Fiber): ExtractedHook[] {
  const hooks: ExtractedHook[] = [];

  try {
    if (!isValidFiber(fiber)) {
      logger.warn('Invalid fiber passed to extractHooks', { fiber });
      return hooks;
    }

    if (!fiber.memoizedState) {
      // No hooks - this is expected for components without hooks
      return hooks;
    }

    let currentHook: Hook | null = fiber.memoizedState;
    let index = 0;

    while (currentHook && index < MAX_HOOKS_SAFETY_LIMIT) {
      if (!isHookLike(currentHook)) {
        logger.warn(`Hook at index ${index} doesn't look like a valid hook`, { hook: currentHook });
        break;
      }

      const hookInfo: ExtractedHook = {
        index,
        type: inferHookType(currentHook),
        value: currentHook.memoizedState,
      };

      // Try to get custom name and source location from our babel plugin
      const customData = getCustomHookData(fiber, index);
      if (customData) {
        hookInfo.name = customData.name;
        hookInfo.fileName = customData.fileName;
        hookInfo.lineNumber = customData.lineNumber;
      }

      // Extract dependencies for effect hooks and clean up the internal structure
      if (hookInfo.type === 'useEffect' || hookInfo.type === 'useLayoutEffect' || hookInfo.type === 'useInsertionEffect') {
        const effectState = currentHook.memoizedState;
        if (effectState && typeof effectState === 'object' && 'deps' in effectState) {
          hookInfo.dependencies = effectState.deps;
          // Don't expose React's internal effect structure {tag, create, destroy, deps, next}
          // The meaningful info is in dependencies, not the internal linked list
          hookInfo.value = null;
        }
      }

      // For useMemo/useCallback, extract dependencies
      if (Array.isArray(currentHook.memoizedState) && currentHook.memoizedState.length === MEMO_CALLBACK_STATE_LENGTH) {
        hookInfo.value = currentHook.memoizedState[MEMO_VALUE_INDEX];
        hookInfo.dependencies = currentHook.memoizedState[MEMO_DEPS_INDEX];
      }

      hooks.push(hookInfo);
      currentHook = currentHook.next;
      index++;
    }

    if (index >= MAX_HOOKS_SAFETY_LIMIT) {
      logger.warn(`Stopped hook extraction at ${MAX_HOOKS_SAFETY_LIMIT} hooks (safety limit)`);
    }

    logger.debug(`Extracted ${hooks.length} hooks from ${getComponentName(fiber)}`);
    return hooks;
  } catch (error) {
    logger.error('Hook extraction failed', error);
    throw new HookExtractionError('Failed to extract hooks', fiber, error as Error);
  }
}

/**
 * Infer the type of React hook from its structure
 * Uses internal React hook properties to guess the hook type
 *
 * @param hook - Hook object from fiber
 * @returns Hook type string (useState, useEffect, etc.)
 *
 * @remarks
 * This function relies on React internals that may change between versions.
 * It's wrapped in try/catch to gracefully handle unexpected structures.
 * When inference fails, it returns 'unknown' and logs a warning.
 */
function inferHookType(hook: Hook): string {
  try {
    const state = hook.memoizedState;

    // useState / useReducer - has a queue with dispatch
    if (hook.queue?.dispatch) {
      try {
        // Try to distinguish useState from useReducer
        const reducerName = (hook.queue as any)?.lastRenderedReducer?.name;
        if (reducerName && !reducerName.includes('useState')) {
          return 'useReducer';
        }
      } catch {
        // Can't determine, assume useState
      }
      return 'useState';
    }

    // useEffect / useLayoutEffect - has effect object with tag
    if (state && typeof state === 'object' && 'tag' in state && 'create' in state) {
      const tag = (state as any).tag;

      // Check for layout effect (tag includes Layout flag)
      if ((tag & EFFECT_TAGS.Layout) !== 0) return 'useLayoutEffect';
      // Check for passive effect (tag includes Passive flag)
      if ((tag & EFFECT_TAGS.Passive) !== 0) return 'useEffect';
      // Check for insertion effect (React 18+)
      if ((tag & EFFECT_TAGS.Insertion) !== 0) return 'useInsertionEffect';

      // Default to useEffect if we can't determine
      logger.debug(`Unknown effect tag ${tag}, defaulting to useEffect`);
      return 'useEffect';
    }

    // useMemo / useCallback - array with [value, deps]
    if (Array.isArray(state) && state.length === MEMO_CALLBACK_STATE_LENGTH) {
      if (typeof state[MEMO_VALUE_INDEX] === 'function') {
        return 'useCallback';
      }
      return 'useMemo';
    }

    // useRef - object with only 'current' property
    if (state && typeof state === 'object' && 'current' in state) {
      const keys = Object.keys(state);
      if (keys.length === REF_OBJECT_KEY_COUNT && keys[0] === 'current') {
        return 'useRef';
      }
    }

    // useId - string starting with ':' (React 18+)
    if (typeof state === 'string' && state.startsWith(':')) {
      return 'useId';
    }

    // useTransition - [isPending, startTransition] (React 18+)
    if (
      Array.isArray(state) &&
      state.length === USE_TRANSITION_STATE_LENGTH &&
      typeof state[0] === 'boolean' &&
      typeof state[1] === 'function'
    ) {
      return 'useTransition';
    }

    // useContext - catch-all for hooks without queue that have a value
    if (!hook.queue && state !== undefined) {
      return 'useContext';
    }

    // Unknown hook - log with context for debugging
    const version = getReactVersion();
    logger.warn('Could not infer hook type', {
      hasQueue: !!hook.queue,
      stateType: typeof state,
      stateKeys: state && typeof state === 'object' ? Object.keys(state) : [],
      reactVersion: version?.raw || 'unknown',
    });
    return 'unknown';
  } catch (error) {
    // Catastrophic failure in inference - log and return unknown
    logger.warn('Hook type inference failed', error);
    return 'unknown';
  }
}

/**
 * Get custom hook metadata from Babel plugin
 *
 * The registry uses composite keys (fileName:componentName) to avoid collisions
 * between components with the same name in different files. At lookup time, we:
 * 1. Try to get the fileName from fiber._debugSource (available in dev builds)
 * 2. Use the reverse lookup index for O(1) lookup by component name
 * 3. Finally fall back to just componentName (legacy format)
 *
 * Note: name can be null for hooks without variable assignments (like useEffect())
 * but we still return fileName and lineNumber for navigation purposes.
 *
 * @param fiber - Fiber node
 * @param index - Hook index
 * @returns Hook metadata (name can be null, source location) or undefined
 */
function getCustomHookData(
  fiber: Fiber,
  index: number
): { name: string | null; fileName?: string; lineNumber?: number } | undefined {
  const storage = getPrivateStorage();
  const componentHookNames = storage.componentHookNames;
  const componentNameIndex = storage.componentNameIndex;

  if (componentHookNames.size === 0) return undefined;

  const componentName = getComponentName(fiber);

  // Try to get fileName from fiber's debug source (available in development builds)
  const debugSource = (fiber as any)._debugSource;
  if (debugSource?.fileName) {
    const compositeKey = `${debugSource.fileName}:${componentName}`;
    const componentHooks = componentHookNames.get(compositeKey);
    if (componentHooks) {
      const hookData = componentHooks.get(index);
      if (hookData) {
        if (typeof hookData === 'string') {
          return { name: hookData };
        }
        return hookData;
      }
    }
  }

  // Use reverse lookup index for O(1) lookup instead of O(n) iteration
  // This handles cases where _debugSource isn't available
  const possibleKeys = componentNameIndex.get(componentName);
  if (possibleKeys) {
    for (const key of possibleKeys) {
      const hooksMap = componentHookNames.get(key);
      if (hooksMap) {
        const hookData = hooksMap.get(index);
        if (hookData) {
          if (typeof hookData === 'string') {
            return { name: hookData };
          }
          return hookData;
        }
      }
    }
  }

  // Legacy fallback: try direct componentName lookup (for backward compatibility)
  const legacyHooks = componentHookNames.get(componentName);
  if (legacyHooks) {
    const hookData = legacyHooks.get(index);
    if (hookData) {
      if (typeof hookData === 'string') {
        return { name: hookData };
      }
      return hookData;
    }
  }

  return undefined;
}

/**
 * Register a hook name for a component
 * Legacy function for backward compatibility
 *
 * @deprecated Use Babel plugin's registerHook instead
 */
export function registerHookName(fiber: Fiber, index: number, name: string): void {
  const storage = getPrivateStorage();
  const registry = storage.hookRegistry;

  if (!registry.has(fiber)) {
    registry.set(fiber, new Map());
  }

  registry.get(fiber)!.set(index, name);
}

/**
 * Compare two arrays of hooks to find which changed
 *
 * @param prevHooks - Previous hooks array
 * @param nextHooks - Next hooks array
 * @returns Array of hooks that changed
 *
 * @example
 * ```typescript
 * const changedHooks = compareHooks(prevHooks, nextHooks);
 * changedHooks.forEach(hook => {
 *   console.log(`Hook ${hook.name} changed from ${prevValue} to ${hook.value}`);
 * });
 * ```
 */
export function compareHooks(prevHooks: ExtractedHook[], nextHooks: ExtractedHook[]): ExtractedHook[] {
  const changedHooks: ExtractedHook[] = [];

  try {
    // Helper to check if a hook is an effect hook
    const isEffectHook = (type: string) =>
      type === 'useEffect' || type === 'useLayoutEffect' || type === 'useInsertionEffect';

    for (let i = 0; i < Math.min(prevHooks.length, nextHooks.length); i++) {
      const prev = prevHooks[i];
      const next = nextHooks[i];

      // For effect hooks, compare dependencies instead of value
      // (value is now null to hide internal {tag, create, destroy, deps, next} structure)
      if (isEffectHook(prev.type) && isEffectHook(next.type)) {
        const depsChanged = compareValues(prev.dependencies, next.dependencies);
        if (depsChanged) {
          logger.debug(`Effect hook ${i} (${next.name || next.type}) dependencies changed`, {
            prevDeps: prev.dependencies,
            nextDeps: next.dependencies,
          });
          changedHooks.push(next);
        }
        continue;
      }

      // More robust comparison that handles different types
      const hasChanged = compareValues(prev.value, next.value);

      if (hasChanged) {
        logger.debug(`Hook ${i} (${next.name || next.type}) changed`, {
          prev: prev.value,
          next: next.value,
        });
        changedHooks.push(next);
      }
    }

    // If hook count changed, something definitely changed
    if (prevHooks.length !== nextHooks.length) {
      logger.warn(
        `Hook count changed from ${prevHooks.length} to ${nextHooks.length}. This violates Rules of Hooks!`
      );
    }

    return changedHooks;
  } catch (error) {
    logger.error('Hook comparison failed', error);
    return [];
  }
}

/**
 * Extracted context info including user/third-party classification
 */
export interface ExtractedContext {
  name: string;
  value: any;
  /** True if this context was created in user code (registered via Babel plugin) */
  isUserContext: boolean;
  /** Source location if this is a user context */
  sourceLocation?: { fileName: string; lineNumber: number };
}

/**
 * Extract context values consumed by a component
 *
 * @param fiber - Fiber node
 * @returns Array of context info including user/third-party classification. Returns empty array if:
 *   - Fiber is invalid
 *   - Component consumes no contexts
 *   - Context extraction fails
 *
 * @remarks
 * This function returns empty array on failure (does not throw) because:
 * - Context extraction provides supplementary debugging data
 * - Failures shouldn't affect core render tracking functionality
 * - Context structures vary across React versions
 *
 * User vs Third-Party Detection:
 * - User contexts are registered at compile time by the Babel plugin
 * - If a context is in the registry, it's user code; otherwise it's third-party
 * - This allows reliable filtering without heuristics
 *
 * Logs warnings when extraction encounters unexpected structures.
 *
 * @example
 * ```typescript
 * const contexts = extractContextValues(fiber);
 * contexts.forEach(ctx => {
 *   if (ctx.isUserContext) {
 *     console.log(`User context ${ctx.name}: ${JSON.stringify(ctx.value)}`);
 *   }
 * });
 * ```
 */
export function extractContextValues(fiber: Fiber): ExtractedContext[] {
  const contexts: ExtractedContext[] = [];

  try {
    if (!isValidFiber(fiber)) {
      return contexts;
    }

    // Check if fiber has dependencies (context consumers)
    if (fiber.dependencies) {
      let dependency = fiber.dependencies.firstContext;

      while (dependency) {
        try {
          // Get context object
          const context = dependency.context;

          if (context && context._currentValue !== undefined) {
            // Check if this is a user-registered context (from Babel plugin)
            const registryInfo = getRegisteredContextInfo(context);

            let contextName: string;
            let isUserCtx: boolean;
            let sourceLocation: { fileName: string; lineNumber: number } | undefined;

            if (registryInfo) {
              // User context - use registered name
              contextName = registryInfo.name;
              isUserCtx = true;
              sourceLocation = { fileName: registryInfo.fileName, lineNumber: registryInfo.lineNumber };
            } else {
              // Third-party context - use existing heuristics for name
              isUserCtx = false;

              // Try to get a meaningful name for the context
              if (context.displayName) {
                contextName = context.displayName;
              } else if (context._currentValue && typeof context._currentValue === 'object') {
                // Try to infer name from the value shape
                const keys = Object.keys(context._currentValue);
                if (keys.length > 0) {
                  contextName = `Context (${keys.slice(0, MAX_CONTEXT_KEYS_IN_NAME).join(', ')})`;
                } else {
                  contextName = 'Context';
                }
              } else {
                contextName = 'Context';
              }
            }

            contexts.push({
              name: contextName,
              value: context._currentValue,
              isUserContext: isUserCtx,
              sourceLocation,
            });
          }

          dependency = dependency.next;
        } catch (e) {
          // Skip this dependency if we can't read it
          logger.debug('Failed to extract context dependency', e);
          break;
        }
      }
    }
  } catch (error) {
    logger.warn('Context extraction failed', error);
    // Context extraction failed, return empty array
  }

  return contexts;
}
