/**
 * Sentry Configuration for Production Error Tracking
 * Provides real-time error monitoring and performance tracking
 */

import * as Sentry from "@sentry/nextjs";

/**
 * Initialize Sentry for server-side monitoring
 * Call this in your instrumentation.ts or at app startup
 */
export function initSentry() {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      environment: process.env.NODE_ENV || "development",
      
      // Performance Monitoring
      tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
      
      // Error Sampling
      sampleRate: 1.0,

      // Sentry 11 collects request bodies, cookies, query strings and AI
      // prompts/replies by default; form payloads and chats must not leave.
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpBodies: [],
        urlQueryParams: false,
        genAI: { inputs: false, outputs: false },
      },
      
      // Ignore common non-critical errors
      ignoreErrors: [
        // Browser extensions
        "top.GLOBALS",
        "chrome-extension://",
        "moz-extension://",
        // Network errors that are expected
        "NetworkError",
        "Failed to fetch",
      ],
      
      // Don't send PII
      beforeSend(event) {
        // Remove email addresses from error messages
        if (event.message) {
          event.message = event.message.replace(
            /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
            "[EMAIL_REDACTED]"
          );
        }
        
        // Remove sensitive headers
        if (event.request?.headers) {
          delete event.request.headers.cookie;
          delete event.request.headers.authorization;
        }
        
        return event;
      },
    });
  } else if (process.env.NODE_ENV === "production") {
    console.warn("⚠️ Sentry DSN not configured - error tracking disabled");
  }
}

/**
 * Capture an error with additional context
 */
export function captureError(
  error: unknown,
  context?: {
    submissionId?: string;
    emailHash?: string;
    step?: string;
    userId?: string;
    [key: string]: unknown;
  }
) {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    console.error("Error captured (Sentry not configured):", error, context);
    return;
  }

  Sentry.withScope((scope) => {
    // Add custom context
    if (context) {
      Object.entries(context).forEach(([key, value]) => {
        scope.setTag(key, String(value));
      });
      scope.setContext("submission", context);
    }

    if (error instanceof Error) {
      Sentry.captureException(error);
    } else {
      Sentry.captureMessage(String(error), "error");
    }
  });
}

/**
 * Add breadcrumb for debugging
 */
export function addBreadcrumb(
  message: string,
  data?: Record<string, unknown>,
  level: "debug" | "info" | "warning" | "error" = "info"
) {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    return;
  }

  Sentry.addBreadcrumb({
    message,
    data,
    level,
    timestamp: Date.now() / 1000,
  });
}

/**
 * Start a transaction for performance monitoring
 * Note: In Sentry v8+, transactions are deprecated in favor of startSpan
 * This function returns a compatible object for backwards compatibility
 */
export function startTransaction(name: string, operation: string) {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    return null;
  }

  // Sentry v8+ uses startSpan instead of startTransaction
  // Return a compatible object with finish() method
  return {
    finish: () => {
      // In v8, spans are automatically finished when the callback completes
      // This is a no-op for backwards compatibility
    },
    name,
    op: operation,
  };
}

