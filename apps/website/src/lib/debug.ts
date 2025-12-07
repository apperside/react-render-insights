/**
 * Debug utilities that only run in development mode.
 * All logging is stripped in production builds.
 */

const isDev = import.meta.env.DEV;

export const debug = {
  /**
   * Log a message only in development mode
   */
  log: (...args: unknown[]): void => {
    if (isDev) {
      console.log(...args);
    }
  },

  /**
   * Log a warning only in development mode
   */
  warn: (...args: unknown[]): void => {
    if (isDev) {
      console.warn(...args);
    }
  },

  /**
   * Log an error only in development mode
   */
  error: (...args: unknown[]): void => {
    if (isDev) {
      console.error(...args);
    }
  },

  /**
   * Log render information for demo components
   */
  render: (componentName: string, renderCount?: number): void => {
    if (isDev) {
      const countInfo = renderCount !== undefined ? ` (render #${renderCount})` : '';
      console.log(`🔴 ${componentName} rendered${countInfo}`);
    }
  },
};
