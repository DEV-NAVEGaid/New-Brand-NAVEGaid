/**
 * Custom Error Classes for Email Submission System
 * Provides specific error types for better error handling and user feedback
 */

/**
 * Base submission error class
 */
export class SubmissionError extends Error {
  public readonly code: string;
  public readonly isRetryable: boolean;
  public readonly userMessage: string;

  constructor(
    message: string,
    code: string,
    userMessage: string,
    isRetryable: boolean = false
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.userMessage = userMessage;
    this.isRetryable = isRetryable;

    // Maintains proper stack trace for where our error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      userMessage: this.userMessage,
      isRetryable: this.isRetryable,
    };
  }
}

/**
 * Validation errors - don't retry
 */
export class ValidationError extends SubmissionError {
  constructor(message: string, userMessage?: string) {
    super(
      message,
      "VALIDATION_ERROR",
      userMessage || "Please check your input and try again.",
      false
    );
  }
}

/**
 * Rate limit errors - show wait time
 */
export class RateLimitError extends SubmissionError {
  public readonly retryAfter: number; // seconds

  constructor(message: string, retryAfter: number = 600) {
    const minutes = Math.ceil(retryAfter / 60);
    super(
      message,
      "RATE_LIMIT_ERROR",
      `Too many requests. Please try again in ${minutes} minute${minutes !== 1 ? "s" : ""}.`,
      false
    );
    this.retryAfter = retryAfter;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      retryAfter: this.retryAfter,
    };
  }
}

/**
 * Service errors - covers all service-related issues
 * Combines: Configuration, Network, Service Unavailable, Email Delivery
 */
export class ServiceError extends SubmissionError {
  public readonly service?: string;

  constructor(message: string, service?: string, isRetryable: boolean = true) {
    super(
      message,
      "SERVICE_ERROR",
      "Service temporarily unavailable. We've saved your request and will process it shortly.",
      isRetryable
    );
    this.service = service;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      service: this.service,
    };
  }
}

/**
 * Duplicate submission error
 */
export class DuplicateSubmissionError extends SubmissionError {
  constructor(waitTime: number = 600) {
    const minutes = Math.ceil(waitTime / 60);
    super(
      "Email was submitted recently",
      "DUPLICATE_SUBMISSION",
      `You've already submitted this email. Please wait ${minutes} minute${minutes !== 1 ? "s" : ""} before trying again.`,
      false
    );
  }
}

/**
 * Bot detection error
 */
export class BotDetectionError extends SubmissionError {
  constructor(reason: string) {
    super(
      `Bot detected: ${reason}`,
      "BOT_DETECTED",
      "Invalid submission detected.",
      false
    );
  }
}


/**
 * Helper to check if an error is a submission error
 */
export function isSubmissionError(error: unknown): error is SubmissionError {
  return error instanceof SubmissionError;
}

/**
 * Helper to convert any error to SubmissionError
 */
export function toSubmissionError(error: unknown): SubmissionError {
  if (isSubmissionError(error)) {
    return error;
  }

  if (error instanceof Error) {
    // Check for known error patterns
    const message = error.message.toLowerCase();

    if (message.includes("invalid") || message.includes("validation")) {
      return new ValidationError(error.message);
    }

    if (message.includes("rate limit") || message.includes("too many")) {
      return new RateLimitError(error.message);
    }

    // All service-related errors mapped to ServiceError
    if (
      message.includes("network") ||
      message.includes("fetch") ||
      message.includes("timeout") ||
      message.includes("503") ||
      message.includes("502") ||
      message.includes("504") ||
      message.includes("configuration") ||
      message.includes("api key") ||
      message.includes("unavailable")
    ) {
      return new ServiceError(error.message, undefined, true);
    }

    // Generic error with retry
    return new SubmissionError(
      error.message,
      "UNKNOWN_ERROR",
      "Something went wrong. Please try again.",
      true
    );
  }

  // Unknown error type
  return new SubmissionError(
    String(error),
    "UNKNOWN_ERROR",
    "Something went wrong. Please try again.",
    true
  );
}

