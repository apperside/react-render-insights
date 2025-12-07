/**
 * React version detection utilities
 *
 * Provides version detection for adapting to different React internal structures.
 * React internals (fiber structure, hook tags, effect flags) can change between
 * major versions, so we need to detect the version at runtime.
 */

import { logger } from './utils/logger';

/**
 * React version information
 */
export interface ReactVersionInfo {
  major: number;
  minor: number;
  patch: number;
  isExperimental: boolean;
  raw: string;
}

let cachedVersion: ReactVersionInfo | null = null;

/**
 * Detect the React version at runtime
 *
 * Attempts multiple strategies:
 * 1. Check window.React.version
 * 2. Check DevTools hook renderers
 * 3. Fall back to null if detection fails
 *
 * @returns React version info or null if detection fails
 *
 * @example
 * ```typescript
 * const version = getReactVersion();
 * if (version && version.major >= 18) {
 *   // Use React 18+ specific logic
 * }
 * ```
 */
export function getReactVersion(): ReactVersionInfo | null {
  if (cachedVersion) return cachedVersion;

  try {
    // Strategy 1: Check window.React.version
    const React = (window as any).React;
    if (React?.version) {
      cachedVersion = parseVersion(React.version);
      if (cachedVersion) {
        logger.debug(`Detected React version from window.React: ${cachedVersion.raw}`);
        return cachedVersion;
      }
    }

    // Strategy 2: Check DevTools hook renderers
    const hook = (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;
    if (hook?.renderers) {
      const renderers = Array.from(hook.renderers.values?.() || []);
      if (renderers.length > 0) {
        const renderer = renderers[0] as any;
        if (renderer?.version) {
          cachedVersion = parseVersion(renderer.version);
          if (cachedVersion) {
            logger.debug(`Detected React version from DevTools: ${cachedVersion.raw}`);
            return cachedVersion;
          }
        }
      }
    }

    logger.debug('Could not detect React version');
    return null;
  } catch (error) {
    logger.warn('Error detecting React version', error);
    return null;
  }
}

/**
 * Parse a version string into structured version info
 */
function parseVersion(versionString: string): ReactVersionInfo | null {
  if (!versionString || typeof versionString !== 'string') {
    return null;
  }

  try {
    // Handle versions like "18.2.0", "18.3.0-canary-abc", "19.0.0-experimental"
    const cleanVersion = versionString.split('-')[0];
    const parts = cleanVersion.split('.');

    if (parts.length < 2) return null;

    const major = parseInt(parts[0], 10);
    const minor = parseInt(parts[1], 10);
    const patch = parts[2] ? parseInt(parts[2], 10) : 0;

    if (isNaN(major) || isNaN(minor)) return null;

    return {
      major,
      minor,
      patch,
      isExperimental: versionString.includes('experimental') || versionString.includes('canary'),
      raw: versionString,
    };
  } catch {
    return null;
  }
}

/**
 * Check if React 18 or newer is being used
 *
 * @returns true if React 18+, false if older, defaults to true if unknown
 *
 * @remarks
 * Defaults to true (assuming modern React) when version cannot be detected,
 * as most new projects use React 18+.
 */
export function isReact18OrNewer(): boolean {
  const version = getReactVersion();
  return version ? version.major >= 18 : true;
}

/**
 * Check if React 19 or newer is being used
 *
 * @returns true if React 19+, false otherwise
 */
export function isReact19OrNewer(): boolean {
  const version = getReactVersion();
  return version ? version.major >= 19 : false;
}

/**
 * Clear the cached version (useful for testing)
 */
export function clearVersionCache(): void {
  cachedVersion = null;
}
