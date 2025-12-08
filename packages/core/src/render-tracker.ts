/**
 * Render tracking and change detection
 * Tracks component renders, detects what changed, and provides insights
 */

import type { Fiber, ComponentRenderInfo, RenderChange, ExtractedHook } from './types';
import { getComponentName, getComponentDisplayName, isComponent } from './fiber-utils';
import { extractHooks, compareHooks, extractContextValues, type ExtractedContext } from './hook-tracker';
import { compareValues } from './utils/comparison';
import { LRUCache } from './utils/lru-cache';
import { logger } from './utils/logger';
import { FiberFlags, hasFlag } from './constants/fiber';
import { DEFAULT_CACHE_SIZE, MAX_PARENT_CONTEXT_DEPTH } from './constants';

/**
 * Compare two dependency arrays and return the indices that changed
 */
function findChangedDependencies(
  prevDeps: any[] | undefined,
  nextDeps: any[] | undefined
): Array<{ index: number; prevValue: any; nextValue: any }> {
  if (!prevDeps || !nextDeps) return [];

  const changedDeps: Array<{ index: number; prevValue: any; nextValue: any }> = [];
  const maxLen = Math.max(prevDeps.length, nextDeps.length);

  for (let i = 0; i < maxLen; i++) {
    const prevDep = prevDeps[i];
    const nextDep = nextDeps[i];

    if (compareValues(prevDep, nextDep)) {
      changedDeps.push({
        index: i,
        prevValue: prevDep,
        nextValue: nextDep,
      });
    }
  }

  return changedDeps;
}

/**
 * Snapshot of component data at a point in time
 * Used for comparing between renders
 */
interface ComponentSnapshot {
  props: any;
  state: any;
  hooks: ExtractedHook[];
  contexts: ExtractedContext[];
  timestamp: number;
}

/**
 * Generate a stable ID for a component based on its type, position, and key.
 * This ID remains consistent across renders, unlike fiber object references.
 *
 * @param fiber - Fiber node
 * @returns Stable component identifier string
 *
 * @example
 * ```typescript
 * getStableComponentId(fiber); // "Dashboard>UserProfile>Avatar_i0"
 * ```
 */
function getStableComponentId(fiber: Fiber): string {
  try {
    // Start with component type name
    const typeName = getComponentName(fiber);

    // Add fiber's key if available (helps distinguish list items)
    const key = fiber.key ? `_k${fiber.key}` : '';

    // Add fiber index (position among siblings)
    const index = `_i${fiber.index}`;

    // Build path through tree for uniqueness
    const pathParts: string[] = [];
    let current = fiber.return;
    let depth = 0;

    // Walk up the tree to build a path (limit depth to avoid very long IDs)
    while (current && depth < MAX_PARENT_CONTEXT_DEPTH) {
      try {
        if (isComponent(current)) {
          pathParts.unshift(getComponentName(current));
          depth++;
        }
      } catch (error) {
        // Skip this level if it fails
        logger.debug('Failed to get component name in path', error);
      }
      current = current.return;
    }

    const path = pathParts.length > 0 ? pathParts.join('>') + '>' : '';

    return `${path}${typeName}${key}${index}`;
  } catch (error) {
    logger.error('Failed to generate stable component ID', error);
    return `Unknown_${Date.now()}`;
  }
}

/**
 * Tracks component renders and detects changes
 * Uses LRU cache to prevent memory leaks
 */
export class RenderTracker {
  // Store snapshots keyed by stable component IDs (with size limit)
  private previousSnapshots: LRUCache<string, ComponentSnapshot>;
  private renderCounts: LRUCache<string, number>;
  private listeners: ((info: ComponentRenderInfo) => void)[] = [];

  constructor(maxCacheSize: number = DEFAULT_CACHE_SIZE) {
    this.previousSnapshots = new LRUCache<string, ComponentSnapshot>(maxCacheSize);
    this.renderCounts = new LRUCache<string, number>(maxCacheSize);
    logger.info(`RenderTracker initialized with cache size ${maxCacheSize}`);
  }

  /**
   * Register a callback to be notified of renders
   *
   * @param callback - Function to call on each render
   * @returns Unsubscribe function
   *
   * @example
   * ```typescript
   * const unsubscribe = tracker.onRender((info) => {
   *   console.log(`${info.componentName} rendered`);
   * });
   * // Later...
   * unsubscribe();
   * ```
   */
  public onRender(callback: (info: ComponentRenderInfo) => void): () => void {
    this.listeners.push(callback);
    return () => {
      const index = this.listeners.indexOf(callback);
      if (index > -1) this.listeners.splice(index, 1);
    };
  }

  /**
   * Track a render of a component
   * Compares with previous render to detect changes
   *
   * @param fiber - Fiber node that rendered
   * @returns Component render info, or null if not a component
   *
   * @example
   * ```typescript
   * const info = tracker.trackRender(fiber);
   * if (info && info.didWork) {
   *   console.log(`${info.componentName} did real work`);
   * }
   * ```
   */
  public trackRender(fiber: Fiber): ComponentRenderInfo | null {
    try {
      if (!isComponent(fiber)) return null;

      const componentName = getComponentDisplayName(fiber);
      const componentId = getStableComponentId(fiber);
      const changes: RenderChange[] = [];

      logger.debug(`trackRender: ${componentName} (ID: ${componentId})`);

      // First, check if fiber.alternate exists - this tells us if this is an update or mount
      const alternate = fiber.alternate;

      if (alternate) {
        // This is an update - compare with alternate fiber
        logger.debug(`${componentName}: Has alternate, comparing with previous render`);
        changes.push(...this.detectChanges(alternate, fiber));
      } else {
        // No alternate - this is a mount
        logger.debug(`${componentName}: No alternate (mounting)`);
        // For mount, check if we have a previous snapshot (shouldn't happen, but defensive)
        const previousSnapshot = this.previousSnapshots.get(componentId);
        if (previousSnapshot) {
          logger.warn(`${componentName}: Found previous snapshot during mount (unusual)`);
          changes.push(...this.detectChangesFromSnapshot(previousSnapshot, fiber));
        } else {
          // First render - no changes to detect
          logger.debug(`${componentName}: First render, no changes to detect`);
        }
      }

      // Update render count
      const currentCount = this.renderCounts.get(componentId) || 0;
      this.renderCounts.set(componentId, currentCount + 1);

      // Extract and store current snapshot for future comparisons
      const currentSnapshot: ComponentSnapshot = {
        props: fiber.memoizedProps,
        state: fiber.memoizedState,
        hooks: extractHooks(fiber),
        contexts: extractContextValues(fiber),
        timestamp: Date.now(),
      };
      this.previousSnapshots.set(componentId, currentSnapshot);

      // Determine if component actually did work using React's PerformedWork flag
      // This is the authoritative indicator that React's reconciler actually executed the render function
      const performedWork = hasFlag(fiber.flags || 0, FiberFlags.PerformedWork);

      // Also check legacy effectTag for React 16-17 compatibility
      const legacyPerformedWork = fiber.effectTag
        ? (fiber.effectTag & FiberFlags.PerformedWork) !== 0
        : false;

      // For mounting components (no alternate), they always perform work
      const isMount = !alternate;

      // Component did work if: mounting OR has PerformedWork flag
      const didWork = isMount || performedWork || legacyPerformedWork;

      logger.debug(`${componentName}: didWork=${didWork} (mount=${isMount}, performed=${performedWork}, legacy=${legacyPerformedWork}), changeCount=${changes.length}`);

      // Determine render reason based on didWork and changes
      const hasRealChanges = changes.length > 0 && !changes.every((c) => c.type === 'parent');
      let reRenderReason: 'self' | 'parent' | 'bailout';
      if (!didWork) {
        reRenderReason = 'bailout';
      } else if (hasRealChanges) {
        reRenderReason = 'self';
      } else {
        reRenderReason = 'parent';
      }

      // Calculate if component could benefit from React.memo()
      // A component is a memo candidate if:
      // 1. It rendered due to parent (reRenderReason === 'parent'), OR
      // 2. All prop changes are unstable references (no actual value changes)
      const propChanges = changes.filter((c) => c.type === 'props');
      const hasOnlyUnstableProps = propChanges.length > 0 && propChanges.every((c) => c.isUnstableReference);
      const isMemoCandidate = didWork && (reRenderReason === 'parent' || hasOnlyUnstableProps);

      logger.debug(`${componentName}: isMemoCandidate=${isMemoCandidate} (propChanges=${propChanges.length}, allUnstable=${hasOnlyUnstableProps})`);

      const info: ComponentRenderInfo = {
        fiber,
        componentName: getComponentDisplayName(fiber),
        changes,
        renderCount: currentCount + 1,
        timestamp: Date.now(),
        didWork,
        reRenderReason,
        isMemoCandidate,
      };

      // Notify listeners
      this.notifyListeners(info);

      return info;
    } catch (error) {
      logger.error('trackRender failed', error);
      return null;
    }
  }

  /**
   * Notify all listeners about a render
   */
  private notifyListeners(info: ComponentRenderInfo): void {
    this.listeners.forEach((listener) => {
      try {
        listener(info);
      } catch (error) {
        logger.error('Listener error', error);
      }
    });
  }

  /**
   * Detect changes between two fiber nodes
   * Compares props, state, and hooks
   *
   * @param prev - Previous fiber
   * @param next - Next fiber
   * @returns Array of detected changes. Always returns at least one change
   *   (type: 'parent' if no specific changes detected).
   *
   * @remarks
   * This method catches and logs errors for each detection category
   * (props, hooks, context) independently. Failure in one category
   * does not prevent detection in others. This ensures partial results
   * are still useful for debugging.
   *
   * @internal
   */
  private detectChanges(prev: Fiber, next: Fiber): RenderChange[] {
    const changes: RenderChange[] = [];
    const componentName = getComponentName(next);

    logger.debug(`Detecting changes for ${componentName}`);

    // Check props changes with more robust comparison
    try {
      if (prev.memoizedProps !== next.memoizedProps) {
        logger.debug(`${componentName}: Props reference changed`);

        // Get props that changed by value (deep comparison)
        const changedProps = this.getChangedProps(prev.memoizedProps, next.memoizedProps);
        logger.debug(`${componentName}: ${changedProps.length} props changed`, changedProps);

        // Get props that changed only by reference (unstable references)
        const unstableProps = this.getUnstableReferenceProps(prev.memoizedProps, next.memoizedProps);
        logger.debug(`${componentName}: ${unstableProps.length} unstable reference props`, unstableProps);

        // Add props that changed by value
        changedProps.forEach((propName) => {
          changes.push({
            type: 'props',
            propName,
            prevValue: prev.memoizedProps?.[propName],
            nextValue: next.memoizedProps?.[propName],
            isUnstableReference: false,
          });
        });

        // Add props that ONLY changed by reference (not value)
        unstableProps
          .filter((p) => !changedProps.includes(p))
          .forEach((propName) => {
            changes.push({
              type: 'props',
              propName,
              prevValue: prev.memoizedProps?.[propName],
              nextValue: next.memoizedProps?.[propName],
              isUnstableReference: true,
            });
          });
      }
    } catch (error) {
      logger.warn(`Props comparison failed for ${componentName}`, error);
    }

    // Check hook changes
    try {
      const prevHooks = extractHooks(prev);
      const nextHooks = extractHooks(next);

      logger.debug(`${componentName}: Comparing ${prevHooks.length} prev hooks with ${nextHooks.length} next hooks`);

      const changedHooks = compareHooks(prevHooks, nextHooks);

      logger.debug(`${componentName}: ${changedHooks.length} hooks changed`);

      changedHooks.forEach((hook) => {
        const prevHook = prevHooks[hook.index];
        const change: RenderChange = {
          type: 'hook',
          hookName: hook.name,
          hookType: hook.type,
          hookIndex: hook.index,
          prevValue: prevHook?.value,
          nextValue: hook.value,
          fileName: hook.fileName,
          lineNumber: hook.lineNumber,
        };

        // Track which specific dependencies changed for hooks with dependencies
        if (prevHook?.dependencies && hook.dependencies) {
          change.prevDependencies = prevHook.dependencies;
          change.nextDependencies = hook.dependencies;

          const changedDeps = findChangedDependencies(prevHook.dependencies, hook.dependencies);
          if (changedDeps.length > 0) {
            change.changedDependencies = changedDeps;
            logger.debug(`${componentName}: Hook ${hook.index} (${hook.type}) has ${changedDeps.length} changed dependencies`);
          }
        }

        changes.push(change);
      });
    } catch (error) {
      logger.warn(`Hook extraction failed for ${componentName}`, error);
    }

    // Check context changes
    try {
      const prevContexts = extractContextValues(prev);
      const nextContexts = extractContextValues(next);

      logger.debug(`${componentName}: Comparing ${prevContexts.length} prev contexts with ${nextContexts.length} next contexts`);

      nextContexts.forEach((ctx) => {
        const prevCtx = prevContexts.find((p) => p.name === ctx.name);
        if (!prevCtx || compareValues(prevCtx.value, ctx.value)) {
          logger.debug(`${componentName}: Context "${ctx.name}" changed (isUserContext: ${ctx.isUserContext})`);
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
      });
    } catch (error) {
      logger.warn(`Context extraction failed for ${componentName}`, error);
    }

    // Check state changes (for class components)
    try {
      if (prev.memoizedState !== next.memoizedState) {
        // For function components, state changes are tracked via hooks
        // Only add state change if this is likely a class component
        const isFunctionComponent = typeof next.type === 'function' && !next.type.prototype?.isReactComponent;

        if (!isFunctionComponent) {
          logger.debug(`${componentName}: State changed (class component)`);
          changes.push({
            type: 'state',
            prevValue: prev.memoizedState,
            nextValue: next.memoizedState,
          });
        }
      }
    } catch (error) {
      logger.warn(`State comparison failed for ${componentName}`, error);
    }

    // If no specific changes detected but component rendered, mark as parent update
    if (changes.length === 0) {
      logger.debug(`${componentName}: No changes detected, marking as parent update`);
      changes.push({ type: 'parent' });
    }

    logger.debug(`${componentName}: Total changes detected: ${changes.length}`);
    return changes;
  }

  /**
   * Detect changes from a stored snapshot
   * Used when alternate fiber isn't available
   *
   * @param snapshot - Previous snapshot
   * @param nextFiber - Current fiber
   * @returns Array of detected changes
   */
  private detectChangesFromSnapshot(snapshot: ComponentSnapshot, nextFiber: Fiber): RenderChange[] {
    const changes: RenderChange[] = [];
    const componentName = getComponentName(nextFiber);

    logger.debug(`Detecting changes from snapshot for ${componentName}`);

    // Compare props
    if (snapshot.props !== nextFiber.memoizedProps) {
      const changedProps = this.getChangedPropsFromValues(snapshot.props, nextFiber.memoizedProps);
      changedProps.forEach((propName) => {
        changes.push({
          type: 'props',
          propName,
          prevValue: snapshot.props?.[propName],
          nextValue: nextFiber.memoizedProps?.[propName],
        });
      });
    }

    // Compare hooks
    try {
      const nextHooks = extractHooks(nextFiber);
      const changedHooks = compareHooks(snapshot.hooks, nextHooks);

      changedHooks.forEach((hook) => {
        const prevHook = snapshot.hooks[hook.index];
        const change: RenderChange = {
          type: 'hook',
          hookName: hook.name,
          hookType: hook.type,
          hookIndex: hook.index,
          prevValue: prevHook?.value,
          nextValue: hook.value,
          fileName: hook.fileName,
          lineNumber: hook.lineNumber,
        };

        // Track which specific dependencies changed for hooks with dependencies
        if (prevHook?.dependencies && hook.dependencies) {
          change.prevDependencies = prevHook.dependencies;
          change.nextDependencies = hook.dependencies;

          const changedDeps = findChangedDependencies(prevHook.dependencies, hook.dependencies);
          if (changedDeps.length > 0) {
            change.changedDependencies = changedDeps;
          }
        }

        changes.push(change);
      });
    } catch (error) {
      logger.warn(`Hook extraction from snapshot failed for ${componentName}`, error);
    }

    // Compare contexts
    try {
      const nextContexts = extractContextValues(nextFiber);
      const prevContexts = snapshot.contexts || [];

      nextContexts.forEach((ctx) => {
        const prevCtx = prevContexts.find((p) => p.name === ctx.name);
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
      });
    } catch (error) {
      logger.warn(`Context extraction from snapshot failed for ${componentName}`, error);
    }

    // Compare state
    if (snapshot.state !== nextFiber.memoizedState) {
      changes.push({
        type: 'state',
        prevValue: snapshot.state,
        nextValue: nextFiber.memoizedState,
      });
    }

    if (changes.length === 0) {
      logger.debug(`${componentName}: No changes from snapshot, marking as parent update`);
      changes.push({ type: 'parent' });
    }

    return changes;
  }

  /**
   * Get list of props that changed between two prop objects
   *
   * @param prevProps - Previous props
   * @param nextProps - Next props
   * @returns Array of prop names that changed
   */
  private getChangedProps(prevProps: any, nextProps: any): string[] {
    const changed: string[] = [];
    const allKeys = new Set([...Object.keys(prevProps || {}), ...Object.keys(nextProps || {})]);

    allKeys.forEach((key) => {
      if (key === 'children') return; // Skip children

      const prevValue = prevProps?.[key];
      const nextValue = nextProps?.[key];

      // Use deep comparison
      if (compareValues(prevValue, nextValue)) {
        logger.debug(`Prop '${key}' changed`, { prev: prevValue, next: nextValue });
        changed.push(key);
      }
    });

    return changed;
  }

  /**
   * Get changed props from raw values (not fibers)
   * Helper for snapshot comparison
   */
  private getChangedPropsFromValues(prevProps: any, nextProps: any): string[] {
    const changed: string[] = [];
    const allKeys = new Set([...Object.keys(prevProps || {}), ...Object.keys(nextProps || {})]);

    allKeys.forEach((key) => {
      if (key === 'children') return;

      const prevValue = prevProps?.[key];
      const nextValue = nextProps?.[key];

      if (compareValues(prevValue, nextValue)) {
        changed.push(key);
      }
    });

    return changed;
  }

  /**
   * Get props that changed by reference but not by value
   * These indicate unstable references (new object/array/function each render with same content)
   *
   * @param prevProps - Previous props object
   * @param nextProps - Next props object
   * @returns Array of prop names with unstable references
   */
  private getUnstableReferenceProps(prevProps: any, nextProps: any): string[] {
    const unstable: string[] = [];
    const allKeys = new Set([...Object.keys(prevProps || {}), ...Object.keys(nextProps || {})]);

    allKeys.forEach((key) => {
      if (key === 'children') return;

      const prevValue = prevProps?.[key];
      const nextValue = nextProps?.[key];

      // Reference changed but values are deeply equal = unstable reference
      // compareValues returns true if values are DIFFERENT, false if same
      if (prevValue !== nextValue && !compareValues(prevValue, nextValue)) {
        unstable.push(key);
      }
    });

    return unstable;
  }

  /**
   * Get render count for a component
   *
   * @param fiber - Fiber node
   * @returns Number of times component has rendered
   */
  public getRenderCount(fiber: Fiber): number {
    const componentId = getStableComponentId(fiber);
    return this.renderCounts.get(componentId) || 0;
  }

  /**
   * Clear all tracking data
   * Useful for resetting between test runs or clearing memory
   */
  public clear(): void {
    this.previousSnapshots.clear();
    this.renderCounts.clear();
    logger.info('RenderTracker cleared');
  }

  /**
   * Get cache statistics
   * Useful for debugging and monitoring
   */
  public getStats(): { snapshotCacheSize: number; renderCountCacheSize: number; listenerCount: number } {
    return {
      snapshotCacheSize: this.previousSnapshots.size,
      renderCountCacheSize: this.renderCounts.size,
      listenerCount: this.listeners.length,
    };
  }
}
