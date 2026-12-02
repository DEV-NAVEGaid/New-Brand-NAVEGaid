/**
 * Input Sanitization Utilities
 * Prevents XSS and other injection attacks in user-submitted content
 */

/**
 * HTML entities to escape
 */
const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#x27;",
  "/": "&#x2F;",
  "`": "&#x60;",
  "=": "&#x3D;",
};

/**
 * Escape HTML special characters to prevent XSS
 * Use this for content that will be displayed in HTML
 */
export function escapeHtml(str: string): string {
  return str.replace(/[&<>"'`=/]/g, (char) => HTML_ENTITIES[char] || char);
}

/**
 * Sanitize user input for safe storage and display
 * - Strips HTML tags
 * - Normalizes whitespace
 * - Removes null bytes and control characters
 * - Limits consecutive newlines
 */
export function sanitizeUserInput(str: string): string {
  return (
    str
      // Remove null bytes
      .replace(/\0/g, "")
      // Remove control characters except newlines and tabs
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
      // Strip HTML tags
      .replace(/<[^>]*>/g, "")
      // Normalize multiple spaces to single space
      .replace(/ +/g, " ")
      // Limit consecutive newlines to max 2
      .replace(/\n{3,}/g, "\n\n")
      // Trim whitespace
      .trim()
  );
}

/**
 * Sanitize message content specifically
 * More permissive than general sanitization - allows newlines for formatting
 */
export function sanitizeMessage(message: string): string {
  return sanitizeUserInput(message);
}

/**
 * Sanitize name input
 * Removes any non-letter characters except spaces, hyphens, and apostrophes
 */
export function sanitizeName(name: string): string {
  return name
    .replace(/[^a-zA-Z\s'-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Sanitize email for logging/display (not for validation)
 * Just ensures no HTML or control characters
 */
export function sanitizeEmail(email: string): string {
  return email
    .replace(/[\x00-\x1F\x7F<>]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Sanitize phone number
 * Only allows digits, spaces, plus, parentheses, and hyphens
 */
export function sanitizePhone(phone: string): string {
  return phone.replace(/[^\d\s+()-]/g, "").trim();
}

/**
 * Collapse CR/LF so user text can't add lines to a one-line value such as an
 * email subject.
 */
export function stripLineBreaks(text: string): string {
  return text.replace(/[\r\n]+/g, " ");
}

/**
 * Sanitize business name or general text field
 */
export function sanitizeTextField(text: string): string {
  return sanitizeUserInput(text);
}
