/**
 * Centralized Logging Utility
 * Provides structured logging with different levels and context
 */

import { captureError, addBreadcrumb } from "./sentry";

export type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  submissionId?: string;
  emailHash?: string;
  step?: string;
  userId?: string;
  ipHash?: string;
  duration?: number;
  [key: string]: unknown;
}

/**
 * Structured logger with Sentry integration
 */
export class Logger {
  private context: LogContext;

  constructor(context: LogContext = {}) {
    this.context = context;
  }

  /**
   * Create a child logger with additional context
   */
  child(additionalContext: LogContext): Logger {
    return new Logger({ ...this.context, ...additionalContext });
  }

  /**
   * Log debug message (development only)
   */
  debug(message: string, data?: Record<string, unknown>) {
    if (process.env.NODE_ENV !== "production") {
      console.debug(`[DEBUG] ${message}`, { ...this.context, ...data });
    }
  }

  /**
   * Log info message
   */
  info(message: string, data?: Record<string, unknown>) {
    console.log(`[INFO] ${message}`, { ...this.context, ...data });
    addBreadcrumb(message, { ...this.context, ...data }, "info");
  }

  /**
   * Log warning message
   */
  warn(message: string, data?: Record<string, unknown>) {
    console.warn(`[WARN] ${message}`, { ...this.context, ...data });
    addBreadcrumb(message, { ...this.context, ...data }, "warning");
  }

  /**
   * Log error message and send to Sentry
   */
  error(message: string, error?: unknown, data?: Record<string, unknown>) {
    const errorContext = { ...this.context, ...data };

    // Only include error in console.error if it's truthy (prevents Console Ninja issues)
    if (error) {
      console.error(`[ERROR] ${message}`, errorContext, error);
    } else {
      console.error(`[ERROR] ${message}`, errorContext);
    }

    // Send to Sentry - always ensure we have an Error object
    captureError(error || new Error(message), errorContext);
  }

  /**
   * Log successful operation
   */
  success(message: string, data?: Record<string, unknown>) {
    console.log(`[SUCCESS] ✅ ${message}`, { ...this.context, ...data });
    addBreadcrumb(message, { ...this.context, ...data }, "info");
  }

  /**
   * Start timing an operation
   */
  startTimer(): () => number {
    const start = Date.now();
    return () => Date.now() - start;
  }
}

/**
 * Create a logger instance
 */
export function createLogger(context?: LogContext): Logger {
  return new Logger(context);
}

/**
 * Default logger instance
 */
export const logger = new Logger();

