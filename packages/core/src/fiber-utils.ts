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
  // Check if the fiber has any update flags
  if (fiber.flags && fiber.flags > 0) return true;
  if (fiber.effectTag && fiber.effectTag > 0) return true;

  // Check for common React update flags (these values may vary between React versions)
  const UPDATE_FLAGS = {
    PerformedWork: 1,
    Placement: 2,
    Update: 4,
    ChildDeletion: 8,
    ContentReset: 16,
    Callback: 32,
    DidCapture: 64,
    Ref: 128,
    Snapshot: 256,
    Passive: 512,
    Hydrating: 1024,
    Visibility: 2048,
    ForceUpdateForLegacySuspense: 4096,
  };

  // If flags contain any update-related flags, the component rendered
  if (fiber.flags) {
    return (fiber.flags & (UPDATE_FLAGS.PerformedWork | UPDATE_FLAGS.Update | UPDATE_FLAGS.Placement)) > 0;
  }

  return false;
}
