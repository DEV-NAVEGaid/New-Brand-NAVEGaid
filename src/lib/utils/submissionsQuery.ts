/**
 * Shared types and helpers for admin submission queries.
 * Used by submissions, export, and analytics routes.
 */

export interface SubmissionData {
  email?: string;
  name?: string;
  phone?: string;
  businessName?: string;
  industry?: string;
  project?: string;
  message?: string;
  timestamp?: { toDate?: () => Date } | string;
  status?: string;
  source?: string;
  brevoMessageId?: string;
  brevoAdminMessageId?: string;
  brevoUserMessageId?: string;
  [key: string]: unknown;
}

/**
 * Parse Firestore timestamp (server Timestamp or ISO string) to ISO string.
 */
export function parseTimestamp(
  timestamp: SubmissionData["timestamp"],
): string | undefined {
  if (!timestamp) return undefined;
  if (typeof timestamp === "string") return timestamp;
  if (typeof timestamp === "object" && "toDate" in timestamp) {
    return timestamp.toDate?.()?.toISOString();
  }
  return undefined;
}

/**
 * Parse Firestore timestamp to a Date object.
 */
export function parseTimestampToDate(
  timestamp: SubmissionData["timestamp"],
): Date | undefined {
  if (!timestamp) return undefined;
  if (typeof timestamp === "string") return new Date(timestamp);
  if (typeof timestamp === "object" && "toDate" in timestamp) {
    return timestamp.toDate?.();
  }
  return undefined;
}

/**
 * Filter submissions by status and search query.
 * Excludes archived unless explicitly requested.
 */
export function filterSubmissions<
  T extends { email: string; name: string; status: string },
>(submissions: T[], status: string, search: string): T[] {
  return submissions.filter((s) => {
    if (status !== "archived" && s.status === "archived") return false;
    if (status !== "all" && s.status !== status) return false;
    if (
      search &&
      !s.email.toLowerCase().includes(search) &&
      !s.name.toLowerCase().includes(search)
    ) {
      return false;
    }
    return true;
  });
}

/**
 * Escape a value for safe CSV output.
 */
export function escapeCSVField(field: string): string {
  // Public form input can start with =, +, -, @: spreadsheet apps would run it
  // as a formula when the export is opened. A leading ' forces plain text.
  const safe = /^[=+\-@\t\r]/.test(field) ? `'${field}` : field;
  const escaped = safe.replace(/"/g, '""').replace(/\r\n|\r|\n/g, " ");
  return `"${escaped}"`;
}
