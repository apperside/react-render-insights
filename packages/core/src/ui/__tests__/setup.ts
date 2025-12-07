/**
 * Vitest setup for UI tests
 *
 * This file is automatically loaded before each test file in the ui/__tests__ directory.
 * It sets up global mocks and cleanup routines.
 */

import { beforeEach, afterEach, vi } from 'vitest';
import { createMockStorage, MockResizeObserver, cleanupRRIElements } from './test-utils';

// =============================================================================
// GLOBAL MOCKS
// =============================================================================

// Mock localStorage
const mockStorage = createMockStorage();
vi.stubGlobal('localStorage', mockStorage);

// Mock ResizeObserver
vi.stubGlobal('ResizeObserver', MockResizeObserver);

// Mock requestAnimationFrame and cancelAnimationFrame
// Use vi.useFakeTimers() in individual tests if precise control is needed
let rafId = 0;
const rafCallbacks = new Map<number, FrameRequestCallback>();

vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
  const id = ++rafId;
  rafCallbacks.set(id, callback);
  // Schedule callback for next tick to simulate async behavior
  setTimeout(() => {
    const cb = rafCallbacks.get(id);
    if (cb) {
      rafCallbacks.delete(id);
      cb(performance.now());
    }
  }, 0);
  return id;
});

vi.stubGlobal('cancelAnimationFrame', (id: number) => {
  rafCallbacks.delete(id);
});

// Mock window.location for IDE URL tests
const originalLocation = window.location;
const mockLocation = {
  ...originalLocation,
  href: '',
  assign: vi.fn(),
  replace: vi.fn(),
  reload: vi.fn(),
};

Object.defineProperty(window, 'location', {
  value: mockLocation,
  writable: true,
});

// =============================================================================
// LIFECYCLE HOOKS
// =============================================================================

beforeEach(() => {
  // Clear localStorage before each test
  mockStorage.clear();

  // Reset ResizeObserver instances
  MockResizeObserver.reset();

  // Clear RAF callbacks
  rafCallbacks.clear();
  rafId = 0;

  // Reset location.href
  mockLocation.href = '';
  mockLocation.assign.mockClear();
  mockLocation.replace.mockClear();
});

afterEach(() => {
  // Clean up any RRI elements added to the DOM
  cleanupRRIElements();

  // Clear any remaining test containers
  document.querySelectorAll('#test-container').forEach((el) => el.remove());

  // Reset all mocks
  vi.clearAllMocks();
});

// =============================================================================
// COMMON MODULE MOCKS
// =============================================================================

// These are commonly mocked modules - import and use them in your tests
// to control their behavior

vi.mock('../../fiber-utils', () => ({
  getComponentName: vi.fn((fiber) => fiber?.type?.displayName || 'Unknown'),
  isComponent: vi.fn(() => true),
  findOwningComponentFiber: vi.fn(),
  isUserComponent: vi.fn(() => true),
}));

vi.mock('../../private-storage', () => ({
  getComponentSource: vi.fn(),
}));

vi.mock('../../hook-tracker', () => ({
  extractHooksFromFiber: vi.fn(() => []),
  getHookTrackerInstance: vi.fn(),
}));

vi.mock('../../render-tracker', () => ({
  getRenderTracker: vi.fn(() => ({
    getHistory: vi.fn(() => []),
    getCurrentCycle: vi.fn(() => null),
  })),
}));

vi.mock('../../utils/logger', () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));
