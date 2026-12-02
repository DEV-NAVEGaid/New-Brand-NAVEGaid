import { BrevoClient } from "@getbrevo/brevo";

// Cached client (module-level singleton for performance)
let cachedClient: BrevoClient | null = null;

/**
 * Get Brevo API key from environment variables
 * @throws Error if API key is not set
 */
function getBrevoApiKey(): string {
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey || apiKey.trim() === "") {
    throw new Error("BREVO_API_KEY environment variable is not set");
  }

  return apiKey;
}

/**
 * Initialize and return the Brevo client
 * Cached for performance in serverless environment
 */
function getClient(): BrevoClient {
  if (cachedClient) {
    return cachedClient;
  }

  // Callers already retry with backoff (retryAsync / the email queue). The SDK's
  // own 2 retries would stack on top and can send one email twice on a timeout.
  cachedClient = new BrevoClient({ apiKey: getBrevoApiKey(), maxRetries: 0, timeoutInSeconds: 20 });
  return cachedClient;
}

/** Brevo Transactional Emails API */
export function getTransactionalEmailsAPI(): BrevoClient["transactionalEmails"] {
  return getClient().transactionalEmails;
}

/** Brevo Contacts API */
export function getContactsAPI(): BrevoClient["contacts"] {
  return getClient().contacts;
}

/** Brevo Account API */
export function getAccountAPI(): BrevoClient["account"] {
  return getClient().account;
}
