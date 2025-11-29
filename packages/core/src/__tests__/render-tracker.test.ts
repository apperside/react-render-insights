import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { RenderTracker } from '../render-tracker';
import { getPrivateStorage } from '../private-storage';
import type { Fiber, ComponentRenderInfo } from '../types';

// Mock the logger
vi.mock('../utils/logger', () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock the hook-tracker
vi.mock('../hook-tracker', () => ({
  extractHooks: vi.fn(() => []),
  compareHooks: vi.fn(() => []),
  extractContextValues: vi.fn(() => []),
}));

/**
 * Create a mock fiber for testing
 */
function createMockFiber(overrides: Partial<Fiber> = {}): Fiber {
  const mockType = function TestComponent() {};
  mockType.displayName = 'TestComponent';

  return {
    tag: 0, // FunctionComponent tag
    type: mockType,
    memoizedState: null,
    memoizedProps: {},
    return: null,
    child: null,
    sibling: null,
    alternate: null,
    key: null,
    index: 0,
    flags: 0,
    stateNode: null,
    ...overrides,
  } as Fiber;
}

describe('RenderTracker', () => {
  let tracker: RenderTracker;

  beforeEach(() => {
    tracker = new RenderTracker(100);
    // Clear private storage before each test
    const storage = getPrivateStorage();
    storage.componentHookNames.clear();
    storage.hookRegistry.clear();
    storage.componentPropSources.clear();
    storage.componentSources.clear();
  });

  afterEach(() => {
    tracker.clear();
    // Clean up private storage
    const storage = getPrivateStorage();
    storage.componentHookNames.clear();
    storage.hookRegistry.clear();
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('initializes with specified cache size', () => {
      const customTracker = new RenderTracker(50);
      const stats = customTracker.getStats();
      expect(stats.snapshotCacheSize).toBe(0);
      expect(stats.renderCountCacheSize).toBe(0);
    });

    it('uses default cache size of 1000', () => {
      const defaultTracker = new RenderTracker();
      expect(defaultTracker).toBeDefined();
    });
  });

  describe('trackRender', () => {
    it('returns null for non-component fibers', () => {
      const fiber = createMockFiber({ tag: 5 }); // HostComponent tag
      fiber.type = 'div'; // Host element type

      const result = tracker.trackRender(fiber);
      expect(result).toBeNull();
    });

    it('tracks function component renders', () => {
      const fiber = createMockFiber();
      const result = tracker.trackRender(fiber);

      expect(result).not.toBeNull();
      expect(result?.componentName).toBe('TestComponent');
      expect(result?.renderCount).toBe(1);
    });

    it('increments render count on subsequent renders', () => {
      const fiber = createMockFiber();

      // First render
      const result1 = tracker.trackRender(fiber);
      expect(result1?.renderCount).toBe(1);

      // Create alternate fiber for update
      const alternate = createMockFiber();
      const updatedFiber = createMockFiber({ alternate });

      const result2 = tracker.trackRender(updatedFiber);
      expect(result2?.renderCount).toBe(2);
    });

    it('detects prop changes', () => {
      // First render
      const fiber1 = createMockFiber({
        memoizedProps: { count: 1, name: 'test' },
      });
      tracker.trackRender(fiber1);

      // Second render with changed props
      // Note: flags must have PerformedWork (0b1) to indicate React actually executed render
      const fiber2 = createMockFiber({
        memoizedProps: { count: 2, name: 'test' },
        flags: 0b1, // PerformedWork flag
        alternate: createMockFiber({
          memoizedProps: { count: 1, name: 'test' },
        }),
      });

      const result = tracker.trackRender(fiber2);
      expect(result?.changes.some((c) => c.type === 'props')).toBe(true);
      expect(result?.didWork).toBe(true);
    });

    it('marks parent update when no changes detected', () => {
      // First render
      const fiber1 = createMockFiber({
        memoizedProps: { count: 1 },
      });
      tracker.trackRender(fiber1);

      // Second render with same props (parent re-render)
      const alternate = createMockFiber({
        memoizedProps: { count: 1 },
      });
      const fiber2 = createMockFiber({
        memoizedProps: { count: 1 }, // Same reference
        alternate,
      });
      // Make props the same reference to simulate no change
      fiber2.memoizedProps = alternate.memoizedProps;

      const result = tracker.trackRender(fiber2);
      expect(result?.changes.some((c) => c.type === 'parent')).toBe(true);
      expect(result?.didWork).toBe(false);
    });
  });

  describe('onRender callback', () => {
    it('notifies listeners when component renders', () => {
      const callback = vi.fn();
      tracker.onRender(callback);

      const fiber = createMockFiber();
      tracker.trackRender(fiber);

      expect(callback).toHaveBeenCalledTimes(1);
      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          componentName: 'TestComponent',
          renderCount: 1,
        })
      );
    });

    it('returns unsubscribe function', () => {
      const callback = vi.fn();
      const unsubscribe = tracker.onRender(callback);

      // First render
      const fiber = createMockFiber();
      tracker.trackRender(fiber);
      expect(callback).toHaveBeenCalledTimes(1);

      // Unsubscribe
      unsubscribe();

      // Second render should not trigger callback
      const fiber2 = createMockFiber({ alternate: fiber });
      tracker.trackRender(fiber2);
      expect(callback).toHaveBeenCalledTimes(1);
    });

    it('handles multiple listeners', () => {
      const callback1 = vi.fn();
      const callback2 = vi.fn();

      tracker.onRender(callback1);
      tracker.onRender(callback2);

      const fiber = createMockFiber();
      tracker.trackRender(fiber);

      expect(callback1).toHaveBeenCalledTimes(1);
      expect(callback2).toHaveBeenCalledTimes(1);
    });
  });

  describe('getRenderCount', () => {
    it('returns 0 for untracked components', () => {
      const fiber = createMockFiber();
      expect(tracker.getRenderCount(fiber)).toBe(0);
    });

    it('returns correct count after tracking', () => {
      const fiber = createMockFiber();
      tracker.trackRender(fiber);
      expect(tracker.getRenderCount(fiber)).toBe(1);
    });
  });

  describe('clear', () => {
    it('clears all tracking data', () => {
      const fiber = createMockFiber();
      tracker.trackRender(fiber);

      expect(tracker.getStats().snapshotCacheSize).toBeGreaterThan(0);

      tracker.clear();

      expect(tracker.getStats().snapshotCacheSize).toBe(0);
      expect(tracker.getStats().renderCountCacheSize).toBe(0);
    });
  });

  describe('getStats', () => {
    it('returns current statistics', () => {
      const stats = tracker.getStats();

      expect(stats).toHaveProperty('snapshotCacheSize');
      expect(stats).toHaveProperty('renderCountCacheSize');
      expect(stats).toHaveProperty('listenerCount');
    });

    it('tracks listener count', () => {
      const callback = vi.fn();
      tracker.onRender(callback);

      expect(tracker.getStats().listenerCount).toBe(1);
    });
  });

  describe('stable component IDs', () => {
    it('generates consistent IDs for same component', () => {
      // Create fibers with same structure
      const fiber1 = createMockFiber({ index: 0 });
      const fiber2 = createMockFiber({ index: 0, alternate: fiber1 });

      tracker.trackRender(fiber1);
      const stats1 = tracker.getStats();

      tracker.trackRender(fiber2);
      const stats2 = tracker.getStats();

      // Should not create new cache entry for same component
      expect(stats2.snapshotCacheSize).toBe(stats1.snapshotCacheSize);
    });

    it('generates different IDs for different components', () => {
      const fiber1 = createMockFiber({ index: 0 });
      const fiber2Type = function OtherComponent() {};
      fiber2Type.displayName = 'OtherComponent';
      const fiber2 = createMockFiber({ index: 1, type: fiber2Type });

      tracker.trackRender(fiber1);
      tracker.trackRender(fiber2);

      expect(tracker.getStats().snapshotCacheSize).toBe(2);
    });
  });

  describe('change detection edge cases', () => {
    it('handles mounting (no alternate)', () => {
      const fiber = createMockFiber({
        memoizedProps: { value: 1 },
        alternate: null,
      });

      const result = tracker.trackRender(fiber);
      expect(result).not.toBeNull();
      // First render, no changes to detect
      expect(result?.changes).toHaveLength(0);
    });

    it('skips children prop in change detection', () => {
      const alternate = createMockFiber({
        memoizedProps: { children: 'old' },
      });
      const fiber = createMockFiber({
        memoizedProps: { children: 'new' },
        alternate,
      });

      const result = tracker.trackRender(fiber);
      // Children changes should not be tracked as prop changes
      const propChanges = result?.changes.filter((c) => c.type === 'props' && c.propName === 'children');
      expect(propChanges).toHaveLength(0);
    });
  });
});
