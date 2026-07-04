/**
 * Tests for shared-utils.ts
 *
 * Tests all UI utility functions: HTML escaping, IDE integration,
 * localStorage persistence, overlay positioning, event delegation, and DOM utilities.
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock, type MockInstance } from 'vitest';
import { STORAGE_KEYS, PICKER_LABEL_MIN_TOP_SPACE_PX } from '../../constants';
import { createMockFiber, createNamedFiber, createTestContainer, cleanupTestContainer, createMockStorage } from './test-utils';

// Mock dependencies before importing the module under test
vi.mock('../../fiber-utils', () => ({
  getComponentName: vi.fn((fiber) => fiber?.type?.displayName || 'Unknown'),
}));

vi.mock('../../private-storage', () => ({
  getComponentSource: vi.fn(),
}));

// Import after mocks are set up
import {
  escapeHtml,
  getSourceLocation,
  getSelectedIDE,
  setSelectedIDE,
  buildIDEUrl,
  openInIDE,
  getStoredBoolean,
  setStoredBoolean,
  getStoredString,
  setStoredString,
  positionOverlay,
  positionLabel,
  createTemporaryOverlay,
  findActionElement,
  createActionHandler,
  removeWithListeners,
  createCleanup,
  isRRIElement,
  hasZeroDimensions,
} from '../shared-utils';
import { getComponentName } from '../../fiber-utils';
import { getComponentSource } from '../../private-storage';

// Setup localStorage mock
const mockStorage = createMockStorage();
vi.stubGlobal('localStorage', mockStorage);

// Setup window.location mock
const mockLocation = {
  href: '',
  assign: vi.fn(),
  replace: vi.fn(),
  reload: vi.fn(),
};
Object.defineProperty(window, 'location', {
  value: mockLocation,
  writable: true,
});

// Cleanup between tests
beforeEach(() => {
  mockStorage.clear();
  mockLocation.href = '';
  vi.clearAllMocks();
});

afterEach(() => {
  document.querySelectorAll('#test-container').forEach((el) => el.remove());
});

// =============================================================================
// HTML ESCAPING
// =============================================================================

describe('escapeHtml', () => {
  it('escapes < and > characters', () => {
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;');
  });

  it('escapes & character', () => {
    expect(escapeHtml('foo & bar')).toBe('foo &amp; bar');
  });

  it('escapes " character', () => {
    expect(escapeHtml('say "hello"')).toBe('say "hello"');
  });

  it('escapes multiple special characters', () => {
    expect(escapeHtml('<div class="test">&</div>')).toBe('&lt;div class="test"&gt;&amp;&lt;/div&gt;');
  });

  it('returns empty string for empty input', () => {
    expect(escapeHtml('')).toBe('');
  });

  it('returns unchanged string when no special characters', () => {
    expect(escapeHtml('hello world')).toBe('hello world');
  });

  it('handles XSS attempts', () => {
    const xss = '<script>alert("xss")</script>';
    const escaped = escapeHtml(xss);
    expect(escaped).not.toContain('<script>');
    expect(escaped).toContain('&lt;script&gt;');
  });
});

// =============================================================================
// SOURCE LOCATION RESOLUTION
// =============================================================================

describe('getSourceLocation', () => {
  beforeEach(() => {
    vi.mocked(getComponentSource).mockReset();
    vi.mocked(getComponentName).mockReset();
  });

  it('returns Babel source when available', () => {
    const fiber = createNamedFiber('MyComponent');
    vi.mocked(getComponentName).mockReturnValue('MyComponent');
    vi.mocked(getComponentSource).mockReturnValue({
      fileName: '/src/components/MyComponent.tsx',
      lineNumber: 10,
    });

    const result = getSourceLocation(fiber);

    expect(result).toEqual({
      fileName: '/src/components/MyComponent.tsx',
      lineNumber: 10,
      shortFileName: 'MyComponent.tsx',
      isDefinition: true,
      title: 'Click to open component definition in IDE',
    });
  });

  it('falls back to _debugSource when Babel source unavailable', () => {
    const fiber = createNamedFiber('MyComponent', {
      _debugSource: {
        fileName: '/src/App.tsx',
        lineNumber: 25,
      },
    });
    vi.mocked(getComponentName).mockReturnValue('MyComponent');
    vi.mocked(getComponentSource).mockReturnValue(undefined);

    const result = getSourceLocation(fiber);

    expect(result).toEqual({
      fileName: '/src/App.tsx',
      lineNumber: 25,
      shortFileName: 'App.tsx',
      isDefinition: false,
      title: 'JSX usage location (component definition not tracked)',
    });
  });

  it('returns null when no source info available', () => {
    const fiber = createNamedFiber('Unknown');
    vi.mocked(getComponentName).mockReturnValue('Unknown');
    vi.mocked(getComponentSource).mockReturnValue(undefined);

    const result = getSourceLocation(fiber);

    expect(result).toBeNull();
  });

  it('handles fiber with memo wrapper in name', () => {
    const fiber = createNamedFiber('MyComponent (memo)');
    vi.mocked(getComponentName).mockReturnValue('MyComponent (memo)');
    vi.mocked(getComponentSource).mockImplementation((name) => {
      if (name === 'MyComponent') {
        return { fileName: '/src/MyComponent.tsx', lineNumber: 5 };
      }
      return undefined;
    });

    const result = getSourceLocation(fiber);

    expect(result?.fileName).toBe('/src/MyComponent.tsx');
  });

  it('defaults lineNumber to 1 when _debugSource has no line', () => {
    const fiber = createNamedFiber('MyComponent', {
      _debugSource: {
        fileName: '/src/App.tsx',
      },
    } as any);
    vi.mocked(getComponentName).mockReturnValue('MyComponent');
    vi.mocked(getComponentSource).mockReturnValue(undefined);

    const result = getSourceLocation(fiber);

    expect(result?.lineNumber).toBe(1);
  });
});

// =============================================================================
// IDE INTEGRATION
// =============================================================================

describe('getSelectedIDE', () => {
  it('returns default IDE when nothing stored', () => {
    expect(getSelectedIDE()).toBe('vscode');
  });

  it('returns stored IDE preference', () => {
    localStorage.setItem(STORAGE_KEYS.SELECTED_IDE, 'cursor');
    expect(getSelectedIDE()).toBe('cursor');
  });
});

describe('setSelectedIDE', () => {
  it('stores IDE preference in localStorage', () => {
    setSelectedIDE('webstorm');
    expect(localStorage.getItem(STORAGE_KEYS.SELECTED_IDE)).toBe('webstorm');
  });
});

describe('buildIDEUrl', () => {
  it('builds vscode URL correctly', () => {
    const url = buildIDEUrl('vscode', '/src/App.tsx', 10, 5);
    expect(url).toBe('vscode://file//src/App.tsx:10:5');
  });

  it('builds cursor URL correctly', () => {
    const url = buildIDEUrl('cursor', '/src/App.tsx', 20);
    expect(url).toBe('cursor://file//src/App.tsx:20:1');
  });

  it('builds webstorm URL correctly', () => {
    const url = buildIDEUrl('webstorm', '/src/App.tsx', 15);
    expect(url).toBe('webstorm://open?file=/src/App.tsx&line=15');
  });

  it('builds phpstorm URL correctly', () => {
    const url = buildIDEUrl('phpstorm', '/src/App.tsx', 15);
    expect(url).toBe('phpstorm://open?file=/src/App.tsx&line=15');
  });

  it('builds idea URL correctly', () => {
    const url = buildIDEUrl('idea', '/src/App.tsx', 15);
    expect(url).toBe('idea://open?file=/src/App.tsx&line=15');
  });

  it('builds sublime URL correctly', () => {
    const url = buildIDEUrl('sublime', '/src/App.tsx', 15);
    expect(url).toBe('subl://open?url=file:///src/App.tsx&line=15');
  });

  it('falls back to vscode for unknown IDE', () => {
    const url = buildIDEUrl('unknown-ide', '/src/App.tsx', 10);
    expect(url).toBe('vscode://file//src/App.tsx:10:1');
  });
});

describe('openInIDE', () => {
  let openSpy: MockInstance<Parameters<typeof window.open>, ReturnType<typeof window.open>>;

  beforeEach(() => {
    openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
  });

  afterEach(() => {
    openSpy.mockRestore();
  });

  it('calls window.open with correct URL', () => {
    openInIDE('/src/App.tsx', 25);
    expect(openSpy).toHaveBeenCalledWith('vscode://file//src/App.tsx:25:1', '_self');
  });

  it('uses stored IDE preference', () => {
    localStorage.setItem(STORAGE_KEYS.SELECTED_IDE, 'cursor');
    openInIDE('/src/App.tsx', 30);
    expect(openSpy).toHaveBeenCalledWith('cursor://file//src/App.tsx:30:1', '_self');
  });

  it('uses preferredIDE parameter over stored preference', () => {
    localStorage.setItem(STORAGE_KEYS.SELECTED_IDE, 'cursor');
    openInIDE('/src/App.tsx', 30, 'webstorm');
    expect(openSpy).toHaveBeenCalledWith('webstorm://open?file=/src/App.tsx&line=30', '_self');
  });
});

// =============================================================================
// LOCALSTORAGE PERSISTENCE
// =============================================================================

describe('getStoredBoolean', () => {
  it('returns default value when nothing stored', () => {
    expect(getStoredBoolean('test-key', true)).toBe(true);
    expect(getStoredBoolean('test-key', false)).toBe(false);
  });

  it('returns true when "true" is stored', () => {
    localStorage.setItem('test-key', 'true');
    expect(getStoredBoolean('test-key', false)).toBe(true);
  });

  it('returns false when "false" is stored', () => {
    localStorage.setItem('test-key', 'false');
    expect(getStoredBoolean('test-key', true)).toBe(false);
  });
});

describe('setStoredBoolean', () => {
  it('stores true as "true"', () => {
    setStoredBoolean('test-key', true);
    expect(localStorage.getItem('test-key')).toBe('true');
  });

  it('stores false as "false"', () => {
    setStoredBoolean('test-key', false);
    expect(localStorage.getItem('test-key')).toBe('false');
  });
});

describe('getStoredString', () => {
  it('returns default value when nothing stored', () => {
    expect(getStoredString('test-key', 'default')).toBe('default');
  });

  it('returns stored value', () => {
    localStorage.setItem('test-key', 'custom-value');
    expect(getStoredString('test-key', 'default')).toBe('custom-value');
  });
});

describe('setStoredString', () => {
  it('stores string value', () => {
    setStoredString('test-key', 'my-value');
    expect(localStorage.getItem('test-key')).toBe('my-value');
  });
});

// =============================================================================
// OVERLAY POSITIONING
// =============================================================================

describe('positionOverlay', () => {
  it('positions overlay to match target rect', () => {
    const overlay = document.createElement('div');
    const rect = new DOMRect(10, 20, 100, 50);

    positionOverlay(overlay, rect);

    expect(overlay.style.position).toBe('fixed');
    expect(overlay.style.top).toBe('20px');
    expect(overlay.style.left).toBe('10px');
    expect(overlay.style.width).toBe('100px');
    expect(overlay.style.height).toBe('50px');
    expect(overlay.style.pointerEvents).toBe('none');
  });
});

describe('positionLabel', () => {
  it('positions label above when there is enough space', () => {
    const label = document.createElement('div');
    const parentRect = new DOMRect(0, 100, 200, 50); // top = 100, plenty of space

    positionLabel(label, parentRect, -24);

    expect(label.style.top).toBe('-24px');
    expect(label.style.bottom).toBe('auto');
  });

  it('positions label below when not enough space above', () => {
    const label = document.createElement('div');
    const parentRect = new DOMRect(0, 10, 200, 50); // top = 10, less than PICKER_LABEL_MIN_TOP_SPACE_PX

    positionLabel(label, parentRect, -24);

    expect(label.style.top).toBe('auto');
    expect(label.style.bottom).toBe('-24px');
  });
});

// =============================================================================
// OVERLAY LIFECYCLE
// =============================================================================

describe('createTemporaryOverlay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    // Cleanup any overlays that weren't removed
    document.querySelectorAll('.test-overlay').forEach((el) => el.remove());
  });

  it('appends overlay to document.body', () => {
    const overlay = document.createElement('div');
    overlay.className = 'test-overlay';

    createTemporaryOverlay(overlay, 1000, 300);

    expect(document.body.querySelector('.test-overlay')).toBe(overlay);
  });

  it('fades overlay after visible duration', () => {
    const overlay = document.createElement('div');

    createTemporaryOverlay(overlay, 1000, 300);

    vi.advanceTimersByTime(1000);

    expect(overlay.style.transition).toContain('opacity');
    expect(overlay.style.opacity).toBe('0');
  });

  it('schedules nested timeout for removal after fade', () => {
    const overlay = document.createElement('div');
    overlay.className = 'test-overlay';

    createTemporaryOverlay(overlay, 1000, 300);

    // After visible duration, a fade timeout should be scheduled
    vi.advanceTimersByTime(1000);

    // The overlay should still be in the DOM (fading)
    expect(document.body.querySelector('.test-overlay')).toBe(overlay);
    expect(overlay.style.opacity).toBe('0');
  });

  it('uses default durations from constants when not specified', () => {
    const overlay = document.createElement('div');

    // Call without explicit durations
    createTemporaryOverlay(overlay);

    expect(document.body.contains(overlay)).toBe(true);
  });
});

// =============================================================================
// EVENT DELEGATION
// =============================================================================

describe('findActionElement', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = createTestContainer();
  });

  afterEach(() => {
    cleanupTestContainer(container);
  });

  it('returns null for non-HTMLElement targets', () => {
    expect(findActionElement(null)).toBeNull();
    expect(findActionElement(document.createTextNode('text'))).toBeNull();
  });

  it('returns null when no data-action found', () => {
    container.innerHTML = '<div><span>text</span></div>';
    const span = container.querySelector('span')!;
    expect(findActionElement(span)).toBeNull();
  });

  it('finds action on clicked element', () => {
    container.innerHTML = '<button data-action="close">Close</button>';
    const button = container.querySelector('button')!;

    const result = findActionElement(button);

    expect(result).toEqual({ action: 'close', element: button });
  });

  it('finds action on ancestor element', () => {
    container.innerHTML = '<div data-action="parent"><span>child</span></div>';
    const span = container.querySelector('span')!;

    const result = findActionElement(span);

    expect(result?.action).toBe('parent');
  });

  it('returns closest action when nested', () => {
    container.innerHTML = `
      <div data-action="outer">
        <div data-action="inner"><span>text</span></div>
      </div>
    `;
    const span = container.querySelector('span')!;

    const result = findActionElement(span);

    expect(result?.action).toBe('inner');
  });
});

describe('createActionHandler', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = createTestContainer();
  });

  afterEach(() => {
    cleanupTestContainer(container);
  });

  it('calls correct handler for action', () => {
    const closeHandler = vi.fn();
    const toggleHandler = vi.fn();

    const handler = createActionHandler({
      close: closeHandler,
      toggle: toggleHandler,
    });

    container.innerHTML = '<button data-action="close">Close</button>';
    const button = container.querySelector('button')!;

    const event = new MouseEvent('click', { bubbles: true });
    Object.defineProperty(event, 'target', { value: button });

    handler(event);

    expect(closeHandler).toHaveBeenCalledWith(event, button);
    expect(toggleHandler).not.toHaveBeenCalled();
  });

  it('does nothing for unregistered actions', () => {
    const closeHandler = vi.fn();

    const handler = createActionHandler({
      close: closeHandler,
    });

    container.innerHTML = '<button data-action="unknown">Unknown</button>';
    const button = container.querySelector('button')!;

    const event = new MouseEvent('click', { bubbles: true });
    Object.defineProperty(event, 'target', { value: button });

    handler(event);

    expect(closeHandler).not.toHaveBeenCalled();
  });

  it('does nothing when no action element found', () => {
    const closeHandler = vi.fn();

    const handler = createActionHandler({
      close: closeHandler,
    });

    container.innerHTML = '<button>No Action</button>';
    const button = container.querySelector('button')!;

    const event = new MouseEvent('click', { bubbles: true });
    Object.defineProperty(event, 'target', { value: button });

    handler(event);

    expect(closeHandler).not.toHaveBeenCalled();
  });
});

// =============================================================================
// CLEANUP UTILITIES
// =============================================================================

describe('removeWithListeners', () => {
  it('removes element from DOM', () => {
    const container = createTestContainer();
    const element = document.createElement('div');
    container.appendChild(element);

    removeWithListeners(element);

    expect(container.contains(element)).toBe(false);
    cleanupTestContainer(container);
  });
});

describe('createCleanup', () => {
  it('runs all cleanup functions when run() is called', () => {
    const cleanup = createCleanup();
    const fn1 = vi.fn();
    const fn2 = vi.fn();

    cleanup.add(fn1);
    cleanup.add(fn2);
    cleanup.run();

    expect(fn1).toHaveBeenCalledTimes(1);
    expect(fn2).toHaveBeenCalledTimes(1);
  });

  it('clears cleanup list after run()', () => {
    const cleanup = createCleanup();
    const fn = vi.fn();

    cleanup.add(fn);
    cleanup.run();
    cleanup.run();

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('catches errors in cleanup functions', () => {
    const cleanup = createCleanup();
    const error = new Error('cleanup error');
    const errorFn = vi.fn(() => {
      throw error;
    });
    const successFn = vi.fn();

    cleanup.add(errorFn);
    cleanup.add(successFn);

    expect(() => cleanup.run()).not.toThrow();
    expect(successFn).toHaveBeenCalled();
  });
});

// =============================================================================
// DOM UTILITIES
// =============================================================================

describe('isRRIElement', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = createTestContainer();
  });

  afterEach(() => {
    cleanupTestContainer(container);
  });

  it('returns true for toolbar elements', () => {
    container.innerHTML = '<div class="rri-toolbar"><span>inside</span></div>';
    const span = container.querySelector('span')!;
    expect(isRRIElement(span as HTMLElement)).toBe(true);
  });

  it('returns true for inspector elements', () => {
    container.innerHTML = '<div class="rri-inspector"><span>inside</span></div>';
    const span = container.querySelector('span')!;
    expect(isRRIElement(span as HTMLElement)).toBe(true);
  });

  it('returns true for overlay elements', () => {
    container.innerHTML = '<div class="rri-overlay"><span>inside</span></div>';
    const span = container.querySelector('span')!;
    expect(isRRIElement(span as HTMLElement)).toBe(true);
  });

  it('returns true for picker overlay elements', () => {
    container.innerHTML = '<div class="rri-picker-overlay"><span>inside</span></div>';
    const span = container.querySelector('span')!;
    expect(isRRIElement(span as HTMLElement)).toBe(true);
  });

  it('returns true for root element', () => {
    container.innerHTML = '<div id="react-render-insights-root"><span>inside</span></div>';
    const root = container.querySelector('#react-render-insights-root')!;
    expect(isRRIElement(root as HTMLElement)).toBe(true);
  });

  it('returns false for regular elements', () => {
    container.innerHTML = '<div class="my-component"><span>inside</span></div>';
    const span = container.querySelector('span')!;
    expect(isRRIElement(span as HTMLElement)).toBe(false);
  });
});

describe('hasZeroDimensions', () => {
  it('returns true when width is zero', () => {
    const rect = new DOMRect(0, 0, 0, 100);
    expect(hasZeroDimensions(rect)).toBe(true);
  });

  it('returns true when height is zero', () => {
    const rect = new DOMRect(0, 0, 100, 0);
    expect(hasZeroDimensions(rect)).toBe(true);
  });

  it('returns true when both dimensions are zero', () => {
    const rect = new DOMRect(0, 0, 0, 0);
    expect(hasZeroDimensions(rect)).toBe(true);
  });

  it('returns false when both dimensions are positive', () => {
    const rect = new DOMRect(0, 0, 100, 50);
    expect(hasZeroDimensions(rect)).toBe(false);
  });
});
