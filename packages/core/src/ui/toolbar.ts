export class DebugToolbar {
  private container: HTMLElement | null = null;
  private isDragging = false;
  private offsetX = 0;
  private offsetY = 0;
  private highlightEnabled = true;
  private totalRenders = 0;
  private selectedIDE: string = localStorage.getItem('rri-selected-ide') || 'vscode';
  private isMinimized: boolean = localStorage.getItem('rri-toolbar-minimized') === 'true';

  private onToggleHighlight?: (enabled: boolean) => void;
  private onToggleInspector?: () => void;
  private onClear?: () => void;

  constructor(
    handlers: {
      onToggleHighlight?: (enabled: boolean) => void;
      onToggleInspector?: () => void;
      onClear?: () => void;
    } = {}
  ) {
    this.onToggleHighlight = handlers.onToggleHighlight;
    this.onToggleInspector = handlers.onToggleInspector;
    this.onClear = handlers.onClear;
  }

  public mount(): void {
    if (this.container) return;

    this.container = document.createElement('div');
    this.container.id = 'rri-toolbar';
    if (this.isMinimized) {
      this.container.classList.add('rri-toolbar-minimized');
    }
    this.container.innerHTML = this.getToolbarHTML();

    document.body.appendChild(this.container);

    this.attachEventListeners();
  }

  private getToolbarHTML(): string {
    return `
      <div class="rri-toolbar-header">
        <div class="rri-toolbar-title">
          <span class="rri-toolbar-indicator"></span>
          React Render Insights
        </div>
        <button class="rri-minimize-btn" id="rri-toggle-minimize" title="${this.isMinimized ? 'Expand' : 'Minimize'}">
          ${this.isMinimized ? '▲' : '▼'}
        </button>
      </div>
      <div class="rri-toolbar-body">
        <div class="rri-ide-selector">
          <label>IDE:</label>
          <select id="rri-ide-select" class="rri-select">
            <option value="vscode" ${this.selectedIDE === 'vscode' ? 'selected' : ''}>VSCode</option>
            <option value="cursor" ${this.selectedIDE === 'cursor' ? 'selected' : ''}>Cursor</option>
            <option value="webstorm" ${this.selectedIDE === 'webstorm' ? 'selected' : ''}>WebStorm</option>
            <option value="sublime" ${this.selectedIDE === 'sublime' ? 'selected' : ''}>Sublime</option>
            <option value="phpstorm" ${this.selectedIDE === 'phpstorm' ? 'selected' : ''}>PhpStorm</option>
            <option value="idea" ${this.selectedIDE === 'idea' ? 'selected' : ''}>IntelliJ</option>
          </select>
        </div>
        <div class="rri-toolbar-controls">
          <button class="rri-btn ${this.highlightEnabled ? 'active' : ''}" id="rri-toggle-highlight">
            Highlights
          </button>
          <button class="rri-btn" id="rri-toggle-inspector">
            Inspector
          </button>
          <button class="rri-btn" id="rri-clear">
            Clear
          </button>
        </div>
        <div class="rri-stats">
          Renders: <span id="rri-render-count">${this.totalRenders}</span>
        </div>
      </div>
    `;
  }

  private toggleMinimize(): void {
    this.isMinimized = !this.isMinimized;
    localStorage.setItem('rri-toolbar-minimized', String(this.isMinimized));

    if (this.container) {
      this.container.classList.toggle('rri-toolbar-minimized', this.isMinimized);
      this.container.innerHTML = this.getToolbarHTML();
      this.attachEventListeners();
    }
  }

  private attachEventListeners(): void {
    if (!this.container) return;

    // Dragging
    this.container.addEventListener('mousedown', this.handleMouseDown);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('mouseup', this.handleMouseUp);

    // Minimize button
    const minimizeBtn = document.getElementById('rri-toggle-minimize');
    minimizeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleMinimize();
    });

    // Buttons
    const highlightBtn = document.getElementById('rri-toggle-highlight');
    highlightBtn?.addEventListener('click', () => {
      this.highlightEnabled = !this.highlightEnabled;
      highlightBtn.classList.toggle('active', this.highlightEnabled);
      this.onToggleHighlight?.(this.highlightEnabled);
    });

    const inspectorBtn = document.getElementById('rri-toggle-inspector');
    inspectorBtn?.addEventListener('click', () => {
      this.onToggleInspector?.();
    });

    const clearBtn = document.getElementById('rri-clear');
    clearBtn?.addEventListener('click', () => {
      this.onClear?.();
    });

    // IDE selector
    const ideSelect = document.getElementById('rri-ide-select') as HTMLSelectElement;
    ideSelect?.addEventListener('change', (e) => {
      this.selectedIDE = (e.target as HTMLSelectElement).value;
      localStorage.setItem('rri-selected-ide', this.selectedIDE);
      console.log(`[React Render Insights] IDE changed to: ${this.selectedIDE}`);
    });
  }

  public getSelectedIDE(): string {
    return this.selectedIDE;
  }

  private handleMouseDown = (e: MouseEvent): void => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'BUTTON' || target.tagName === 'SELECT' || target.tagName === 'OPTION') return;

    this.isDragging = true;
    if (this.container) {
      this.container.classList.add('dragging');
      const rect = this.container.getBoundingClientRect();
      this.offsetX = e.clientX - rect.left;
      this.offsetY = e.clientY - rect.top;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.isDragging || !this.container) return;

    const x = e.clientX - this.offsetX;
    const y = e.clientY - this.offsetY;

    this.container.style.left = `${x}px`;
    this.container.style.top = `${y}px`;
    this.container.style.right = 'auto';
    this.container.style.bottom = 'auto';
  };

  private handleMouseUp = (): void => {
    this.isDragging = false;
    this.container?.classList.remove('dragging');
  };

  public updateRenderCount(count: number): void {
    this.totalRenders = count;
    const countEl = document.getElementById('rri-render-count');
    if (countEl) {
      countEl.textContent = count.toString();
    }
  }

  public incrementRenderCount(): void {
    this.updateRenderCount(this.totalRenders + 1);
  }

  public unmount(): void {
    if (this.container) {
      this.container.remove();
      this.container = null;
    }

    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('mouseup', this.handleMouseUp);
  }
}
