import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { extractHooks, compareHooks } from '../hook-tracker';
import { getPrivateStorage } from '../private-storage';
import type { Fiber, Hook, ExtractedHook } from '../types';

// Mock the logger to prevent console output during tests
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
 * Must have tag, type, stateNode, and return to pass isValidFiber check
 */
function createMockFiber(overrides: Partial<Fiber> = {}): Fiber {
  return {
    tag: 0, // FunctionComponent
    type: function TestComponent() {},
    stateNode: null, // Required by isValidFiber
    memoizedState: null,
    memoizedProps: {},
    return: null, // Required by isValidFiber
    child: null,
    sibling: null,
    alternate: null,
    key: null,
    index: 0,
    flags: 0,
    ...overrides,
  } as Fiber;
}

/**
 * Create a mock hook object
 * Must have memoizedState, next, and either queue or baseState to pass isHookLike check
 */
function createMockHook(overrides: Partial<Hook> = {}): Hook {
  const hook = {
    memoizedState: null,
    baseState: null, // Required by isHookLike
    baseQueue: null,
    queue: null,
    next: null,
    ...overrides,
  } as Hook;
  return hook;
}

/**
 * Create a linked list of hooks
 */
function createHookChain(hooks: Partial<Hook>[]): Hook | null {
  if (hooks.length === 0) return null;

  const hookObjects = hooks.map((h) => createMockHook(h));
  for (let i = 0; i < hookObjects.length - 1; i++) {
    hookObjects[i].next = hookObjects[i + 1];
  }
  return hookObjects[0];
}

describe('extractHooks', () => {
  beforeEach(() => {
    // Clear private storage before each test
    const storage = getPrivateStorage();
    storage.componentHookNames.clear();
    storage.hookRegistry.clear();
    storage.componentPropSources.clear();
    storage.componentSources.clear();
  });

  afterEach(() => {
    // Clean up after tests
    const storage = getPrivateStorage();
    storage.componentHookNames.clear();
    storage.hookRegistry.clear();
  });

  describe('basic hook extraction', () => {
    it('returns empty array for fiber without hooks', () => {
      const fiber = createMockFiber();
      const hooks = extractHooks(fiber);
      expect(hooks).toEqual([]);
    });

    it('extracts single useState hook', () => {
      const fiber = createMockFiber({
        memoizedState: createMockHook({
          memoizedState: 'test value',
          queue: { dispatch: vi.fn() },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks).toHaveLength(1);
      expect(hooks[0].index).toBe(0);
      expect(hooks[0].type).toBe('useState');
      expect(hooks[0].value).toBe('test value');
    });

    it('extracts multiple hooks', () => {
      const hookChain = createHookChain([
        { memoizedState: 0, queue: { dispatch: vi.fn() } },
        { memoizedState: 'hello', queue: { dispatch: vi.fn() } },
        { memoizedState: { current: null } },
      ]);

      const fiber = createMockFiber({ memoizedState: hookChain });
      const hooks = extractHooks(fiber);

      expect(hooks).toHaveLength(3);
      expect(hooks[0].index).toBe(0);
      expect(hooks[1].index).toBe(1);
      expect(hooks[2].index).toBe(2);
    });
  });

  describe('hook type inference', () => {
    it('identifies useState by queue.dispatch', () => {
      const fiber = createMockFiber({
        memoizedState: createMockHook({
          memoizedState: 42,
          queue: { dispatch: vi.fn() },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].type).toBe('useState');
    });

    it('identifies useRef by { current } structure', () => {
      const fiber = createMockFiber({
        memoizedState: createMockHook({
          memoizedState: { current: document.createElement('div') },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].type).toBe('useRef');
    });

    it('identifies useMemo by [value, deps] structure', () => {
      const fiber = createMockFiber({
        memoizedState: createMockHook({
          memoizedState: [42, [1, 2, 3]],
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].type).toBe('useMemo');
      expect(hooks[0].value).toBe(42);
      expect(hooks[0].dependencies).toEqual([1, 2, 3]);
    });

    it('identifies useCallback by [function, deps] structure', () => {
      const callback = () => {};
      const fiber = createMockFiber({
        memoizedState: createMockHook({
          memoizedState: [callback, []],
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].type).toBe('useCallback');
    });

    it('identifies useEffect by effect structure with Passive tag', () => {
      const fiber = createMockFiber({
        memoizedState: createMockHook({
          memoizedState: {
            tag: 8, // Passive effect
            create: () => {},
            destroy: undefined,
            deps: [1, 2],
          },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].type).toBe('useEffect');
    });

    it('identifies useLayoutEffect by effect structure with Layout tag', () => {
      const fiber = createMockFiber({
        memoizedState: createMockHook({
          memoizedState: {
            tag: 4, // Layout effect
            create: () => {},
            destroy: undefined,
            deps: [],
          },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].type).toBe('useLayoutEffect');
    });

    it('identifies useId by string starting with :', () => {
      const fiber = createMockFiber({
        memoizedState: createMockHook({
          memoizedState: ':r1:',
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].type).toBe('useId');
    });
  });

  describe('custom hook names from registry', () => {
    it('retrieves hook name from registry with composite key', () => {
      // Register hook name using composite key
      const storage = getPrivateStorage();
      const registryKey = '/src/Counter.tsx:Counter';
      storage.componentHookNames.set(
        registryKey,
        new Map([[0, { name: 'count', fileName: '/src/Counter.tsx', lineNumber: 5 }]])
      );

      const fiber = createMockFiber({
        type: function Counter() {},
        _debugSource: { fileName: '/src/Counter.tsx', lineNumber: 3 },
        memoizedState: createMockHook({
          memoizedState: 0,
          queue: { dispatch: vi.fn() },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].name).toBe('count');
      expect(hooks[0].fileName).toBe('/src/Counter.tsx');
      expect(hooks[0].lineNumber).toBe(5);
    });

    it('falls back to index lookup when _debugSource not available', () => {
      // Register hook name using composite key and populate reverse index
      const storage = getPrivateStorage();
      const registryKey = '/src/Counter.tsx:Counter';
      storage.componentHookNames.set(
        registryKey,
        new Map([[0, { name: 'count', fileName: '/src/Counter.tsx', lineNumber: 5 }]])
      );
      // Also populate the reverse index (normally done by registerHook)
      storage.componentNameIndex.set('Counter', new Set([registryKey]));

      const fiber = createMockFiber({
        type: function Counter() {},
        memoizedState: createMockHook({
          memoizedState: 0,
          queue: { dispatch: vi.fn() },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].name).toBe('count');
    });

    it('falls back to legacy componentName lookup', () => {
      // Register hook name using just component name (legacy format)
      const storage = getPrivateStorage();
      storage.componentHookNames.set(
        'Counter',
        new Map([[0, { name: 'legacyCount' }]])
      );

      const fiber = createMockFiber({
        type: function Counter() {},
        memoizedState: createMockHook({
          memoizedState: 0,
          queue: { dispatch: vi.fn() },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].name).toBe('legacyCount');
    });

    it('handles string format in registry (legacy)', () => {
      // Register hook name as string (legacy format)
      const storage = getPrivateStorage();
      storage.componentHookNames.set(
        'Counter',
        new Map([[0, 'stringName']]) as unknown as Map<
          number,
          { name: string | null; fileName?: string; lineNumber?: number }
        >
      );

      const fiber = createMockFiber({
        type: function Counter() {},
        memoizedState: createMockHook({
          memoizedState: 0,
          queue: { dispatch: vi.fn() },
        }),
      });

      const hooks = extractHooks(fiber);
      expect(hooks[0].name).toBe('stringName');
    });
  });

  describe('no Babel plugin metadata', () => {
    it('getCustomHookData returns undefined when storage is empty — name is undefined on every hook', () => {
      const fiber = createMockFiber({
        memoizedState: createHookChain([
          { memoizedState: 0, queue: { dispatch: vi.fn() } },
          { memoizedState: { current: null } },
          { memoizedState: [42, [1, 2]], },
        ]),
      });

      const hooks = extractHooks(fiber);
      expect(hooks).toHaveLength(3);
      for (const hook of hooks) {
        expect(hook.name).toBeUndefined();
        expect(hook.fileName).toBeUndefined();
        expect(hook.lineNumber).toBeUndefined();
      }
    });
  });

  describe('edge cases', () => {
    it('handles null fiber gracefully', () => {
      const hooks = extractHooks(null as any);
      expect(hooks).toEqual([]);
    });

    it('limits extraction to MAX_HOOKS', () => {
      // Create a very long hook chain (more than 100)
      const longChain: Partial<Hook>[] = [];
      for (let i = 0; i < 150; i++) {
        longChain.push({ memoizedState: i, queue: { dispatch: vi.fn() } });
      }

      const fiber = createMockFiber({ memoizedState: createHookChain(longChain) });
      const hooks = extractHooks(fiber);

      expect(hooks.length).toBe(100); // MAX_HOOKS limit
    });
  });
});

describe('compareHooks', () => {
  it('returns empty array when no hooks changed', () => {
    const prevHooks: ExtractedHook[] = [
      { index: 0, type: 'useState', value: 1 },
      { index: 1, type: 'useState', value: 'hello' },
    ];
    const nextHooks: ExtractedHook[] = [
      { index: 0, type: 'useState', value: 1 },
      { index: 1, type: 'useState', value: 'hello' },
    ];

    const changed = compareHooks(prevHooks, nextHooks);
    expect(changed).toEqual([]);
  });

  it('detects changed hook values', () => {
    const prevHooks: ExtractedHook[] = [
      { index: 0, type: 'useState', value: 1 },
      { index: 1, type: 'useState', value: 'hello' },
    ];
    const nextHooks: ExtractedHook[] = [
      { index: 0, type: 'useState', value: 2 },
      { index: 1, type: 'useState', value: 'hello' },
    ];

    const changed = compareHooks(prevHooks, nextHooks);
    expect(changed).toHaveLength(1);
    expect(changed[0].index).toBe(0);
    expect(changed[0].value).toBe(2);
  });

  it('detects multiple changed hooks', () => {
    const prevHooks: ExtractedHook[] = [
      { index: 0, type: 'useState', value: 1 },
      { index: 1, type: 'useState', value: 'hello' },
    ];
    const nextHooks: ExtractedHook[] = [
      { index: 0, type: 'useState', value: 2 },
      { index: 1, type: 'useState', value: 'world' },
    ];

    const changed = compareHooks(prevHooks, nextHooks);
    expect(changed).toHaveLength(2);
  });

  it('handles empty hook arrays', () => {
    const changed = compareHooks([], []);
    expect(changed).toEqual([]);
  });

  it('handles object value changes', () => {
    const prevHooks: ExtractedHook[] = [{ index: 0, type: 'useState', value: { count: 1 } }];
    const nextHooks: ExtractedHook[] = [{ index: 0, type: 'useState', value: { count: 2 } }];

    const changed = compareHooks(prevHooks, nextHooks);
    expect(changed).toHaveLength(1);
  });

  it('detects array value changes', () => {
    const prevHooks: ExtractedHook[] = [{ index: 0, type: 'useState', value: [1, 2, 3] }];
    const nextHooks: ExtractedHook[] = [{ index: 0, type: 'useState', value: [1, 2, 4] }];

    const changed = compareHooks(prevHooks, nextHooks);
    expect(changed).toHaveLength(1);
  });
});
