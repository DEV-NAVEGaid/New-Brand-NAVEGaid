/**
 * Retry utility with exponential backoff
 * Useful for handling transient failures in API calls
 */

import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "retry" });

interface RetryOptions {
  maxAttempts?: number;
  baseDelay?: number; // milliseconds
  maxDelay?: number; // milliseconds
  shouldRetry?: (error: unknown) => boolean;
}

/**
 * Retry a function with exponential backoff
 * @param fn Function to retry
 * @param options Retry configuration
 * @returns Result of the function
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    baseDelay = 1000,
    maxDelay = 10000,
    shouldRetry = () => true,
  } = options;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry if we've exhausted attempts
      if (attempt === maxAttempts) {
        break;
      }

      // Check if we should retry this error
      if (!shouldRetry(error)) {
        throw error;
      }

      // Calculate delay with exponential backoff
      const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), maxDelay);

      logger.warn(`Retry attempt ${attempt}/${maxAttempts} after ${delay}ms`, {
        attempt,
        maxAttempts,
        delay,
        error: error instanceof Error ? error.message : String(error),
      });

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Determines if an error is retryable (network/transient errors)
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // Retry on network errors
    if (
      message.includes("network") ||
      message.includes("timeout") ||
      message.includes("econnrefused") ||
      message.includes("enotfound") ||
      message.includes("503") ||
      message.includes("502") ||
      message.includes("504")
    ) {
      return true;
    }

    // Don't retry on validation or authentication errors
    if (
      message.includes("invalid") ||
      message.includes("authentication") ||
      message.includes("unauthorized") ||
      message.includes("forbidden") ||
      message.includes("400") ||
      message.includes("401") ||
      message.includes("403")
    ) {
      return false;
    }
  }

  // If error has a status code property
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status: number }).status;
    // Retry on server errors (5xx) but not client errors (4xx)
    return status >= 500 && status < 600;
  }

  // Default to retrying unknown errors
  return true;
}
