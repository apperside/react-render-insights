/**
 * Tests for fiber-utils.ts
 * Tests isUserComponent() and findOwningComponentFiber() with preferUserComponent option
 */

import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest';
import type { Fiber } from '../types';
import {
  isUserComponent,
  findOwningComponentFiber,
  getComponentName,
  isComponent,
  type OwningComponentResult,
} from '../fiber-utils';
import { getComponentSource } from '../private-storage';

// Mock private-storage
vi.mock('../private-storage', () => ({
  getComponentSource: vi.fn(),
}));

// Mock logger to avoid noise in tests
vi.mock('../utils/logger', () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

/**
 * Factory function to create mock Fiber objects
 */
function createMockFiber(overrides: Partial<Fiber> = {}): Fiber {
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
function createNamedFiber(displayName: string, overrides: Partial<Fiber> = {}): Fiber {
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
function createHostFiber(element: HTMLElement, overrides: Partial<Fiber> = {}): Fiber {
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

describe('fiber-utils', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('isUserComponent', () => {
    it('returns true for user components with Babel source', () => {
      const fiber = createNamedFiber('MyComponent');
      (getComponentSource as Mock).mockReturnValue({
        fileName: '/src/components/MyComponent.tsx',
        lineNumber: 10,
      });

      expect(isUserComponent(fiber)).toBe(true);
    });

    it('returns false for library components with Babel source (node_modules)', () => {
      const fiber = createNamedFiber('Button');
      (getComponentSource as Mock).mockReturnValue({
        fileName: '/node_modules/@mui/material/Button/Button.js',
        lineNumber: 5,
      });

      expect(isUserComponent(fiber)).toBe(false);
    });

    it('falls back to _debugSource when Babel source unavailable', () => {
      const fiber = createNamedFiber('App', {
        _debugSource: {
          fileName: '/src/App.tsx',
          lineNumber: 1,
        },
      });
      (getComponentSource as Mock).mockReturnValue(undefined);

      expect(isUserComponent(fiber)).toBe(true);
    });

    it('returns false when _debugSource is in node_modules', () => {
      const fiber = createNamedFiber('Stack', {
        _debugSource: {
          fileName: '/node_modules/@mui/material/Stack/Stack.js',
          lineNumber: 42,
        },
      });
      (getComponentSource as Mock).mockReturnValue(undefined);

      expect(isUserComponent(fiber)).toBe(false);
    });

    it('uses heuristic for MUI prefix when no source info', () => {
      const fiber = createNamedFiber('MuiButton');
      (getComponentSource as Mock).mockReturnValue(undefined);

      expect(isUserComponent(fiber)).toBe(false);
    });

    it('uses heuristic for Styled prefix', () => {
      const fiber = createNamedFiber('StyledComponent');
      (getComponentSource as Mock).mockReturnValue(undefined);

      expect(isUserComponent(fiber)).toBe(false);
    });

    it('uses heuristic for Chakra prefix', () => {
      const fiber = createNamedFiber('ChakraButton');
      (getComponentSource as Mock).mockReturnValue(undefined);

      expect(isUserComponent(fiber)).toBe(false);
    });

    it('uses heuristic for Ant prefix', () => {
      const fiber = createNamedFiber('AntButton');
      (getComponentSource as Mock).mockReturnValue(undefined);

      expect(isUserComponent(fiber)).toBe(false);
    });

    it('uses heuristic for Radix prefix', () => {
      const fiber = createNamedFiber('RadixPopover');
      (getComponentSource as Mock).mockReturnValue(undefined);

      expect(isUserComponent(fiber)).toBe(false);
    });

    it('returns true for unknown components without library prefix', () => {
      const fiber = createNamedFiber('MyCustomComponent');
      (getComponentSource as Mock).mockReturnValue(undefined);

      expect(isUserComponent(fiber)).toBe(true);
    });

    it('returns false for null fiber', () => {
      expect(isUserComponent(null as unknown as Fiber)).toBe(false);
    });
  });

  describe('findOwningComponentFiber', () => {
    describe('without preferUserComponent option', () => {
      it('returns first component found when walking up the tree', () => {
        const element = document.createElement('div');

        // Build fiber tree: UserComponent > MuiStack > div
        const userComponentFiber = createNamedFiber('UserComponent');
        const muiStackFiber = createNamedFiber('MuiStack', { return: userComponentFiber });
        const hostFiber = createHostFiber(element, { return: muiStackFiber });

        // Link children
        userComponentFiber.child = muiStackFiber;
        muiStackFiber.child = hostFiber;

        // Create root fiber
        const rootFiber = createMockFiber({ child: userComponentFiber });
        userComponentFiber.return = rootFiber;

        const result = findOwningComponentFiber(rootFiber, element) as Fiber;

        expect(result).toBe(muiStackFiber);
        expect(getComponentName(result!)).toBe('MuiStack');
      });

      it('returns null when no component found', () => {
        const element = document.createElement('div');
        const hostFiber = createHostFiber(element);
        const rootFiber = createMockFiber({ child: hostFiber });
        hostFiber.return = rootFiber;

        // Root fiber is not a component (tag 3 = HostRoot)
        rootFiber.tag = 3;

        const result = findOwningComponentFiber(rootFiber, element);

        expect(result).toBeNull();
      });
    });

    describe('with preferUserComponent option', () => {
      it('returns user component skipping library components', () => {
        const element = document.createElement('div');
        (getComponentSource as Mock).mockReturnValue(undefined);

        // Build fiber tree: UserComponent > MuiStack > MuiBox > div
        const userComponentFiber = createNamedFiber('UserComponent');
        const muiStackFiber = createNamedFiber('MuiStack', { return: userComponentFiber });
        const muiBoxFiber = createNamedFiber('MuiBox', { return: muiStackFiber });
        const hostFiber = createHostFiber(element, { return: muiBoxFiber });

        // Link children
        userComponentFiber.child = muiStackFiber;
        muiStackFiber.child = muiBoxFiber;
        muiBoxFiber.child = hostFiber;

        // Create root fiber
        const rootFiber = createMockFiber({ child: userComponentFiber });
        userComponentFiber.return = rootFiber;
        rootFiber.tag = 3; // HostRoot

        const result = findOwningComponentFiber(rootFiber, element, { preferUserComponent: true }) as OwningComponentResult;

        expect(result.userComponent).toBe(userComponentFiber);
        expect(getComponentName(result.userComponent!)).toBe('UserComponent');
      });

      it('returns both userComponent and immediateComponent', () => {
        const element = document.createElement('div');
        (getComponentSource as Mock).mockReturnValue(undefined);

        // Build fiber tree: UserComponent > MuiStack > MuiBox > div
        const userComponentFiber = createNamedFiber('UserComponent');
        const muiStackFiber = createNamedFiber('MuiStack', { return: userComponentFiber });
        const muiBoxFiber = createNamedFiber('MuiBox', { return: muiStackFiber });
        const hostFiber = createHostFiber(element, { return: muiBoxFiber });

        // Link children
        userComponentFiber.child = muiStackFiber;
        muiStackFiber.child = muiBoxFiber;
        muiBoxFiber.child = hostFiber;

        // Create root fiber
        const rootFiber = createMockFiber({ child: userComponentFiber });
        userComponentFiber.return = rootFiber;
        rootFiber.tag = 3; // HostRoot

        const result = findOwningComponentFiber(rootFiber, element, { preferUserComponent: true }) as OwningComponentResult;

        expect(result.userComponent).toBe(userComponentFiber);
        expect(result.immediateComponent).toBe(muiBoxFiber);
        expect(getComponentName(result.immediateComponent!)).toBe('MuiBox');
      });

      it('falls back to first component if no user component found', () => {
        const element = document.createElement('div');
        (getComponentSource as Mock).mockReturnValue(undefined);

        // Build fiber tree with only library components: MuiStack > MuiBox > div
        const muiStackFiber = createNamedFiber('MuiStack');
        const muiBoxFiber = createNamedFiber('MuiBox', { return: muiStackFiber });
        const hostFiber = createHostFiber(element, { return: muiBoxFiber });

        // Link children
        muiStackFiber.child = muiBoxFiber;
        muiBoxFiber.child = hostFiber;

        // Create root fiber
        const rootFiber = createMockFiber({ child: muiStackFiber });
        muiStackFiber.return = rootFiber;
        rootFiber.tag = 3; // HostRoot

        const result = findOwningComponentFiber(rootFiber, element, { preferUserComponent: true }) as OwningComponentResult;

        // Should fall back to first component found (MuiBox)
        expect(result.userComponent).toBe(muiBoxFiber);
        expect(result.immediateComponent).toBe(muiBoxFiber);
      });

      it('returns null result object when no components found', () => {
        const element = document.createElement('div');
        const hostFiber = createHostFiber(element);

        // Create root fiber (HostRoot, not a component)
        const rootFiber = createMockFiber({ child: hostFiber });
        rootFiber.tag = 3; // HostRoot
        hostFiber.return = rootFiber;

        const result = findOwningComponentFiber(rootFiber, element, { preferUserComponent: true }) as OwningComponentResult;

        expect(result.userComponent).toBeNull();
        expect(result.immediateComponent).toBeNull();
      });

      it('returns null result when DOM node not found in tree', () => {
        const element = document.createElement('div');
        const differentElement = document.createElement('span');

        const hostFiber = createHostFiber(differentElement);
        const rootFiber = createMockFiber({ child: hostFiber });
        hostFiber.return = rootFiber;

        const result = findOwningComponentFiber(rootFiber, element, { preferUserComponent: true }) as OwningComponentResult;

        expect(result.userComponent).toBeNull();
        expect(result.immediateComponent).toBeNull();
      });

      it('identifies user component by Babel source location', () => {
        const element = document.createElement('div');

        // MyComponent has Babel source (user component)
        const myComponentFiber = createNamedFiber('MyComponent');
        // MuiStack has node_modules source (library component)
        const muiStackFiber = createNamedFiber('MuiStack', { return: myComponentFiber });
        const hostFiber = createHostFiber(element, { return: muiStackFiber });

        myComponentFiber.child = muiStackFiber;
        muiStackFiber.child = hostFiber;

        const rootFiber = createMockFiber({ child: myComponentFiber });
        myComponentFiber.return = rootFiber;
        rootFiber.tag = 3;

        // Mock: MuiStack is from node_modules, MyComponent is user code
        (getComponentSource as Mock).mockImplementation((name: string) => {
          if (name === 'MuiStack') {
            return { fileName: '/node_modules/@mui/material/Stack.js', lineNumber: 1 };
          }
          if (name === 'MyComponent') {
            return { fileName: '/src/MyComponent.tsx', lineNumber: 10 };
          }
          return undefined;
        });

        const result = findOwningComponentFiber(rootFiber, element, { preferUserComponent: true }) as OwningComponentResult;

        expect(result.userComponent).toBe(myComponentFiber);
        expect(result.immediateComponent).toBe(muiStackFiber);
      });
    });
  });

  describe('getComponentName', () => {
    it('returns displayName when available', () => {
      const fiber = createNamedFiber('MyComponent');
      expect(getComponentName(fiber)).toBe('MyComponent');
    });

    it('returns function name when displayName not available', () => {
      function NamedFunction() {}
      const fiber = createMockFiber({ type: NamedFunction });
      expect(getComponentName(fiber)).toBe('NamedFunction');
    });

    it('returns "Anonymous" for anonymous functions', () => {
      // Create a truly anonymous function by not assigning it to a variable
      const anonymousType = (() => {
        const fn = function() {};
        // Clear name property to simulate anonymous function
        Object.defineProperty(fn, 'name', { value: '' });
        return fn;
      })();
      const fiber = createMockFiber({ type: anonymousType });
      expect(getComponentName(fiber)).toBe('Anonymous');
    });

    it('returns tag name for host components', () => {
      const fiber = createMockFiber({ tag: 5, type: 'div' });
      expect(getComponentName(fiber)).toBe('div');
    });

    it('returns "Unknown" for null fiber', () => {
      expect(getComponentName(null as unknown as Fiber)).toBe('Unknown');
    });
  });
});
