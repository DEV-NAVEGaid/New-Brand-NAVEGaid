"use client";

import { useTranslations } from "next-intl";

/**
 * A failed form submission's error code (see src/lib/errors/SubmissionError.ts)
 * as a message in the visitor's language. The server's own messages are
 * English, so forms show this instead and keep those for the log.
 */
export function useFormErrorText(): (code?: string, retryAfter?: number) => string {
  const t = useTranslations("FormErrors");

  return (code, retryAfter) => {
    switch (code) {
      case "DUPLICATE_SUBMISSION":
        return t("duplicate");
      case "RATE_LIMIT_ERROR":
        return t("rateLimit", { minutes: Math.ceil((retryAfter || 3600) / 60) });
      case "BOT_DETECTED":
        return t("botDetection");
      case "SERVICE_ERROR":
        return t("service");
      default:
        return t("generic");
    }
  };
}
