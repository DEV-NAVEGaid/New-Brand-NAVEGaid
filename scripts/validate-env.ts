/**
 * Environment Variable Validation Script
 * Validates all required environment variables and tests actual API connections
 * Run before deployment: npm run validate:env
 */

import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables
config({ path: resolve(process.cwd(), ".env.local"), quiet: true });
config({ path: resolve(process.cwd(), ".env"), quiet: true });

interface ValidationResult {
  name: string;
  status: "✓ PASS" | "✗ FAIL" | "⚠ WARN";
  message: string;
}

const results: ValidationResult[] = [];

function checkEnvVar(name: string, required: boolean = true): boolean {
  const value = process.env[name];
  
  if (!value || value.trim() === "") {
    results.push({
      name,
      status: required ? "✗ FAIL" : "⚠ WARN",
      message: required ? "Missing required variable" : "Optional variable not set",
    });
    return false;
  }
  
  results.push({
    name,
    status: "✓ PASS",
    message: "Set",
  });
  return true;
}

function checkFormat(name: string, value: string | undefined, pattern: RegExp, description: string): boolean {
  if (!value) return false;
  
  if (!pattern.test(value)) {
    results.push({
      name: `${name} Format`,
      status: "✗ FAIL",
      message: `Invalid format: ${description}`,
    });
    return false;
  }
  
  results.push({
    name: `${name} Format`,
    status: "✓ PASS",
    message: "Valid format",
  });
  return true;
}

async function testFirebaseConnection(): Promise<boolean> {
  try {
    const { initializeApp, cert, getApps } = await import("firebase-admin/app");
    const { getFirestore } = await import("firebase-admin/firestore");

    if (!getApps().length) {
      const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
      const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
      const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

      if (!projectId || !clientEmail || !privateKey) {
        results.push({
          name: "Firebase Connection",
          status: "✗ FAIL",
          message: "Missing credentials",
        });
        return false;
      }

      initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey: privateKey.replace(/\\n/g, "\n"),
        }),
      });
    }

    const db = getFirestore();
    await db.collection("_validation_test").limit(1).get();

    results.push({
      name: "Firebase Connection",
      status: "✓ PASS",
      message: "Connected successfully",
    });
    return true;
  } catch (error) {
    results.push({
      name: "Firebase Connection",
      status: "✗ FAIL",
      message: error instanceof Error ? error.message : "Connection failed",
    });
    return false;
  }
}

async function testBrevoAPI(): Promise<boolean> {
  try {
    const apiKey = process.env.BREVO_API_KEY;
    if (!apiKey) {
      results.push({
        name: "Brevo API",
        status: "✗ FAIL",
        message: "API key not set",
      });
      return false;
    }

    // Simple API check - get account info
    const response = await fetch("https://api.brevo.com/v3/account", {
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      results.push({
        name: "Brevo API",
        status: "✗ FAIL",
        message: `API returned ${response.status}: ${response.statusText}`,
      });
      return false;
    }

    results.push({
      name: "Brevo API",
      status: "✓ PASS",
      message: "API key valid and working",
    });
    return true;
  } catch (error) {
    results.push({
      name: "Brevo API",
      status: "✗ FAIL",
      message: error instanceof Error ? error.message : "Connection failed",
    });
    return false;
  }
}

async function main() {
  console.log("🔍 Validating Environment Variables...\n");

  // Check server-side environment variables
  console.log("📋 Server Environment Variables:");
  checkEnvVar("BREVO_API_KEY");
  checkEnvVar("FIREBASE_ADMIN_PROJECT_ID");
  checkEnvVar("FIREBASE_ADMIN_CLIENT_EMAIL");
  checkEnvVar("FIREBASE_ADMIN_PRIVATE_KEY");
  checkEnvVar("TOOL_API_SECRET");
  checkEnvVar("DPO_API_URL", false);
  checkEnvVar("CRON_SECRET", false);
  checkEnvVar("BREVO_WEBHOOK_SECRET", false);
  checkEnvVar("PLUGIN_FEEDBACK_SECRET", false);
  checkEnvVar("NEXT_PUBLIC_SENTRY_DSN", false);
  checkEnvVar("GEMINI_API_KEY");
  checkEnvVar("ANTHROPIC_API_KEY", false);

  // Check client-side environment variables
  console.log("\n📋 Client Environment Variables:");
  checkEnvVar("NEXT_PUBLIC_FIREBASE_API_KEY");
  checkEnvVar("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN");
  checkEnvVar("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  checkEnvVar("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID");
  checkEnvVar("NEXT_PUBLIC_FIREBASE_APP_ID");

  // Validate formats
  console.log("\n🔧 Format Validation:");
  const brevoKey = process.env.BREVO_API_KEY;
  if (brevoKey) {
    checkFormat(
      "BREVO_API_KEY",
      brevoKey,
      /^xkeysib-|^[A-Za-z0-9+/=]+$/,
      "Should start with 'xkeysib-' or be base64 encoded"
    );
  }

  const firebaseEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  if (firebaseEmail) {
    checkFormat(
      "FIREBASE_ADMIN_CLIENT_EMAIL",
      firebaseEmail,
      /@.*\.iam\.gserviceaccount\.com$/,
      "Should be a service account email"
    );
  }

  const firebaseKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  if (firebaseKey) {
    checkFormat(
      "FIREBASE_ADMIN_PRIVATE_KEY",
      firebaseKey,
      /BEGIN PRIVATE KEY/,
      "Should be a PEM formatted private key"
    );
  }

  // Test actual connections
  console.log("\n🔌 Testing Connections:");
  await testFirebaseConnection();
  await testBrevoAPI();

  // Print results
  console.log("\n" + "=".repeat(60));
  console.log("VALIDATION RESULTS");
  console.log("=".repeat(60));

  const passes = results.filter((r) => r.status === "✓ PASS").length;
  const fails = results.filter((r) => r.status === "✗ FAIL").length;
  const warnings = results.filter((r) => r.status === "⚠ WARN").length;

  results.forEach((result) => {
    const statusColor =
      result.status === "✓ PASS"
        ? "\x1b[32m" // Green
        : result.status === "✗ FAIL"
        ? "\x1b[31m" // Red
        : "\x1b[33m"; // Yellow

    console.log(
      `${statusColor}${result.status}\x1b[0m ${result.name.padEnd(40)} ${result.message}`
    );
  });

  console.log("\n" + "=".repeat(60));
  console.log(
    `Summary: ${passes} passed, ${fails} failed, ${warnings} warnings`
  );
  console.log("=".repeat(60));

  if (fails > 0) {
    console.log(
      "\n❌ Validation failed. Please fix the errors before deploying."
    );
    process.exit(1);
  } else if (warnings > 0) {
    console.log(
      "\n⚠️  Validation passed with warnings. Review optional settings."
    );
    process.exit(0);
  } else {
    console.log("\n✅ All validations passed! Ready to deploy.");
    process.exit(0);
  }
}

main().catch((error) => {
  console.error("\n❌ Validation script error:", error);
  process.exit(1);
});

