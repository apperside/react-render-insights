/**
 * Value comparison utilities
 * Used for detecting changes in props, state, and hook values
 */

const MAX_DEPTH = 10;

/**
 * Deep comparison of two values to detect changes
 * Returns true if values are different, false if same
 *
 * @param prev - Previous value
 * @param next - Next value
 * @param depth - Current recursion depth (internal)
 * @param seen - WeakSet for circular reference detection (internal, created per call)
 * @returns true if values changed, false if same
 *
 * @example
 * ```typescript
 * compareValues({a: 1}, {a: 1}); // false (no change)
 * compareValues({a: 1}, {a: 2}); // true (changed)
 * compareValues([1, 2], [1, 2]); // false (no change)
 * ```
 */
export function compareValues(
  prev: any,
  next: any,
  depth: number = 0,
  seen: WeakSet<object> = new WeakSet()
): boolean {
  // Same reference - no change
  if (prev === next) return false;

  // Null/undefined handling
  if (prev == null || next == null) {
    return prev !== next;
  }

  // Different types - changed
  if (typeof prev !== typeof next) {
    return true;
  }

  // Primitives - compare directly
  if (typeof prev !== 'object') {
    return prev !== next;
  }

  // Prevent infinite recursion
  if (depth > MAX_DEPTH) {
    return false;
  }

  // Prevent circular reference issues
  if (seen.has(prev) || seen.has(next)) {
    return false;
  }
  seen.add(prev);
  seen.add(next);

  // Special object types
  if (prev instanceof Date && next instanceof Date) {
    return prev.getTime() !== next.getTime();
  }

  if (prev instanceof RegExp && next instanceof RegExp) {
    return prev.toString() !== next.toString();
  }

  // WeakMap, WeakSet, Map, Set - use reference equality
  if (
    prev instanceof WeakMap ||
    prev instanceof WeakSet ||
    prev instanceof Map ||
    prev instanceof Set
  ) {
    return true; // Can't reliably compare, assume changed
  }

  // Arrays - pass seen through recursion
  if (Array.isArray(prev) && Array.isArray(next)) {
    if (prev.length !== next.length) return true;
    return prev.some((item, index) => compareValues(item, next[index], depth + 1, seen));
  }

  // Objects - pass seen through recursion
  const prevKeys = Object.keys(prev);
  const nextKeys = Object.keys(next);

  if (prevKeys.length !== nextKeys.length) return true;

  return prevKeys.some((key) => {
    if (!nextKeys.includes(key)) return true;
    return compareValues(prev[key], next[key], depth + 1, seen);
  });
}

/**
 * Shallow comparison of two objects
 * Only compares top-level properties
 *
 * @param obj1 - First object
 * @param obj2 - Second object
 * @returns true if objects are shallowly equal
 *
 * @example
 * ```typescript
 * shallowEqual({a: 1}, {a: 1}); // true
 * shallowEqual({a: {b: 1}}, {a: {b: 1}}); // false (different references)
 * ```
 */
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
