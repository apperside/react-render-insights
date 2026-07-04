/**
 * Tests for virtual-list.ts
 *
 * Tests the VirtualList class which provides O(1) rendering
 * for large lists using virtual scrolling.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { VirtualList, type VirtualListConfig } from '../virtual-list';
import { createTestContainer, cleanupTestContainer, MockResizeObserver } from './test-utils';

// Mock ResizeObserver
vi.stubGlobal('ResizeObserver', MockResizeObserver);

describe('VirtualList', () => {
  let container: HTMLElement;
  let virtualList: VirtualList<string>;

  const defaultConfig: VirtualListConfig<string> = {
    container: null as any, // Will be set in beforeEach
    itemHeight: 50,
    renderItem: (item, index) => `<span>${item}</span>`,
  };

  beforeEach(() => {
    container = createTestContainer();
    container.style.height = '200px';
    container.style.overflow = 'auto';
    defaultConfig.container = container;
    MockResizeObserver.reset();
  });

  afterEach(() => {
    if (virtualList) {
      virtualList.destroy();
    }
    cleanupTestContainer(container);
  });

  // ==========================================================================
  // Initialization
  // ==========================================================================

  describe('initialization', () => {
    it('creates DOM structure on construction', () => {
      virtualList = new VirtualList(defaultConfig);

      expect(container.querySelector('.rri-virtual-scroll')).not.toBeNull();
      expect(container.querySelector('.rri-virtual-content')).not.toBeNull();
    });

    it('renders header HTML when provided', () => {
      virtualList = new VirtualList({
        ...defaultConfig,
        headerHtml: '<div class="test-header">Header</div>',
      });

      const header = container.querySelector('.test-header');
      expect(header).not.toBeNull();
      expect(header?.textContent).toBe('Header');
    });

    it('sets up ResizeObserver for container', () => {
      virtualList = new VirtualList(defaultConfig);

      expect(MockResizeObserver.instances.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // setItems / getItems
  // ==========================================================================

  describe('setItems', () => {
    it('stores items', () => {
      virtualList = new VirtualList(defaultConfig);

      virtualList.setItems(['A', 'B', 'C']);

      expect(virtualList.getItems()).toEqual(['A', 'B', 'C']);
    });

    it('renders items', () => {
      virtualList = new VirtualList(defaultConfig);

      virtualList.setItems(['Item 1', 'Item 2', 'Item 3']);

      const items = container.querySelectorAll('.rri-virtual-item');
      expect(items.length).toBeGreaterThan(0);
    });

    it('uses renderItem function to generate content', () => {
      virtualList = new VirtualList({
        ...defaultConfig,
        renderItem: (item) => `<div class="custom">${item}</div>`,
      });

      virtualList.setItems(['Test']);

      const customEl = container.querySelector('.custom');
      expect(customEl).not.toBeNull();
      expect(customEl?.textContent).toBe('Test');
    });

    it('clears previous items when setting new ones', () => {
      virtualList = new VirtualList(defaultConfig);

      virtualList.setItems(['Old1', 'Old2']);
      virtualList.setItems(['New1']);

      expect(virtualList.getItems()).toEqual(['New1']);
    });
  });

  // ==========================================================================
  // Virtual rendering
  // ==========================================================================

  describe('virtual rendering', () => {
    it('creates spacer elements for scroll height', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(['A', 'B', 'C', 'D', 'E']);

      expect(container.querySelector('.rri-virtual-spacer-top')).not.toBeNull();
      expect(container.querySelector('.rri-virtual-spacer-bottom')).not.toBeNull();
    });

    it('adds data-index attribute to items', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(['A', 'B', 'C']);

      const items = container.querySelectorAll('.rri-virtual-item');
      expect(items[0]?.getAttribute('data-index')).toBe('0');
      expect(items[1]?.getAttribute('data-index')).toBe('1');
      expect(items[2]?.getAttribute('data-index')).toBe('2');
    });

    it('handles empty items array', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems([]);

      expect(virtualList.getItems()).toEqual([]);
      expect(container.querySelectorAll('.rri-virtual-item').length).toBe(0);
    });
  });

  // ==========================================================================
  // refresh
  // ==========================================================================

  describe('refresh', () => {
    it('forces re-render even when items are same', () => {
      virtualList = new VirtualList(defaultConfig);
      const items = ['A', 'B', 'C'];
      virtualList.setItems(items);

      // Modify renderItem to track calls
      let renderCount = 0;
      const trackedConfig: VirtualListConfig<string> = {
        ...defaultConfig,
        renderItem: (item) => {
          renderCount++;
          return `<span>${item}</span>`;
        },
      };
      virtualList.destroy();
      virtualList = new VirtualList(trackedConfig);
      virtualList.setItems(items);
      const initialCount = renderCount;

      virtualList.refresh();

      expect(renderCount).toBeGreaterThan(initialCount);
    });
  });

  // ==========================================================================
  // Event handlers
  // ==========================================================================

  describe('event handlers', () => {
    it('calls onItemClick when item is clicked', () => {
      const onItemClick = vi.fn();
      virtualList = new VirtualList({
        ...defaultConfig,
        onItemClick,
      });
      virtualList.setItems(['A', 'B', 'C']);

      const item = container.querySelector('.rri-virtual-item');
      item?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

      expect(onItemClick).toHaveBeenCalledTimes(1);
      expect(onItemClick).toHaveBeenCalledWith('A', 0, expect.any(MouseEvent));
    });

    it('calls onItemMouseEnter when mouse enters item', () => {
      const onItemMouseEnter = vi.fn();
      virtualList = new VirtualList({
        ...defaultConfig,
        onItemMouseEnter,
      });
      virtualList.setItems(['A', 'B', 'C']);

      const item = container.querySelector('.rri-virtual-item');
      item?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));

      expect(onItemMouseEnter).toHaveBeenCalledTimes(1);
    });

    it('calls onItemMouseLeave when mouse leaves item', () => {
      const onItemMouseLeave = vi.fn();
      virtualList = new VirtualList({
        ...defaultConfig,
        onItemMouseLeave,
      });
      virtualList.setItems(['A', 'B', 'C']);

      const item = container.querySelector('.rri-virtual-item');
      item?.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));

      expect(onItemMouseLeave).toHaveBeenCalledTimes(1);
    });

    it('does not call handlers when clicking outside items', () => {
      const onItemClick = vi.fn();
      virtualList = new VirtualList({
        ...defaultConfig,
        onItemClick,
      });
      virtualList.setItems(['A']);

      const spacer = container.querySelector('.rri-virtual-spacer-top');
      spacer?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

      expect(onItemClick).not.toHaveBeenCalled();
    });

    it('handles missing callback gracefully', () => {
      virtualList = new VirtualList(defaultConfig); // No callbacks
      virtualList.setItems(['A']);

      const item = container.querySelector('.rri-virtual-item');
      expect(() => {
        item?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }).not.toThrow();
    });
  });

  // ==========================================================================
  // scrollToIndex / scrollToItem
  // ==========================================================================

  describe('scrollToIndex', () => {
    it('scrolls to bring index into view', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(['A', 'B', 'C', 'D', 'E']);

      const scrollContainer = container.querySelector('.rri-virtual-scroll') as HTMLElement;
      scrollContainer.scrollTo = vi.fn() as unknown as typeof scrollContainer.scrollTo;

      virtualList.scrollToIndex(3);

      expect(scrollContainer.scrollTo).toHaveBeenCalledWith({
        top: 150, // 3 * 50 (itemHeight)
        behavior: 'auto',
      });
    });

    it('does nothing for invalid index', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(['A', 'B']);

      const scrollContainer = container.querySelector('.rri-virtual-scroll') as HTMLElement;
      scrollContainer.scrollTo = vi.fn() as unknown as typeof scrollContainer.scrollTo;

      virtualList.scrollToIndex(-1);
      virtualList.scrollToIndex(100);

      expect(scrollContainer.scrollTo).not.toHaveBeenCalled();
    });

    it('accepts scroll behavior parameter', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(['A', 'B', 'C']);

      const scrollContainer = container.querySelector('.rri-virtual-scroll') as HTMLElement;
      scrollContainer.scrollTo = vi.fn() as unknown as typeof scrollContainer.scrollTo;

      virtualList.scrollToIndex(1, 'smooth');

      expect(scrollContainer.scrollTo).toHaveBeenCalledWith({
        top: 50,
        behavior: 'smooth',
      });
    });
  });

  describe('scrollToItem', () => {
    it('scrolls to item by reference', () => {
      const items = ['A', 'B', 'C'];
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(items);

      const scrollContainer = container.querySelector('.rri-virtual-scroll') as HTMLElement;
      scrollContainer.scrollTo = vi.fn() as unknown as typeof scrollContainer.scrollTo;

      virtualList.scrollToItem(items[2]);

      expect(scrollContainer.scrollTo).toHaveBeenCalledWith({
        top: 100, // 2 * 50
        behavior: 'auto',
      });
    });

    it('does nothing if item not found', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(['A', 'B']);

      const scrollContainer = container.querySelector('.rri-virtual-scroll') as HTMLElement;
      scrollContainer.scrollTo = vi.fn() as unknown as typeof scrollContainer.scrollTo;

      virtualList.scrollToItem('NotInList');

      expect(scrollContainer.scrollTo).not.toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // destroy
  // ==========================================================================

  describe('destroy', () => {
    it('disconnects ResizeObserver', () => {
      virtualList = new VirtualList(defaultConfig);
      const disconnectSpy = vi.spyOn(MockResizeObserver.instances[0], 'disconnect');

      virtualList.destroy();

      expect(disconnectSpy).toHaveBeenCalled();
    });

    it('clears items', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(['A', 'B', 'C']);

      virtualList.destroy();

      expect(virtualList.getItems()).toEqual([]);
    });

    it('can be called multiple times safely', () => {
      virtualList = new VirtualList(defaultConfig);

      expect(() => {
        virtualList.destroy();
        virtualList.destroy();
      }).not.toThrow();
    });
  });

  // ==========================================================================
  // scroll indicators
  // ==========================================================================

  describe('scroll indicators', () => {
    it('scroll container receives scroll events', () => {
      virtualList = new VirtualList(defaultConfig);
      virtualList.setItems(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);

      const scrollContainer = container.querySelector('.rri-virtual-scroll') as HTMLElement;

      // Verify scroll container exists and can receive events
      expect(scrollContainer).not.toBeNull();
      expect(() => {
        scrollContainer.dispatchEvent(new Event('scroll'));
      }).not.toThrow();
    });
  });

  // ==========================================================================
  // Edge cases
  // ==========================================================================

  describe('edge cases', () => {
    it('handles very large item lists', () => {
      virtualList = new VirtualList(defaultConfig);
      const largeList = Array.from({ length: 10000 }, (_, i) => `Item ${i}`);

      expect(() => virtualList.setItems(largeList)).not.toThrow();
      expect(virtualList.getItems().length).toBe(10000);

      // Should only render visible items (buffer size ~8)
      const renderedItems = container.querySelectorAll('.rri-virtual-item');
      expect(renderedItems.length).toBeLessThan(50);
    });

    it('handles single item', () => {
      virtualList = new VirtualList(defaultConfig);

      virtualList.setItems(['Only One']);

      expect(container.querySelectorAll('.rri-virtual-item').length).toBe(1);
    });

    it('uses default buffer size from constants', () => {
      virtualList = new VirtualList({
        ...defaultConfig,
        bufferSize: undefined, // Should use default
      });
      virtualList.setItems(['A', 'B', 'C']);

      // Should render without error
      expect(container.querySelectorAll('.rri-virtual-item').length).toBeGreaterThan(0);
    });
  });
});
