/**
 * Utilities for working with React Fiber internals
 * Provides traversal, identification, and manipulation of fiber nodes
 */

import type { Fiber } from './types';
import { FiberTag, COMPONENT_TAGS, FiberFlags } from './constants/fiber';
import { isValidFiber } from './utils/type-guards';
import { InvalidFiberError } from './errors';
import { logger } from './utils/logger';
import { getComponentSource } from './private-storage';
import { MAX_PARENT_CONTEXT_DEPTH } from './constants';

/**
 * Collect all fibers in the tree into an array for chunked processing
 * Uses iterative approach with explicit stack to avoid deep recursion
 *
 * This is used for async/chunked processing where we need to yield
 * control to the main thread periodically while traversing large trees.
 *
 * @param root - Root fiber to start collection from
 * @returns Array of all fibers in depth-first order
 *
 * @example
 * ```typescript
 * const fibers = collectFibers(rootFiber);
 * for (let i = 0; i < fibers.length; i += CHUNK_SIZE) {
 *   const chunk = fibers.slice(i, i + CHUNK_SIZE);
 *   // process chunk
 *   await yieldToMain();
 * }
 * ```
 */
export function collectFibers(root: Fiber | null): Fiber[] {
  if (!root) return [];

  const fibers: Fiber[] = [];
  const stack: Fiber[] = [root];

  while (stack.length > 0) {
    const fiber = stack.pop()!;
    fibers.push(fiber);

    // Collect children into temporary array
    let child = fiber.child;
    const children: Fiber[] = [];
    while (child) {
      children.push(child);
      child = child.sibling;
    }

    // Push in reverse order to maintain correct depth-first traversal order
    // (first child should be processed first, so it needs to be on top of stack)
    for (let i = children.length - 1; i >= 0; i--) {
      stack.push(children[i]);
    }
  }

  return fibers;
}

/**
 * Traverse the fiber tree depth-first
 * Visits parent nodes before their children
 *
 * @param fiber - Root fiber to start traversal
 * @param callback - Function called for each fiber. Return false to stop traversal.
 *
 * @example
 * ```typescript
 * traverseFiberTree(rootFiber, (fiber) => {
 *   console.log(getComponentName(fiber));
 *   return true; // Continue traversal
 * });
 * ```
 */
export function traverseFiberTree(
  fiber: Fiber | null,
  callback: (fiber: Fiber) => void | boolean
): void {
  if (!fiber) return;

  try {
    const shouldContinue = callback(fiber);
    if (shouldContinue === false) return;

    // Traverse children
    let child = fiber.child;
    while (child) {
      traverseFiberTree(child, callback);
      child = child.sibling;
    }
  } catch (error) {
    logger.error('Error during fiber tree traversal', error);
    // Don't throw - continue with other fibers
  }
}


// Built once at module load — O(1) lookups instead of O(n) scans
const FIBER_TAG_NAMES: ReadonlyMap<number, string> = new Map(
  Object.entries(FiberTag).map(([name, value]) => [value as number, name])
);

function getFiberTagName(tag: number): string {
  return FIBER_TAG_NAMES.get(tag) ?? `Unknown(${tag})`;
}


/**
 * Get the display name of a component from its fiber
 *
 * @param fiber - Fiber node
 * @returns Component name or 'Unknown'
 *
 * @example
 * ```typescript
 * getComponentName(fiber); // "UserProfile"
 * ```
 */
export function getComponentName(fiber: Fiber): string {
  if (!fiber) return 'Unknown';

  const { type, tag } = fiber;

  // Function component
  if (typeof type === 'function') {
    return type.displayName || type.name || 'Anonymous';
  }

  // Class component
  if (typeof type === 'object' && type !== null) {
    return type.displayName || 'Component';
  }

  // Host component (div, span, etc)
  if (typeof type === 'string') {
    return type;
  }

  // Special tags
  if (tag === FiberTag.Fragment) return 'Fragment';
  if (tag === FiberTag.SuspenseComponent) return 'Suspense';
  if (tag === FiberTag.Profiler) return 'Profiler';

  return getFiberTagName(tag);
}

/**
 * Get a display name with parent context
 *
 * @param fiber - Fiber node
 * @returns Component name with parent context like "Avatar (UserProfile)"
 *
 * @example
 * ```typescript
 * getComponentDisplayName(fiber); // "Avatar (UserProfile)"
 * ```
 */
export function getComponentDisplayName(fiber: Fiber): string {
  if (!fiber) return 'Unknown';

  const componentName = getComponentName(fiber);
  if (componentName === 'Unknown' || componentName === 'Anonymous') {
    return componentName;
  }

  // Try to find parent component context
  let current = fiber.return;
  let depth = 0;

  while (current && depth < MAX_PARENT_CONTEXT_DEPTH) {
    // Limit depth to avoid too long names
    if (isComponent(current)) {
      const parentName = getComponentName(current);
      if (parentName && parentName !== 'Unknown' && parentName !== componentName) {
        return `${componentName} (${parentName})`;
      }
    }
    current = current.return;
    depth++;
  }

  return componentName;
}

/**
 * Check if a fiber represents a React component
 * (vs a DOM element, fragment, etc.)
 *
 * Supports:
 * - Function components
 * - Class components
 * - ForwardRef components
 * - Memo components
 * - Lazy components (after loaded)
 *
 * @param fiber - Fiber to check
 * @returns true if fiber is a component
 * @throws {InvalidFiberError} If fiber is invalid
 *
 * @example
 * ```typescript
 * if (isComponent(fiber)) {
 *   console.log('This is a component!');
 * }
 * ```
 */
export function isComponent(fiber: Fiber): boolean {
  if (!isValidFiber(fiber)) {
    throw new InvalidFiberError('Fiber structure is invalid', fiber);
  }

  const isComp = (COMPONENT_TAGS as readonly number[]).includes(fiber.tag);

  logger.debug(`isComponent: ${getComponentName(fiber)} (tag ${fiber.tag}/${getFiberTagName(fiber.tag)}) = ${isComp}`);

  return isComp;
}

/**
 * Common library component name prefixes
 * Used as fallback heuristic when source location is unavailable
 */
const LIBRARY_PREFIXES = ['Mui', 'Styled', 'Chakra', 'Ant', 'Radix', 'Base', 'Joy'];

/**
 * Check if a fiber represents a user-defined component (not from a library)
 * Uses source location to determine if component is from node_modules
 *
 * @param fiber - Fiber to check
 * @returns true if fiber is a user component (not from node_modules)
 *
 * @example
 * ```typescript
 * if (isUserComponent(fiber)) {
 *   console.log('This is a user-defined component');
 * }
 * ```
 */
export function isUserComponent(fiber: Fiber): boolean {
  if (!fiber) return false;

  const componentName = getComponentName(fiber);

  // Check Babel plugin registration first (most reliable)
  const source = getComponentSource(componentName);
  if (source?.fileName) {
    const isUser = !source.fileName.includes('/node_modules/');
    logger.debug(`isUserComponent: ${componentName} (babel source: ${source.fileName}) = ${isUser}`);
    return isUser;
  }

  // Fallback to React's _debugSource
  const debugSource = fiber._debugSource;
  if (debugSource?.fileName) {
    const isUser = !debugSource.fileName.includes('/node_modules/');
    logger.debug(`isUserComponent: ${componentName} (debug source: ${debugSource.fileName}) = ${isUser}`);
    return isUser;
  }

  // Heuristic fallback: check if name starts with common library prefixes
  const isLibrary = LIBRARY_PREFIXES.some(prefix => componentName.startsWith(prefix));
  logger.debug(`isUserComponent: ${componentName} (heuristic) = ${!isLibrary}`);
  return !isLibrary;
}

/**
 * Find a fiber node by its DOM element
 *
 * @param root - Root fiber to search from
 * @param node - DOM element to find
 * @returns Fiber node or null if not found
 */
export function findFiberByDOMNode(root: Fiber, node: HTMLElement): Fiber | null {
  let result: Fiber | null = null;

  traverseFiberTree(root, (fiber) => {
    if (fiber.stateNode === node) {
      result = fiber;
      return false; // Stop traversal
    }
    return true;
  });

  return result;
}

/**
 * Options for findOwningComponentFiber
 */
export interface FindOwningComponentOptions {
  /** If true, skip library components and return the nearest user-defined component */
  preferUserComponent?: boolean;
}

/**
 * Result from findOwningComponentFiber when preferUserComponent is true
 */
export interface OwningComponentResult {
  /** The user component (or first component if no user component found) */
  userComponent: Fiber | null;
  /** The immediate component directly above the DOM element */
  immediateComponent: Fiber | null;
  /** The host fiber for the DOM element that was clicked (tag 5 = HostComponent) */
  hostFiber: Fiber | null;
}

/**
 * Find the nearest React component fiber that owns a DOM element
 * Walks up the fiber tree from a host fiber to find the first component
 *
 * @param root - Root fiber to search from
 * @param domNode - DOM element to find the owning component for
 * @param options - Options to control component discovery
 * @returns Component fiber or null if not found. When preferUserComponent is true,
 *          returns an object with both userComponent and immediateComponent
 *
 * @example
 * ```typescript
 * // Simple usage: returns the first component found
 * const componentFiber = findOwningComponentFiber(rootFiber, buttonElement);
 *
 * // With preferUserComponent: returns user component, skipping library components
 * const result = findOwningComponentFiber(rootFiber, buttonElement, { preferUserComponent: true });
 * console.log(result.userComponent); // Your component
 * console.log(result.immediateComponent); // MuiButton (the direct parent)
 * ```
 */
export function findOwningComponentFiber(
  root: Fiber,
  domNode: HTMLElement,
  options?: FindOwningComponentOptions
): Fiber | OwningComponentResult | null {
  // First, find the host fiber for this DOM node
  const hostFiber = findFiberByDOMNode(root, domNode);
  if (!hostFiber) {
    logger.debug('findOwningComponentFiber: No host fiber found for DOM node');
    return options?.preferUserComponent ? { userComponent: null, immediateComponent: null, hostFiber: null } : null;
  }

  // Walk up the fiber tree to find components
  let current = hostFiber.return;
  let firstComponent: Fiber | null = null;
  let userComponent: Fiber | null = null;

  while (current) {
    try {
      if (isComponent(current)) {
        // Track the first component found (immediate parent)
        if (!firstComponent) {
          firstComponent = current;
          logger.debug(`findOwningComponentFiber: Found immediate component ${getComponentName(current)}`);
        }

        // If preferring user components, check if this is a user component
        if (options?.preferUserComponent) {
          if (!userComponent && isUserComponent(current)) {
            userComponent = current;
            logger.debug(`findOwningComponentFiber: Found user component ${getComponentName(current)}`);
            // We found both, can stop now
            break;
          }
        } else {
          // Not preferring user components, return first found
          return current;
        }
      }
    } catch {
      // isComponent may throw for invalid fibers, continue walking up
    }
    current = current.return;
  }

  if (options?.preferUserComponent) {
    // Return the result object
    return {
      userComponent: userComponent || firstComponent, // Fall back to first if no user component
      immediateComponent: firstComponent,
      hostFiber,
    };
  }

  logger.debug('findOwningComponentFiber: No component found in fiber ancestors');
  return null;
}

/**
 * Get the DOM node associated with a fiber
 * For components, traverses down to find the actual DOM element
 *
 * @param fiber - Fiber node
 * @returns HTML element or null
 *
 * @example
 * ```typescript
 * const element = getDOMNode(fiber);
 * if (element) {
 *   element.scrollIntoView();
 * }
 * ```
 */
/**
 * Get the direct stateNode of a fiber if it's an HTMLElement.
 * Used for deduplication to avoid counting the same component twice in StrictMode.
 * Does NOT traverse children - only returns the fiber's own stateNode.
 *
 * @param fiber - Fiber to get stateNode from
 * @returns HTMLElement if the fiber has one, null otherwise
 */
export function getDirectDOMNode(fiber: Fiber): HTMLElement | null {
  try {
    if (fiber.stateNode instanceof HTMLElement) {
      return fiber.stateNode;
    }
    return null;
  } catch (error) {
    return null;
  }
}

/**
 * Get the DOM node associated with a fiber by traversing the fiber tree.
 * Used for hover highlighting where we need to find the actual rendered element.
 * Traverses children for components, providers, fragments, etc. to find the first host element.
 *
 * @param fiber - Fiber to get DOM node from
 * @param depth - Current traversal depth (for logging)
 * @returns HTMLElement or null
 */
export function getDOMNode(fiber: Fiber, depth: number = 0): HTMLElement | null {
  try {
    // Only HostComponent (tag 5) and HostText (tag 6) have actual DOM nodes
    // Everything else (components, providers, fragments, etc.) must traverse children
    if (fiber.tag === FiberTag.HostComponent || fiber.tag === FiberTag.HostText) {
      if (fiber.stateNode instanceof HTMLElement) {
        return fiber.stateNode;
      }
      return null;
    }

    // For all other fiber types (components, providers, fragments, etc.), traverse children
    let child = fiber.child;
    while (child) {
      const node = getDOMNode(child, depth + 1);
      if (node) {
        return node;
      }
      child = child.sibling;
    }

    // If no DOM node found in children, try alternate fiber (can help with stale fibers)
    if (depth === 0 && fiber.alternate) {
      return getDOMNode(fiber.alternate, depth + 1);
    }

    return null;
  } catch (error) {
    logger.warn('Failed to get DOM node from fiber', { fiber, error });
    return null;
  }
}

/**
 * Helper to check if flags contain specific flag
 */
export function hasFlag(flags: number, flag: number): boolean {
  return (flags & flag) !== 0;
}


/**
 * Check if a fiber has been updated
 * Uses alternate fiber and flags to determine if component rendered
 *
 * @param fiber - Fiber to check
 * @returns true if fiber was updated
 */
export function didFiberUpdate(fiber: Fiber): boolean {
  const componentName = getComponentName(fiber);

  // React 18+ uses the "alternate" fiber to track what changed
  const alternate = fiber.alternate;

  if (!alternate) {
    // No alternate means this is a new/mounting component
    logger.debug(`didFiberUpdate ${componentName}: NO ALTERNATE (mounting) -> TRUE`);
    return true;
  }

  // Check if props changed (different reference means re-render)
  if (fiber.memoizedProps !== alternate.memoizedProps) {
    logger.debug(`didFiberUpdate ${componentName}: PROPS CHANGED -> TRUE`);
    return true;
  }

  // Check if state changed
  if (fiber.memoizedState !== alternate.memoizedState) {
    logger.debug(`didFiberUpdate ${componentName}: STATE CHANGED -> TRUE`);
    return true;
  }

  // Check for common React update flags
  if (fiber.flags) {
    const hasUpdateFlags =
      hasFlag(fiber.flags, FiberFlags.PerformedWork) ||
      hasFlag(fiber.flags, FiberFlags.Update);

    if (hasUpdateFlags) {
      logger.debug(`didFiberUpdate ${componentName}: HAS UPDATE FLAGS (${fiber.flags}) -> TRUE`);
      return true;
    }
  }

  // Also check legacy effectTag for older React versions
  if (fiber.effectTag) {
    // Legacy flags use same values
    const hasUpdateFlags = (fiber.effectTag & (FiberFlags.PerformedWork | FiberFlags.Update)) > 0;
    if (hasUpdateFlags) {
      logger.debug(`didFiberUpdate ${componentName}: HAS EFFECT TAG (${fiber.effectTag}) -> TRUE`);
      return true;
    }
  }

  logger.debug(`didFiberUpdate ${componentName}: NO CHANGES -> FALSE`);
  return false;
}

/**
 * Get the type of component (for detailed classification)
 *
 * @param fiber - Fiber node
 * @returns String describing component type
 *
 * @example
 * ```typescript
 * getComponentType(fiber); // "FunctionComponent" or "MemoComponent" etc.
 * ```
 */
export function getComponentType(fiber: Fiber): string {
  return getFiberTagName(fiber.tag);
}
