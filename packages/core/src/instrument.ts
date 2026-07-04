/**
 * React DevTools Hook instrumentation
 * Integrates with React's internal DevTools hook to track renders
 */

import type { ReactDevToolsGlobalHook, FiberRoot, Fiber } from './types';
import { logger } from './utils/logger';
import { InstrumentationError } from './errors';

let nextRendererID = 1;

// Guards against wrapping the hook twice (e.g. init() re-run under HMR),
// which would invoke handlers once per wrap on every commit.
let installed = false;

interface InstrumentHandlers {
  onCommitFiberRoot?: (rendererID: number, root: FiberRoot) => void;
  onCommitFiberUnmount?: (rendererID: number, fiber: Fiber) => void;
}

/**
 * Mirrors react-devtools' checkDCE. React's production bundle calls this
 * with a function whose dev-only body (marked with '^_^') should have been
 * stripped by dead-code elimination; if the marker survives, the host app
 * is shipping a development build of React. A hand-rolled hook must keep
 * this safety net working — a no-op would silence the warning for the
 * entire page.
 */
function checkDCE(fn: Function): void {
  try {
    if (Function.prototype.toString.call(fn).indexOf('^_^') > -1) {
      // Thrown asynchronously so it surfaces as a console error without
      // interfering with React's startup (same approach as react-devtools).
      setTimeout(() => {
        throw new Error(
          'React is running in production mode, but dead code elimination has not been applied. ' +
            'Read how to correctly configure React for production: ' +
            'https://react.dev/learn/start-a-new-react-project'
        );
      });
    }
  } catch {
    // toString can throw on exotic functions — never break React startup
  }
}

/**
 * Instrument React's internal DevTools hook
 * Sets up callbacks to track fiber commits
 *
 * @param handlers - Callbacks for React lifecycle events
 * @returns Cleanup function that restores the previous hook handlers.
 *   Calling instrument() again while installed is ignored (a warning is
 *   logged and a no-op cleanup returned).
 * @throws {InstrumentationError} If instrumentation fails
 *
 * @example
 * ```typescript
 * const uninstrument = instrument({
 *   onCommitFiberRoot: (rendererID, root) => {
 *     console.log('React committed!');
 *   }
 * });
 * // ... on teardown
 * uninstrument();
 * ```
 */
export function instrument(handlers: InstrumentHandlers): () => void {
  try {
    if (typeof window === 'undefined') {
      throw new InstrumentationError('Window is undefined, cannot instrument React');
    }

    if (installed) {
      logger.warn('instrument() called while already installed — ignoring duplicate call');
      return () => {};
    }

    logger.info('Setting up React DevTools hook instrumentation');

    // Create the global hook if it doesn't exist
    if (!window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
      logger.debug('Creating __REACT_DEVTOOLS_GLOBAL_HOOK__');

      window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        checkDCE,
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

    installed = true;
    return () => {
      hook.onCommitFiberRoot = originalOnCommitFiberRoot;
      hook.onCommitFiberUnmount = originalOnCommitFiberUnmount;
      installed = false;
      logger.debug('React DevTools hook instrumentation removed');
    };
  } catch (error) {
    logger.error('Instrumentation failed', error);
    throw new InstrumentationError('Failed to instrument React', error as Error);
  }
}
