/**
 * CSS injection utility for runtime style injection
 * Injects styles into the document head when the library initializes
 */

const STYLE_ID = 'react-render-insights-styles';

let stylesInjected = false;

/**
 * Inject CSS styles into the document head
 * This is called automatically when init() is called
 *
 * @param css - The CSS string to inject
 */
export function injectStyles(css: string): void {
  // Only inject once
  if (stylesInjected) {
    return;
  }

  // Skip if not in browser environment
  if (typeof document === 'undefined') {
    return;
  }

  // Check if styles already exist (e.g., from a previous instance)
  if (document.getElementById(STYLE_ID)) {
    stylesInjected = true;
    return;
  }

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = css;
  document.head.appendChild(style);
  stylesInjected = true;
}

/**
 * Remove injected styles from the document
 * Useful for cleanup during testing or when destroying the instance
 */
export function removeStyles(): void {
  if (typeof document === 'undefined') {
    return;
  }

  const style = document.getElementById(STYLE_ID);
  if (style) {
    style.remove();
  }
  stylesInjected = false;
}
