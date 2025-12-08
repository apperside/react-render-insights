/**
 * Context comparison utility
 * Optimizes context change detection from O(n²) to O(n) using Map lookup
 */

import type { RenderChange } from '../types';
import type { ExtractedContext } from '../hook-tracker';
import { compareValues } from './comparison';

/**
 * Compare two arrays of contexts and return changes
 * Uses Map for O(1) lookup instead of O(n) Array.find()
 *
 * Time complexity: O(n) instead of O(n²)
 *
 * @param prevContexts - Previous context values
 * @param nextContexts - Next context values
 * @returns Array of context changes
 *
 * @example
 * ```typescript
 * const changes = compareContexts(prevContexts, nextContexts);
 * // Returns: [{ type: 'context', contextName: 'ThemeContext', ... }]
 * ```
 */
export function compareContexts(
  prevContexts: ExtractedContext[],
  nextContexts: ExtractedContext[]
): RenderChange[] {
  const changes: RenderChange[] = [];

  // Build Map for O(1) lookup - key: context name, value: context
  const prevContextMap = new Map<string, ExtractedContext>();
  for (const ctx of prevContexts) {
    prevContextMap.set(ctx.name, ctx);
  }

  // Compare each next context with O(1) lookup
  for (const ctx of nextContexts) {
    const prevCtx = prevContextMap.get(ctx.name); // O(1) instead of O(n)

    if (!prevCtx || compareValues(prevCtx.value, ctx.value)) {
      changes.push({
        type: 'context',
        contextName: ctx.name,
        prevValue: prevCtx?.value,
        nextValue: ctx.value,
        isUserContext: ctx.isUserContext,
        fileName: ctx.sourceLocation?.fileName,
        lineNumber: ctx.sourceLocation?.lineNumber,
      });
    }
  }

  return changes;
}
