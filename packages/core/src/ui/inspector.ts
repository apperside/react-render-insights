import type { ComponentRenderInfo } from '../types';
import { extractHooks, extractContextValues } from '../hook-tracker';
import { DebugToolbar } from './toolbar';
import { ComponentOverlay } from './overlay';

export class HookInspector {
  private container: HTMLElement | null = null;
  private visible = false;
  private currentInfo: ComponentRenderInfo | null = null;
  private toolbar?: DebugToolbar;
  private overlay?: ComponentOverlay;
  private renderCycle: ComponentRenderInfo[] = [];
  private renderCycleCount = 0;
  private renderCycleHistory: ComponentRenderInfo[][] = [];
  private currentCycleIndex = 0;
  private readonly MAX_HISTORY_SIZE = 10;

  public setToolbar(toolbar: DebugToolbar): void {
    this.toolbar = toolbar;
  }

  public setOverlay(overlay: ComponentOverlay): void {
    this.overlay = overlay;
  }

  public toggle(): void {
    this.visible = !this.visible;

    if (this.visible) {
      this.show();
    } else {
      this.hide();
    }
  }

  public show(): void {
    this.visible = true;

    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'rri-inspector';
      document.body.appendChild(this.container);
    }

    this.render();
  }

  public hide(): void {
    this.visible = false;
    this.container?.remove();
    this.container = null;
  }

  public update(info: ComponentRenderInfo | null): void {
    this.currentInfo = info;
    if (this.visible) {
      this.render();
    }
  }

  public updateRenderCycle(cycle: ComponentRenderInfo[], cycleCount: number): void {
    // If cycle is empty (clear operation), reset history
    if (cycle.length === 0) {
      this.renderCycleHistory = [];
      this.currentCycleIndex = 0;
      this.renderCycle = [];
      this.renderCycleCount = 0;
      this.currentInfo = null;
      if (this.visible) {
        this.render();
      }
      return;
    }

    // Add current cycle to history if it's different from the last one
    if (this.renderCycleHistory.length === 0 ||
        this.renderCycleHistory[this.renderCycleHistory.length - 1].length !== cycle.length ||
        this.renderCycleHistory[this.renderCycleHistory.length - 1].some((prevComp, index) =>
          !cycle[index] || prevComp.componentName !== cycle[index].componentName
        )) {

      this.renderCycleHistory.push([...cycle]);
      if (this.renderCycleHistory.length > this.MAX_HISTORY_SIZE) {
        this.renderCycleHistory.shift(); // Remove oldest
      }
      this.currentCycleIndex = this.renderCycleHistory.length - 1;
    }

    this.renderCycle = cycle;
    this.renderCycleCount = cycleCount;

    // Auto-select first component if none selected
    if (cycle.length > 0 && !this.currentInfo) {
      this.currentInfo = cycle[0];
    } else if (cycle.length === 0) {
      // Clear selection when no components in cycle
      this.currentInfo = null;
    }

    if (this.visible) {
      this.render();
    }
  }

  public navigateToPreviousCycle(): void {
    if (this.renderCycleHistory.length > 1 && this.currentCycleIndex > 0) {
      this.currentCycleIndex--;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.renderCycleCount = this.currentCycleIndex + 1;
      if (this.visible) {
        this.render();
      }
    }
  }

  public navigateToNextCycle(): void {
    if (this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1) {
      this.currentCycleIndex++;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.renderCycleCount = this.currentCycleIndex + 1;
      if (this.visible) {
        this.render();
      }
    }
  }

  public navigateToLatestCycle(): void {
    if (this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1) {
      this.currentCycleIndex = this.renderCycleHistory.length - 1;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.renderCycleCount = this.currentCycleIndex + 1;
      if (this.visible) {
        this.render();
      }
    }
  }

  private render(): void {
    if (!this.container) return;

    const canGoPrevious = this.renderCycleHistory.length > 1 && this.currentCycleIndex > 0;
    const canGoNext = this.renderCycleHistory.length > 1 && this.currentCycleIndex < this.renderCycleHistory.length - 1;
    const isViewingHistory = this.renderCycleHistory.length > 1;

    if (this.renderCycle.length === 0) {
      this.container.innerHTML = `
        <div class="rri-inspector-header">
          <h3>🔍 React Render Insights</h3>
          <button class="rri-close-btn" id="rri-inspector-close">×</button>
        </div>
        <div class="rri-inspector-content">
          <div class="rri-empty-state">
            <div class="rri-empty-state-icon">🔬</div>
            <p>No renders detected</p>
            <p style="font-size: 12px; margin-top: 8px;">
              Interact with your app to see render details
            </p>
          </div>
        </div>
      `;
    } else {
      const selectedInfo = this.currentInfo || this.renderCycle[0];
      const hooks = selectedInfo ? extractHooks(selectedInfo.fiber) : [];

      this.container.innerHTML = `
        <div class="rri-inspector-header">
          <div class="rri-cycle-navigation">
            <button class="rri-nav-btn ${canGoPrevious ? '' : 'rri-nav-disabled'}"
                    id="rri-prev-cycle" ${canGoPrevious ? '' : 'disabled'}>
              ⬅️
            </button>
            <h3>🔄 ${isViewingHistory ? `Cycle ${this.currentCycleIndex + 1}/${this.renderCycleHistory.length}` : `Render Cycle #${this.renderCycleCount}`}</h3>
            <button class="rri-nav-btn ${canGoNext ? '' : 'rri-nav-disabled'}"
                    id="rri-next-cycle" ${canGoNext ? '' : 'disabled'}>
              ➡️
            </button>
            ${canGoNext ? `
              <button class="rri-nav-btn rri-nav-latest" id="rri-latest-cycle" title="Go to latest cycle">
                ⏭️
              </button>
            ` : ''}
          </div>
          <button class="rri-close-btn" id="rri-inspector-close">×</button>
        </div>
        <div class="rri-inspector-content">
          ${this.renderComponentList()}
          ${selectedInfo ? `
            <div class="rri-divider"></div>
            ${this.renderComponentDetails(selectedInfo, hooks)}
          ` : ''}
        </div>
      `;
    }

    // Attach close button listener
    const closeBtn = document.getElementById('rri-inspector-close');
    closeBtn?.addEventListener('click', () => this.hide());

    // Attach navigation button listeners
    const prevBtn = document.getElementById('rri-prev-cycle');
    const nextBtn = document.getElementById('rri-next-cycle');
    const latestBtn = document.getElementById('rri-latest-cycle');

    prevBtn?.addEventListener('click', () => this.navigateToPreviousCycle());
    nextBtn?.addEventListener('click', () => this.navigateToNextCycle());
    latestBtn?.addEventListener('click', () => this.navigateToLatestCycle());

    // Attach hover and click handlers for component selection
    const componentItems = document.querySelectorAll('.rri-component-item');
    componentItems.forEach(item => {
      item.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const componentIndex = target.dataset.componentIndex;
        if (componentIndex !== undefined) {
          const index = parseInt(componentIndex);
          this.currentInfo = this.renderCycle[index] || null;
          this.render();

          // Auto-scroll to Component Details section
          setTimeout(() => {
            const detailsSection = document.getElementById('rri-component-details');
            if (detailsSection) {
              detailsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }, 10);
        }
      });

      // Add hover highlighting
      item.addEventListener('mouseenter', (e) => {
        const target = e.currentTarget as HTMLElement;
        const componentIndex = target.dataset.componentIndex;
        if (componentIndex !== undefined && this.overlay) {
          const index = parseInt(componentIndex);
          const componentInfo = this.renderCycle[index];
          if (componentInfo) {
            this.overlay.hoverHighlight(componentInfo);
          }
        }
      });

      item.addEventListener('mouseleave', () => {
        if (this.overlay) {
          this.overlay.removeHoverHighlight();
        }
      });
    });

    // Attach click handlers for clickable hooks
    const clickableHooks = document.querySelectorAll('.rri-hook-clickable');
    clickableHooks.forEach(hook => {
      hook.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const file = target.dataset.file;
        const line = target.dataset.line;

        if (file && line) {
          this.openInIDE(file, parseInt(line));
        }
      });
    });

    // Attach click handlers for clickable props and component sources
    const clickableProps = document.querySelectorAll('.rri-prop-clickable, .rri-component-source');
    clickableProps.forEach(prop => {
      prop.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const file = target.dataset.file;
        const line = target.dataset.line;

        if (file && line) {
          e.stopPropagation(); // Prevent event bubbling
          this.openInIDE(file, parseInt(line));
        }
      });
    });

    // Attach click handlers for clickable change items
    const clickableChanges = document.querySelectorAll('.rri-change-clickable');
    clickableChanges.forEach(change => {
      change.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const file = target.dataset.file;
        const line = target.dataset.line;

        if (file && line) {
          e.stopPropagation(); // Prevent event bubbling
          this.openInIDE(file, parseInt(line));
        }
      });
    });
  }

  private renderComponentList(): string {
    return `
      <div class="rri-section">
        <div class="rri-section-title">${this.renderCycle.length} component${this.renderCycle.length !== 1 ? 's' : ''} rendered</div>
        ${this.renderCycle.map((comp, index) => {
          const isSelected = this.currentInfo === comp;
          const changeDesc = this.getChangeDescription(comp.changes, comp);
          const changeCount = comp.changes.length;
          const hasChanges = changeCount > 0;

          return `
            <div class="rri-component-item ${isSelected ? 'rri-component-selected' : ''} ${hasChanges ? 'rri-component-has-changes' : 'rri-component-no-changes'}"
                 data-component-index="${index}">
              <div class="rri-component-name">
                ${isSelected ? '▼' : '▶'} ${comp.componentName}
                ${isSelected ? '<span class="rri-selected-badge">SELECTED</span>' : ''}
                ${hasChanges ? `<span class="rri-change-count">${changeCount}</span>` : ''}
              </div>
              <div class="rri-component-change">
                ${changeDesc}
                ${comp.changes.length > 0 ? `
                  <div style="font-size: 10px; color: #718096; margin-top: 2px;">
                    ${comp.changes.map(c => {
                      if (c.type === 'hook' && c.hookName) return `🔄 ${c.hookName}`;
                      if (c.type === 'props' && c.propName) return `📦 ${c.propName}`;
                      if (c.type === 'state') return '🔄 State';
                      if (c.type === 'context') return '🌐 Context';
                      return `🔄 ${c.type}`;
                    }).join(', ')}
                  </div>
                ` : ''}
                ${comp.didWork === false && comp.changes.length === 0 ? `
                  <div style="font-size: 10px; color: #718096; margin-top: 2px;">
                    Re-rendered due to parent changes
                  </div>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private getChangeDescription(changes: any[], componentInfo?: any): string {
    // If no changes but component info shows it didn't do work, it re-rendered due to parent
    if ((!changes || changes.length === 0) && componentInfo?.didWork === false) {
      return '👆 Parent re-rendered';
    }

    if (!changes || changes.length === 0) {
      return '🔄 No changes detected';
    }

    // Show all types of changes with specific details
    const changeTypes = new Set(changes.map(c => c.type));
    const descriptions: string[] = [];

    changes.forEach(change => {
      if (change.type === 'hook' && change.hookName) {
        const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
        descriptions.push(`🔄 ${change.hookName}${diff ? ` ${diff}` : ''}`);
      } else if (change.type === 'props' && change.propName) {
        const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
        descriptions.push(`📦 ${change.propName}${diff ? ` ${diff}` : ''}`);
      } else if (change.type === 'state') {
        const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
        descriptions.push(`🔄 State${diff ? ` ${diff}` : ''}`);
      } else if (change.type === 'context') {
        descriptions.push('🌐 Context changed');
      } else if (change.type === 'parent') {
        descriptions.push('👆 Parent re-rendered');
      }
    });

    // Remove duplicates and join
    const uniqueDescriptions = [...new Set(descriptions)];

    if (uniqueDescriptions.length === 1) {
      return uniqueDescriptions[0];
    } else {
      return uniqueDescriptions.join(' + ');
    }
  }

  private formatCompactDiff(prevValue: any, nextValue: any): string {
    if (prevValue === undefined || nextValue === undefined) return '';

    // For primitives, use simple arrow notation
    if (typeof prevValue !== 'object' || typeof nextValue !== 'object' || prevValue === null || nextValue === null) {
      return `(${this.formatShortValue(prevValue)} → ${this.formatShortValue(nextValue)})`;
    }

    // For objects/arrays, show a compact representation
    if (Array.isArray(prevValue) && Array.isArray(nextValue)) {
      if (prevValue.length !== nextValue.length) {
        return `([${prevValue.length} items] → [${nextValue.length} items])`;
      }
    }

    return `(changed)`;
  }

  private formatShortValue(value: any): string {
    if (value === undefined) return 'undefined';
    if (value === null) return 'null';
    if (typeof value === 'string') return value.length > 20 ? `"${value.slice(0, 20)}..."` : `"${value}"`;
    if (typeof value === 'boolean') return String(value);
    if (typeof value === 'number') return String(value);
    if (typeof value === 'function') return '[Function]';
    if (Array.isArray(value)) return `[${value.length} items]`;
    if (typeof value === 'object') return '{...}';
    return String(value);
  }

  private renderComponentDetails(info: ComponentRenderInfo, hooks: any[]): string {
    return `
      <div class="rri-section" id="rri-component-details">
        <div class="rri-section-title">
          Component Details: ${info.componentName}
          ${this.renderComponentSource(info)}
        </div>
        ${this.renderChanges(info)}
        ${this.renderCurrentProps(info)}
        ${this.renderHooks(hooks, info.changes)}
        ${this.renderCurrentContext(info)}
      </div>
    `;
  }

  private renderChanges(info?: ComponentRenderInfo): string {
    const currentInfo = info || this.currentInfo;
    if (!currentInfo) return '';

    return `
      <div class="rri-subsection">
        <div class="rri-subsection-title">What Changed</div>
        ${currentInfo.changes.length === 0 ? `
          <div class="rri-change-item ${currentInfo.didWork === false ? 'rri-parent-change' : 'rri-no-changes'}">
            <div class="rri-change-type">
              ${currentInfo.didWork === false ?
                '👆 Parent component re-rendered' :
                '🔄 No specific changes detected'}
            </div>
            ${currentInfo.reRenderReason ? `
              <div style="margin-top: 4px; font-size: 11px; color: #718096;">
                ${currentInfo.reRenderReason === 'self' ?
                  'Component performed updates in this render cycle' :
                  'Component re-rendered because its parent updated'}
              </div>
            ` : ''}
          </div>
        ` : ''}
        ${currentInfo.changes.map(change => {
          let label = '';
          let icon = '';
          let changeClass = '';

          if (change.type === 'hook' && change.hookName) {
            label = `🔄 State: ${change.hookName}`;
            changeClass = 'rri-hook-change';
          } else if (change.type === 'props' && change.propName) {
            label = `📦 Prop: ${change.propName}`;
            changeClass = 'rri-prop-change';
          } else if (change.type === 'state') {
            label = `🔄 State: (class component)`;
            changeClass = 'rri-state-change';
          } else if (change.type === 'context') {
            label = `🌐 Context`;
            changeClass = 'rri-context-change';
          } else if (change.type === 'parent') {
            label = `👆 Parent Update`;
            changeClass = 'rri-parent-change';
          } else {
            label = `🔄 ${change.type.charAt(0).toUpperCase() + change.type.slice(1)}`;
            changeClass = 'rri-other-change';
          }

          const hasSource = change.fileName && change.lineNumber;
          return `
            <div class="rri-change-item ${changeClass} ${hasSource ? 'rri-change-clickable' : ''}"
                 ${hasSource ? `data-file="${change.fileName}" data-line="${change.lineNumber}"` : ''}>
              <div class="rri-change-type">${label}</div>
              ${change.prevValue !== undefined ? this.renderDiff(change.prevValue, change.nextValue) : ''}
              ${change.changedDependencies && change.changedDependencies.length > 0 ? `
                <div class="rri-changed-deps" style="margin-top: 8px; padding: 8px; background: #fef3c7; border-radius: 4px; border: 1px solid #f59e0b;">
                  <div style="font-size: 11px; font-weight: 600; color: #92400e; margin-bottom: 4px;">
                    ⚠️ Changed Dependencies (${change.changedDependencies.length}/${change.nextDependencies?.length || 0}):
                  </div>
                  ${change.changedDependencies.map((dep: { index: number; prevValue: any; nextValue: any }) => `
                    <div style="margin-top: 4px; padding: 4px; background: #fffbeb; border-radius: 2px;">
                      <span style="font-weight: 500; color: #78350f;">deps[${dep.index}]:</span>
                      <span class="rri-diff-old" style="text-decoration: line-through; color: #dc2626;">${this.formatShortValue(dep.prevValue)}</span>
                      <span style="color: #78350f;"> → </span>
                      <span class="rri-diff-new" style="color: #059669;">${this.formatShortValue(dep.nextValue)}</span>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
              ${hasSource ? `
                <div class="rri-change-location" title="Click to open in IDE">
                  📍 ${change.fileName!.split('/').pop()}:${change.lineNumber}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderDiff(prevValue: any, nextValue: any): string {
    // For primitive values, show inline diff
    if (typeof prevValue !== 'object' || typeof nextValue !== 'object' || prevValue === null || nextValue === null) {
      return `
        <div class="rri-diff-inline">
          <span class="rri-diff-old">${this.formatValue(prevValue)}</span>
          <span class="rri-diff-arrow">→</span>
          <span class="rri-diff-new">${this.formatValue(nextValue)}</span>
        </div>
      `;
    }

    // For arrays, show length changes and sample items
    if (Array.isArray(prevValue) && Array.isArray(nextValue)) {
      const lengthChanged = prevValue.length !== nextValue.length;
      const added = nextValue.length - prevValue.length;

      return `
        <div class="rri-diff-container">
          <div class="rri-diff-summary">
            Array: ${prevValue.length} → ${nextValue.length} items
            ${lengthChanged ? `<span class="rri-diff-badge">${added > 0 ? `+${added}` : added}</span>` : ''}
          </div>
          ${this.renderDetailedDiff(prevValue, nextValue)}
        </div>
      `;
    }

    // For objects, show property changes
    if (typeof prevValue === 'object' && typeof nextValue === 'object') {
      const prevKeys = Object.keys(prevValue);
      const nextKeys = Object.keys(nextValue);
      const allKeys = new Set([...prevKeys, ...nextKeys]);
      const changedKeys: string[] = [];

      allKeys.forEach(key => {
        if (prevValue[key] !== nextValue[key]) {
          changedKeys.push(key);
        }
      });

      return `
        <div class="rri-diff-container">
          <div class="rri-diff-summary">
            Object: ${changedKeys.length} propert${changedKeys.length === 1 ? 'y' : 'ies'} changed
          </div>
          ${this.renderDetailedDiff(prevValue, nextValue)}
        </div>
      `;
    }

    // Fallback for other types
    return `
      <div class="rri-diff-inline">
        <span class="rri-diff-old">${this.formatValue(prevValue)}</span>
        <span class="rri-diff-arrow">→</span>
        <span class="rri-diff-new">${this.formatValue(nextValue)}</span>
      </div>
    `;
  }

  private renderDetailedDiff(prevValue: any, nextValue: any): string {
    const maxDisplay = 5; // Limit displayed items for performance

    try {
      const prevStr = JSON.stringify(prevValue, null, 2);
      const nextStr = JSON.stringify(nextValue, null, 2);

      // Simple side-by-side for small values
      if (prevStr.length < 100 && nextStr.length < 100) {
        return `
          <div class="rri-diff-detail">
            <div class="rri-diff-side">
              <div class="rri-diff-label">Previous</div>
              <pre class="rri-diff-code rri-diff-old-bg">${prevStr}</pre>
            </div>
            <div class="rri-diff-side">
              <div class="rri-diff-label">Current</div>
              <pre class="rri-diff-code rri-diff-new-bg">${nextStr}</pre>
            </div>
          </div>
        `;
      }

      // Collapsed view for large values
      return `
        <details class="rri-diff-collapsible">
          <summary>View full diff</summary>
          <div class="rri-diff-detail">
            <div class="rri-diff-side">
              <div class="rri-diff-label">Previous</div>
              <pre class="rri-diff-code rri-diff-old-bg">${prevStr}</pre>
            </div>
            <div class="rri-diff-side">
              <div class="rri-diff-label">Current</div>
              <pre class="rri-diff-code rri-diff-new-bg">${nextStr}</pre>
            </div>
          </div>
        </details>
      `;
    } catch(err) {
      console.error('Error rendering detailed diff:', err);
      return `<div class="rri-diff-error">Unable to display diffffff</div>`;
    }
  }

  /**
   * Render component source location from our Babel plugin registry
   * Falls back to fiber._debugSource (JSX usage location) if not found
   * Shows a clickable link to open the component in IDE
   */
  private renderComponentSource(info: ComponentRenderInfo): string {
    const componentName = info.componentName;

    // Extract base component name (remove parent context like "(App)")
    // "TodoList (App)" -> "TodoList"
    const baseComponentName = componentName.split(' (')[0];

    // Try to get component DEFINITION location from our registry
    const componentSource = window.__REACT_RENDER_INSIGHTS__?.componentSources?.get(baseComponentName);

    if (componentSource) {
      const { fileName, lineNumber } = componentSource;
      const shortFileName = fileName.split('/').pop() || fileName;

      return `
        <div class="rri-component-source rri-prop-clickable"
             data-file="${fileName}"
             data-line="${lineNumber}"
             title="Click to open component definition in IDE"
             style="display: inline-block; margin-left: 8px; font-size: 11px; color: #4a5568; background: #edf2f7; padding: 2px 8px; border-radius: 4px; cursor: pointer;">
          📍 ${shortFileName}:${lineNumber}
        </div>
      `;
    }

    // Fallback to fiber._debugSource (JSX usage location)
    const debugSource = info.fiber._debugSource;
    if (debugSource && debugSource.fileName) {
      const fileName = debugSource.fileName;
      const lineNumber = debugSource.lineNumber || 1;
      const shortFileName = fileName.split('/').pop() || fileName;

      return `
        <div class="rri-component-source rri-prop-clickable"
             data-file="${fileName}"
             data-line="${lineNumber}"
             title="JSX usage location (component definition not tracked)"
             style="display: inline-block; margin-left: 8px; font-size: 11px; color: #a0aec0; background: #f7fafc; padding: 2px 8px; border-radius: 4px; cursor: pointer;">
          📍 ${shortFileName}:${lineNumber} <span style="color: #a0aec0; font-size: 10px;">(usage)</span>
        </div>
      `;
    }

    return '';
  }

  private renderCurrentProps(info: ComponentRenderInfo): string {
    if (!info.fiber.memoizedProps) return '';

    const props = info.fiber.memoizedProps;
    const changedProps = new Set(info.changes.filter(c => c.type === 'props').map(c => c.propName));
    const propEntries = Object.entries(props).filter(([key]) => key !== 'children'); // Skip children

    if (propEntries.length === 0) return '';

    // Get prop source locations from registry
    const propSources = window.__REACT_RENDER_INSIGHTS__?.componentPropSources?.get(info.componentName);

    return `
      <div class="rri-subsection">
        <div class="rri-subsection-title">📦 Props (${propEntries.length})</div>
        ${propEntries.map(([key, value]) => {
          const isChanged = changedProps.has(key);
          const change = info.changes.find(c => c.type === 'props' && c.propName === key);
          const propSource = propSources?.get(key);
          const hasSource = propSource && propSource.fileName && propSource.lineNumber;

          return `
            <div class="rri-prop-item ${isChanged ? 'rri-prop-changed' : ''} ${hasSource ? 'rri-prop-clickable' : ''}"
                 ${hasSource ? `data-file="${propSource.fileName}" data-line="${propSource.lineNumber}"` : ''}>
              <div class="rri-prop-header">
                <div class="rri-prop-name">${key}</div>
                ${isChanged ? '<div class="rri-prop-changed-badge">CHANGED</div>' : ''}
              </div>
              ${isChanged && change ? `
                <div class="rri-prop-diff">
                  <div class="rri-diff-before">
                    <span class="rri-diff-label">Before:</span>
                    <div class="rri-diff-value">${this.formatValue(change.prevValue)}</div>
                  </div>
                  <div class="rri-diff-after">
                    <span class="rri-diff-label">After:</span>
                    <div class="rri-diff-value">${this.formatValue(change.nextValue)}</div>
                  </div>
                </div>
              ` : `
                <div class="rri-prop-value">
                  ${this.formatValue(value)}
                </div>
              `}
              ${hasSource ? `
                <div class="rri-prop-location" title="Click to open in IDE">
                  📍 ${propSource.fileName.split('/').pop()}:${propSource.lineNumber}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderCurrentContext(info: ComponentRenderInfo): string {
    try {
      const contexts = extractContextValues(info.fiber);

      if (contexts.length === 0) {
        return `
          <div class="rri-subsection">
            <div class="rri-subsection-title">🌐 Context</div>
            <div style="text-align: center; padding: 12px; color: #a0aec0; font-size: 11px; background: #f7fafc; border-radius: 4px; border: 1px solid #e2e8f0;">
              No context consumers detected in this component.
            </div>
          </div>
        `;
      }

      return `
        <div class="rri-subsection">
          <div class="rri-subsection-title">🌐 Context (${contexts.length})</div>
          ${contexts.map(ctx => `
            <div class="rri-context-item">
              <div class="rri-context-name">${ctx.name}</div>
              <div class="rri-context-value">
                ${this.formatValue(ctx.value)}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } catch (error) {
      return `
        <div class="rri-subsection">
          <div class="rri-subsection-title">🌐 Context</div>
          <div style="text-align: center; padding: 12px; color: #e53e3e; font-size: 11px; background: #fff5f5; border-radius: 4px; border: 1px solid #feb2b2;">
            Unable to extract context values from this component.
          </div>
        </div>
      `;
    }
  }

  private renderHooks(hooks: any[], changes: any[]): string {
    if (hooks.length === 0) {
      return `
        <div class="rri-section">
          <div class="rri-section-title">Hooks</div>
          <div style="text-align: center; padding: 20px; color: #a0aec0; font-size: 12px;">
            No hooks detected
          </div>
        </div>
      `;
    }

    // Separate changed hooks from all hooks
    const changedHookIndices = new Set(changes.filter(c => c.type === 'hook').map(c => c.hookIndex));
    const changedHooks = hooks.filter(hook => changedHookIndices.has(hook.index));
    const allHooksContent: string[] = [];

    // Show changed hooks first
    if (changedHooks.length > 0) {
      allHooksContent.push(`
        <div class="rri-subsection">
          <div class="rri-subsection-title">🔄 What Changed (${changedHooks.length})</div>
          ${changedHooks.map(hook => {
            const change = changes.find(c => c.type === 'hook' && c.hookIndex === hook.index);
            return `
              <div class="rri-hook-item rri-hook-changed ${hook.fileName ? 'rri-hook-clickable' : ''}"
                   ${hook.fileName ? `data-file="${hook.fileName}" data-line="${hook.lineNumber || 1}"` : ''}>
                <div class="rri-hook-header">
                  <div class="rri-hook-index">${hook.index}</div>
                  <div class="rri-hook-name">${hook.name || `Hook ${hook.index}`}</div>
                  <div class="rri-hook-type">${hook.type}</div>
                  <div class="rri-hook-changed-badge">CHANGED</div>
                </div>
                ${change ? `
                  <div class="rri-hook-diff">
                    <div class="rri-diff-before">
                      <span class="rri-diff-label">Before:</span>
                      <div class="rri-diff-value">${this.formatValue(change.prevValue)}</div>
                    </div>
                    <div class="rri-diff-after">
                      <span class="rri-diff-label">After:</span>
                      <div class="rri-diff-value">${this.formatValue(change.nextValue)}</div>
                    </div>
                  </div>
                ` : `
                  <div class="rri-hook-value">
                    ${this.formatValue(hook.value)}
                  </div>
                `}
                ${hook.fileName ? `
                  <div class="rri-hook-location" title="Click to open in IDE">
                    📍 ${hook.fileName.split('/').pop()}:${hook.lineNumber || 1}
                  </div>
                ` : ''}
                ${change?.changedDependencies && change.changedDependencies.length > 0 ? `
                  <div class="rri-changed-deps" style="margin-top: 8px; padding: 8px; background: #fef3c7; border-radius: 4px; border: 1px solid #f59e0b;">
                    <div style="font-size: 11px; font-weight: 600; color: #92400e; margin-bottom: 4px;">
                      ⚠️ Changed Dependencies (${change.changedDependencies.length}/${change.nextDependencies?.length || 0}):
                    </div>
                    ${change.changedDependencies.map((dep: { index: number; prevValue: any; nextValue: any }) => `
                      <div style="margin-top: 4px; padding: 4px; background: #fffbeb; border-radius: 2px;">
                        <span style="font-weight: 500; color: #78350f;">deps[${dep.index}]:</span>
                        <span class="rri-diff-old" style="text-decoration: line-through; color: #dc2626;">${this.formatShortValue(dep.prevValue)}</span>
                        <span style="color: #78350f;"> → </span>
                        <span class="rri-diff-new" style="color: #059669;">${this.formatShortValue(dep.nextValue)}</span>
                      </div>
                    `).join('')}
                  </div>
                ` : hook.dependencies ? `
                  <div style="margin-top: 6px; font-size: 11px; color: #718096;">
                    <strong>Dependencies:</strong> ${JSON.stringify(hook.dependencies)}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `);
    }

    // Show all hooks
    allHooksContent.push(`
      <div class="rri-subsection">
        <div class="rri-subsection-title">📋 Current State (${hooks.length})</div>
        ${hooks.map(hook => {
          const isChanged = changedHookIndices.has(hook.index);
          const change = changes.find(c => c.type === 'hook' && c.hookIndex === hook.index);
          return `
            <div class="rri-hook-item ${isChanged ? 'rri-hook-changed' : ''} ${hook.fileName ? 'rri-hook-clickable' : ''}"
                 ${hook.fileName ? `data-file="${hook.fileName}" data-line="${hook.lineNumber || 1}"` : ''}>
              <div class="rri-hook-header">
                <div class="rri-hook-index">${hook.index}</div>
                <div class="rri-hook-name">${hook.name || `Hook ${hook.index}`}</div>
                <div class="rri-hook-type">${hook.type}</div>
                ${isChanged ? '<div class="rri-hook-changed-badge">✨ CHANGED</div>' : ''}
              </div>
              ${isChanged && change ? `
                <div class="rri-hook-diff">
                  <div class="rri-diff-before">
                    <span class="rri-diff-label">Before:</span>
                    <div class="rri-diff-value">${this.formatValue(change.prevValue)}</div>
                  </div>
                  <div class="rri-diff-after">
                    <span class="rri-diff-label">After:</span>
                    <div class="rri-diff-value">${this.formatValue(change.nextValue)}</div>
                  </div>
                </div>
              ` : `
                <div class="rri-hook-value">
                  ${this.formatValue(hook.value)}
                </div>
              `}
              ${hook.fileName ? `
                <div class="rri-hook-location" title="Click to open in IDE">
                  📍 ${hook.fileName.split('/').pop()}:${hook.lineNumber || 1}
                </div>
              ` : ''}
              ${isChanged && change?.changedDependencies && change.changedDependencies.length > 0 ? `
                <div class="rri-changed-deps" style="margin-top: 8px; padding: 8px; background: #fef3c7; border-radius: 4px; border: 1px solid #f59e0b;">
                  <div style="font-size: 11px; font-weight: 600; color: #92400e; margin-bottom: 4px;">
                    ⚠️ Changed Dependencies (${change.changedDependencies.length}/${change.nextDependencies?.length || 0}):
                  </div>
                  ${change.changedDependencies.map((dep: { index: number; prevValue: any; nextValue: any }) => `
                    <div style="margin-top: 4px; padding: 4px; background: #fffbeb; border-radius: 2px;">
                      <span style="font-weight: 500; color: #78350f;">deps[${dep.index}]:</span>
                      <span class="rri-diff-old" style="text-decoration: line-through; color: #dc2626;">${this.formatShortValue(dep.prevValue)}</span>
                      <span style="color: #78350f;"> → </span>
                      <span class="rri-diff-new" style="color: #059669;">${this.formatShortValue(dep.nextValue)}</span>
                    </div>
                  `).join('')}
                </div>
              ` : hook.dependencies ? `
                <div style="margin-top: 6px; font-size: 11px; color: #718096;">
                  <strong>Dependencies:</strong> ${JSON.stringify(hook.dependencies)}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `);

    return `
      <div class="rri-section">
        <div class="rri-section-title">🔗 Hooks (${hooks.length})</div>
        ${allHooksContent.join('')}
      </div>
    `;
  }

  private formatValue(value: any): string {
    if (value === undefined) return 'undefined';
    if (value === null) return 'null';
    if (typeof value === 'function') return '[Function]';

    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }

  private openInIDE(fileName: string, lineNumber: number): void {
    const toolbarIDE = this.toolbar?.getSelectedIDE();
    const localStorageIDE = localStorage.getItem('rri-selected-ide');
    const ide = toolbarIDE || localStorageIDE || 'vscode';

    console.log('[React Render Insights] IDE Selection Debug:', {
      toolbarIDE,
      localStorageIDE,
      finalIDE: ide
    });

    // Define URL schemes for different IDEs
    const schemes: { [key: string]: (file: string, line: number) => string } = {
      vscode: (file, line) => `vscode://file/${file}:${line}:1`,
      cursor: (file, line) => `cursor://file/${file}:${line}:1`,  // Cursor uses cursor:// scheme
      webstorm: (file, line) => `webstorm://open?file=${file}&line=${line}`,
      phpstorm: (file, line) => `phpstorm://open?file=${file}&line=${line}`,
      idea: (file, line) => `idea://open?file=${file}&line=${line}`,
      sublime: (file, line) => `subl://open?url=file://${file}&line=${line}`
    };

    const schemeBuilder = schemes[ide] || schemes.vscode;
    const url = schemeBuilder(fileName, lineNumber);

    // Open the URL (will trigger IDE opening)
    window.location.href = url;

    console.log(`[React Render Insights] Opening in ${ide}: ${fileName}:${lineNumber}`);
    console.log(`[React Render Insights] URL: ${url}`);
  }
}
