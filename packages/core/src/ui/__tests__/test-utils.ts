/**
 * Test utilities for UI component tests
 *
 * Provides mocks, factories, and helpers for testing DOM-based UI components.
 */

import type { Fiber, ComponentRenderInfo, RenderChange, ExtractedHook } from '../../types';

// =============================================================================
// MOCK STORAGE
// =============================================================================

/**
 * Create a mock localStorage implementation
 */
export function createMockStorage(): Storage {
  const store = new Map<string, string>();

  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
    get length() {
      return store.size;
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
  };
}

// =============================================================================
// MOCK RESIZE OBSERVER
// =============================================================================

type ResizeCallback = (entries: ResizeObserverEntry[]) => void;

/**
 * Mock ResizeObserver for testing
 */
export class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  static callbacks: Map<Element, ResizeCallback> = new Map();

  private callback: ResizeCallback;
  private observedElements: Set<Element> = new Set();

  constructor(callback: ResizeCallback) {
    this.callback = callback;
    MockResizeObserver.instances.push(this);
  }

  observe(element: Element): void {
    this.observedElements.add(element);
    MockResizeObserver.callbacks.set(element, this.callback);
  }

  unobserve(element: Element): void {
    this.observedElements.delete(element);
    MockResizeObserver.callbacks.delete(element);
  }

  disconnect(): void {
    this.observedElements.forEach((el) => MockResizeObserver.callbacks.delete(el));
    this.observedElements.clear();
  }

  /**
   * Simulate a resize event for an element
   */
  static triggerResize(element: Element, contentRect: Partial<DOMRectReadOnly> = {}): void {
    const callback = this.callbacks.get(element);
    if (callback) {
      const entry: ResizeObserverEntry = {
        target: element,
        contentRect: {
          x: 0,
          y: 0,
          width: 100,
          height: 100,
          top: 0,
          right: 100,
          bottom: 100,
          left: 0,
          toJSON: () => ({}),
          ...contentRect,
        } as DOMRectReadOnly,
        borderBoxSize: [],
        contentBoxSize: [],
        devicePixelContentBoxSize: [],
      };
      callback([entry]);
    }
  }

  /**
   * Reset all instances and callbacks
   */
  static reset(): void {
    this.instances = [];
    this.callbacks.clear();
  }
}

// =============================================================================
// RAF MOCK HELPERS
// =============================================================================

/**
 * Track requestAnimationFrame callbacks for manual execution
 */
export function createRAFMock(): {
  queue: FrameRequestCallback[];
  requestAnimationFrame: (cb: FrameRequestCallback) => number;
  cancelAnimationFrame: (id: number) => void;
  flush: () => void;
  flushOne: () => void;
} {
  const queue: FrameRequestCallback[] = [];
  let nextId = 1;
  const idToIndex = new Map<number, number>();

  return {
    queue,
    requestAnimationFrame: (cb: FrameRequestCallback) => {
      const id = nextId++;
      idToIndex.set(id, queue.length);
      queue.push(cb);
      return id;
    },
    cancelAnimationFrame: (id: number) => {
      const index = idToIndex.get(id);
      if (index !== undefined) {
        queue.splice(index, 1);
        idToIndex.delete(id);
      }
    },
    flush: () => {
      const callbacks = [...queue];
      queue.length = 0;
      idToIndex.clear();
      callbacks.forEach((cb) => cb(performance.now()));
    },
    flushOne: () => {
      const cb = queue.shift();
      if (cb) cb(performance.now());
    },
  };
}

// =============================================================================
// DOM CONTAINER HELPERS
// =============================================================================

/**
 * Create a test container attached to document.body
 */
export function createTestContainer(): HTMLElement {
  const container = document.createElement('div');
  container.id = 'test-container';
  document.body.appendChild(container);
  return container;
}

/**
 * Clean up test container
 */
export function cleanupTestContainer(container: HTMLElement): void {
  container.remove();
}

/**
 * Clean up all RRI elements from the DOM
 */
export function cleanupRRIElements(): void {
  document.querySelectorAll('.rri-toolbar, .rri-inspector, .rri-overlay, .rri-picker-overlay').forEach((el) => el.remove());
  const root = document.getElementById('react-render-insights-root');
  if (root) root.remove();
}

// =============================================================================
// MOCK FIBER FACTORY
// =============================================================================

/**
 * Create a mock Fiber object
 */
export function createMockFiber(overrides: Partial<Fiber> = {}): Fiber {
  const mockType = function TestComponent() {};
  mockType.displayName = 'TestComponent';

  return {
    tag: 0, // FunctionComponent
    type: mockType,
    stateNode: null,
    memoizedState: null,
    memoizedProps: {},
    pendingProps: {},
    return: null,
    child: null,
    sibling: null,
    alternate: null,
    key: null,
    index: 0,
    flags: 0,
    elementType: mockType,
    ...overrides,
  } as Fiber;
}

/**
 * Create a fiber with a specific display name
 */
export function createNamedFiber(displayName: string, overrides: Partial<Fiber> = {}): Fiber {
  const mockType = function Component() {};
  mockType.displayName = displayName;

  return createMockFiber({
    type: mockType,
    elementType: mockType,
    ...overrides,
  });
}

/**
 * Create a host fiber (DOM element like div, span)
 */
export function createHostFiber(element: HTMLElement, overrides: Partial<Fiber> = {}): Fiber {
  return {
    tag: 5, // HostComponent
    type: 'div',
    stateNode: element,
    memoizedState: null,
    memoizedProps: {},
    pendingProps: {},
    return: null,
    child: null,
    sibling: null,
    alternate: null,
    key: null,
    index: 0,
    flags: 0,
    elementType: 'div',
    ...overrides,
  } as Fiber;
}

/**
 * Build a simple fiber tree with parent-child relationships
 */
export function buildFiberTree(names: string[]): Fiber[] {
  const fibers = names.map((name) => createNamedFiber(name));

  for (let i = 0; i < fibers.length - 1; i++) {
    fibers[i].child = fibers[i + 1];
    fibers[i + 1].return = fibers[i];
  }

  return fibers;
}

// =============================================================================
// MOCK COMPONENT INFO FACTORY
// =============================================================================

/**
 * Create a mock ComponentRenderInfo object
 */
export function createMockComponentInfo(overrides: Partial<ComponentRenderInfo> = {}): ComponentRenderInfo {
  const fiber = createMockFiber();
  return {
    fiber,
    componentName: 'TestComponent',
    changes: [],
    renderCount: 1,
    timestamp: Date.now(),
    didWork: true,
    reRenderReason: 'self',
    ...overrides,
  };
}

/**
 * Create a mock RenderChange object
 */
export function createMockRenderChange(overrides: Partial<RenderChange> = {}): RenderChange {
  return {
    type: 'state',
    hookName: 'count',
    hookType: 'useState',
    hookIndex: 0,
    prevValue: 0,
    nextValue: 1,
    ...overrides,
  };
}

/**
 * Create a mock ExtractedHook object
 */
export function createMockExtractedHook(overrides: Partial<ExtractedHook> = {}): ExtractedHook {
  return {
    index: 0,
    type: 'useState',
    name: 'count',
    value: 0,
    ...overrides,
  };
}

// =============================================================================
// RENDER CYCLE FACTORY
// =============================================================================

export interface MockRenderCycle {
  id: number;
  timestamp: number;
  components: ComponentRenderInfo[];
}

/**
 * Create a mock render cycle
 */
export function createMockRenderCycle(componentCount: number = 3, overrides: Partial<MockRenderCycle> = {}): MockRenderCycle {
  const timestamp = Date.now();
  const components: ComponentRenderInfo[] = [];

  for (let i = 0; i < componentCount; i++) {
    components.push(
      createMockComponentInfo({
        componentName: `Component${i + 1}`,
        fiber: createNamedFiber(`Component${i + 1}`),
        timestamp: timestamp + i,
        renderCount: i + 1,
      })
    );
  }

  return {
    id: 1,
    timestamp,
    components,
    ...overrides,
  };
}

// =============================================================================
// EVENT SIMULATION HELPERS
// =============================================================================

/**
 * Simulate a click event on an element matching a selector
 */
export function simulateClick(container: HTMLElement, selector: string): boolean {
  const element = container.querySelector(selector);
  if (!element) return false;

  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  return true;
}

/**
 * Simulate a mousedown event
 */
export function simulateMouseDown(element: HTMLElement, clientX: number = 0, clientY: number = 0): void {
  element.dispatchEvent(
    new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
    })
  );
}

/**
 * Simulate a mousemove event
 */
export function simulateMouseMove(element: HTMLElement, clientX: number = 0, clientY: number = 0): void {
  element.dispatchEvent(
    new MouseEvent('mousemove', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
    })
  );
}

/**
 * Simulate a mouseup event
 */
export function simulateMouseUp(element: HTMLElement, clientX: number = 0, clientY: number = 0): void {
  element.dispatchEvent(
    new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
    })
  );
}

/**
 * Simulate a keyboard event
 */
export function simulateKeyDown(element: HTMLElement, key: string, options: Partial<KeyboardEventInit> = {}): void {
  element.dispatchEvent(
    new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key,
      ...options,
    })
  );
}

/**
 * Simulate a scroll event
 */
export function simulateScroll(element: HTMLElement, scrollTop: number): void {
  Object.defineProperty(element, 'scrollTop', { value: scrollTop, writable: true });
  element.dispatchEvent(new Event('scroll', { bubbles: true }));
}

/**
 * Simulate a change event (for select elements)
 */
export function simulateChange(element: HTMLSelectElement, value: string): void {
  element.value = value;
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

// =============================================================================
// DRAG SIMULATION
// =============================================================================

/**
 * Simulate a drag operation
 */
export function simulateDrag(
  element: HTMLElement,
  from: { x: number; y: number },
  to: { x: number; y: number }
): void {
  simulateMouseDown(element, from.x, from.y);
  simulateMouseMove(document.body, to.x, to.y);
  simulateMouseUp(document.body, to.x, to.y);
}

// =============================================================================
// ASSERTION HELPERS
// =============================================================================

/**
 * Get text content of an element matching a selector
 */
export function getTextContent(container: HTMLElement, selector: string): string | null {
  const element = container.querySelector(selector);
  return element?.textContent ?? null;
}

/**
 * Check if an element matching a selector exists
 */
export function elementExists(container: HTMLElement, selector: string): boolean {
  return container.querySelector(selector) !== null;
}

/**
 * Count elements matching a selector
 */
export function countElements(container: HTMLElement, selector: string): number {
  return container.querySelectorAll(selector).length;
}

/**
 * Get attribute value of an element
 */
export function getAttribute(container: HTMLElement, selector: string, attr: string): string | null {
  const element = container.querySelector(selector);
  return element?.getAttribute(attr) ?? null;
}

/**
 * Check if an element has a specific class
 */
export function hasClass(container: HTMLElement, selector: string, className: string): boolean {
  const element = container.querySelector(selector);
  return element?.classList.contains(className) ?? false;
}

/**
 * Get computed style of an element
 */
export function getStyle(container: HTMLElement, selector: string, property: string): string {
  const element = container.querySelector(selector) as HTMLElement | null;
  if (!element) return '';
  return element.style.getPropertyValue(property) || getComputedStyle(element).getPropertyValue(property);
}
