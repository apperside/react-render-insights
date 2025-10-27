import { instrument } from './instrument';
import { RenderTracker } from './render-tracker';
import { DebugToolbar } from './ui/toolbar';
import { ComponentOverlay } from './ui/overlay';
import { HookInspector } from './ui/inspector';
import { traverseFiberTree, getDOMNode } from './fiber-utils';
import { registerHookName } from './hook-tracker';
import type { ReactDebugOptions, FiberRoot, Fiber, ComponentRenderInfo } from './types';
import './ui/styles.css';

class ReactRenderInsights {
  private options: ReactDebugOptions;
  private renderTracker?: RenderTracker;
  private toolbar?: DebugToolbar;
  private overlay?: ComponentOverlay;
  private inspector?: HookInspector;
  private highlightEnabled = true;
  private renderCount = 0;
  private currentRenderCycle: ComponentRenderInfo[] = [];
  private renderCycleCount = 0;

  constructor(options: ReactDebugOptions = {}) {
    this.options = {
      enabled: true,
      showToolbar: true,
      highlightRenders: true,
      logToConsole: false,
      ...options
    };

    if (!this.options.enabled) {
      console.log('[React Render Insights] Disabled via options');
      return;
    }

    this.renderTracker = new RenderTracker();
    this.initialize();
  }

  private initialize(): void {
    console.log('[React Render Insights] Initializing...');

    // Set up runtime tracking for babel plugin
    this.setupBabelRuntime();

    // Set up React Fiber instrumentation
    instrument({
      onCommitFiberRoot: (rendererID, root) => {
        this.handleCommit(root);
      }
    });

    // Create UI components
    if (this.options.showToolbar) {
      this.overlay = new ComponentOverlay();
      this.inspector = new HookInspector();

      this.toolbar = new DebugToolbar({
        onToggleHighlight: (enabled) => {
          this.highlightEnabled = enabled;
          console.log(`[React Render Insights] Highlights ${enabled ? 'enabled' : 'disabled'}`);
        },
        onToggleInspector: () => {
          this.inspector?.toggle();
        },
        onClear: () => {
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
          if (window.__REACT_RENDER_INSIGHTS__) {
            window.__REACT_RENDER_INSIGHTS__.componentHookNames.clear();
            window.__REACT_RENDER_INSIGHTS__.hookRegistry.clear();
          }

          console.log('[React Render Insights] Cleared all tracking data');
        }
      });

      this.toolbar.mount();
      this.inspector.setToolbar(this.toolbar);
      this.inspector.setOverlay(this.overlay!);

      // Initialize toolbar with current render count
      this.toolbar.updateRenderCount(this.renderCount);
    }

    // Listen to render events for highlights and logging only
    this.renderTracker?.onRender((info) => {
      // Visual highlight
      if (this.highlightEnabled && this.overlay && this.options.highlightRenders) {
        this.overlay.highlight(info);
      }

      // Console logging
      if (this.options.logToConsole) {
        console.log('[React Render Insights]', info);
      }
    });

    console.log('[React Render Insights] ✅ Ready!');
  }

  private setupBabelRuntime(): void {
    // This will be called by our babel plugin to register hook names
    if (!window.__REACT_RENDER_INSIGHTS__) {
      window.__REACT_RENDER_INSIGHTS__ = {
        hookRegistry: new Map(),
        componentHookNames: new Map(), // Map<componentName, Map<hookIndex, hookName>>
        componentPropSources: new Map(), // Map<componentName, Map<propName, {fileName, lineNumber}>>
        trackHook: (hookResult: any, name: string, type: string, index: number, fiber?: Fiber) => {
          // Legacy method - not used by new Babel plugin
          return hookResult;
        },
        registerHook: (hookName: string, hookType: string, hookIndex: number, componentName: string, fileName?: string, lineNumber?: number) => {
          // Store hook name by component name + hook index
          if (!window.__REACT_RENDER_INSIGHTS__!.componentHookNames.has(componentName)) {
            window.__REACT_RENDER_INSIGHTS__!.componentHookNames.set(componentName, new Map());
          }
          window.__REACT_RENDER_INSIGHTS__!.componentHookNames.get(componentName)!.set(hookIndex, {
            name: hookName,
            fileName,
            lineNumber
          });

          console.log(`[React Render Insights] Registered hook "${hookName}" (${hookType}) at index ${hookIndex} in ${componentName}${fileName ? ` at ${fileName}:${lineNumber}` : ''}`);
        },
        registerProp: (componentName: string, propName: string, fileName: string, lineNumber: number) => {
          // Store prop source by component name + prop name
          if (!window.__REACT_RENDER_INSIGHTS__!.componentPropSources.has(componentName)) {
            window.__REACT_RENDER_INSIGHTS__!.componentPropSources.set(componentName, new Map());
          }
          window.__REACT_RENDER_INSIGHTS__!.componentPropSources.get(componentName)!.set(propName, {
            fileName,
            lineNumber
          });

          console.log(`[React Render Insights] Registered prop "${propName}" for ${componentName} at ${fileName}:${lineNumber}`);
        }
      };
    }
  }

  private handleCommit(root: FiberRoot): void {
    const current = root.current;

    // Start new render cycle
    this.currentRenderCycle = [];
    this.renderCycleCount++;
    this.renderCount++;

    // Update toolbar render count
    this.toolbar?.incrementRenderCount();

    // Use a Set to track seen DOM nodes to avoid StrictMode duplicates
    const seenDOMNodes = new Set<HTMLElement>();

    traverseFiberTree(current, (fiber) => {
      const componentInfo = this.renderTracker?.trackRender(fiber);
      // Only include components that actually did work (rendered)
      if (componentInfo && componentInfo.didWork) {
        // Check if this component has a unique DOM node to avoid StrictMode duplicates
        const domNode = getDOMNode(fiber);
        if (domNode && !seenDOMNodes.has(domNode)) {
          seenDOMNodes.add(domNode);
          this.currentRenderCycle.push(componentInfo);
        }
      }
      return true;
    });

    // After traversing, update inspector with all components
    if (this.currentRenderCycle.length > 0) {
      this.inspector?.updateRenderCycle(this.currentRenderCycle, this.renderCycleCount);
    }
  }

  public destroy(): void {
    this.toolbar?.unmount();
    this.overlay?.clear();
    this.inspector?.hide();
    console.log('[React Render Insights] Destroyed');
  }
}

// Main initialization function
export function init(options?: ReactDebugOptions): ReactRenderInsights {
  return new ReactRenderInsights(options);
}

// Export types
export type { ReactDebugOptions, ComponentRenderInfo, ExtractedHook } from './types';
