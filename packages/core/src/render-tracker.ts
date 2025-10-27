import type { Fiber, ComponentRenderInfo, RenderChange, ExtractedHook } from './types';
import { getComponentName, getComponentDisplayName, shallowEqual, isComponent, didFiberUpdate } from './fiber-utils';
import { extractHooks, compareHooks } from './hook-tracker';

// Snapshot of component data at a point in time
interface ComponentSnapshot {
  props: any;
  state: any;
  hooks: ExtractedHook[];
  timestamp: number;
}

function compareValues(prev: any, next: any): boolean {
  // Handle null/undefined
  if (prev === next) return false;
  if (prev === null || prev === undefined) return next !== null && next !== undefined;
  if (next === null || next === undefined) return true;

  // Handle different types
  if (typeof prev !== typeof next) return true;

  // Handle primitives
  if (typeof prev !== 'object') {
    return prev !== next;
  }

  // Handle arrays
  if (Array.isArray(prev) && Array.isArray(next)) {
    if (prev.length !== next.length) return true;
    return prev.some((item, index) => compareValues(item, next[index]));
  }

  // Handle objects
  if (typeof prev === 'object' && typeof next === 'object') {
    const prevKeys = Object.keys(prev);
    const nextKeys = Object.keys(next);

    if (prevKeys.length !== nextKeys.length) return true;

    return prevKeys.some(key => compareValues(prev[key], next[key]));
  }

  // Handle functions (always consider different unless same reference)
  if (typeof prev === 'function') {
    return prev !== next;
  }

  return prev !== next;
}

/**
 * Generate a stable ID for a component based on its type, position, and key.
 * This ID remains consistent across renders, unlike fiber object references.
 */
function getStableComponentId(fiber: Fiber): string {
  // Start with component type name
  const typeName = getComponentName(fiber);

  // Add fiber's key if available (helps distinguish list items)
  const key = fiber.key ? `_k${fiber.key}` : '';

  // Add fiber index (position among siblings)
  const index = `_i${fiber.index}`;

  // Build path through tree for uniqueness
  let pathParts: string[] = [];
  let current = fiber.return;
  let depth = 0;

  // Walk up the tree to build a path (limit depth to avoid very long IDs)
  while (current && depth < 3) {
    if (isComponent(current)) {
      pathParts.unshift(getComponentName(current));
      depth++;
    }
    current = current.return;
  }

  const path = pathParts.length > 0 ? pathParts.join('>') + '>' : '';

  return `${path}${typeName}${key}${index}`;
}

export class RenderTracker {
  // Store snapshots keyed by stable component IDs
  private previousSnapshots = new Map<string, ComponentSnapshot>();
  private renderCounts = new Map<string, number>();
  private listeners: ((info: ComponentRenderInfo) => void)[] = [];

  public onRender(callback: (info: ComponentRenderInfo) => void): () => void {
    this.listeners.push(callback);
    return () => {
      const index = this.listeners.indexOf(callback);
      if (index > -1) this.listeners.splice(index, 1);
    };
  }

  public trackRender(fiber: Fiber): ComponentRenderInfo | null {
    if (!isComponent(fiber)) return null;

    const componentName = getComponentDisplayName(fiber);
    const componentId = getStableComponentId(fiber);
    const changes: RenderChange[] = [];

    console.log(`[trackRender] ${componentName} (ID: ${componentId})`);

    // First, check if fiber.alternate exists - this tells us if this is an update or mount
    const alternate = fiber.alternate;

    if (alternate) {
      // This is an update - compare with alternate fiber
      console.log(`[trackRender] ${componentName}: Has alternate, comparing current render with previous`);
      changes.push(...this.detectChanges(alternate, fiber));
    } else {
      // No alternate - this is a mount
      console.log(`[trackRender] ${componentName}: No alternate (mounting)`);
      // For mount, check if we have a previous snapshot (shouldn't happen, but defensive)
      const previousSnapshot = this.previousSnapshots.get(componentId);
      if (previousSnapshot) {
        console.log(`[trackRender] ${componentName}: Found previous snapshot during mount (unusual)`);
        changes.push(...this.detectChangesFromSnapshot(previousSnapshot, fiber));
      } else {
        // First render - no changes to detect
        console.log(`[trackRender] ${componentName}: First render, no changes to detect`);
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
      timestamp: Date.now()
    };
    this.previousSnapshots.set(componentId, currentSnapshot);

    // Determine if component actually did work
    // A component "did work" if it has actual changes (not just parent re-render)
    const hasRealChanges = changes.length > 0 && !changes.every(c => c.type === 'parent');

    console.log(`[trackRender] ${componentName}: hasRealChanges=${hasRealChanges}, changes:`, changes);

    const info: ComponentRenderInfo = {
      fiber,
      componentName: getComponentDisplayName(fiber),
      changes,
      renderCount: currentCount + 1,
      timestamp: Date.now(),
      didWork: hasRealChanges,
      reRenderReason: hasRealChanges ? 'self' : 'parent'
    };

    // Notify listeners
    this.listeners.forEach(listener => {
      try {
        listener(info);
      } catch (error) {
        console.error('[React Render Insights] Listener error:', error);
      }
    });

    return info;
  }

  private detectChanges(prev: Fiber, next: Fiber): RenderChange[] {
    const changes: RenderChange[] = [];
    const componentName = getComponentName(next);

    console.log(`[React Render Insights] Detecting changes for ${componentName}`);

    // Check props changes with more robust comparison
    if (prev.memoizedProps !== next.memoizedProps) {
      console.log(`[React Render Insights] Props changed for ${componentName}:`, {
        prev: prev.memoizedProps,
        next: next.memoizedProps
      });

      const changedProps = this.getChangedProps(prev.memoizedProps, next.memoizedProps);
      console.log(`[React Render Insights] Changed props for ${componentName}:`, changedProps);

      changedProps.forEach(propName => {
        changes.push({
          type: 'props',
          propName,
          prevValue: prev.memoizedProps?.[propName],
          nextValue: next.memoizedProps?.[propName]
        });
      });
    }

    // Check hook changes
    try {
      const prevHooks = extractHooks(prev);
      const nextHooks = extractHooks(next);

      console.log(`[React Render Insights] Hooks for ${componentName}:`, {
        prevHooks: prevHooks.map(h => ({ index: h.index, type: h.type, value: h.value })),
        nextHooks: nextHooks.map(h => ({ index: h.index, type: h.type, value: h.value }))
      });

      const changedHooks = compareHooks(prevHooks, nextHooks);

      console.log(`[React Render Insights] Hook changes for ${componentName}:`, {
        prevCount: prevHooks.length,
        nextCount: nextHooks.length,
        changedCount: changedHooks.length
      });

      if (changedHooks.length > 0) {
        console.log(`[React Render Insights] Changed hooks for ${componentName}:`, changedHooks);
      }

      changedHooks.forEach(hook => {
        const prevHook = prevHooks[hook.index];
        changes.push({
          type: 'hook',
          hookName: hook.name,
          hookType: hook.type,
          hookIndex: hook.index,
          prevValue: prevHook?.value,
          nextValue: hook.value
        });
      });
    } catch (error) {
      console.warn(`[React Render Insights] Hook extraction failed for ${componentName}:`, error);
    }

    // Check state changes (for class components)
    if (prev.memoizedState !== next.memoizedState) {
      console.log(`[React Render Insights] State changed for ${componentName}:`, {
        prev: prev.memoizedState,
        next: next.memoizedState
      });
      changes.push({
        type: 'state',
        prevValue: prev.memoizedState,
        nextValue: next.memoizedState
      });
    }

    // If no specific changes detected but component rendered, mark as parent update
    if (changes.length === 0) {
      console.log(`[React Render Insights] No changes detected for ${componentName}, marking as parent update`);
      changes.push({ type: 'parent' });
    }

    console.log(`[React Render Insights] Final changes for ${componentName}:`, changes);
    return changes;
  }

  private getChangedProps(prevProps: any, nextProps: any): string[] {
    const changed: string[] = [];
    const allKeys = new Set([
      ...Object.keys(prevProps || {}),
      ...Object.keys(nextProps || {})
    ]);

    allKeys.forEach(key => {
      if (key === 'children') return; // Skip children

      const prevValue = prevProps?.[key];
      const nextValue = nextProps?.[key];

      // Use the same deep comparison as hooks
      if (compareValues(prevValue, nextValue)) {
        console.log(`[React Render Insights] Prop '${key}' changed:`, {
          prev: prevValue,
          next: nextValue
        });
        changed.push(key);
      }
    });

    return changed;
  }

  private detectChangesFromSnapshot(snapshot: ComponentSnapshot, nextFiber: Fiber): RenderChange[] {
    const changes: RenderChange[] = [];
    const componentName = getComponentName(nextFiber);

    console.log(`[detectChangesFromSnapshot] ${componentName}: Comparing with snapshot`);

    // Compare props
    if (snapshot.props !== nextFiber.memoizedProps) {
      const changedProps = this.getChangedPropsFromValues(snapshot.props, nextFiber.memoizedProps);
      changedProps.forEach(propName => {
        changes.push({
          type: 'props',
          propName,
          prevValue: snapshot.props?.[propName],
          nextValue: nextFiber.memoizedProps?.[propName]
        });
      });
    }

    // Compare hooks
    try {
      const nextHooks = extractHooks(nextFiber);
      const changedHooks = compareHooks(snapshot.hooks, nextHooks);

      changedHooks.forEach(hook => {
        const prevHook = snapshot.hooks[hook.index];
        changes.push({
          type: 'hook',
          hookName: hook.name,
          hookType: hook.type,
          hookIndex: hook.index,
          prevValue: prevHook?.value,
          nextValue: hook.value
        });
      });
    } catch (error) {
      console.warn(`[detectChangesFromSnapshot] Hook extraction failed for ${componentName}:`, error);
    }

    // Compare state
    if (snapshot.state !== nextFiber.memoizedState) {
      changes.push({
        type: 'state',
        prevValue: snapshot.state,
        nextValue: nextFiber.memoizedState
      });
    }

    if (changes.length === 0) {
      console.log(`[detectChangesFromSnapshot] ${componentName}: No changes, marking as parent update`);
      changes.push({ type: 'parent' });
    }

    return changes;
  }

  private getChangedPropsFromValues(prevProps: any, nextProps: any): string[] {
    const changed: string[] = [];
    const allKeys = new Set([
      ...Object.keys(prevProps || {}),
      ...Object.keys(nextProps || {})
    ]);

    allKeys.forEach(key => {
      if (key === 'children') return;

      const prevValue = prevProps?.[key];
      const nextValue = nextProps?.[key];

      if (compareValues(prevValue, nextValue)) {
        changed.push(key);
      }
    });

    return changed;
  }

  public getRenderCount(fiber: Fiber): number {
    const componentId = getStableComponentId(fiber);
    return this.renderCounts.get(componentId) || 0;
  }

  public clear(): void {
    this.previousSnapshots = new Map();
    this.renderCounts = new Map();
  }
}
