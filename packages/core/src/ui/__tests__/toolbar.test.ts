/**
 * Tests for toolbar.ts
 *
 * Tests the DebugToolbar class which provides the floating toolbar UI.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DebugToolbar } from '../toolbar';
import { createMockStorage, createTestContainer, cleanupTestContainer, simulateClick, simulateMouseDown, simulateMouseMove, simulateMouseUp } from './test-utils';
import { STORAGE_KEYS } from '../../constants';

// Mock template-engine
vi.mock('../template-engine', () => ({
  renderToolbar: vi.fn((data) => `
    <div class="rri-toolbar-content">
      <button data-action="minimize">-</button>
      <button data-action="toggle-highlight" class="${data.highlightEnabled ? 'active' : ''}">Highlight</button>
      <button data-action="toggle-picker" class="${data.pickerEnabled ? 'active' : ''}">Picker</button>
      <button data-action="toggle-inspector">Inspector</button>
      <button data-action="toggle-pause" class="${data.isTrackingPaused ? 'active' : ''}">Pause</button>
      <button data-action="clear">Clear</button>
      <select data-action="ide-change">
        <option value="vscode" ${data.selectedIDE === 'vscode' ? 'selected' : ''}>VSCode</option>
        <option value="cursor" ${data.selectedIDE === 'cursor' ? 'selected' : ''}>Cursor</option>
      </select>
      <span data-render-count>${data.totalRenders}</span>
    </div>
  `),
}));

// Setup localStorage mock
const mockStorage = createMockStorage();
vi.stubGlobal('localStorage', mockStorage);

describe('DebugToolbar', () => {
  let toolbar: DebugToolbar;

  beforeEach(() => {
    mockStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (toolbar) {
      toolbar.unmount();
    }
    // Clean up any remaining toolbars
    document.querySelectorAll('#rri-toolbar').forEach((el) => el.remove());
  });

  // ==========================================================================
  // Constructor & mount
  // ==========================================================================

  describe('mount', () => {
    it('creates toolbar container in document.body', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      expect(document.getElementById('rri-toolbar')).not.toBeNull();
    });

    it('only mounts once', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();
      toolbar.mount();

      const toolbars = document.querySelectorAll('#rri-toolbar');
      expect(toolbars.length).toBe(1);
    });

    it('renders toolbar content', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      const content = document.querySelector('.rri-toolbar-content');
      expect(content).not.toBeNull();
    });

    it('applies minimized class if stored preference is minimized', () => {
      mockStorage.setItem(STORAGE_KEYS.TOOLBAR_MINIMIZED, 'true');

      toolbar = new DebugToolbar();
      toolbar.mount();

      expect(document.getElementById('rri-toolbar')?.classList.contains('rri-toolbar-minimized')).toBe(true);
    });

    it('calls onToggleHighlight with false if highlight is disabled in storage', () => {
      mockStorage.setItem(STORAGE_KEYS.HIGHLIGHT_ENABLED, 'false');
      const onToggleHighlight = vi.fn();

      toolbar = new DebugToolbar({ onToggleHighlight });
      toolbar.mount();

      expect(onToggleHighlight).toHaveBeenCalledWith(false);
    });

    it('calls onTogglePause if tracking is paused in storage', () => {
      mockStorage.setItem(STORAGE_KEYS.TRACKING_PAUSED, 'true');
      const onTogglePause = vi.fn();

      toolbar = new DebugToolbar({ onTogglePause });
      toolbar.mount();

      expect(onTogglePause).toHaveBeenCalledWith(true);
    });
  });

  // ==========================================================================
  // Toggle handlers
  // ==========================================================================

  describe('toggle highlight', () => {
    it('calls onToggleHighlight when highlight button clicked', () => {
      const onToggleHighlight = vi.fn();
      toolbar = new DebugToolbar({ onToggleHighlight });
      toolbar.mount();

      simulateClick(document.body, '[data-action="toggle-highlight"]');

      expect(onToggleHighlight).toHaveBeenCalled();
    });

    it('toggles highlight state', () => {
      const onToggleHighlight = vi.fn();
      toolbar = new DebugToolbar({ onToggleHighlight });
      toolbar.mount();

      // Initial state is true (enabled)
      simulateClick(document.body, '[data-action="toggle-highlight"]');
      expect(onToggleHighlight).toHaveBeenCalledWith(false);

      simulateClick(document.body, '[data-action="toggle-highlight"]');
      expect(onToggleHighlight).toHaveBeenCalledWith(true);
    });

    it('persists highlight state to localStorage', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      simulateClick(document.body, '[data-action="toggle-highlight"]');

      expect(mockStorage.getItem(STORAGE_KEYS.HIGHLIGHT_ENABLED)).toBe('false');
    });
  });

  describe('toggle picker', () => {
    it('calls onTogglePicker when picker button clicked', () => {
      const onTogglePicker = vi.fn();
      toolbar = new DebugToolbar({ onTogglePicker });
      toolbar.mount();

      simulateClick(document.body, '[data-action="toggle-picker"]');

      expect(onTogglePicker).toHaveBeenCalledWith(true);
    });

    it('toggles picker state', () => {
      const onTogglePicker = vi.fn();
      toolbar = new DebugToolbar({ onTogglePicker });
      toolbar.mount();

      simulateClick(document.body, '[data-action="toggle-picker"]');
      expect(onTogglePicker).toHaveBeenLastCalledWith(true);

      simulateClick(document.body, '[data-action="toggle-picker"]');
      expect(onTogglePicker).toHaveBeenLastCalledWith(false);
    });
  });

  describe('toggle inspector', () => {
    it('calls onToggleInspector when inspector button clicked', () => {
      const onToggleInspector = vi.fn();
      toolbar = new DebugToolbar({ onToggleInspector });
      toolbar.mount();

      simulateClick(document.body, '[data-action="toggle-inspector"]');

      expect(onToggleInspector).toHaveBeenCalled();
    });
  });

  describe('toggle pause', () => {
    it('calls onTogglePause when pause button clicked', () => {
      const onTogglePause = vi.fn();
      toolbar = new DebugToolbar({ onTogglePause });
      toolbar.mount();

      simulateClick(document.body, '[data-action="toggle-pause"]');

      expect(onTogglePause).toHaveBeenCalledWith(true);
    });

    it('persists pause state to localStorage', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      simulateClick(document.body, '[data-action="toggle-pause"]');

      expect(mockStorage.getItem(STORAGE_KEYS.TRACKING_PAUSED)).toBe('true');
    });
  });

  describe('clear', () => {
    it('calls onClear when clear button clicked', () => {
      const onClear = vi.fn();
      toolbar = new DebugToolbar({ onClear });
      toolbar.mount();

      simulateClick(document.body, '[data-action="clear"]');

      expect(onClear).toHaveBeenCalled();
    });
  });

  describe('minimize', () => {
    it('toggles minimized state when minimize button clicked', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      const toolbarEl = document.getElementById('rri-toolbar');
      expect(toolbarEl?.classList.contains('rri-toolbar-minimized')).toBe(false);

      simulateClick(document.body, '[data-action="minimize"]');

      expect(toolbarEl?.classList.contains('rri-toolbar-minimized')).toBe(true);
    });

    it('persists minimized state to localStorage', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      simulateClick(document.body, '[data-action="minimize"]');

      expect(mockStorage.getItem(STORAGE_KEYS.TOOLBAR_MINIMIZED)).toBe('true');
    });
  });

  // ==========================================================================
  // IDE selection
  // ==========================================================================

  describe('IDE selection', () => {
    it('stores selected IDE in localStorage on change', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      const select = document.querySelector('[data-action="ide-change"]') as HTMLSelectElement;
      select.value = 'cursor';
      select.dispatchEvent(new Event('change', { bubbles: true }));

      expect(mockStorage.getItem(STORAGE_KEYS.SELECTED_IDE)).toBe('cursor');
    });

    it('returns current IDE via getSelectedIDE', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      expect(toolbar.getSelectedIDE()).toBe('vscode'); // Default

      const select = document.querySelector('[data-action="ide-change"]') as HTMLSelectElement;
      select.value = 'cursor';
      select.dispatchEvent(new Event('change', { bubbles: true }));

      expect(toolbar.getSelectedIDE()).toBe('cursor');
    });
  });

  // ==========================================================================
  // Render count
  // ==========================================================================

  describe('render count', () => {
    it('updates render count display', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      toolbar.updateRenderCount(42);

      const countEl = document.querySelector('[data-render-count]');
      expect(countEl?.textContent).toBe('42');
    });

    it('increments render count', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      toolbar.updateRenderCount(10);
      toolbar.incrementRenderCount();
      toolbar.incrementRenderCount();

      const countEl = document.querySelector('[data-render-count]');
      expect(countEl?.textContent).toBe('12');
    });
  });

  // ==========================================================================
  // setPickerEnabled
  // ==========================================================================

  describe('setPickerEnabled', () => {
    it('updates picker state and re-renders', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      toolbar.setPickerEnabled(true);

      // Template should be re-rendered with pickerEnabled true
      const pickerBtn = document.querySelector('[data-action="toggle-picker"]');
      expect(pickerBtn?.classList.contains('active')).toBe(true);
    });
  });

  // ==========================================================================
  // Dragging
  // ==========================================================================

  describe('dragging', () => {
    it('adds dragging class on mousedown', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      const toolbarEl = document.getElementById('rri-toolbar') as HTMLElement;
      simulateMouseDown(toolbarEl, 100, 100);

      expect(toolbarEl.classList.contains('dragging')).toBe(true);
    });

    it('does not drag when clicking on buttons', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      const button = document.querySelector('[data-action="toggle-highlight"]') as HTMLElement;
      button.dispatchEvent(
        new MouseEvent('mousedown', { bubbles: true, clientX: 100, clientY: 100 })
      );

      const toolbarEl = document.getElementById('rri-toolbar') as HTMLElement;
      expect(toolbarEl.classList.contains('dragging')).toBe(false);
    });

    it('removes dragging class on mouseup', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      const toolbarEl = document.getElementById('rri-toolbar') as HTMLElement;
      simulateMouseDown(toolbarEl, 100, 100);
      expect(toolbarEl.classList.contains('dragging')).toBe(true);

      simulateMouseUp(document.body, 150, 150);
      expect(toolbarEl.classList.contains('dragging')).toBe(false);
    });

    it('updates position on mousemove while dragging', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      const toolbarEl = document.getElementById('rri-toolbar') as HTMLElement;
      // Mock getBoundingClientRect
      toolbarEl.getBoundingClientRect = vi.fn(() => ({
        x: 0,
        y: 0,
        width: 200,
        height: 50,
        top: 0,
        right: 200,
        bottom: 50,
        left: 0,
        toJSON: () => ({}),
      }));

      simulateMouseDown(toolbarEl, 100, 25);
      simulateMouseMove(document.body, 200, 100);

      expect(toolbarEl.style.left).toBe('100px'); // 200 - 100 (offsetX)
      expect(toolbarEl.style.top).toBe('75px'); // 100 - 25 (offsetY)
    });
  });

  // ==========================================================================
  // unmount
  // ==========================================================================

  describe('unmount', () => {
    it('removes toolbar from DOM', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();
      expect(document.getElementById('rri-toolbar')).not.toBeNull();

      toolbar.unmount();

      expect(document.getElementById('rri-toolbar')).toBeNull();
    });

    it('can be called multiple times safely', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      expect(() => {
        toolbar.unmount();
        toolbar.unmount();
      }).not.toThrow();
    });
  });

  // ==========================================================================
  // Edge cases
  // ==========================================================================

  describe('edge cases', () => {
    it('handles no callbacks gracefully', () => {
      toolbar = new DebugToolbar({}); // No callbacks
      toolbar.mount();

      expect(() => {
        simulateClick(document.body, '[data-action="toggle-highlight"]');
        simulateClick(document.body, '[data-action="toggle-picker"]');
        simulateClick(document.body, '[data-action="toggle-inspector"]');
        simulateClick(document.body, '[data-action="clear"]');
        simulateClick(document.body, '[data-action="toggle-pause"]');
      }).not.toThrow();
    });

    it('clicks on elements without data-action are ignored', () => {
      toolbar = new DebugToolbar();
      toolbar.mount();

      const content = document.querySelector('.rri-toolbar-content') as HTMLElement;
      expect(() => {
        content.click();
      }).not.toThrow();
    });
  });
});
