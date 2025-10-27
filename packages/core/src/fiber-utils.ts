import type { Fiber } from './types';

export function traverseFiberTree(
  fiber: Fiber | null,
  callback: (fiber: Fiber) => void | boolean
): void {
  if (!fiber) return;

  const shouldContinue = callback(fiber);
  if (shouldContinue === false) return;

  // Traverse children
  let child = fiber.child;
  while (child) {
    traverseFiberTree(child, callback);
    child = child.sibling;
  }
}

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

  // Fragment
  if (tag === 7) return 'Fragment';
  if (tag === 11) return 'Fragment';

  return 'Unknown';
}

export function getComponentDisplayName(fiber: Fiber): string {
  if (!fiber) return 'Unknown';

  const componentName = getComponentName(fiber);
  if (componentName === 'Unknown' || componentName === 'Anonymous') {
    return componentName;
  }

  // Try to find parent component context
  let current = fiber.return;
  let depth = 0;

  while (current && depth < 3) { // Limit depth to avoid too long names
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

export function isComponent(fiber: Fiber): boolean {
  // Tag 0 = FunctionComponent, Tag 1 = ClassComponent
  return fiber.tag === 0 || fiber.tag === 1;
}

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

export function getDOMNode(fiber: Fiber): HTMLElement | null {
  // For function/class components, traverse down to find actual DOM
  if (isComponent(fiber)) {
    let child = fiber.child;
    while (child) {
      const node = getDOMNode(child);
      if (node) return node;
      child = child.sibling;
    }
    return null;
  }

  // For host components, return stateNode
  if (fiber.stateNode instanceof HTMLElement) {
    return fiber.stateNode;
  }

  return null;
}

export function shallowEqual(obj1: any, obj2: any): boolean {
  if (obj1 === obj2) return true;
  if (typeof obj1 !== 'object' || typeof obj2 !== 'object') return false;
  if (obj1 === null || obj2 === null) return false;

  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);

  if (keys1.length !== keys2.length) return false;

  for (const key of keys1) {
    if (obj1[key] !== obj2[key]) return false;
  }

  return true;
}

export function didFiberUpdate(fiber: Fiber): boolean {
  const componentName = getComponentName(fiber);

  // React 18+ uses the "alternate" fiber to track what changed
  // If the fiber's alternate is different, it means the component re-rendered
  const alternate = fiber.alternate;

  if (!alternate) {
    // No alternate means this is a new/mounting component
    console.log(`[didFiberUpdate] ${componentName}: NO ALTERNATE (mounting) -> TRUE`);
    return true;
  }

  // Check if props changed (different reference means re-render)
  if (fiber.memoizedProps !== alternate.memoizedProps) {
    console.log(`[didFiberUpdate] ${componentName}: PROPS CHANGED -> TRUE`);
    return true;
  }

  // Check if state changed
  if (fiber.memoizedState !== alternate.memoizedState) {
    console.log(`[didFiberUpdate] ${componentName}: STATE CHANGED -> TRUE`);
    return true;
  }

  // Check for common React update flags (these values may vary between React versions)
  const UPDATE_FLAGS = {
    PerformedWork: 1,
    Update: 4,
  };

  // Only check for PerformedWork or Update flags (not Placement, Ref, etc.)
  if (fiber.flags) {
    const hasUpdateFlags = (fiber.flags & (UPDATE_FLAGS.PerformedWork | UPDATE_FLAGS.Update)) > 0;
    if (hasUpdateFlags) {
      console.log(`[didFiberUpdate] ${componentName}: HAS UPDATE FLAGS (${fiber.flags}) -> TRUE`);
      return true;
    }
  }

  // Also check legacy effectTag for older React versions
  if (fiber.effectTag) {
    const hasUpdateFlags = (fiber.effectTag & (UPDATE_FLAGS.PerformedWork | UPDATE_FLAGS.Update)) > 0;
    if (hasUpdateFlags) {
      console.log(`[didFiberUpdate] ${componentName}: HAS EFFECT TAG (${fiber.effectTag}) -> TRUE`);
      return true;
    }
  }

  console.log(`[didFiberUpdate] ${componentName}: NO CHANGES -> FALSE`);
  return false;
}
