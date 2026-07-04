/**
 * React Render Insights
 * Main entry point for the library
 */

import { instrument } from './instrument';
import { RenderTracker } from './render-tracker';
import { DebugToolbar } from './ui/toolbar';
import { ComponentOverlay } from './ui/overlay';
import { HookInspector } from './ui/inspector';
import { DOMPicker } from './ui/picker';
import { collectFibers, getDirectDOMNode } from './fiber-utils';
import { logger } from './utils/logger';
import { isValidConfig } from './utils/type-guards';
import { yieldToMain } from './utils/scheduler';
import { ConfigurationError } from './errors';
import { INSIGHTS_SYMBOL, getPrivateStorage, clearPrivateStorage } from './private-storage';
import type { ReactDebugOptions, FiberRoot, Fiber, ComponentRenderInfo, ReactRenderInsightsAPI } from './types';
import { DEFAULT_CACHE_SIZE, FIBER_PROCESSING_CHUNK_SIZE } from './constants';
import { injectStyles, removeStyles } from './ui/inject-styles';
import inlineStyles from './styles.css?inline';

/**
 * Validate and normalize configuration options
 *
 * @param options - User-provided options
 * @returns Validated and normalized options
 * @throws {ConfigurationError} If configuration is invalid
 */
function validateOptions(options: unknown): ReactDebugOptions {
  if (!isValidConfig(options)) {
    throw new ConfigurationError('Options must be an object', options);
  }

  const opts = options as Partial<ReactDebugOptions>;

  // Validate individual options
  if (opts.enabled !== undefined && typeof opts.enabled !== 'boolean') {
    throw new ConfigurationError('enabled must be a boolean', options);
  }

  if (opts.showToolbar !== undefined && typeof opts.showToolbar !== 'boolean') {
    throw new ConfigurationError('showToolbar must be a boolean', options);
  }

  if (opts.highlightRenders !== undefined && typeof opts.highlightRenders !== 'boolean') {
    throw new ConfigurationError('highlightRenders must be a boolean', options);
  }

  if (opts.logToConsole !== undefined && typeof opts.logToConsole !== 'boolean') {
    throw new ConfigurationError('logToConsole must be a boolean', options);
  }

  if (opts.logLevel !== undefined) {
    const validLevels = ['error', 'warn', 'info', 'debug', 'silent'];
    if (!validLevels.includes(opts.logLevel)) {
      throw new ConfigurationError(`logLevel must be one of: ${validLevels.join(', ')}`, options);
    }
  }

  if (opts.maxCacheSize !== undefined) {
    if (typeof opts.maxCacheSize !== 'number' || opts.maxCacheSize <= 0) {
      throw new ConfigurationError('maxCacheSize must be a positive number', options);
    }
  }

  if (opts.onRender !== undefined && typeof opts.onRender !== 'function') {
    throw new ConfigurationError('onRender must be a function', options);
  }

  return {
    enabled: opts.enabled ?? true,
    showToolbar: opts.showToolbar ?? true,
    highlightRenders: opts.highlightRenders ?? true,
    logToConsole: opts.logToConsole ?? false,
    logLevel: opts.logLevel ?? 'warn',
    maxCacheSize: opts.maxCacheSize ?? DEFAULT_CACHE_SIZE,
    styles: opts.styles ?? 'auto',
    onRender: opts.onRender,
  };
}

/**
 * Public interface for a ReactRenderInsights instance.
 *
 * @example
 * ```typescript
 * import { init, type ReactRenderInsightsInstance } from '@react-render-insights/core';
 *
 * const insights: ReactRenderInsightsInstance = init();
 * // ... later, e.g. on HMR teardown
 * insights.destroy();
 * ```
 */
export interface ReactRenderInsightsInstance {
  /** Current tracking statistics */
  getStats(): {
    renderCount: number;
    cycleCount: number;
    trackerStats: ReturnType<RenderTracker['getStats']> | null;
  };
  /** Tear down UI, listeners, and instrumentation */
  destroy(): void;
}

/**
 * Main React Render Insights class
 * Manages instrumentation, tracking, and UI
 */
class ReactRenderInsights implements ReactRenderInsightsInstance {
  private options: ReactDebugOptions;
  private renderTracker?: RenderTracker;
  private toolbar?: DebugToolbar;
  private overlay?: ComponentOverlay;
  private inspector?: HookInspector;
  private picker?: DOMPicker;
  private highlightEnabled = true;
  private isTrackingPaused = false;
  private currentRenderCycle: ComponentRenderInfo[] = [];
  private bailedOutComponents: ComponentRenderInfo[] = [];
  private renderCycleCount = 0;
  private pendingUIUpdate: number | null = null;
  private currentFiberRoot?: FiberRoot;
  private commitGeneration = 0;
  private cleanupFunctions: (() => void)[] = [];

  constructor(options: ReactDebugOptions = {}) {
    try {
      // Validate and normalize options
      this.options = validateOptions(options);

      // Configure logger
      logger.setEnabled(this.options.enabled ?? true);
      logger.setLevel(this.options.logLevel ?? 'warn');

      // Check if running in production - automatically disable
      if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') {
        logger.warn('React Render Insights automatically disabled in production');
        // Also log via console.warn since logger may be disabled in production
        console.warn('[React Render Insights] Disabled in production');
        return;
      }

      if (!this.options.enabled) {
        logger.info('React Render Insights disabled via options');
        return;
      }

      // Initialize render tracker with cache size
      this.renderTracker = new RenderTracker(this.options.maxCacheSize ?? DEFAULT_CACHE_SIZE);

      logger.info('React Render Insights initializing...', { options: this.options });

      this.initialize();
    } catch (error) {
      if (error instanceof ConfigurationError) {
        logger.error('Configuration error', error);
        throw error;
      }
      logger.error('Initialization failed', error);
      throw error;
    }
  }

  /**
   * Initialize instrumentation and UI components
   */
  private initialize(): void {
    try {
      // Set up runtime tracking for babel plugin
      this.setupBabelRuntime();

      // Set up React Fiber instrumentation; restore the hook on destroy()
      const uninstrument = instrument({
        onCommitFiberRoot: (rendererID, root) => {
          this.handleCommit(root);
        },
      });
      this.cleanupFunctions.push(uninstrument);

      // Deliver the UI stylesheet unless the consumer opted into external CSS
      if (this.options.styles !== 'external') {
        injectStyles(inlineStyles);
        this.cleanupFunctions.push(removeStyles);
      }

      // Create UI components
      if (this.options.showToolbar) {
        this.overlay = new ComponentOverlay();
        this.inspector = new HookInspector();

        // Create DOM picker
        this.picker = new DOMPicker({
          onPick: (info) => {
            logger.info(`Picked component: ${info.componentName}`);
            this.inspector?.showPickedComponent(info);
          },
          onDeactivate: () => {
            // Sync toolbar state when picker is deactivated (e.g., via ESC)
            this.toolbar?.setPickerEnabled(false);
          },
        });

        this.toolbar = new DebugToolbar({
          onToggleHighlight: (enabled) => {
            this.highlightEnabled = enabled;
            // Immediately clear existing highlights when disabled
            // This provides instant visual feedback even during heavy rendering
            if (!enabled) {
              this.overlay?.clear();
            }
            logger.info(`Highlights ${enabled ? 'enabled' : 'disabled'}`);
          },
          onTogglePicker: (enabled) => {
            if (enabled) {
              this.picker?.activate();
            } else {
              this.picker?.deactivate();
            }
            logger.info(`Picker ${enabled ? 'enabled' : 'disabled'}`);
          },
          onToggleInspector: () => {
            this.inspector?.toggle();
          },
          onClear: () => {
            this.clearAll();
          },
          onTogglePause: (isPaused) => {
            this.isTrackingPaused = isPaused;
            logger.info(`Tracking ${isPaused ? 'paused' : 'resumed'}`);
          },
        });

        this.toolbar.mount();
        this.inspector.setToolbar(this.toolbar);
        this.inspector.setOverlay(this.overlay!);

        // Initialize toolbar render count display
        this.toolbar.updateRenderCount(0);
      }

      // Listen to render events for highlights and logging only
      // Store unsubscribe function for cleanup on destroy
      const unsubscribeRender = this.renderTracker?.onRender((info) => {
        // Visual highlight - only highlight components that actually did work
        if (this.highlightEnabled && this.overlay && this.options.highlightRenders && info.didWork) {
          this.overlay.highlight(info);
        }

        // Console logging
        if (this.options.logToConsole) {
          logger.info('Component rendered', {
            component: info.componentName,
            changes: info.changes.map((c) => c.type),
            renderCount: info.renderCount,
          });
        }
      });
      if (unsubscribeRender) {
        this.cleanupFunctions.push(unsubscribeRender);
      }

      // Consumer-supplied render listener (individual listener errors are
      // isolated by the tracker's notify loop)
      if (this.options.onRender) {
        const unsubscribeUserRender = this.renderTracker?.onRender(this.options.onRender);
        if (unsubscribeUserRender) {
          this.cleanupFunctions.push(unsubscribeUserRender);
        }
      }

      logger.info('React Render Insights ready!');
    } catch (error) {
      logger.error('Initialization failed', error);
      throw error;
    }
  }

  /**
   * Set up the global runtime for Babel plugin integration
   *
   * Security improvements:
   * 1. Uses Symbol.for() key instead of string - harder to discover
   * 2. Only exposes registration functions, not the data Maps
   * 3. API object is frozen to prevent tampering
   */
  private setupBabelRuntime(): void {
    if (typeof window === 'undefined') {
      logger.warn('Window is undefined, skipping Babel runtime setup');
      return;
    }

    // Get reference to private storage
    const storage = getPrivateStorage();

    // Only set up if not already initialized
    // Uses Symbol key for obscurity - not easily discoverable via Object.keys(window)
    // The API lives on globalThis (=== window in browsers) because the
    // babel plugin emits globalThis[Symbol.for(...)] for SSR safety
    if (!(globalThis as any)[INSIGHTS_SYMBOL]) {
      // Expose only registration functions, not the data Maps
      // This prevents external scripts from reading/modifying component metadata
      const api: ReactRenderInsightsAPI = Object.freeze({
        registerHook: (
          hookName: string | null,
          hookType: string,
          hookIndex: number,
          componentName: string,
          fileName?: string,
          lineNumber?: number
        ) => {
          // Use composite key (fileName:componentName) to avoid collisions between
          // components with the same name in different files
          const registryKey = fileName ? `${fileName}:${componentName}` : componentName;

          // Store hook data in private storage (not accessible from window)
          if (!storage.componentHookNames.has(registryKey)) {
            storage.componentHookNames.set(registryKey, new Map());
          }
          storage.componentHookNames.get(registryKey)!.set(hookIndex, {
            name: hookName,
            fileName,
            lineNumber,
          });

          // Update reverse lookup index for O(1) lookup by component name
          if (!storage.componentNameIndex.has(componentName)) {
            storage.componentNameIndex.set(componentName, new Set());
          }
          storage.componentNameIndex.get(componentName)!.add(registryKey);

          logger.debug(
            `Registered hook "${hookName || `(${hookType})`}" (${hookType}) at index ${hookIndex} in ${componentName}`,
            fileName ? `at ${fileName}:${lineNumber}` : ''
          );
        },
        registerProp: (componentName: string, propName: string, fileName: string, lineNumber: number) => {
          // Store prop source in private storage
          if (!storage.componentPropSources.has(componentName)) {
            storage.componentPropSources.set(componentName, new Map());
          }
          storage.componentPropSources.get(componentName)!.set(propName, {
            fileName,
            lineNumber,
          });

          logger.debug(`Registered prop "${propName}" for ${componentName} at ${fileName}:${lineNumber}`);
        },
        registerComponent: (componentName: string, fileName: string, lineNumber: number) => {
          // Store component definition source in private storage
          storage.componentSources.set(componentName, {
            fileName,
            lineNumber,
          });

          logger.debug(`Registered component "${componentName}" at ${fileName}:${lineNumber}`);
        },
        registerContext: (contextObj: object, name: string, fileName: string, lineNumber: number) => {
          // Store context in registry with its actual object reference as key
          // This allows O(1) lookup when walking fiber.dependencies at runtime
          storage.contextRegistry.set(contextObj, {
            name,
            fileName,
            lineNumber,
          });

          logger.debug(`Registered context "${name}" at ${fileName}:${lineNumber}`);
        },
      });
      (globalThis as any)[INSIGHTS_SYMBOL] = api;
    }
  }

  /**
   * Handle a React commit phase
   * Starts async processing that yields to the main thread periodically
   * to keep the UI responsive during heavy rendering
   */
  private handleCommit(root: FiberRoot): void {
    // Skip processing if tracking is paused - this check is synchronous and immediate
    if (this.isTrackingPaused) {
      logger.debug('Tracking paused, skipping render cycle');
      return;
    }

    // Increment generation - any in-flight processing with old generation should abort
    const generation = ++this.commitGeneration;

    // Start async processing (does not block the main thread)
    this.processCommitAsync(root, generation);
  }

  /**
   * Process a commit asynchronously with chunked fiber traversal
   * Yields to the main thread between chunks to allow UI events to be processed
   *
   * @remarks
   * Uses local arrays during processing to avoid race conditions.
   * Only assigns to class properties atomically when processing is complete.
   * If a newer commit arrives mid-processing, we abort cleanly without
   * corrupting the class state with partial data.
   */
  private async processCommitAsync(root: FiberRoot, generation: number): Promise<void> {
    const CHUNK_SIZE = FIBER_PROCESSING_CHUNK_SIZE;

    try {
      const current = root.current;

      // Store the current fiber root for the picker to use
      this.currentFiberRoot = root;
      this.picker?.setRoot(root);

      // Use LOCAL arrays during processing to avoid race conditions
      // Only assign to class properties atomically when complete
      const localRenderCycle: ComponentRenderInfo[] = [];
      const localBailedOut: ComponentRenderInfo[] = [];

      // Use a Set to track seen DOM nodes to avoid StrictMode duplicates
      const seenDOMNodes = new Set<HTMLElement>();
      const seenBailedOutDOMNodes = new Set<HTMLElement>();

      // Collect all fibers first (iterative, non-blocking)
      const fibers = collectFibers(current);

      // Process fibers in chunks, yielding between chunks
      for (let i = 0; i < fibers.length; i += CHUNK_SIZE) {
        // Check if a newer commit arrived - abort this stale processing
        // Note: We do NOT abort on pause - we complete the current cycle for data consistency
        if (this.commitGeneration !== generation) {
          logger.debug('Processing aborted: new commit arrived');
          return; // Clean abort - no partial state written to class properties
        }

        // Process this chunk synchronously
        const chunkEnd = Math.min(i + CHUNK_SIZE, fibers.length);
        for (let j = i; j < chunkEnd; j++) {
          const fiber = fibers[j];
          try {
            const componentInfo = this.renderTracker?.trackRender(fiber);
            if (componentInfo) {
              if (componentInfo.didWork) {
                // Component actually rendered
                // Use getDirectDOMNode for deduplication - only checks the fiber's own stateNode
                // This prevents different components from being filtered out as "duplicates"
                // just because they have the same child DOM element
                const domNode = getDirectDOMNode(fiber);
                if (domNode && !seenDOMNodes.has(domNode)) {
                  seenDOMNodes.add(domNode);
                  localRenderCycle.push(componentInfo);
                } else if (!domNode) {
                  // No DOM node - include anyway (most components don't have direct DOM nodes)
                  localRenderCycle.push(componentInfo);
                }
              } else {
                // Component bailed out - track separately
                const domNode = getDirectDOMNode(fiber);
                if (domNode && !seenBailedOutDOMNodes.has(domNode)) {
                  seenBailedOutDOMNodes.add(domNode);
                  localBailedOut.push({ ...componentInfo, isBailedOut: true });
                } else if (!domNode) {
                  localBailedOut.push({ ...componentInfo, isBailedOut: true });
                }
              }
            }
          } catch (error) {
            logger.error('Error tracking render', error);
          }
        }

        // Yield to main thread after each chunk (except the last one)
        // This allows pause/highlight toggle clicks to be processed
        if (chunkEnd < fibers.length) {
          await yieldToMain();
        }
      }

      // Final stale check before committing to class state
      if (this.commitGeneration !== generation) {
        return;
      }

      // ATOMIC assignment - only when processing is complete
      // This prevents partial data from being visible to the inspector
      this.currentRenderCycle = localRenderCycle;
      this.bailedOutComponents = localBailedOut;

      // After traversing, batch UI updates using requestAnimationFrame
      // This prevents UI slowdown when many components render rapidly
      if (this.pendingUIUpdate !== null) {
        cancelAnimationFrame(this.pendingUIUpdate);
      }

      this.pendingUIUpdate = requestAnimationFrame(() => {
        if (this.currentRenderCycle.length > 0 || this.bailedOutComponents.length > 0) {
          // Only increment counters when we actually have a cycle to report
          // This keeps the toolbar count and inspector history in sync
          this.renderCycleCount++;
          this.toolbar?.incrementRenderCount();
          this.inspector?.updateRenderCycle(this.currentRenderCycle, this.renderCycleCount, this.bailedOutComponents);
          logger.debug(`Render cycle #${this.renderCycleCount}: ${this.currentRenderCycle.length} components rendered, ${this.bailedOutComponents.length} bailed out`);
        }
        this.pendingUIUpdate = null;
      });
    } catch (error) {
      logger.error('Error handling commit', error);
    }
  }

  /**
   * Clear all tracking data
   */
  private clearAll(): void {
    try {
      // Clear in reverse order to ensure proper cleanup
      this.renderCycleCount = 0;
      this.currentRenderCycle = [];
      this.bailedOutComponents = [];
      this.renderTracker?.clear();
      this.overlay?.clear();

      // Clear inspector display and history
      this.inspector?.updateRenderCycle([], 0);

      // Reset toolbar render count (do this last to ensure it shows 0)
      this.toolbar?.updateRenderCount(0);

      // Clear hook registry data from private storage
      clearPrivateStorage();

      logger.info('Cleared all tracking data');
    } catch (error) {
      logger.error('Error clearing data', error);
    }
  }

  /**
   * Get current statistics
   * Useful for debugging and monitoring
   */
  public getStats(): {
    renderCount: number;
    cycleCount: number;
    trackerStats: ReturnType<RenderTracker['getStats']> | null;
  } {
    return {
      renderCount: this.renderCycleCount,
      cycleCount: this.renderCycleCount,
      trackerStats: this.renderTracker?.getStats() || null,
    };
  }

  /**
   * Destroy the instance and clean up
   */
  public destroy(): void {
    try {
      // Cancel any pending UI updates
      if (this.pendingUIUpdate !== null) {
        cancelAnimationFrame(this.pendingUIUpdate);
        this.pendingUIUpdate = null;
      }

      // Call all cleanup/unsubscribe functions to prevent memory leaks
      this.cleanupFunctions.forEach((cleanup) => {
        try {
          cleanup();
        } catch (error) {
          logger.error('Error during cleanup function', error);
        }
      });
      this.cleanupFunctions = [];

      this.toolbar?.unmount();
      this.overlay?.clear();
      this.inspector?.hide();
      this.picker?.destroy();
      this.renderTracker?.clear();
      logger.info('React Render Insights destroyed');
    } catch (error) {
      logger.error('Error during destroy', error);
    }
  }
}

/**
 * Main initialization function
 * Creates and returns a new ReactRenderInsights instance
 *
 * @param options - Configuration options
 * @returns ReactRenderInsights instance
 *
 * @example
 * ```typescript
 * import { init } from '@react-render-insights/core';
 *
 * const insights = init({
 *   enabled: true,
 *   logLevel: 'warn',
 *   maxCacheSize: 500
 * });
 * ```
 */
export function init(options?: ReactDebugOptions): ReactRenderInsightsInstance {
  try {
    return new ReactRenderInsights(options);
  } catch (error) {
    logger.error('Failed to initialize', error);
    throw error;
  }
}

// Export types
export type { ReactDebugOptions, ComponentRenderInfo, ExtractedHook, RenderChange } from './types';
