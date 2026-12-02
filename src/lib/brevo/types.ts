/**
 * Shared TypeScript type definitions for Brevo integration
 */

/**
 * Standard result type for Brevo operations
 */
export interface BrevoResult {
  success: boolean;
  error?: string;
}

/**
 * Contact information for Brevo
 */
export interface BrevoContact {
  email: string;
  attributes?: {
    FIRSTNAME?: string;
    LASTNAME?: string;
    SMS?: string;
    [key: string]: string | number | boolean | undefined;
  };
  listIds?: number[];
  updateEnabled?: boolean;
}

/**
 * Contact creation/update result
 */
export interface ContactResult extends BrevoResult {
  contactId?: number;
  isNew?: boolean;
}
