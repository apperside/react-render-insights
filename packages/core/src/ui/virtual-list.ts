/**
 * VirtualList - A reusable virtual scrolling component
 *
 * Only renders visible items plus a buffer, using spacer elements to maintain
 * correct scroll height. This provides O(1) rendering performance regardless
 * of list size.
 */

import { DEFAULT_VIRTUAL_LIST_BUFFER_SIZE } from '../constants';

export interface VirtualListConfig<T> {
  /** Container element to render the virtual list into */
  container: HTMLElement;
  /** Fixed height of each item in pixels */
  itemHeight: number;
  /** Number of items to render above/below visible area (default: 5) */
  bufferSize?: number;
  /** Render function for each item - returns HTML string */
  renderItem: (item: T, index: number) => string;
  /** Optional header HTML to render above the list */
  headerHtml?: string;
  /** Callback when an item is clicked */
  onItemClick?: (item: T, index: number, event: Event) => void;
  /** Callback when mouse enters an item */
  onItemMouseEnter?: (item: T, index: number, event: Event) => void;
  /** Callback when mouse leaves an item */
  onItemMouseLeave?: (item: T, index: number, event: Event) => void;
}

export class VirtualList<T> {
  private items: T[] = [];
  private scrollTop = 0;
  private containerHeight = 0;
  private rafId: number | null = null;
  private scrollContainer: HTMLElement | null = null;
  private contentContainer: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private lastRenderedRange: { start: number; end: number } | null = null;

  private readonly itemHeight: number;
  private readonly bufferSize: number;
  private readonly renderItem: (item: T, index: number) => string;
  private readonly headerHtml: string;

  constructor(private readonly config: VirtualListConfig<T>) {
    this.itemHeight = config.itemHeight;
    this.bufferSize = config.bufferSize ?? DEFAULT_VIRTUAL_LIST_BUFFER_SIZE;
    this.renderItem = config.renderItem;
    this.headerHtml = config.headerHtml ?? '';
    this.init();
  }

  private init(): void {
    this.createDOMStructure();
    this.attachEventListeners();
    this.observeResize();
  }

  private createDOMStructure(): void {
    this.config.container.innerHTML = `
      <div class="rri-virtual-scroll">
        ${this.headerHtml}
        <div class="rri-virtual-content"></div>
      </div>
    `;
    this.scrollContainer = this.config.container.querySelector('.rri-virtual-scroll');
    this.contentContainer = this.config.container.querySelector('.rri-virtual-content');
  }

  private attachEventListeners(): void {
    if (!this.scrollContainer) return;

    this.scrollContainer.addEventListener('scroll', this.handleScroll, { passive: true });
    this.scrollContainer.addEventListener('click', this.handleItemClick);
    this.scrollContainer.addEventListener('mouseenter', this.handleItemMouseEnter, true);
    this.scrollContainer.addEventListener('mouseleave', this.handleItemMouseLeave, true);
  }

  private observeResize(): void {
    if (!this.scrollContainer) return;

    this.resizeObserver = new ResizeObserver((entries) => {
      const newHeight = entries[0].contentRect.height;
      if (newHeight !== this.containerHeight) {
        this.containerHeight = newHeight;
        this.render();
      }
    });
    this.resizeObserver.observe(this.scrollContainer);
  }

  /**
   * Update the items in the list and re-render
   */
  setItems(items: T[]): void {
    this.items = items;
    this.lastRenderedRange = null; // Force re-render
    this.render();
    // Update indicators after render
    requestAnimationFrame(() => this.updateScrollIndicators());
  }

  /**
   * Get current items
   */
  getItems(): T[] {
    return this.items;
  }

  /**
   * Force a re-render (useful when item content changes but array is same)
   */
  refresh(): void {
    this.lastRenderedRange = null;
    this.render();
  }

  /**
   * Calculate which items should be visible based on scroll position
   * Uses fixed symmetric buffer for stable, predictable rendering
   */
  private getVisibleRange(): { start: number; end: number } {
    if (this.items.length === 0) {
      return { start: 0, end: 0 };
    }

    const visibleCount = Math.ceil(this.containerHeight / this.itemHeight);
    const firstVisibleIndex = Math.floor(this.scrollTop / this.itemHeight);

    // Simple symmetric buffer
    const start = Math.max(0, firstVisibleIndex - this.bufferSize);
    const end = Math.min(this.items.length, firstVisibleIndex + visibleCount + this.bufferSize);

    return { start, end };
  }

  /**
   * Check if we need to re-render based on visible range change
   */
  private shouldRender(newRange: { start: number; end: number }): boolean {
    if (!this.lastRenderedRange) return true;
    return (
      newRange.start !== this.lastRenderedRange.start ||
      newRange.end !== this.lastRenderedRange.end
    );
  }

  /**
   * Render visible items with spacers for correct scroll height
   */
  private render(): void {
    if (!this.contentContainer) return;

    const { start, end } = this.getVisibleRange();

    // Skip render if range hasn't changed
    if (!this.shouldRender({ start, end })) return;

    this.lastRenderedRange = { start, end };

    const totalHeight = this.items.length * this.itemHeight;
    const topPadding = start * this.itemHeight;
    const bottomPadding = Math.max(0, totalHeight - topPadding - (end - start) * this.itemHeight);

    const visibleItems = this.items.slice(start, end);
    const itemsHtml = visibleItems
      .map((item, localIdx) => {
        const globalIdx = start + localIdx;
        return `<div class="rri-virtual-item" data-index="${globalIdx}">${this.renderItem(item, globalIdx)}</div>`;
      })
      .join('');

    this.contentContainer.innerHTML = `
      <div class="rri-virtual-spacer-top" style="height: ${topPadding}px"></div>
      ${itemsHtml}
      <div class="rri-virtual-spacer-bottom" style="height: ${bottomPadding}px"></div>
    `;
  }

  /**
   * Handle scroll events with RAF throttling
   */
  private handleScroll = (): void => {
    if (this.rafId !== null) return;

    this.rafId = requestAnimationFrame(() => {
      this.scrollTop = this.scrollContainer?.scrollTop ?? 0;
      this.updateScrollIndicators();
      this.render();
      this.rafId = null;
    });
  };

  /**
   * Update visual indicators for scroll position (at top/bottom boundaries)
   */
  private updateScrollIndicators(): void {
    if (!this.scrollContainer) return;

    const maxScroll = this.scrollContainer.scrollHeight - this.scrollContainer.clientHeight;
    const atTop = this.scrollTop <= 0;
    const atBottom = this.scrollTop >= maxScroll - 1;

    this.scrollContainer.classList.toggle('rri-scroll-at-top', atTop);
    this.scrollContainer.classList.toggle('rri-scroll-at-bottom', atBottom);
    this.scrollContainer.classList.toggle('rri-scroll-has-more-above', !atTop);
    this.scrollContainer.classList.toggle('rri-scroll-has-more-below', !atBottom);
  };

  /**
   * Handle item clicks via event delegation
   */
  private handleItemClick = (e: Event): void => {
    if (!this.config.onItemClick) return;

    const target = e.target as HTMLElement;
    const itemEl = target.closest('.rri-virtual-item');
    if (!itemEl) return;

    const index = parseInt(itemEl.getAttribute('data-index') ?? '-1', 10);
    if (index >= 0 && index < this.items.length) {
      this.config.onItemClick(this.items[index], index, e);
    }
  };

  /**
   * Handle mouse enter via event delegation
   */
  private handleItemMouseEnter = (e: Event): void => {
    if (!this.config.onItemMouseEnter) return;

    const target = e.target as HTMLElement;
    const itemEl = target.closest('.rri-virtual-item');
    if (!itemEl) return;

    const index = parseInt(itemEl.getAttribute('data-index') ?? '-1', 10);
    if (index >= 0 && index < this.items.length) {
      this.config.onItemMouseEnter(this.items[index], index, e);
    }
  };

  /**
   * Handle mouse leave via event delegation
   */
  private handleItemMouseLeave = (e: Event): void => {
    if (!this.config.onItemMouseLeave) return;

    const target = e.target as HTMLElement;
    const itemEl = target.closest('.rri-virtual-item');
    if (!itemEl) return;

    const index = parseInt(itemEl.getAttribute('data-index') ?? '-1', 10);
    if (index >= 0 && index < this.items.length) {
      this.config.onItemMouseLeave(this.items[index], index, e);
    }
  };

  /**
   * Scroll to bring a specific index into view
   */
  scrollToIndex(index: number, behavior: ScrollBehavior = 'auto'): void {
    if (!this.scrollContainer || index < 0 || index >= this.items.length) return;

    const targetScrollTop = index * this.itemHeight;
    this.scrollContainer.scrollTo({ top: targetScrollTop, behavior });
  }

  /**
   * Scroll to bring a specific item into view (by reference)
   */
  scrollToItem(item: T, behavior: ScrollBehavior = 'auto'): void {
    const index = this.items.indexOf(item);
    if (index >= 0) {
      this.scrollToIndex(index, behavior);
    }
  }

  /**
   * Update the header HTML
   */
  setHeaderHtml(html: string): void {
    const header = this.scrollContainer?.querySelector('.rri-virtual-header');
    if (header) {
      header.innerHTML = html;
    }
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.scrollContainer) {
      this.scrollContainer.removeEventListener('scroll', this.handleScroll);
      this.scrollContainer.removeEventListener('click', this.handleItemClick);
      this.scrollContainer.removeEventListener('mouseenter', this.handleItemMouseEnter, true);
      this.scrollContainer.removeEventListener('mouseleave', this.handleItemMouseLeave, true);
    }

    this.scrollContainer = null;
    this.contentContainer = null;
    this.items = [];
    this.lastRenderedRange = null;
  }
}
