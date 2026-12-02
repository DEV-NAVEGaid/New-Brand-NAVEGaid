/**
 * Email Name Extraction Utility
 *
 * Attempts to extract a human name from an email address prefix.
 * Uses heuristics to identify common patterns and filter out non-name prefixes.
 *
 * Examples:
 *   - john.smith@company.com → "John Smith"
 *   - sarah_johnson@gmail.com → "Sarah Johnson"
 *   - info@company.com → undefined (filtered)
 *   - abc123@gmail.com → undefined (random)
 */

// Common non-name email prefixes to skip
const NON_NAME_PREFIXES = new Set([
  // Generic business
  "info",
  "contact",
  "support",
  "sales",
  "admin",
  "hello",
  "help",
  "billing",
  "team",
  "office",
  "mail",
  "email",
  "inquiry",
  "enquiry",
  // Technical
  "noreply",
  "no-reply",
  "donotreply",
  "postmaster",
  "webmaster",
  "newsletter",
  "notifications",
  "alerts",
  "updates",
  // Generic
  "me",
  "hi",
  "test",
  "demo",
  "user",
  "guest",
  "member",
  "customer",
]);

// Common name patterns that indicate a real name
const NAME_SEPARATORS = /[._-]/;

/**
 * Check if a string looks like a random/generated pattern
 */
function looksRandom(str: string): boolean {
  // Too many numbers relative to letters
  const numbers = str.replace(/[^0-9]/g, "").length;
  const letters = str.replace(/[^a-zA-Z]/g, "").length;

  if (letters === 0) return true;
  if (numbers > letters) return true;

  // Ends with many numbers (like user123456)
  if (/\d{4,}$/.test(str)) return true;

  // Single letter followed by numbers
  if (/^[a-zA-Z]\d+$/.test(str)) return true;

  // All consonants (likely random)
  const withoutNumbers = str.replace(/[0-9]/g, "");
  if (withoutNumbers.length >= 4 && !/[aeiou]/i.test(withoutNumbers))
    return true;

  return false;
}

/**
 * Check if a word could be a valid name part
 */
function isValidNamePart(word: string): boolean {
  // Too short or too long
  if (word.length < 2 || word.length > 20) return false;

  // Contains only letters
  if (!/^[a-zA-Z]+$/.test(word)) return false;

  // Not in the non-name list
  if (NON_NAME_PREFIXES.has(word.toLowerCase())) return false;

  return true;
}

/**
 * Capitalize a name part properly
 */
function capitalizeName(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * Extract a human name from an email address
 *
 * @param email - The email address to parse
 * @returns The extracted name or undefined if no valid name found
 *
 * @example
 * extractNameFromEmail('john.smith@example.com') // "John Smith"
 * extractNameFromEmail('sarah_johnson@gmail.com') // "Sarah Johnson"
 * extractNameFromEmail('info@company.com') // undefined
 * extractNameFromEmail('xyz123@gmail.com') // undefined
 */
export function extractNameFromEmail(email: string): string | undefined {
  if (!email || typeof email !== "string") return undefined;

  // Extract prefix (before @)
  const atIndex = email.indexOf("@");
  if (atIndex <= 0) return undefined;

  const prefix = email.substring(0, atIndex).toLowerCase();

  // Check if prefix is a known non-name
  if (NON_NAME_PREFIXES.has(prefix)) return undefined;

  // Check if it looks random
  if (looksRandom(prefix)) return undefined;

  // Try to split by common separators (john.smith, john_smith, john-smith)
  let parts: string[];

  if (NAME_SEPARATORS.test(prefix)) {
    parts = prefix.split(NAME_SEPARATORS).filter(Boolean);
  } else {
    // No separator - treat entire prefix as potential first name
    parts = [prefix];
  }

  // Remove any numbers from parts
  parts = parts.map((p) => p.replace(/\d/g, "")).filter(Boolean);

  // Validate each part could be a name
  const validParts = parts.filter(isValidNamePart);

  // Need at least one valid part
  if (validParts.length === 0) return undefined;

  // Limit to 2 parts (first name, last name)
  const nameParts = validParts.slice(0, 2);

  // Capitalize and join
  const name = nameParts.map(capitalizeName).join(" ");

  // Final sanity check - should be reasonable length
  if (name.length < 2 || name.length > 40) return undefined;

  return name;
}
