/**
 * Scheduler utilities for yielding to the main thread
 * Enables responsive UI during heavy processing
 */

/**
 * Yield control to the main thread to allow pending events to be processed
 * Uses scheduler.yield() if available, otherwise falls back to setTimeout(0)
 *
 * This is critical for keeping the UI responsive during heavy fiber tree
 * traversal. By yielding between processing chunks, we allow button clicks
 * and other user interactions to be processed.
 *
 * @returns Promise that resolves after yielding to the main thread
 */
export function yieldToMain(): Promise<void> {
  // Use the modern scheduler.yield() API if available (Chrome 115+)
  // This provides better scheduling than setTimeout(0)
  if ('scheduler' in globalThis && 'yield' in (globalThis as any).scheduler) {
    return (globalThis as any).scheduler.yield();
  }

  // Fallback to setTimeout(0) which still yields to the event loop
  // This allows pending events (like button clicks) to be processed
  return new Promise((resolve) => setTimeout(resolve, 0));
}
