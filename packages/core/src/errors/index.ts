/**
 * Custom error classes for React Render Insights
 *
 * ## Error Handling Strategy
 *
 * This library uses a consistent error handling approach across all modules:
 *
 * ### 1. Public API Functions (exported, called by user code)
 * - THROW on invalid inputs (configuration errors, invalid arguments)
 * - Return Result<T, Error> or null for recoverable failures
 * - Document throws in JSDoc with @throws tag
 *
 * ### 2. Internal Critical Functions (core logic, data integrity)
 * - THROW on invariant violations (corrupted state, impossible conditions)
 * - Callers MUST handle with try/catch
 * - Examples: isComponent (invalid fiber = programmer error)
 *
 * ### 3. Internal Tolerant Functions (best-effort, graceful degradation)
 * - Return null/empty and LOG warning
 * - Should NOT throw - used in hot paths or during recovery
 * - Examples: extractHooks, extractContextValues
 *
 * ### 4. Event Handlers / Callbacks (UI, user interaction)
 * - Catch ALL errors to prevent UI crashes
 * - Log error and continue
 * - Never surface to user unless actionable
 */

// ============================================================================
// Result Type for Functional Error Handling
// ============================================================================

/**
 * Result type for operations that can fail in expected ways.
 * Use this for functions where failure is a valid outcome, not an exception.
 *
 * @example
 * ```typescript
 * function parseConfig(input: string): Result<Config, ConfigurationError> {
 *   try {
 *     const config = JSON.parse(input);
 *     return ok(config);
 *   } catch (e) {
 *     return err(new ConfigurationError('Invalid JSON'));
 *   }
 * }
 *
 * const result = parseConfig(userInput);
 * if (result.success) {
 *   console.log(result.value); // Config
 * } else {
 *   console.error(result.error); // ConfigurationError
 * }
 * ```
 */
export type Result<T, E = Error> =
  | { success: true; value: T }
  | { success: false; error: E };

/**
 * Create a successful Result
 */
export function ok<T>(value: T): Result<T, never> {
  return { success: true, value };
}

/**
 * Create a failed Result
 */
export function err<E>(error: E): Result<never, E> {
  return { success: false, error };
}

// ============================================================================
// Error Classes
// ============================================================================

/**
 * Base error class for all React Render Insights errors
 */
export class ReactRenderInsightsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReactRenderInsightsError';
    // Maintains proper stack trace for where error was thrown (V8 only)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

/**
 * Error thrown when a fiber object is invalid or malformed
 */
export class InvalidFiberError extends ReactRenderInsightsError {
  public readonly fiber: unknown;

  constructor(message: string, fiber: unknown) {
    super(`Invalid fiber: ${message}`);
    this.name = 'InvalidFiberError';
    this.fiber = fiber;
  }
}

/**
 * Error thrown when configuration is invalid
 */
export class ConfigurationError extends ReactRenderInsightsError {
  public readonly config: unknown;

  constructor(message: string, config?: unknown) {
    super(`Configuration error: ${message}`);
    this.name = 'ConfigurationError';
    this.config = config;
  }
}

/**
 * Error thrown when hook extraction fails
 */
export class HookExtractionError extends ReactRenderInsightsError {
  public readonly fiber: unknown;

  constructor(message: string, fiber: unknown, cause?: Error) {
    super(`Hook extraction failed: ${message}${cause ? ` (${cause.message})` : ''}`);
    this.name = 'HookExtractionError';
    this.fiber = fiber;
    if (cause && 'cause' in this) {
      (this as any).cause = cause;
    }
  }
}

/**
 * Error thrown when instrumentation fails
 */
export class InstrumentationError extends ReactRenderInsightsError {
  constructor(message: string, cause?: Error) {
    super(`Instrumentation failed: ${message}${cause ? ` (${cause.message})` : ''}`);
    this.name = 'InstrumentationError';
    if (cause && 'cause' in this) {
      (this as any).cause = cause;
    }
  }
}
