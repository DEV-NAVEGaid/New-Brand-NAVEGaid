"use server";

import { BrevoError, type Brevo } from "@getbrevo/brevo";
import { getContactsAPI } from "@/lib/brevo/client";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import type { BrevoContact, ContactResult } from "@/lib/brevo/types";
import crypto from "crypto";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "addContact" });

/**
 * Helper: Hash email for logging (GDPR-compliant)
 */
function hashEmail(email: string): string {
  return crypto
    .createHash("sha256")
    .update(email.toLowerCase().trim())
    .digest("hex")
    .substring(0, 16);
}

/**
 * Add or update a contact in Brevo
 * @param contact Contact information
 * @returns Result with contact ID
 */
export async function addContactToBrevo(
  contact: BrevoContact
): Promise<ContactResult> {
  try {
    // Validate API key
    if (!process.env.BREVO_API_KEY || process.env.BREVO_API_KEY.trim() === "") {
      logger.error("BREVO_API_KEY is not configured");
      return {
        success: false,
        error:
          "Email service is not properly configured. Please contact support.",
      };
    }

    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!contact.email || !emailRegex.test(contact.email)) {
      return {
        success: false,
        error: "Invalid email format",
      };
    }

    const cleanEmail = contact.email.toLowerCase().trim();

    // Initialize Brevo Contacts API
    const contactsAPI = getContactsAPI();

    // Create contact object
    const brevoContact: Brevo.CreateContactRequest = { email: cleanEmail };

    // Set attributes if provided
    if (contact.attributes) {
      // Undefined values are dropped when the body is serialised to JSON.
      brevoContact.attributes = contact.attributes as Brevo.CreateContactRequest["attributes"];
    }

    // Set list IDs if provided
    if (contact.listIds && contact.listIds.length > 0) {
      brevoContact.listIds = contact.listIds;
    }

    // Enable update if contact already exists
    brevoContact.updateEnabled = contact.updateEnabled !== false;

    // Create/update contact in Brevo
    const result = await contactsAPI.createContact(brevoContact);

    // 201 returns the new id; an update of an existing contact is a 204 with no body.
    const contactId = result?.id;
    const isNew = contactId !== undefined;

    logger.success(`Contact ${isNew ? "created" : "updated"} in Brevo`, {
      emailHash: hashEmail(cleanEmail),
      contactId,
      isNew,
    });

    // Log to Firebase
    try {
      const db = initFirebaseAdmin();
      await db.collection("brevo_contacts").add({
        email: cleanEmail,
        contactId: contactId,
        listIds: contact.listIds || [],
        attributes: contact.attributes || {},
        timestamp: new Date(),
        isNew: isNew,
      });
      logger.info("Logged contact to Firebase");
    } catch (firebaseError) {
      logger.warn("Failed to log to Firebase", {
        error:
          firebaseError instanceof Error
            ? firebaseError.message
            : String(firebaseError),
      });
      // Don't fail the whole operation if Firebase logging fails
    }

    return {
      success: true,
      contactId: contactId,
      isNew: isNew,
    };
  } catch (error) {
    logger.error("Error adding contact to Brevo", {
      error: error instanceof Error ? error.message : String(error),
    });

    // Contact already exists (updateEnabled: false) - this is actually success
    if (error instanceof BrevoError && (error.body as { code?: string } | undefined)?.code === "duplicate_parameter") {
      logger.info("Contact already exists in Brevo, treating as success");
      return { success: true, isNew: false };
    }

    let errorMessage = "Failed to add contact";
    if (error instanceof Error) {
      errorMessage = error.message;
    } else if (typeof error === "object" && error !== null) {
      // Try to extract error message from Brevo API response
      const errorObj = error as {
        body?: { message?: string; code?: string };
        message?: string;
      };
      if (errorObj.body?.message) {
        errorMessage = errorObj.body.message;
      } else if (errorObj.body?.code === "duplicate_parameter") {
        // Contact already exists - this is actually success
        logger.info("Contact already exists in Brevo, treating as success");
        return {
          success: true,
          isNew: false,
        };
      } else if (errorObj.message) {
        errorMessage = errorObj.message;
      }
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
}
