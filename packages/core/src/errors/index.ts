/**
 * Custom error classes for React Render Insights
 */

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
