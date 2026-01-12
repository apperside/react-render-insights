/**
 * DOM Picker - DevTools-style element picker for React components
 * Allows users to click on any element to inspect its React component
 */

import type { Fiber, FiberRoot, ComponentRenderInfo } from '../types';
import { findOwningComponentFiber, getComponentDisplayName, getComponentName, getDOMNode, isComponent, isUserComponent, type OwningComponentResult } from '../fiber-utils';
import { getComponentSource } from '../private-storage';
import { logger } from '../utils/logger';
import { FiberTag } from '../constants/fiber';

export interface PickerOptions {
  onPick?: (info: ComponentRenderInfo) => void;
  onActivate?: () => void;
  onDeactivate?: () => void;
}

export class DOMPicker {
  private isActive = false;
  private currentRoot: FiberRoot | null = null;
  private elementOverlay: HTMLElement | null = null;   // Blue overlay for picked element
  private componentOverlay: HTMLElement | null = null; // Green overlay for user component
  private hoverLabel: HTMLElement | null = null;
  private lastHoveredElement: HTMLElement | null = null;
  private lastResult: OwningComponentResult | null = null;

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
    this.lastResult = null;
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
    // Create component overlay (green dashed - for user component boundary)
    this.componentOverlay = document.createElement('div');
    this.componentOverlay.className = 'rri-picker-component-overlay';
    this.componentOverlay.style.cssText = `
      position: fixed;
      pointer-events: none;
      border: 2px dashed #10b981;
      background-color: rgba(16, 185, 129, 0.05);
      border-radius: 4px;
      z-index: 999996;
      display: none;
      transition: all 0.05s ease-out;
    `;

    // Create element overlay (blue solid - for picked element)
    this.elementOverlay = document.createElement('div');
    this.elementOverlay.className = 'rri-picker-element-overlay';
    this.elementOverlay.style.cssText = `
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
      top: -44px;
      left: 0;
      background-color: #10b981;
      color: white;
      padding: 4px 10px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      white-space: nowrap;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
      display: flex;
      flex-direction: column;
      gap: 2px;
    `;
    this.componentOverlay.appendChild(this.hoverLabel);

    document.body.appendChild(this.componentOverlay);
    document.body.appendChild(this.elementOverlay);
  }

  private removeHoverOverlay(): void {
    if (this.elementOverlay) {
      this.elementOverlay.remove();
      this.elementOverlay = null;
    }
    if (this.componentOverlay) {
      this.componentOverlay.remove();
      this.componentOverlay = null;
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
      this.showDualOverlay(target, null, null);
      return;
    }

    const result = findOwningComponentFiber(this.currentRoot.current, target, { preferUserComponent: true }) as OwningComponentResult;
    this.lastResult = result;

    if (result.userComponent) {
      this.showDualOverlay(target, result.userComponent, result.immediateComponent);
    } else {
      this.showDualOverlay(target, null, null);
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

    // Use cached result from handleMouseMove if available
    const result = this.lastResult || findOwningComponentFiber(this.currentRoot.current, target, { preferUserComponent: true }) as OwningComponentResult;

    if (result.userComponent) {
      const componentName = getComponentName(result.userComponent);

      // Check for Shift+click to open in IDE
      if (e.shiftKey) {
        const sourceLocation = this.getSourceLocation(result.userComponent);
        if (sourceLocation) {
          logger.info(`DOM Picker: Opening ${componentName} in IDE at ${sourceLocation.fileName}:${sourceLocation.lineNumber}`);
          this.openInIDE(sourceLocation.fileName, sourceLocation.lineNumber);
        } else {
          logger.warn(`DOM Picker: No source location found for ${componentName}`);
        }
        this.deactivate();
        return;
      }

      // Check if this is a native element (hostFiber is HostComponent and no intermediate component)
      const isNativeElement = result.hostFiber &&
        result.hostFiber.tag === FiberTag.HostComponent &&
        result.immediateComponent === result.userComponent;

      let nativeElementInfo: { type: string; source: string | null } | undefined;
      if (isNativeElement && result.hostFiber) {
        // Get native element info from the DOM element
        const elementType = result.hostFiber.type as string || target.tagName.toLowerCase();
        const sourceAttr = target.getAttribute('data-rri-source');
        nativeElementInfo = {
          type: elementType,
          source: sourceAttr,
        };
        logger.info(`DOM Picker: Native element <${elementType}> with source: ${sourceAttr || 'none'}`);
      }

      const componentInfo = this.createComponentInfo(result.userComponent, result.immediateComponent, nativeElementInfo);
      logger.info(`DOM Picker: Selected ${isNativeElement ? 'native element' : 'component'} ${componentInfo.componentName}`);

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

  /**
   * Show dual overlays: element (blue) and component (green)
   */
  private showDualOverlay(
    element: HTMLElement,
    userComponent: Fiber | null,
    immediateComponent: Fiber | null
  ): void {
    if (!this.elementOverlay || !this.componentOverlay || !this.hoverLabel) return;

    const elementRect = element.getBoundingClientRect();

    // Don't show overlay for zero-sized elements
    if (elementRect.width === 0 || elementRect.height === 0) {
      this.hideOverlay();
      return;
    }

    // Show element overlay (blue)
    this.elementOverlay.style.display = 'block';
    this.elementOverlay.style.top = `${elementRect.top}px`;
    this.elementOverlay.style.left = `${elementRect.left}px`;
    this.elementOverlay.style.width = `${elementRect.width}px`;
    this.elementOverlay.style.height = `${elementRect.height}px`;

    // Show component overlay (green) if we have a user component
    if (userComponent) {
      const componentDom = getDOMNode(userComponent);
      if (componentDom) {
        const componentRect = componentDom.getBoundingClientRect();
        this.componentOverlay.style.display = 'block';
        this.componentOverlay.style.top = `${componentRect.top}px`;
        this.componentOverlay.style.left = `${componentRect.left}px`;
        this.componentOverlay.style.width = `${componentRect.width}px`;
        this.componentOverlay.style.height = `${componentRect.height}px`;

        // Build label content
        const componentName = getComponentDisplayName(userComponent);
        const sourceLocation = this.getSourceLocation(userComponent);

        let labelHtml = `<span style="font-weight: 700;">${componentName}</span>`;
        if (sourceLocation) {
          labelHtml += `<span style="font-size: 10px; opacity: 0.9;">${sourceLocation.shortFileName}:${sourceLocation.lineNumber}</span>`;
        }
        labelHtml += `<span style="font-size: 9px; opacity: 0.7;">⇧+click to open in IDE</span>`;

        this.hoverLabel.innerHTML = labelHtml;

        // Adjust label position if it would go off-screen
        if (componentRect.top < 50) {
          this.hoverLabel.style.top = 'auto';
          this.hoverLabel.style.bottom = '-50px';
        } else {
          this.hoverLabel.style.top = '-50px';
          this.hoverLabel.style.bottom = 'auto';
        }
      } else {
        this.componentOverlay.style.display = 'none';
        this.hoverLabel.innerHTML = 'No React component';
      }
    } else {
      this.componentOverlay.style.display = 'none';
      this.hoverLabel.innerHTML = 'No React component';
    }
  }

  private hideOverlay(): void {
    if (this.elementOverlay) {
      this.elementOverlay.style.display = 'none';
    }
    if (this.componentOverlay) {
      this.componentOverlay.style.display = 'none';
    }
  }

  /**
   * Get source location for a component fiber
   */
  private getSourceLocation(fiber: Fiber): { fileName: string; lineNumber: number; shortFileName: string } | null {
    const componentName = getComponentName(fiber);

    // Check Babel plugin registration first
    const source = getComponentSource(componentName);
    if (source?.fileName) {
      return {
        fileName: source.fileName,
        lineNumber: source.lineNumber,
        shortFileName: source.fileName.split('/').pop() || source.fileName,
      };
    }

    // Fallback to React's _debugSource
    const debugSource = fiber._debugSource;
    if (debugSource?.fileName) {
      return {
        fileName: debugSource.fileName,
        lineNumber: debugSource.lineNumber,
        shortFileName: debugSource.fileName.split('/').pop() || debugSource.fileName,
      };
    }

    return null;
  }

  /**
   * Open file in IDE
   */
  private openInIDE(fileName: string, lineNumber: number): void {
    // Try VSCode first, then Cursor, then others
    const url = `vscode://file${fileName}:${lineNumber}:1`;
    window.open(url, '_blank');
  }

  private createComponentInfo(
    userFiber: Fiber,
    immediateFiber?: Fiber | null,
    nativeElementInfo?: { type: string; source: string | null }
  ): ComponentRenderInfo {
    return {
      fiber: userFiber,
      componentName: getComponentDisplayName(userFiber),
      changes: [],
      renderCount: 0,
      timestamp: Date.now(),
      didWork: false,
      reRenderReason: undefined,
      immediateComponent: immediateFiber ? getComponentDisplayName(immediateFiber) : undefined,
      componentPath: this.buildComponentPath(userFiber, immediateFiber),
      // Native element info (if picked element is a native DOM element)
      isNativeElement: !!nativeElementInfo,
      nativeElementType: nativeElementInfo?.type,
      nativeElementSource: nativeElementInfo?.source ?? undefined,
    };
  }

  /**
   * Build the component path from user component down to immediate component
   */
  private buildComponentPath(userFiber: Fiber, immediateFiber?: Fiber | null): string[] {
    const path: string[] = [];

    if (!immediateFiber || userFiber === immediateFiber) {
      path.push(getComponentName(userFiber));
      return path;
    }

    // Walk from immediate fiber up to user fiber to build path
    let current: Fiber | null = immediateFiber;
    const components: string[] = [];

    while (current && current !== userFiber) {
      try {
        if (isComponent(current)) {
          components.unshift(getComponentName(current));
        }
      } catch {
        // Skip invalid fibers
      }
      current = current.return;
    }

    // Add user component at the beginning
    path.push(getComponentName(userFiber));
    path.push(...components);

    return path;
  }

  /**
   * Clean up resources
   */
  public destroy(): void {
    this.deactivate();
    this.currentRoot = null;
  }
}
