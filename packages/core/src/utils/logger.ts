/**
 * Logging utility for React Render Insights
 * Provides configurable logging levels to reduce console spam
 */

export type LogLevel = 'error' | 'warn' | 'info' | 'debug' | 'silent';

const LOG_LEVELS: Record<LogLevel, number> = {
  silent: 0,
  error: 1,
  warn: 2,
  info: 3,
  debug: 4,
};

/**
 * Logger class with configurable log levels
 *
 * @example
 * ```typescript
 * const logger = new Logger(true, 'info');
 * logger.info('Application started'); // Logs
 * logger.debug('Debug info'); // Doesn't log (level too low)
 * ```
 */
export class Logger {
  private enabled: boolean;
  private level: LogLevel;
  private prefix: string;

  constructor(enabled: boolean = true, level: LogLevel = 'warn', prefix: string = 'React Render Insights') {
    this.enabled = enabled;
    this.level = level;
    this.prefix = prefix;
  }

  /**
   * Set logging enabled state
   */
  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Set logging level
   */
  public setLevel(level: LogLevel): void {
    this.level = level;
  }

  /**
   * Check if a log level should be output
   */
  private shouldLog(level: LogLevel): boolean {
    if (!this.enabled || this.level === 'silent') {
      return false;
    }
    return LOG_LEVELS[level] <= LOG_LEVELS[this.level];
  }

  /**
   * Format log message with prefix
   */
  private formatMessage(level: LogLevel, message: string): string {
    const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
    return `[${timestamp}] [${this.prefix}:${level.toUpperCase()}] ${message}`;
  }

  /**
   * Log debug message (most verbose)
   */
  public debug(message: string, ...args: any[]): void {
    if (this.shouldLog('debug')) {
      console.log(this.formatMessage('debug', message), ...args);
    }
  }

  /**
   * Log info message
   */
  public info(message: string, ...args: any[]): void {
    if (this.shouldLog('info')) {
      console.info(this.formatMessage('info', message), ...args);
    }
  }

  /**
   * Log warning message
   */
  public warn(message: string, ...args: any[]): void {
    if (this.shouldLog('warn')) {
      console.warn(this.formatMessage('warn', message), ...args);
    }
  }

  /**
   * Log error message
   */
  public error(message: string, error?: Error | unknown, ...args: any[]): void {
    if (this.shouldLog('error')) {
      console.error(this.formatMessage('error', message), error, ...args);
    }
  }

  /**
   * Create a child logger with a sub-prefix
   */
  public child(subPrefix: string): Logger {
    return new Logger(this.enabled, this.level, `${this.prefix}:${subPrefix}`);
  }
}

/**
 * Default logger instance
 * Can be reconfigured via init() options
 */
export const logger = new Logger(true, 'warn');
