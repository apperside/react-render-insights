import type { ComponentRenderInfo } from '../types';
import { extractHooks } from '../hook-tracker';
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
        JSON.stringify(this.renderCycleHistory[this.renderCycleHistory.length - 1]) !== JSON.stringify(cycle)) {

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
    if (this.renderCycleHistory.length > 0 && this.currentCycleIndex > 0) {
      this.currentCycleIndex--;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.renderCycleCount = this.currentCycleIndex + 1;
      if (this.visible) {
        this.render();
      }
    }
  }

  public navigateToNextCycle(): void {
    if (this.renderCycleHistory.length > 0 && this.currentCycleIndex < this.renderCycleHistory.length - 1) {
      this.currentCycleIndex++;
      this.renderCycle = this.renderCycleHistory[this.currentCycleIndex];
      this.renderCycleCount = this.currentCycleIndex + 1;
      if (this.visible) {
        this.render();
      }
    }
  }

  public navigateToLatestCycle(): void {
    if (this.renderCycleHistory.length > 0 && this.currentCycleIndex < this.renderCycleHistory.length - 1) {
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

    const canGoPrevious = this.currentCycleIndex > 0;
    const canGoNext = this.currentCycleIndex < this.renderCycleHistory.length - 1;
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
  }

  private renderComponentList(): string {
    return `
      <div class="rri-section">
        <div class="rri-section-title">${this.renderCycle.length} component${this.renderCycle.length !== 1 ? 's' : ''} rendered</div>
        ${this.renderCycle.map((comp, index) => {
          const isSelected = this.currentInfo === comp;
          const changeDesc = this.getChangeDescription(comp.changes, comp);

          return `
            <div class="rri-component-item ${isSelected ? 'rri-component-selected' : ''}"
                 data-component-index="${index}">
              <div class="rri-component-name">
                ${isSelected ? '▼' : '▶'} ${comp.componentName}
                ${isSelected ? '<span class="rri-selected-badge">SELECTED</span>' : ''}
              </div>
              <div class="rri-component-change">
                ${changeDesc}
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

    const change = changes[0]; // Take first change as primary

    if (change.type === 'hook' && change.hookName) {
      const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
      return `🔄 State changed: ${change.hookName}${diff ? ` ${diff}` : ''}`;
    } else if (change.type === 'props' && change.propName) {
      const diff = this.formatCompactDiff(change.prevValue, change.nextValue);
      return `📦 Props changed: ${change.propName}${diff ? ` ${diff}` : ''}`;
    } else if (change.type === 'parent') {
      return '👆 Parent re-rendered';
    } else if (change.type === 'state') {
      return '🔄 State changed';
    } else if (change.type === 'context') {
      return '🌐 Context changed';
    }

    return `🔄 ${change.type}`;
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
      <div class="rri-section">
        <div class="rri-section-title">Component Details: ${info.componentName}</div>
        ${this.renderChanges(info)}
        ${this.renderHooks(hooks, info.changes)}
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
          <div class="rri-change-item">
            <div class="rri-change-type">
              ${currentInfo.didWork === false ? '👆 Parent component re-rendered' : '🔄 No changes detected'}
            </div>
            ${currentInfo.reRenderReason ? `
              <div style="margin-top: 4px; font-size: 11px; color: #718096;">
                Reason: ${currentInfo.reRenderReason === 'self' ? 'Component did work' : 'Re-rendered due to parent'}
              </div>
            ` : ''}
          </div>
        ` : ''}
        ${currentInfo.changes.map(change => {
          let label = '';
          if (change.type === 'hook' && change.hookName) {
            label = `State: ${change.hookName}`;
          } else if (change.type === 'props' && change.propName) {
            label = `Prop: ${change.propName}`;
          } else if (change.type === 'parent') {
            label = 'Parent component re-rendered';
          } else {
            label = change.type.charAt(0).toUpperCase() + change.type.slice(1);
          }

          return `
            <div class="rri-change-item">
              <div class="rri-change-type">${label}</div>
              ${change.prevValue !== undefined ? this.renderDiff(change.prevValue, change.nextValue) : ''}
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
    } catch {
      return `<div class="rri-diff-error">Unable to display diff</div>`;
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
          <div class="rri-subsection-title">🔄 Changed Hooks (${changedHooks.length})</div>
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
                ${hook.dependencies ? `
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
        <div class="rri-subsection-title">📋 All Hooks (${hooks.length})</div>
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
                ${isChanged ? '<div class="rri-hook-changed-badge">CHANGED</div>' : ''}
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
              ${hook.dependencies ? `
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
        <div class="rri-section-title">Hooks (${hooks.length})</div>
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
    const ide = this.toolbar?.getSelectedIDE() || localStorage.getItem('rri-selected-ide') || 'vscode';

    // Define URL schemes for different IDEs
    const schemes: { [key: string]: (file: string, line: number) => string } = {
      vscode: (file, line) => `vscode://file/${file}:${line}:1`,
      cursor: (file, line) => `vscode://file/${file}:${line}:1`,  // Cursor uses same scheme as VSCode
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
  }
}
