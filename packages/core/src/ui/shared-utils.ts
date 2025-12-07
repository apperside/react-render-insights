/**
 * Shared UI utilities
 *
 * This file contains common patterns extracted from UI components
 * to reduce duplication and improve maintainability.
 */

import { getComponentName } from '../fiber-utils';
import { getComponentSource } from '../private-storage';
import type { Fiber } from '../types';
import {
  IDE_URL_SCHEMES,
  DEFAULT_IDE,
  STORAGE_KEYS,
  OVERLAY_VISIBLE_DURATION_MS,
  OVERLAY_FADE_DURATION_MS,
  PICKER_LABEL_MIN_TOP_SPACE_PX,
} from '../constants';

// =============================================================================
// HTML ESCAPING
// =============================================================================

/**
 * Escape HTML special characters to prevent XSS
 *
 * @param str - String to escape
 * @returns HTML-safe string
 *
 * @example
 * ```typescript
 * escapeHtml('<script>alert("xss")</script>');
 * // Returns: '&lt;script&gt;alert("xss")&lt;/script&gt;'
 * ```
 */
export function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// =============================================================================
// SOURCE LOCATION RESOLUTION
// =============================================================================

/**
 * Source location information for a component
 */
export interface SourceLocation {
  fileName: string;
  lineNumber: number;
  shortFileName: string;
  /** True if this is the component definition, false if it's JSX usage */
  isDefinition?: boolean;
  /** Tooltip text for the source link */
  title?: string;
}

/**
 * Get the source location for a component
 *
 * Tries multiple strategies:
 * 1. Babel plugin registration (component definition)
 * 2. React's _debugSource (JSX usage location)
 *
 * @param fiber - Fiber node or component name
 * @returns Source location or null if not available
 */
export function getSourceLocation(fiber: Fiber): SourceLocation | null {
  const componentName = getComponentName(fiber);
  const baseComponentName = componentName.split(' (')[0];

  // Strategy 1: Check Babel plugin registration (component definition)
  const componentSource = getComponentSource(baseComponentName);
  if (componentSource?.fileName) {
    return {
      fileName: componentSource.fileName,
      lineNumber: componentSource.lineNumber,
      shortFileName: componentSource.fileName.split('/').pop() || componentSource.fileName,
      isDefinition: true,
      title: 'Click to open component definition in IDE',
    };
  }

  // Strategy 2: Check React's _debugSource (JSX usage location)
  const debugSource = (fiber as any)._debugSource;
  if (debugSource?.fileName) {
    return {
      fileName: debugSource.fileName,
      lineNumber: debugSource.lineNumber || 1,
      shortFileName: debugSource.fileName.split('/').pop() || debugSource.fileName,
      isDefinition: false,
      title: 'JSX usage location (component definition not tracked)',
    };
  }

  return null;
}

// =============================================================================
// IDE INTEGRATION
// =============================================================================

/**
 * Get the currently selected IDE from localStorage
 */
export function getSelectedIDE(): string {
  return localStorage.getItem(STORAGE_KEYS.SELECTED_IDE) || DEFAULT_IDE;
}

/**
 * Set the selected IDE in localStorage
 */
export function setSelectedIDE(ide: string): void {
  localStorage.setItem(STORAGE_KEYS.SELECTED_IDE, ide);
}

/**
 * Build a URL to open a file in an IDE
 *
 * @param ide - IDE identifier (vscode, cursor, webstorm, etc.)
 * @param fileName - Absolute file path
 * @param lineNumber - Line number to navigate to
 * @param column - Column number (defaults to 1)
 * @returns URL string for the IDE
 */
export function buildIDEUrl(
  ide: string,
  fileName: string,
  lineNumber: number,
  column: number = 1
): string {
  const schemeBuilder = IDE_URL_SCHEMES[ide] || IDE_URL_SCHEMES[DEFAULT_IDE];
  return schemeBuilder(fileName, lineNumber, column);
}

/**
 * Open a file in the configured IDE
 *
 * @param fileName - Absolute file path
 * @param lineNumber - Line number to navigate to
 * @param preferredIDE - Optional IDE override (defaults to stored preference)
 */
export function openInIDE(
  fileName: string,
  lineNumber: number,
  preferredIDE?: string
): void {
  const ide = preferredIDE || getSelectedIDE();
  const url = buildIDEUrl(ide, fileName, lineNumber);

  // Use location.href for better compatibility with IDE protocol handlers
  window.location.href = url;

  console.log(`[React Render Insights] Opening in ${ide}: ${fileName}:${lineNumber}`);
}

// =============================================================================
// LOCALSTORAGE PERSISTENCE
// =============================================================================

/**
 * Get a boolean value from localStorage
 *
 * @param key - Storage key
 * @param defaultValue - Default value if not set
 */
export function getStoredBoolean(key: string, defaultValue: boolean): boolean {
  const stored = localStorage.getItem(key);
  if (stored === null) return defaultValue;
  return stored === 'true';
}

/**
 * Set a boolean value in localStorage
 */
export function setStoredBoolean(key: string, value: boolean): void {
  localStorage.setItem(key, String(value));
}

/**
 * Get a string value from localStorage
 */
export function getStoredString(key: string, defaultValue: string): string {
  return localStorage.getItem(key) || defaultValue;
}

/**
 * Set a string value in localStorage
 */
export function setStoredString(key: string, value: string): void {
  localStorage.setItem(key, value);
}

// =============================================================================
// OVERLAY POSITIONING
// =============================================================================

/**
 * Position an overlay element to cover a target element
 *
 * @param overlay - Overlay element to position
 * @param rect - Bounding rect of target element
 */
export function positionOverlay(overlay: HTMLElement, rect: DOMRect): void {
  overlay.style.position = 'fixed';
  overlay.style.top = `${rect.top}px`;
  overlay.style.left = `${rect.left}px`;
  overlay.style.width = `${rect.width}px`;
  overlay.style.height = `${rect.height}px`;
  overlay.style.pointerEvents = 'none';
}

/**
 * Position a label relative to its parent overlay
 *
 * @param label - Label element
 * @param parentRect - Bounding rect of parent element
 * @param offset - Offset from top (negative = above)
 */
export function positionLabel(
  label: HTMLElement,
  parentRect: DOMRect,
  offset: number = -24
): void {
  // Check if there's enough space above
  if (parentRect.top < PICKER_LABEL_MIN_TOP_SPACE_PX) {
    // Position below instead
    label.style.top = 'auto';
    label.style.bottom = `${offset}px`;
  } else {
    // Position above
    label.style.top = `${offset}px`;
    label.style.bottom = 'auto';
  }
}

// =============================================================================
// OVERLAY LIFECYCLE
// =============================================================================

/**
 * Create a temporary overlay that fades out and removes itself
 *
 * @param overlay - Overlay element
 * @param visibleMs - How long to stay visible
 * @param fadeMs - How long to fade out
 * @param onRemove - Optional callback when removed
 */
export function createTemporaryOverlay(
  overlay: HTMLElement,
  visibleMs: number = OVERLAY_VISIBLE_DURATION_MS,
  fadeMs: number = OVERLAY_FADE_DURATION_MS,
  onRemove?: () => void
): void {
  document.body.appendChild(overlay);

  setTimeout(() => {
    overlay.style.transition = `opacity ${fadeMs}ms ease-out`;
    overlay.style.opacity = '0';

    setTimeout(() => {
      overlay.remove();
      onRemove?.();
    }, fadeMs);
  }, visibleMs);
}

// =============================================================================
// EVENT DELEGATION
// =============================================================================

/**
 * Find the action element from a click event target
 *
 * Walks up the DOM tree to find the closest element with a data-action attribute
 *
 * @param target - Event target element
 * @returns Object with action name and element, or null if not found
 */
export function findActionElement(
  target: EventTarget | null
): { action: string; element: HTMLElement } | null {
  if (!(target instanceof HTMLElement)) return null;

  const actionElement = target.closest('[data-action]') as HTMLElement | null;
  if (!actionElement) return null;

  const action = actionElement.getAttribute('data-action');
  if (!action) return null;

  return { action, element: actionElement };
}

/**
 * Create an event delegation handler for data-action attributes
 *
 * @param handlers - Map of action names to handler functions
 * @returns Event handler function
 *
 * @example
 * ```typescript
 * const handleClick = createActionHandler({
 *   'close': () => this.hide(),
 *   'toggle': (e, el) => el.classList.toggle('active'),
 * });
 * container.addEventListener('click', handleClick);
 * ```
 */
export function createActionHandler(
  handlers: Record<string, (event: Event, element: HTMLElement) => void>
): (event: Event) => void {
  return (event: Event) => {
    const result = findActionElement(event.target);
    if (!result) return;

    const handler = handlers[result.action];
    if (handler) {
      handler(event, result.element);
    }
  };
}

// =============================================================================
// CLEANUP UTILITIES
// =============================================================================

/**
 * Remove an element and all its event listeners by replacing it with a clone
 *
 * Note: This is a deep clone approach that removes all listeners
 */
export function removeWithListeners(element: HTMLElement): void {
  element.remove();
}

/**
 * Create a cleanup function that tracks multiple cleanup callbacks
 *
 * @returns Object with add and cleanup methods
 *
 * @example
 * ```typescript
 * const cleanup = createCleanup();
 * cleanup.add(() => element.removeEventListener('click', handler));
 * cleanup.add(() => subscription.unsubscribe());
 * // Later...
 * cleanup.run(); // Runs all cleanup functions
 * ```
 */
export function createCleanup(): {
  add: (fn: () => void) => void;
  run: () => void;
} {
  const cleanupFns: (() => void)[] = [];

  return {
    add: (fn: () => void) => cleanupFns.push(fn),
    run: () => {
      cleanupFns.forEach((fn) => {
        try {
          fn();
        } catch (e) {
          console.error('[React Render Insights] Cleanup error:', e);
        }
      });
      cleanupFns.length = 0;
    },
  };
}

// =============================================================================
// DOM UTILITIES
// =============================================================================

/**
 * Check if an element is part of the React Render Insights UI
 *
 * @param element - Element to check
 * @returns True if element is part of RRI UI
 */
export function isRRIElement(element: HTMLElement): boolean {
  return (
    element.closest('.rri-toolbar') !== null ||
    element.closest('.rri-inspector') !== null ||
    element.closest('.rri-overlay') !== null ||
    element.closest('.rri-picker-overlay') !== null ||
    element.id === 'react-render-insights-root'
  );
}

/**
 * Check if an element has zero dimensions (invisible)
 *
 * @param rect - Bounding rect of element
 * @returns True if element has no visible area
 */
export function hasZeroDimensions(rect: DOMRect): boolean {
  return rect.width === 0 || rect.height === 0;
}
