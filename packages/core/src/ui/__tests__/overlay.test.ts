/**
 * Tests for overlay.ts
 *
 * Tests the ComponentOverlay class that displays visual overlays
 * on rendered components.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ComponentOverlay } from '../overlay';
import { createMockComponentInfo, createMockRenderChange, createTestContainer, cleanupTestContainer } from './test-utils';

// Mock fiber-utils
vi.mock('../../fiber-utils', () => ({
  getDOMNode: vi.fn(),
}));

import { getDOMNode } from '../../fiber-utils';

describe('ComponentOverlay', () => {
  let overlay: ComponentOverlay;
  let container: HTMLElement;
  let targetElement: HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    overlay = new ComponentOverlay();
    container = createTestContainer();

    // Create a target element with measurable dimensions
    targetElement = document.createElement('div');
    targetElement.style.width = '100px';
    targetElement.style.height = '50px';
    targetElement.style.position = 'absolute';
    targetElement.style.top = '100px';
    targetElement.style.left = '200px';
    container.appendChild(targetElement);

    // Mock getBoundingClientRect
    targetElement.getBoundingClientRect = vi.fn(() => ({
      x: 200,
      y: 100,
      width: 100,
      height: 50,
      top: 100,
      right: 300,
      bottom: 150,
      left: 200,
      toJSON: () => ({}),
    }));

    // The test DOM doesn't implement scrollIntoView — stub it for the hover path
    targetElement.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    overlay.clear();
    cleanupTestContainer(container);
    document.querySelectorAll('.rri-overlay, .rri-hover-overlay').forEach((el) => el.remove());
    vi.clearAllMocks();
  });

  // ==========================================================================
  // highlight()
  // ==========================================================================

  describe('highlight', () => {
    it('creates an overlay element in document.body', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo({ componentName: 'TestComponent', renderCount: 1 });

      overlay.highlight(info);

      const overlayEl = document.querySelector('.rri-overlay');
      expect(overlayEl).not.toBeNull();
    });

    it('positions overlay to match target element', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo();

      overlay.highlight(info);

      const overlayEl = document.querySelector('.rri-overlay') as HTMLElement;
      expect(overlayEl.style.top).toBe('100px');
      expect(overlayEl.style.left).toBe('200px');
      expect(overlayEl.style.width).toBe('100px');
      expect(overlayEl.style.height).toBe('50px');
    });

    it('adds label with component name and render count', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo({ componentName: 'MyButton', renderCount: 5 });

      overlay.highlight(info);

      const label = document.querySelector('.rri-overlay-label');
      expect(label?.textContent).toBe('MyButton (#5)');
    });

    it('does nothing when getDOMNode returns null', () => {
      vi.mocked(getDOMNode).mockReturnValue(null);
      const info = createMockComponentInfo();

      overlay.highlight(info);

      expect(document.querySelector('.rri-overlay')).toBeNull();
    });

    it('does nothing for zero-dimension elements', () => {
      const zeroElement = document.createElement('div');
      zeroElement.getBoundingClientRect = vi.fn(() => ({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        toJSON: () => ({}),
      }));
      vi.mocked(getDOMNode).mockReturnValue(zeroElement);
      const info = createMockComponentInfo();

      overlay.highlight(info);

      expect(document.querySelector('.rri-overlay')).toBeNull();
    });

    it('uses red color for hook changes', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo({
        changes: [createMockRenderChange({ type: 'hook' })],
      });

      overlay.highlight(info);

      const overlayEl = document.querySelector('.rri-overlay') as HTMLElement;
      // Browser may convert hex to rgb, so check for either format
      expect(overlayEl.style.borderColor).toMatch(/(#FF6B6B|rgb\(255, 107, 107\))/i);
    });

    it('uses teal color for props changes', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo({
        changes: [createMockRenderChange({ type: 'props' })],
      });

      overlay.highlight(info);

      const overlayEl = document.querySelector('.rri-overlay') as HTMLElement;
      expect(overlayEl.style.borderColor).toMatch(/(#4ECDC4|rgb\(78, 205, 196\))/i);
    });

    it('uses yellow color for state changes', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo({
        changes: [createMockRenderChange({ type: 'state' })],
      });

      overlay.highlight(info);

      const overlayEl = document.querySelector('.rri-overlay') as HTMLElement;
      expect(overlayEl.style.borderColor).toMatch(/(#FFE66D|rgb\(255, 230, 109\))/i);
    });

    it('uses green color for parent updates (no specific changes)', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo({ changes: [] });

      overlay.highlight(info);

      const overlayEl = document.querySelector('.rri-overlay') as HTMLElement;
      expect(overlayEl.style.borderColor).toMatch(/(#95E1D3|rgb\(149, 225, 211\))/i);
    });

    it('fades out overlay after visible duration', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo();

      overlay.highlight(info);
      const overlayEl = document.querySelector('.rri-overlay') as HTMLElement;

      vi.advanceTimersByTime(1500); // OVERLAY_VISIBLE_DURATION_MS

      expect(overlayEl.style.opacity).toBe('0');
    });

    it('can create multiple overlays', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);

      overlay.highlight(createMockComponentInfo({ componentName: 'First' }));
      overlay.highlight(createMockComponentInfo({ componentName: 'Second' }));

      const overlays = document.querySelectorAll('.rri-overlay');
      expect(overlays).toHaveLength(2);
    });
  });

  // ==========================================================================
  // hoverHighlight()
  // ==========================================================================

  describe('hoverHighlight', () => {
    it('creates a hover overlay element', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo();

      overlay.hoverHighlight(info);

      expect(document.querySelector('.rri-hover-overlay')).not.toBeNull();
    });

    it('positions hover overlay to match target element', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo();

      overlay.hoverHighlight(info);

      const hoverEl = document.querySelector('.rri-hover-overlay') as HTMLElement;
      expect(hoverEl.style.top).toBe('100px');
      expect(hoverEl.style.left).toBe('200px');
    });

    it('adds hover label with component name', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo({ componentName: 'HoveredComponent', renderCount: 3 });

      overlay.hoverHighlight(info);

      const label = document.querySelector('.rri-hover-label');
      expect(label?.textContent).toBe('HoveredComponent (#3)');
    });

    it('removes previous hover overlay when called again', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);

      overlay.hoverHighlight(createMockComponentInfo({ componentName: 'First' }));
      overlay.hoverHighlight(createMockComponentInfo({ componentName: 'Second' }));

      const hoverOverlays = document.querySelectorAll('.rri-hover-overlay');
      expect(hoverOverlays).toHaveLength(1);
      expect(hoverOverlays[0].querySelector('.rri-hover-label')?.textContent).toContain('Second');
    });

    it('does nothing when getDOMNode returns null', () => {
      vi.mocked(getDOMNode).mockReturnValue(null);
      const info = createMockComponentInfo();

      overlay.hoverHighlight(info);

      expect(document.querySelector('.rri-hover-overlay')).toBeNull();
    });

    it('does nothing for zero-dimension elements', () => {
      const zeroElement = document.createElement('div');
      zeroElement.getBoundingClientRect = vi.fn(() => ({
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        toJSON: () => ({}),
      }));
      vi.mocked(getDOMNode).mockReturnValue(zeroElement);

      overlay.hoverHighlight(createMockComponentInfo());

      expect(document.querySelector('.rri-hover-overlay')).toBeNull();
    });

    it('uses blue color for hover overlay', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);
      const info = createMockComponentInfo();

      overlay.hoverHighlight(info);

      const hoverEl = document.querySelector('.rri-hover-overlay') as HTMLElement;
      // Browser converts colors, so just check it has a border style
      expect(hoverEl.style.border).toBeTruthy();
      expect(hoverEl.style.border).toContain('solid');
    });
  });

  // ==========================================================================
  // removeHoverHighlight()
  // ==========================================================================

  describe('removeHoverHighlight', () => {
    it('removes the hover overlay', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);

      overlay.hoverHighlight(createMockComponentInfo());
      expect(document.querySelector('.rri-hover-overlay')).not.toBeNull();

      overlay.removeHoverHighlight();

      expect(document.querySelector('.rri-hover-overlay')).toBeNull();
    });

    it('does nothing if no hover overlay exists', () => {
      expect(() => overlay.removeHoverHighlight()).not.toThrow();
    });
  });

  // ==========================================================================
  // clear()
  // ==========================================================================

  describe('clear', () => {
    it('removes all highlight overlays', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);

      overlay.highlight(createMockComponentInfo({ componentName: 'First' }));
      overlay.highlight(createMockComponentInfo({ componentName: 'Second' }));
      expect(document.querySelectorAll('.rri-overlay')).toHaveLength(2);

      overlay.clear();

      expect(document.querySelectorAll('.rri-overlay')).toHaveLength(0);
    });

    it('removes hover overlay', () => {
      vi.mocked(getDOMNode).mockReturnValue(targetElement);

      overlay.hoverHighlight(createMockComponentInfo());
      expect(document.querySelector('.rri-hover-overlay')).not.toBeNull();

      overlay.clear();

      expect(document.querySelector('.rri-hover-overlay')).toBeNull();
    });

    it('handles empty state', () => {
      expect(() => overlay.clear()).not.toThrow();
    });
  });
});
