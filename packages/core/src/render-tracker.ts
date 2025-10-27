import type { Fiber, ComponentRenderInfo, RenderChange } from './types';
import { getComponentName, getComponentDisplayName, shallowEqual, isComponent, didFiberUpdate } from './fiber-utils';
import { extractHooks, compareHooks } from './hook-tracker';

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

    // Check props changes
    if (prev.memoizedProps !== next.memoizedProps && !shallowEqual(prev.memoizedProps, next.memoizedProps)) {
      const changedProps = this.getChangedProps(prev.memoizedProps, next.memoizedProps);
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
      // Hook extraction might fail, that's okay
    }

    // If no specific changes detected but component rendered, mark as parent update
    if (changes.length === 0) {
      changes.push({ type: 'parent' });
    }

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
      if (prevProps?.[key] !== nextProps?.[key]) {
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
