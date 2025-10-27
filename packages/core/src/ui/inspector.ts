import type { ComponentRenderInfo } from '../types';
import { extractHooks } from '../hook-tracker';
import { DebugToolbar } from './toolbar';

export class HookInspector {
  private container: HTMLElement | null = null;
  private visible = false;
  private currentInfo: ComponentRenderInfo | null = null;
  private toolbar?: DebugToolbar;

  public setToolbar(toolbar: DebugToolbar): void {
    this.toolbar = toolbar;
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

  private render(): void {
    if (!this.container) return;

    if (!this.currentInfo) {
      this.container.innerHTML = `
        <div class="rri-inspector-header">
          <h3>Hook Inspector</h3>
          <button class="rri-close-btn" id="rri-inspector-close">×</button>
        </div>
        <div class="rri-inspector-content">
          <div class="rri-empty-state">
            <div class="rri-empty-state-icon">🔬</div>
            <p>No component selected</p>
            <p style="font-size: 12px; margin-top: 8px;">
              Interact with your app to see hook details
            </p>
          </div>
        </div>
      `;
    } else {
      const hooks = extractHooks(this.currentInfo.fiber);
      console.log('[React Render Insights] Extracted hooks:', hooks);

      this.container.innerHTML = `
        <div class="rri-inspector-header">
          <h3>${this.currentInfo.componentName}</h3>
          <button class="rri-close-btn" id="rri-inspector-close">×</button>
        </div>
        <div class="rri-inspector-content">
          ${this.renderRenderInfo()}
          ${this.renderChanges()}
          ${this.renderHooks(hooks)}
        </div>
      `;
    }

    // Attach close button listener
    const closeBtn = document.getElementById('rri-inspector-close');
    closeBtn?.addEventListener('click', () => this.hide());

    // Attach click handlers for clickable hooks
    const clickableHooks = document.querySelectorAll('.rri-hook-clickable');
    console.log(`[React Render Insights] Found ${clickableHooks.length} clickable hooks`);

    clickableHooks.forEach(hook => {
      hook.addEventListener('click', (e) => {
        const target = e.currentTarget as HTMLElement;
        const file = target.dataset.file;
        const line = target.dataset.line;

        console.log(`[React Render Insights] Hook clicked - file: ${file}, line: ${line}`);

        if (file && line) {
          this.openInIDE(file, parseInt(line));
        } else {
          console.warn('[React Render Insights] No file/line data available for this hook');
        }
      });
    });
  }

  private renderRenderInfo(): string {
    if (!this.currentInfo) return '';

    return `
      <div class="rri-section">
        <div class="rri-section-title">Render Info</div>
        <div class="rri-hook-item">
          <div style="font-size: 12px;">
            <strong>Render Count:</strong> ${this.currentInfo.renderCount}<br>
            <strong>Timestamp:</strong> ${new Date(this.currentInfo.timestamp).toLocaleTimeString()}
          </div>
        </div>
      </div>
    `;
  }

  private renderChanges(): string {
    if (!this.currentInfo || this.currentInfo.changes.length === 0) return '';

    return `
      <div class="rri-section">
        <div class="rri-section-title">What Changed</div>
        ${this.currentInfo.changes.map(change => {
          let label = '';
          if (change.type === 'hook' && change.hookName) {
            label = `Hook: ${change.hookName} (${change.hookType})`;
          } else if (change.type === 'props' && change.propName) {
            label = `Prop: ${change.propName}`;
          } else {
            label = change.type.charAt(0).toUpperCase() + change.type.slice(1);
          }

          return `
            <div class="rri-change-item">
              <div class="rri-change-type">${label}</div>
              ${change.prevValue !== undefined ? `
                <div style="margin-top: 4px; font-size: 11px;">
                  <code>${JSON.stringify(change.prevValue)}</code>
                  →
                  <code>${JSON.stringify(change.nextValue)}</code>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderHooks(hooks: any[]): string {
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

    return `
      <div class="rri-section">
        <div class="rri-section-title">Hooks (${hooks.length})</div>
        ${hooks.map(hook => `
          <div class="rri-hook-item ${hook.fileName ? 'rri-hook-clickable' : ''}"
               ${hook.fileName ? `data-file="${hook.fileName}" data-line="${hook.lineNumber || 1}"` : ''}>
            <div class="rri-hook-header">
              <div class="rri-hook-index">${hook.index}</div>
              <div class="rri-hook-name">${hook.name || `Hook ${hook.index}`}</div>
              <div class="rri-hook-type">${hook.type}</div>
            </div>
            <div class="rri-hook-value">
              ${this.formatValue(hook.value)}
            </div>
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
        `).join('')}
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
