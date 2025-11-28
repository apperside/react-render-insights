/**
 * DOM Picker - DevTools-style element picker for React components
 * Allows users to click on any element to inspect its React component
 */

import type { Fiber, FiberRoot, ComponentRenderInfo } from '../types';
import { findOwningComponentFiber, getComponentDisplayName, getDOMNode } from '../fiber-utils';
import { logger } from '../utils/logger';

export interface PickerOptions {
  onPick?: (info: ComponentRenderInfo) => void;
  onActivate?: () => void;
  onDeactivate?: () => void;
}

export class DOMPicker {
  private isActive = false;
  private currentRoot: FiberRoot | null = null;
  private hoverOverlay: HTMLElement | null = null;
  private hoverLabel: HTMLElement | null = null;
  private lastHoveredElement: HTMLElement | null = null;

  private onPick?: (info: ComponentRenderInfo) => void;
  private onActivate?: () => void;
  private onDeactivate?: () => void;

  constructor(options: PickerOptions = {}) {
    this.onPick = options.onPick;
    this.onActivate = options.onActivate;
    this.onDeactivate = options.onDeactivate;

    // Bind event handlers
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleClick = this.handleClick.bind(this);
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }

  /**
   * Set the current fiber root to search from
   */
  public setRoot(root: FiberRoot): void {
    this.currentRoot = root;
  }

  /**
   * Check if picker mode is active
   */
  public getIsActive(): boolean {
    return this.isActive;
  }

  /**
   * Activate picker mode
   */
  public activate(): void {
    if (this.isActive) return;

    this.isActive = true;
    logger.info('DOM Picker activated');

    // Add picker class to body for cursor styling
    document.body.classList.add('rri-picker-active');

    // Create hover overlay element
    this.createHoverOverlay();

    // Add event listeners
    document.addEventListener('mousemove', this.handleMouseMove, true);
    document.addEventListener('click', this.handleClick, true);
    document.addEventListener('keydown', this.handleKeyDown, true);

    this.onActivate?.();
  }

  /**
   * Deactivate picker mode
   */
  public deactivate(): void {
    if (!this.isActive) return;

    this.isActive = false;
    logger.info('DOM Picker deactivated');

    // Remove picker class from body
    document.body.classList.remove('rri-picker-active');

    // Remove hover overlay
    this.removeHoverOverlay();

    // Remove event listeners
    document.removeEventListener('mousemove', this.handleMouseMove, true);
    document.removeEventListener('click', this.handleClick, true);
    document.removeEventListener('keydown', this.handleKeyDown, true);

    this.lastHoveredElement = null;
    this.onDeactivate?.();
  }

  /**
   * Toggle picker mode
   */
  public toggle(): void {
    if (this.isActive) {
      this.deactivate();
    } else {
      this.activate();
    }
  }

  private createHoverOverlay(): void {
    // Create overlay element
    this.hoverOverlay = document.createElement('div');
    this.hoverOverlay.className = 'rri-picker-overlay';
    this.hoverOverlay.style.cssText = `
      position: fixed;
      pointer-events: none;
      border: 2px solid #667eea;
      background-color: rgba(102, 126, 234, 0.1);
      border-radius: 4px;
      z-index: 999997;
      display: none;
      transition: all 0.05s ease-out;
    `;

    // Create label element
    this.hoverLabel = document.createElement('div');
    this.hoverLabel.className = 'rri-picker-label';
    this.hoverLabel.style.cssText = `
      position: absolute;
      top: -24px;
      left: 0;
      background-color: #667eea;
      color: white;
      padding: 2px 8px;
      border-radius: 3px;
      font-size: 11px;
      font-weight: 600;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      white-space: nowrap;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
    `;
    this.hoverOverlay.appendChild(this.hoverLabel);

    document.body.appendChild(this.hoverOverlay);
  }

  private removeHoverOverlay(): void {
    if (this.hoverOverlay) {
      this.hoverOverlay.remove();
      this.hoverOverlay = null;
      this.hoverLabel = null;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    const target = e.target as HTMLElement;

    // Ignore RRI UI elements
    if (this.isRRIElement(target)) {
      this.hideOverlay();
      return;
    }

    // Skip if hovering over the same element
    if (target === this.lastHoveredElement) return;
    this.lastHoveredElement = target;

    // Find the React component that owns this element
    if (!this.currentRoot) {
      this.showOverlayForElement(target, 'No React root');
      return;
    }

    const componentFiber = findOwningComponentFiber(this.currentRoot.current, target);

    if (componentFiber) {
      const componentName = getComponentDisplayName(componentFiber);
      // Get the DOM node of the component (may be different from clicked element)
      const componentDomNode = getDOMNode(componentFiber);
      this.showOverlayForElement(componentDomNode || target, componentName);
    } else {
      this.showOverlayForElement(target, 'No React component');
    }
  }

  private handleClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;

    // Ignore RRI UI elements
    if (this.isRRIElement(target)) {
      return;
    }

    // Prevent default click behavior
    e.preventDefault();
    e.stopPropagation();

    if (!this.currentRoot) {
      logger.warn('DOM Picker: No React root available');
      this.deactivate();
      return;
    }

    const componentFiber = findOwningComponentFiber(this.currentRoot.current, target);

    if (componentFiber) {
      const componentInfo = this.createComponentInfo(componentFiber);
      logger.info(`DOM Picker: Selected component ${componentInfo.componentName}`);

      // Deactivate picker mode
      this.deactivate();

      // Notify callback
      this.onPick?.(componentInfo);
    } else {
      logger.warn('DOM Picker: No React component found for clicked element');
      // Still deactivate, but don't call onPick
      this.deactivate();
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      logger.info('DOM Picker: Cancelled via ESC');
      this.deactivate();
    }
  }

  private isRRIElement(element: HTMLElement): boolean {
    // Check if element or any ancestor is part of RRI UI
    let current: HTMLElement | null = element;
    while (current) {
      if (
        current.id === 'rri-toolbar' ||
        current.id === 'rri-inspector' ||
        current.classList.contains('rri-picker-overlay') ||
        current.classList.contains('rri-overlay') ||
        current.classList.contains('rri-hover-overlay')
      ) {
        return true;
      }
      current = current.parentElement;
    }
    return false;
  }

  private showOverlayForElement(element: HTMLElement, label: string): void {
    if (!this.hoverOverlay || !this.hoverLabel) return;

    const rect = element.getBoundingClientRect();

    // Don't show overlay for zero-sized elements
    if (rect.width === 0 || rect.height === 0) {
      this.hideOverlay();
      return;
    }

    this.hoverOverlay.style.display = 'block';
    this.hoverOverlay.style.top = `${rect.top}px`;
    this.hoverOverlay.style.left = `${rect.left}px`;
    this.hoverOverlay.style.width = `${rect.width}px`;
    this.hoverOverlay.style.height = `${rect.height}px`;

    this.hoverLabel.textContent = label;

    // Adjust label position if it would go off-screen
    if (rect.top < 24) {
      this.hoverLabel.style.top = 'auto';
      this.hoverLabel.style.bottom = '-24px';
    } else {
      this.hoverLabel.style.top = '-24px';
      this.hoverLabel.style.bottom = 'auto';
    }
  }

  private hideOverlay(): void {
    if (this.hoverOverlay) {
      this.hoverOverlay.style.display = 'none';
    }
  }

  private createComponentInfo(fiber: Fiber): ComponentRenderInfo {
    return {
      fiber,
      componentName: getComponentDisplayName(fiber),
      changes: [],
      renderCount: 0,
      timestamp: Date.now(),
      didWork: false,
      reRenderReason: undefined,
    };
  }

  /**
   * Clean up resources
   */
  public destroy(): void {
    this.deactivate();
    this.currentRoot = null;
  }
}
