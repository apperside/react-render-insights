/**
 * Type guards for runtime validation
 * Ensures we're working with valid React Fiber objects
 */

import type { Fiber } from '../types';

/**
 * Type guard to check if a value is a valid React Fiber node
 *
 * @param value - Value to check
 * @returns true if value is a valid Fiber
 *
 * @example
 * ```typescript
 * if (isValidFiber(value)) {
 *   // TypeScript now knows value is Fiber
 *   console.log(value.tag);
 * }
 * ```
 */
export function isValidFiber(value: unknown): value is Fiber {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const fiber = value as any;

  // Check required properties
  return (
    typeof fiber.tag === 'number' &&
    'type' in fiber &&
    'stateNode' in fiber &&
    'return' in fiber
  );
}

/**
 * Type guard to check if a value is a valid configuration object
 *
 * @param value - Value to check
 * @returns true if value is an object
 */
export function isValidConfig(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates that a fiber has an alternate (for comparison)
 *
 * @param fiber - Fiber to check
 * @returns true if fiber has alternate
 */
export function hasAlternate(fiber: Fiber): fiber is Fiber & { alternate: Fiber } {
  return fiber.alternate !== null && fiber.alternate !== undefined;
}

/**
 * Checks if a value looks like a React Hook object
 *
 * @param value - Value to check
 * @returns true if value has hook-like properties
 */
export function isHookLike(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const hook = value as any;
  return (
    'memoizedState' in hook &&
    'next' in hook &&
    ('queue' in hook || 'baseState' in hook)
  );
}
