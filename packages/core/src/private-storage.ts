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
 * Registered context metadata from Babel plugin
 */
export interface RegisteredContextInfo {
  name: string;
  fileName: string;
  lineNumber: number;
}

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
  /**
   * Registry of user-created contexts (from Babel plugin).
   * Keyed by actual context objects for O(1) lookup.
   * Cleared when the user resets tracking data.
   * If a context is in this registry, it's user code; otherwise it's third-party.
   */
  contextRegistry: Map<object, RegisteredContextInfo>;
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
  contextRegistry: new Map(),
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
  privateStorage.contextRegistry.clear();
}

/**
 * Get the source location for a component by name
 * @param componentName - The component name to look up
 * @returns Source location or undefined if not found
 */
export function getComponentSource(componentName: string): { fileName: string; lineNumber: number } | undefined {
  return privateStorage.componentSources.get(componentName);
}

/**
 * Get registered context info if this is a user-created context
 * @param contextObj - The context object from fiber.dependencies
 * @returns Context info if registered (user code), undefined if not (third-party)
 */
export function getRegisteredContextInfo(contextObj: object): RegisteredContextInfo | undefined {
  return privateStorage.contextRegistry.get(contextObj);
}

/**
 * Check if a context is user-created (registered via Babel plugin)
 * @param contextObj - The context object from fiber.dependencies
 * @returns true if this is a user context, false if third-party
 */
export function isUserContext(contextObj: object): boolean {
  return privateStorage.contextRegistry.has(contextObj);
}
