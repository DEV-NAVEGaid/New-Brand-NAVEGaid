/**
 * Brevo Configuration
 * Centralized configuration for Brevo email service
 * Environment-driven with fallback defaults
 */

export const BREVO_CONFIG = {
  /**
   * Brevo List IDs for organizing contacts
   * Get these from your Brevo dashboard: Contacts > Lists
   * MUST be set via environment variables - 0 means not configured
   */
  lists: {
    // Leads from hero form submissions
    leads: parseInt(process.env.BREVO_LIST_LEADS || "0"),
    // General contacts
    contacts: parseInt(process.env.BREVO_LIST_CONTACTS || "0"),
  },
} as const;
