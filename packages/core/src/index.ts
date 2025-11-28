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
import { traverseFiberTree, getDOMNode } from './fiber-utils';
import { registerHookName } from './hook-tracker';
import { logger } from './utils/logger';
import { isValidConfig } from './utils/type-guards';
import { ConfigurationError } from './errors';
import type { ReactDebugOptions, FiberRoot, Fiber, ComponentRenderInfo } from './types';
import './ui/styles.css';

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

  return {
    enabled: opts.enabled ?? true,
    showToolbar: opts.showToolbar ?? true,
    highlightRenders: opts.highlightRenders ?? true,
    logToConsole: opts.logToConsole ?? false,
    logLevel: opts.logLevel ?? 'warn',
    maxCacheSize: opts.maxCacheSize ?? 1000,
  };
}

/**
 * Main React Render Insights class
 * Manages instrumentation, tracking, and UI
 */
class ReactRenderInsights {
  private options: ReactDebugOptions;
  private renderTracker?: RenderTracker;
  private toolbar?: DebugToolbar;
  private overlay?: ComponentOverlay;
  private inspector?: HookInspector;
  private picker?: DOMPicker;
  private highlightEnabled = true;
  private isTrackingPaused = false;
  private renderCount = 0;
  private currentRenderCycle: ComponentRenderInfo[] = [];
  private renderCycleCount = 0;
  private pendingUIUpdate: number | null = null;
  private currentFiberRoot?: FiberRoot;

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
        console.warn('[React Render Insights] Automatically disabled in production environment');
        return;
      }

      if (!this.options.enabled) {
        logger.info('React Render Insights disabled via options');
        return;
      }

      // Initialize render tracker with cache size
      this.renderTracker = new RenderTracker(this.options.maxCacheSize ?? 1000);

      logger.info('React Render Insights initializing...', {
        version: '0.1.0',
        options: this.options,
      });

      this.initialize();
    } catch (error) {
      if (error instanceof ConfigurationError) {
        console.error('[React Render Insights] Configuration error:', error.message);
        throw error;
      }
      console.error('[React Render Insights] Initialization failed:', error);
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

      // Set up React Fiber instrumentation
      instrument({
        onCommitFiberRoot: (rendererID, root) => {
          this.handleCommit(root);
        },
      });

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

        // Initialize toolbar with current render count
        this.toolbar.updateRenderCount(this.renderCount);
      }

      // Listen to render events for highlights and logging only
      this.renderTracker?.onRender((info) => {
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

      logger.info('React Render Insights ready!');
    } catch (error) {
      logger.error('Initialization failed', error);
      throw error;
    }
  }

  /**
   * Set up the global runtime for Babel plugin integration
   */
  private setupBabelRuntime(): void {
    if (typeof window === 'undefined') {
      logger.warn('Window is undefined, skipping Babel runtime setup');
      return;
    }

    // This will be called by our babel plugin to register hook names
    if (!window.__REACT_RENDER_INSIGHTS__) {
      window.__REACT_RENDER_INSIGHTS__ = {
        hookRegistry: new Map(),
        componentHookNames: new Map(),
        componentPropSources: new Map(),
        componentSources: new Map(),
        trackHook: (hookResult: any) => {
          // Legacy method - not used by new Babel plugin
          return hookResult;
        },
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

          // Store hook data by registry key + hook index
          // hookName can be null for hooks without variable assignments (like useEffect())
          // but we still want to store fileName and lineNumber for navigation
          if (!window.__REACT_RENDER_INSIGHTS__!.componentHookNames.has(registryKey)) {
            window.__REACT_RENDER_INSIGHTS__!.componentHookNames.set(registryKey, new Map());
          }
          window.__REACT_RENDER_INSIGHTS__!.componentHookNames.get(registryKey)!.set(hookIndex, {
            name: hookName,
            fileName,
            lineNumber,
          });

          logger.debug(
            `Registered hook "${hookName || `(${hookType})`}" (${hookType}) at index ${hookIndex} in ${componentName}`,
            fileName ? `at ${fileName}:${lineNumber}` : ''
          );
        },
        registerProp: (componentName: string, propName: string, fileName: string, lineNumber: number) => {
          // Store prop source by component name + prop name
          if (!window.__REACT_RENDER_INSIGHTS__!.componentPropSources.has(componentName)) {
            window.__REACT_RENDER_INSIGHTS__!.componentPropSources.set(componentName, new Map());
          }
          window.__REACT_RENDER_INSIGHTS__!.componentPropSources.get(componentName)!.set(propName, {
            fileName,
            lineNumber,
          });

          logger.debug(`Registered prop "${propName}" for ${componentName} at ${fileName}:${lineNumber}`);
        },
        registerComponent: (componentName: string, fileName: string, lineNumber: number) => {
          // Store component definition source location
          window.__REACT_RENDER_INSIGHTS__!.componentSources.set(componentName, {
            fileName,
            lineNumber,
          });

          logger.debug(`Registered component "${componentName}" at ${fileName}:${lineNumber}`);
        },
      };
    }
  }

  /**
   * Handle a React commit phase
   * Processes all fiber nodes and tracks renders
   */
  private handleCommit(root: FiberRoot): void {
    try {
      // Skip processing if tracking is paused
      if (this.isTrackingPaused) {
        logger.debug('Tracking paused, skipping render cycle');
        return;
      }

      const current = root.current;

      // Store the current fiber root for the picker to use
      this.currentFiberRoot = root;
      this.picker?.setRoot(root);

      // Start new render cycle
      this.currentRenderCycle = [];
      this.renderCycleCount++;
      this.renderCount++;

      // Update toolbar render count
      this.toolbar?.incrementRenderCount();

      // Use a Set to track seen DOM nodes to avoid StrictMode duplicates
      const seenDOMNodes = new Set<HTMLElement>();

      traverseFiberTree(current, (fiber) => {
        try {
          const componentInfo = this.renderTracker?.trackRender(fiber);
          // Only include components that actually did work (rendered)
          if (componentInfo && componentInfo.didWork) {
            // Check if this component has a unique DOM node to avoid StrictMode duplicates
            const domNode = getDOMNode(fiber);
            if (domNode && !seenDOMNodes.has(domNode)) {
              seenDOMNodes.add(domNode);
              this.currentRenderCycle.push(componentInfo);
            } else if (!domNode) {
              // No DOM node - include anyway (might be a wrapper component)
              this.currentRenderCycle.push(componentInfo);
            }
          }
        } catch (error) {
          logger.error('Error tracking render', error);
        }
        return true;
      });

      // After traversing, batch UI updates using requestAnimationFrame
      // This prevents UI slowdown when many components render rapidly
      if (this.pendingUIUpdate !== null) {
        cancelAnimationFrame(this.pendingUIUpdate);
      }

      this.pendingUIUpdate = requestAnimationFrame(() => {
        if (this.currentRenderCycle.length > 0) {
          this.inspector?.updateRenderCycle(this.currentRenderCycle, this.renderCycleCount);
          logger.debug(`Render cycle #${this.renderCycleCount}: ${this.currentRenderCycle.length} components rendered`);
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
      this.renderCount = 0;
      this.renderCycleCount = 0;
      this.currentRenderCycle = [];
      this.renderTracker?.clear();
      this.overlay?.clear();

      // Clear inspector display and history
      this.inspector?.updateRenderCycle([], 0);

      // Reset toolbar render count (do this last to ensure it shows 0)
      this.toolbar?.updateRenderCount(0);

      // Clear hook registry data
      if (typeof window !== 'undefined' && window.__REACT_RENDER_INSIGHTS__) {
        window.__REACT_RENDER_INSIGHTS__.componentHookNames.clear();
        window.__REACT_RENDER_INSIGHTS__.hookRegistry.clear();
        window.__REACT_RENDER_INSIGHTS__.componentSources.clear();
      }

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
      renderCount: this.renderCount,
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
export function init(options?: ReactDebugOptions): ReactRenderInsights {
  try {
    return new ReactRenderInsights(options);
  } catch (error) {
    console.error('[React Render Insights] Failed to initialize:', error);
    throw error;
  }
}

// Export types
export type { ReactDebugOptions, ComponentRenderInfo, ExtractedHook, RenderChange } from './types';
export { logger } from './utils/logger';
