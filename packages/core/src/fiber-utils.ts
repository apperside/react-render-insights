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
