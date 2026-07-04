/**
 * Prop comparison utility
 * Consolidates duplicate prop comparison logic with strategy pattern
 */

import { compareValues, shallowEqual } from './comparison';

/**
 * Strategy for prop comparison
 * - 'valueChanged': Props that changed by value (deep comparison)
 * - 'referenceOnlyChanged': Props that changed by reference but NOT by value (unstable references)
 */
export type PropComparisonStrategy = 'valueChanged' | 'referenceOnlyChanged';

/**
 * Options for prop comparison
 */
export interface PropComparisonOptions {
  /** Keys to exclude from comparison (default: ['children']) */
  excludeKeys?: string[];
}

/**
 * Compare props using the specified strategy
 * Consolidates logic from getChangedProps, getChangedPropsFromValues, and getUnstableReferenceProps
 *
 * @param prevProps - Previous props object
 * @param nextProps - Next props object
 * @param strategy - Comparison strategy to use
 * @param options - Additional options
 * @returns Array of prop names matching the strategy
 *
 * @example
 * ```typescript
 * // Find props that changed by value
 * const changed = compareProps(prev, next, 'valueChanged');
 *
 * // Find props with unstable references (changed reference but same value)
 * const unstable = compareProps(prev, next, 'referenceOnlyChanged');
 * ```
 */
export function compareProps(
  prevProps: Record<string, any> | null | undefined,
  nextProps: Record<string, any> | null | undefined,
  strategy: PropComparisonStrategy,
  options: PropComparisonOptions = {}
): string[] {
  // Fast path: if all top-level values are reference-equal, no deep comparison
  // can find a change and no reference can be unstable
  if (shallowEqual(prevProps ?? {}, nextProps ?? {})) {
    return [];
  }

  const { excludeKeys = ['children'] } = options;
  const result: string[] = [];

  // Merge all keys from both objects
  const allKeys = new Set([
    ...Object.keys(prevProps || {}),
    ...Object.keys(nextProps || {}),
  ]);

  const excludeSet = new Set(excludeKeys);

  for (const key of allKeys) {
    if (excludeSet.has(key)) continue;

    const prevValue = prevProps?.[key];
    const nextValue = nextProps?.[key];

    const referenceChanged = prevValue !== nextValue;
    const valueChanged = compareValues(prevValue, nextValue);

    switch (strategy) {
      case 'valueChanged':
        // Props that changed by value (deep comparison returns true = different)
        if (valueChanged) {
          result.push(key);
        }
        break;

      case 'referenceOnlyChanged':
        // Props that changed by reference but NOT by value (unstable references)
        // Reference changed but values are deeply equal
        if (referenceChanged && !valueChanged) {
          result.push(key);
        }
        break;
    }
  }

  return result;
}
