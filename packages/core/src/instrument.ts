/**
 * React DevTools Hook instrumentation
 * Integrates with React's internal DevTools hook to track renders
 */

import type { ReactDevToolsGlobalHook, FiberRoot, Fiber } from './types';
import { logger } from './utils/logger';
import { InstrumentationError } from './errors';

let nextRendererID = 1;

interface InstrumentHandlers {
  onCommitFiberRoot?: (rendererID: number, root: FiberRoot) => void;
  onCommitFiberUnmount?: (rendererID: number, fiber: Fiber) => void;
}

/**
 * Instrument React's internal DevTools hook
 * Sets up callbacks to track fiber commits
 *
 * @param handlers - Callbacks for React lifecycle events
 * @throws {InstrumentationError} If instrumentation fails
 *
 * @example
 * ```typescript
 * instrument({
 *   onCommitFiberRoot: (rendererID, root) => {
 *     console.log('React committed!');
 *   }
 * });
 * ```
 */
export function instrument(handlers: InstrumentHandlers): void {
  try {
    if (typeof window === 'undefined') {
      throw new InstrumentationError('Window is undefined, cannot instrument React');
    }

    logger.info('Setting up React DevTools hook instrumentation');

    // Create the global hook if it doesn't exist
    if (!window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
      logger.debug('Creating __REACT_DEVTOOLS_GLOBAL_HOOK__');

      window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        checkDCE: () => {},
        supportsFiber: true,
        renderers: new Map(),
        onScheduleFiberRoot: null,
        onCommitFiberRoot: null,
        onCommitFiberUnmount: null,
        inject: (renderer: any) => {
          const id = nextRendererID++;
          window.__REACT_DEVTOOLS_GLOBAL_HOOK__!.renderers.set(id, renderer);
          logger.debug(`React renderer injected with ID: ${id}`);
          return id;
        },
      };
    }

    const hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__;

    // Wrap onCommitFiberRoot
    const originalOnCommitFiberRoot = hook.onCommitFiberRoot;
    hook.onCommitFiberRoot = (rendererID: number, root: FiberRoot, priorityLevel?: any) => {
      try {
        // Call original handler first (for React DevTools compatibility)
        if (originalOnCommitFiberRoot) {
          originalOnCommitFiberRoot.call(hook, rendererID, root, priorityLevel);
        }

        // Call our custom handler
        handlers.onCommitFiberRoot?.(rendererID, root);
      } catch (error) {
        logger.error('Error in onCommitFiberRoot handler', error);
        // Don't throw - we don't want to break React's rendering
      }
    };

    // Wrap onCommitFiberUnmount
    const originalOnCommitFiberUnmount = hook.onCommitFiberUnmount;
    hook.onCommitFiberUnmount = (rendererID: number, fiber: Fiber) => {
      try {
        if (originalOnCommitFiberUnmount) {
          originalOnCommitFiberUnmount.call(hook, rendererID, fiber);
        }

        handlers.onCommitFiberUnmount?.(rendererID, fiber);
      } catch (error) {
        logger.error('Error in onCommitFiberUnmount handler', error);
        // Don't throw
      }
    };

    logger.info('React DevTools hook instrumentation complete');
  } catch (error) {
    logger.error('Instrumentation failed', error);
    throw new InstrumentationError('Failed to instrument React', error as Error);
  }
}
