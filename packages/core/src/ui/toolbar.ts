import { renderToolbar, type ToolbarData } from './template-engine';
import { logger } from '../utils/logger';
import { STORAGE_KEYS, DEFAULT_IDE } from '../constants';
import {
  getStoredBoolean,
  setStoredBoolean,
  getStoredString,
  setStoredString,
} from './shared-utils';

export class DebugToolbar {
  private container: HTMLElement | null = null;
  private isDragging = false;
  private offsetX = 0;
  private offsetY = 0;
  private highlightEnabled: boolean = getStoredBoolean(STORAGE_KEYS.HIGHLIGHT_ENABLED, true);
  private pickerEnabled = false;
  private isTrackingPaused: boolean = getStoredBoolean(STORAGE_KEYS.TRACKING_PAUSED, false);
  private totalRenders = 0;
  private selectedIDE: string = getStoredString(STORAGE_KEYS.SELECTED_IDE, DEFAULT_IDE);
  private isMinimized: boolean = getStoredBoolean(STORAGE_KEYS.TOOLBAR_MINIMIZED, false);

  private onToggleHighlight?: (enabled: boolean) => void;
  private onToggleInspector?: () => void;
  private onTogglePicker?: (enabled: boolean) => void;
  private onClear?: () => void;
  private onTogglePause?: (isPaused: boolean) => void;

  private readonly ideOptions = [
    { value: 'vscode', label: 'VSCode' },
    { value: 'cursor', label: 'Cursor' },
    { value: 'webstorm', label: 'WebStorm' },
    { value: 'sublime', label: 'Sublime' },
    { value: 'phpstorm', label: 'PhpStorm' },
    { value: 'idea', label: 'IntelliJ' },
  ];

  constructor(
    handlers: {
      onToggleHighlight?: (enabled: boolean) => void;
      onToggleInspector?: () => void;
      onTogglePicker?: (enabled: boolean) => void;
      onClear?: () => void;
      onTogglePause?: (isPaused: boolean) => void;
    } = {}
  ) {
    this.onToggleHighlight = handlers.onToggleHighlight;
    this.onToggleInspector = handlers.onToggleInspector;
    this.onTogglePicker = handlers.onTogglePicker;
    this.onClear = handlers.onClear;
    this.onTogglePause = handlers.onTogglePause;
  }

  public mount(): void {
    if (this.container) return;

    this.container = document.createElement('div');
    this.container.id = 'rri-toolbar';
    if (this.isMinimized) {
      this.container.classList.add('rri-toolbar-minimized');
    }

    document.body.appendChild(this.container);
    this.render();
    this.attachEventListeners();

    // Sync persisted state with main class on mount
    // Only call handlers if state differs from defaults
    if (!this.highlightEnabled) {
      this.onToggleHighlight?.(this.highlightEnabled);
    }
    if (this.isTrackingPaused) {
      this.onTogglePause?.(this.isTrackingPaused);
    }
  }

  private render(): void {
    if (!this.container) return;

    const data: ToolbarData = {
      isMinimized: this.isMinimized,
      highlightEnabled: this.highlightEnabled,
      pickerEnabled: this.pickerEnabled,
      isTrackingPaused: this.isTrackingPaused,
      selectedIDE: this.selectedIDE,
      ideOptions: this.ideOptions,
      totalRenders: this.totalRenders,
    };

    this.container.innerHTML = renderToolbar(data);
  }

  private attachEventListeners(): void {
    if (!this.container) return;

    // Event delegation for click events
    this.container.addEventListener('click', this.handleClick);

    // Event delegation for change events (select)
    this.container.addEventListener('change', this.handleChange);

    // Drag listeners
    this.container.addEventListener('mousedown', this.handleMouseDown);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('mouseup', this.handleMouseUp);
  }

  private handleClick = (e: Event): void => {
    const target = e.target as HTMLElement;
    const actionElement = target.closest('[data-action]');
    if (!actionElement) return;

    const action = actionElement.getAttribute('data-action');

    switch (action) {
      case 'minimize':
        e.stopPropagation();
        this.handleMinimizeClick();
        break;
      case 'toggle-highlight':
        this.handleHighlightClick();
        break;
      case 'toggle-picker':
        this.handlePickerClick();
        break;
      case 'toggle-inspector':
        this.handleInspectorClick();
        break;
      case 'clear':
        this.handleClearClick();
        break;
      case 'toggle-pause':
        this.handlePauseClick();
        break;
    }
  };

  private handleChange = (e: Event): void => {
    const target = e.target as HTMLElement;
    const actionElement = target.closest('[data-action]');
    if (!actionElement) return;

    const action = actionElement.getAttribute('data-action');

    if (action === 'ide-change') {
      this.handleIDEChange(e);
    }
  };

  private handleMinimizeClick(): void {
    this.isMinimized = !this.isMinimized;
    setStoredBoolean(STORAGE_KEYS.TOOLBAR_MINIMIZED, this.isMinimized);

    if (this.container) {
      this.container.classList.toggle('rri-toolbar-minimized', this.isMinimized);
      this.render();
    }
  }

  private handleIDEChange = (e: Event): void => {
    this.selectedIDE = (e.target as HTMLSelectElement).value;
    setStoredString(STORAGE_KEYS.SELECTED_IDE, this.selectedIDE);
    logger.debug(`IDE changed to: ${this.selectedIDE}`);
  };

  private handleHighlightClick = (): void => {
    this.highlightEnabled = !this.highlightEnabled;
    setStoredBoolean(STORAGE_KEYS.HIGHLIGHT_ENABLED, this.highlightEnabled);
    this.onToggleHighlight?.(this.highlightEnabled);
    this.render();
  };

  private handlePickerClick = (): void => {
    this.pickerEnabled = !this.pickerEnabled;
    this.onTogglePicker?.(this.pickerEnabled);
    this.render();
  };

  private handleInspectorClick = (): void => {
    this.onToggleInspector?.();
  };

  private handleClearClick = (): void => {
    this.onClear?.();
  };

  private handlePauseClick = (): void => {
    this.isTrackingPaused = !this.isTrackingPaused;
    setStoredBoolean(STORAGE_KEYS.TRACKING_PAUSED, this.isTrackingPaused);
    this.onTogglePause?.(this.isTrackingPaused);
    this.render();
  };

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

  public getSelectedIDE(): string {
    return this.selectedIDE;
  }

  public setPickerEnabled(enabled: boolean): void {
    this.pickerEnabled = enabled;
    this.render();
  }

  private updateRenderCountDisplay(): void {
    if (!this.container) return;
    const countElement = this.container.querySelector('[data-render-count]');
    if (countElement) {
      countElement.textContent = String(this.totalRenders);
    }
  }

  public updateRenderCount(count: number): void {
    this.totalRenders = count;
    this.updateRenderCountDisplay();
  }

  public incrementRenderCount(): void {
    this.totalRenders++;
    this.updateRenderCountDisplay();
  }

  public unmount(): void {
    if (this.container) {
      this.container.removeEventListener('click', this.handleClick);
      this.container.removeEventListener('change', this.handleChange);
      this.container.removeEventListener('mousedown', this.handleMouseDown);
      this.container.remove();
      this.container = null;
    }

    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('mouseup', this.handleMouseUp);
  }
}
