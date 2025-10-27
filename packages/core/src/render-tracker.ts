import type { Fiber, ComponentRenderInfo, RenderChange } from './types';
import { getComponentName, getComponentDisplayName, shallowEqual, isComponent, didFiberUpdate } from './fiber-utils';
import { extractHooks, compareHooks } from './hook-tracker';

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

export class RenderTracker {
  private previousFibers = new WeakMap<Fiber, Fiber>();
  private renderCounts = new WeakMap<Fiber, number>();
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

    const previous = this.previousFibers.get(fiber);
    const changes: RenderChange[] = [];
    const hasUpdates = didFiberUpdate(fiber);

    if (previous) {
      // Component updated - detect what changed
      changes.push(...this.detectChanges(previous, fiber));
    } else {
      // Initial render
      changes.push({ type: 'parent' });
    }

    // Update render count
    const currentCount = this.renderCounts.get(fiber) || 0;
    this.renderCounts.set(fiber, currentCount + 1);

    // Store current fiber for next comparison
    this.previousFibers.set(fiber, fiber);

    // Return component info for the caller to decide how to handle it
    const info: ComponentRenderInfo = {
      fiber,
      componentName: getComponentDisplayName(fiber),
      changes,
      renderCount: currentCount + 1,
      timestamp: Date.now(),
      // Add metadata to distinguish between components that did work vs just re-rendered
      didWork: hasUpdates,
      reRenderReason: hasUpdates ? 'self' : 'parent'
    };

    // Still notify listeners for backward compatibility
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

  public getRenderCount(fiber: Fiber): number {
    return this.renderCounts.get(fiber) || 0;
  }

  public clear(): void {
    this.previousFibers = new WeakMap();
    this.renderCounts = new WeakMap();
  }
}
