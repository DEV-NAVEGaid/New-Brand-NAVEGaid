/**
 * Environment Variable Validation Utility
 * Validates required environment variables for Vercel deployment
 */

interface EnvValidationResult {
  isValid: boolean;
  missingVars: string[];
  errors: string[];
}

/**
 * Validates all required server-side environment variables
 */
export function validateServerEnv(): EnvValidationResult {
  const required = {
    BREVO_API_KEY: process.env.BREVO_API_KEY,
    FIREBASE_ADMIN_PROJECT_ID: process.env.FIREBASE_ADMIN_PROJECT_ID,
    FIREBASE_ADMIN_CLIENT_EMAIL: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    FIREBASE_ADMIN_PRIVATE_KEY: process.env.FIREBASE_ADMIN_PRIVATE_KEY,
    CRON_SECRET: process.env.CRON_SECRET,
  };

  const missingVars: string[] = [];
  const errors: string[] = [];

  // Check for missing variables
  Object.entries(required).forEach(([key, value]) => {
    if (!value || value.trim() === "") {
      missingVars.push(key);
      errors.push(`Missing required environment variable: ${key}`);
    }
  });

  // Validate BREVO_API_KEY format (should be base64 or start with xkeysib-)
  if (required.BREVO_API_KEY) {
    const apiKey = required.BREVO_API_KEY.trim();
    if (!apiKey.startsWith("xkeysib-") && !isBase64(apiKey)) {
      errors.push(
        "BREVO_API_KEY appears to be invalid. Expected format: base64 encoded or starting with 'xkeysib-'"
      );
    }
  }

  // Validate Firebase Admin Private Key format
  if (required.FIREBASE_ADMIN_PRIVATE_KEY) {
    const privateKey = required.FIREBASE_ADMIN_PRIVATE_KEY;
    if (!privateKey.includes("BEGIN PRIVATE KEY")) {
      errors.push(
        "FIREBASE_ADMIN_PRIVATE_KEY appears to be invalid. Expected a PEM formatted private key."
      );
    }
  }

  // Validate Firebase Admin Email format
  if (required.FIREBASE_ADMIN_CLIENT_EMAIL) {
    const email = required.FIREBASE_ADMIN_CLIENT_EMAIL;
    if (!email.includes("@") || !email.includes(".iam.gserviceaccount.com")) {
      errors.push(
        "FIREBASE_ADMIN_CLIENT_EMAIL appears to be invalid. Expected format: *@*.iam.gserviceaccount.com"
      );
    }
  }

  // Validate CRON_SECRET format (should be a strong random string)
  if (required.CRON_SECRET) {
    const secret = required.CRON_SECRET.trim();
    if (secret.length < 32) {
      errors.push(
        "CRON_SECRET appears weak. Expected at least 32 characters for security."
      );
    }
  }

  return {
    isValid: missingVars.length === 0 && errors.length === 0,
    missingVars,
    errors,
  };
}

/**
 * Checks if a string is valid base64
 * Node.js compatible implementation using Buffer
 */
function isBase64(str: string): boolean {
  try {
    // Node.js base64 validation using Buffer
    const decoded = Buffer.from(str, 'base64').toString('base64');
    return decoded === str;
  } catch {
    return false;
  }
}

/**
 * Gets a user-friendly error message for missing environment variables
 */
export function getEnvErrorMessage(validation: EnvValidationResult): string {
  if (validation.isValid) {
    return "";
  }

  if (validation.missingVars.length > 0) {
    return `Configuration Error: Missing env vars: ${validation.missingVars.join(", ")}. Add them in Vercel → Settings → Environment Variables.`;
  }

  return `Configuration Error: ${validation.errors.join("; ")}`;
}
