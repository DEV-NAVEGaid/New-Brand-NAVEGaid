import { initializeApp, getApps, cert, App } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "firebase-admin" });

let adminApp: App | undefined;
let adminDb: Firestore | undefined;

/**
 * Initialize Firebase Admin SDK
 * Optimized for Vercel serverless environment with connection reuse
 */
export function initFirebaseAdmin(): Firestore {
  // Reuse existing connection if available
  if (adminDb && getApps().length > 0) {
    return adminDb;
  }

  try {
    // Check if app is already initialized
    if (!getApps().length) {
      const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
      const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
      const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

      if (!projectId || !clientEmail || !privateKey) {
        throw new Error(
          "Missing Firebase Admin credentials in environment variables"
        );
      }

      adminApp = initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          // Handle both escaped and non-escaped newlines
          privateKey: privateKey.replace(/\\n/g, "\n"),
        }),
      });

      adminDb = getFirestore(adminApp);

      // Configure Firestore settings for Vercel
      adminDb.settings({
        ignoreUndefinedProperties: true,
      });

      logger.info("Firebase Admin initialized successfully");
    } else {
      adminApp = getApps()[0];
      adminDb = getFirestore(adminApp);
    }

    return adminDb;
  } catch (error) {
    logger.error("Failed to initialize Firebase Admin", error);
    throw new Error(
      `Firebase Admin initialization failed: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}
