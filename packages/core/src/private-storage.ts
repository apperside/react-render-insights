/**
 * Private storage for component and hook metadata
 *
 * This module provides a centralized, private storage for:
 * - Hook metadata registered by the Babel plugin
 * - Component source locations
 * - Prop source locations
 *
 * Security: These Maps are kept in module scope - not accessible from window.
 * Only the registration functions are exposed via window[Symbol.for('react-render-insights')].
 */

/**
 * Symbol key for global namespace access
 * Using Symbol.for() so both the library and Babel plugin can access it
 * This provides security through obscurity - not easily discoverable via Object.keys()
 */
export const INSIGHTS_SYMBOL = Symbol.for('react-render-insights');

/**
 * Private storage structure
 */
export interface PrivateStorageType {
  hookRegistry: Map<any, Map<number, string>>;
  componentHookNames: Map<string, Map<number, { name: string | null; fileName?: string; lineNumber?: number }>>;
  componentPropSources: Map<string, Map<string, { fileName: string; lineNumber: number }>>;
  componentSources: Map<string, { fileName: string; lineNumber: number }>;
  /**
   * Reverse lookup index: componentName -> Set of composite keys (fileName:componentName)
   * Enables O(1) lookup by component name instead of O(n) iteration
   */
  componentNameIndex: Map<string, Set<string>>;
}

/**
 * Private storage for component and hook metadata
 * These Maps are kept in module scope - not accessible from window
 */
const privateStorage: PrivateStorageType = {
  hookRegistry: new Map(),
  componentHookNames: new Map(),
  componentPropSources: new Map(),
  componentSources: new Map(),
  componentNameIndex: new Map(),
};

/**
 * Get access to private storage (for internal library use only)
 * This function is exported so other modules can access the data
 */
export function getPrivateStorage(): PrivateStorageType {
  return privateStorage;
}

/**
 * Clear all private storage data
 * Used when clearing tracking data
 */
export function clearPrivateStorage(): void {
  privateStorage.componentHookNames.clear();
  privateStorage.hookRegistry.clear();
  privateStorage.componentSources.clear();
  privateStorage.componentPropSources.clear();
  privateStorage.componentNameIndex.clear();
}

/**
 * Get the source location for a component by name
 * @param componentName - The component name to look up
 * @returns Source location or undefined if not found
 */
export function getComponentSource(componentName: string): { fileName: string; lineNumber: number } | undefined {
  return privateStorage.componentSources.get(componentName);
}
