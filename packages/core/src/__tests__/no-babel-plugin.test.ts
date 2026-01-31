import { describe, it, expect, beforeEach, vi } from 'vitest';
import { extractHooks, compareHooks, extractContextValues } from '../hook-tracker';
import { RenderTracker } from '../render-tracker';
import { getPrivateStorage } from '../private-storage';
import type { Fiber, Hook } from '../types';

// Mock only the logger to suppress console output
vi.mock('../utils/logger', () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

/**
 * Create a mock fiber for testing
 */
function createMockFiber(overrides: Partial<Fiber> = {}): Fiber {
  return {
    tag: 0, // FunctionComponent
    type: function TestComponent() {},
    stateNode: null,
    memoizedState: null,
    memoizedProps: {},
    return: null,
    child: null,
    sibling: null,
    alternate: null,
    key: null,
    index: 0,
    flags: 0,
    ...overrides,
  } as Fiber;
}

function createMockHook(overrides: Partial<Hook> = {}): Hook {
  return {
    memoizedState: null,
    baseState: null,
    baseQueue: null,
    queue: null,
    next: null,
    ...overrides,
  } as Hook;
}

function createHookChain(hooks: Partial<Hook>[]): Hook | null {
  if (hooks.length === 0) return null;
  const hookObjects = hooks.map((h) => createMockHook(h));
  for (let i = 0; i < hookObjects.length - 1; i++) {
    hookObjects[i].next = hookObjects[i + 1];
  }
  return hookObjects[0];
}

describe('No Babel Plugin - Graceful Degradation', () => {
  beforeEach(() => {
    // Ensure storage is empty (no Babel registrations)
    const storage = getPrivateStorage();
    storage.componentHookNames.clear();
    storage.hookRegistry.clear();
    storage.componentPropSources.clear();
    storage.componentSources.clear();
  });

  describe('hook extraction without Babel metadata', () => {
    it('extracts hooks with correct type and value but no name or source location', () => {
      const fiber = createMockFiber({
        memoizedState: createHookChain([
          { memoizedState: 42, queue: { dispatch: vi.fn() } },
          { memoizedState: 'hello', queue: { dispatch: vi.fn() } },
        ]),
      });

      const hooks = extractHooks(fiber);

      expect(hooks).toHaveLength(2);
      expect(hooks[0]).toEqual(
        expect.objectContaining({
          index: 0,
          type: 'useState',
          value: 42,
        })
      );
      expect(hooks[1]).toEqual(
        expect.objectContaining({
          index: 1,
          type: 'useState',
          value: 'hello',
        })
      );

      // No Babel metadata — name, fileName, lineNumber should be absent
      for (const hook of hooks) {
        expect(hook.name).toBeUndefined();
        expect(hook.fileName).toBeUndefined();
        expect(hook.lineNumber).toBeUndefined();
      }
    });
  });

  describe('context extraction without Babel metadata', () => {
    it('falls back to displayName when available', () => {
      const contextObj = {
        _currentValue: { theme: 'light' },
        displayName: 'ThemeContext',
      };

      const fiber = createMockFiber({
        dependencies: {
          firstContext: {
            context: contextObj,
            next: null,
          },
        } as any,
      });

      const contexts = extractContextValues(fiber);

      expect(contexts).toHaveLength(1);
      expect(contexts[0].name).toBe('ThemeContext');
      expect(contexts[0].isUserContext).toBe(false);
      expect(contexts[0].sourceLocation).toBeUndefined();
    });

    it('infers name from value shape when no displayName', () => {
      const contextObj = {
        _currentValue: { theme: 'dark', lang: 'en' },
      };

      const fiber = createMockFiber({
        dependencies: {
          firstContext: {
            context: contextObj,
            next: null,
          },
        } as any,
      });

      const contexts = extractContextValues(fiber);

      expect(contexts).toHaveLength(1);
      expect(contexts[0].name).toBe('Context (theme, lang)');
      expect(contexts[0].isUserContext).toBe(false);
    });

    it('falls back to bare "Context" for primitive values', () => {
      const contextObj = {
        _currentValue: 42,
      };

      const fiber = createMockFiber({
        dependencies: {
          firstContext: {
            context: contextObj,
            next: null,
          },
        } as any,
      });

      const contexts = extractContextValues(fiber);

      expect(contexts).toHaveLength(1);
      expect(contexts[0].name).toBe('Context');
      expect(contexts[0].isUserContext).toBe(false);
    });

    it('falls back to bare "Context" for empty object values', () => {
      const contextObj = {
        _currentValue: {},
      };

      const fiber = createMockFiber({
        dependencies: {
          firstContext: {
            context: contextObj,
            next: null,
          },
        } as any,
      });

      const contexts = extractContextValues(fiber);

      expect(contexts).toHaveLength(1);
      expect(contexts[0].name).toBe('Context');
      expect(contexts[0].isUserContext).toBe(false);
    });
  });

  describe('RenderTracker.trackRender without Babel — full flow', () => {
    it('returns ComponentRenderInfo with hook changes but no hook names', () => {
      const tracker = new RenderTracker(100);
      const componentType = function Counter() {};
      componentType.displayName = 'Counter';

      // First render
      const fiber1 = createMockFiber({
        type: componentType,
        memoizedState: createMockHook({
          memoizedState: 0,
          queue: { dispatch: vi.fn() },
        }),
        memoizedProps: { label: 'clicks' },
      });
      tracker.trackRender(fiber1);

      // Second render with changed hook value
      const prevFiber = createMockFiber({
        type: componentType,
        memoizedState: createMockHook({
          memoizedState: 0,
          queue: { dispatch: vi.fn() },
        }),
        memoizedProps: { label: 'clicks' },
      });
      const nextFiber = createMockFiber({
        type: componentType,
        memoizedState: createMockHook({
          memoizedState: 1,
          queue: { dispatch: vi.fn() },
        }),
        memoizedProps: { label: 'clicks' },
        alternate: prevFiber,
        flags: 0b1, // PerformedWork
      });
      // Make props same reference so only hook change is detected
      nextFiber.memoizedProps = prevFiber.memoizedProps;

      const result = tracker.trackRender(nextFiber);

      expect(result).not.toBeNull();
      expect(result!.componentName).toBe('Counter');
      expect(result!.renderCount).toBe(2);
      expect(result!.didWork).toBe(true);

      const hookChanges = result!.changes.filter((c) => c.type === 'hook');
      expect(hookChanges.length).toBeGreaterThanOrEqual(1);
      expect(hookChanges[0].hookType).toBe('useState');
      expect(hookChanges[0].hookName).toBeUndefined();
      expect(hookChanges[0].prevValue).toBe(0);
      expect(hookChanges[0].nextValue).toBe(1);

      tracker.clear();
    });
  });

  describe('detectChanges — hook changes without names', () => {
    it('reports hook changes with type but undefined hookName', () => {
      const prevHooks = [{ index: 0, type: 'useState' as const, value: 'old' }];
      const nextHooks = [{ index: 0, type: 'useState' as const, value: 'new' }];

      const changed = compareHooks(prevHooks, nextHooks);

      expect(changed).toHaveLength(1);
      expect(changed[0].type).toBe('useState');
      expect(changed[0].value).toBe('new');
      expect(changed[0].name).toBeUndefined();
    });
  });

  describe('context change detection end-to-end without Babel', () => {
    it('detects context changes with heuristic names', () => {
      const tracker = new RenderTracker(100);
      const componentType = function App() {};
      componentType.displayName = 'App';

      const contextObj = {
        _currentValue: { theme: 'light' },
        displayName: 'ThemeContext',
      };

      // First render
      const fiber1 = createMockFiber({
        type: componentType,
        dependencies: {
          firstContext: { context: contextObj, next: null },
        } as any,
      });
      tracker.trackRender(fiber1);

      // Second render with changed context value
      const prevContextObj = {
        _currentValue: { theme: 'light' },
        displayName: 'ThemeContext',
      };
      const nextContextObj = {
        _currentValue: { theme: 'dark' },
        displayName: 'ThemeContext',
      };

      const prevFiber = createMockFiber({
        type: componentType,
        dependencies: {
          firstContext: { context: prevContextObj, next: null },
        } as any,
      });
      const nextFiber = createMockFiber({
        type: componentType,
        dependencies: {
          firstContext: { context: nextContextObj, next: null },
        } as any,
        alternate: prevFiber,
        flags: 0b1,
      });
      // Same props reference
      nextFiber.memoizedProps = prevFiber.memoizedProps;

      const result = tracker.trackRender(nextFiber);

      expect(result).not.toBeNull();
      const contextChanges = result!.changes.filter((c) => c.type === 'context');
      expect(contextChanges.length).toBeGreaterThanOrEqual(1);
      expect(contextChanges[0].contextName).toBe('ThemeContext');
      expect(contextChanges[0].isUserContext).toBe(false);

      tracker.clear();
    });
  });
});
