import type { ReactDevToolsGlobalHook, FiberRoot, Fiber } from './types';

interface InstrumentHandlers {
  onCommitFiberRoot?: (rendererID: number, root: FiberRoot) => void;
  onCommitFiberUnmount?: (rendererID: number, fiber: Fiber) => void;
}

export function instrument(handlers: InstrumentHandlers): void {
  if (typeof window === 'undefined') {
    console.warn('[React Render Insights] Window is undefined, cannot instrument');
    return;
  }

  // Create the global hook if it doesn't exist
  if (!window.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      checkDCE: () => {},
      supportsFiber: true,
      renderers: new Map(),
      onScheduleFiberRoot: null,
      onCommitFiberRoot: null,
      onCommitFiberUnmount: null,
      inject: (renderer: any) => {
        const id = Math.random();
        window.__REACT_DEVTOOLS_GLOBAL_HOOK__!.renderers.set(id, renderer);
        return id;
      }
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
      console.error('[React Render Insights] Error in onCommitFiberRoot:', error);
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
      console.error('[React Render Insights] Error in onCommitFiberUnmount:', error);
    }
  };

  console.log('[React Render Insights] Instrumentation complete ✅');
}
