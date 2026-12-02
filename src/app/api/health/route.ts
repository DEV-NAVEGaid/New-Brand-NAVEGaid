/**
 * Health Check Endpoint
 * Returns service status and dependency health
 */

import { NextResponse, type NextRequest } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { getAccountAPI } from "@/lib/brevo/client";
import { validateServerEnv } from "@/lib/utils/validateEnv";
import { requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";

interface HealthStatus {
  status: "healthy" | "degraded" | "unhealthy";
  timestamp: string;
  checks: {
    environment: {
      status: "pass" | "fail";
      message?: string;
      missingVars?: string[];
    };
    firebase: {
      status: "pass" | "fail";
      message?: string;
      responseTime?: number;
    };
    brevo: {
      status: "pass" | "fail";
      message?: string;
      responseTime?: number;
    };
  };
}

// Anonymous callers (uptime monitors) get the overall status only, from checks
// run at most once a minute per instance: each run costs a Firestore read and a
// Brevo API call, and the details name env vars and echo raw errors.
const PUBLIC_TTL_MS = 60_000;
let lastPublic: { at: number; status: HealthStatus["status"]; httpStatus: number } | null = null;

export async function GET(request: NextRequest) {
  const startTime = Date.now();
  const detailed = (await requireAdmin(request)).ok;
  if (!detailed && lastPublic && startTime - lastPublic.at < PUBLIC_TTL_MS) {
    return NextResponse.json(
      { status: lastPublic.status, timestamp: new Date(lastPublic.at).toISOString() },
      { status: lastPublic.httpStatus, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
  const health: HealthStatus = {
    status: "healthy",
    timestamp: new Date().toISOString(),
    checks: {
      environment: { status: "pass" },
      firebase: { status: "pass" },
      brevo: { status: "pass" },
    },
  };

  // Check 1: Environment Variables
  try {
    const envValidation = validateServerEnv();
    if (!envValidation.isValid) {
      health.checks.environment = {
        status: "fail",
        message: `Configuration errors: ${envValidation.errors.join("; ")}`,
        missingVars: envValidation.missingVars,
      };
      health.status = "unhealthy";
    }
  } catch (error) {
    // Catch validation function errors (like btoa/atob issues)
    health.checks.environment = {
      status: "fail",
      message: `Environment validation crashed: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
    };
    health.status = "unhealthy";

    // Log for monitoring
    console.error("❌ Environment validation error:", error);
  }

  // Check 2: Firebase Connection
  // Only check if environment is valid
  if (health.status !== "unhealthy") {
    try {
      const firebaseStart = Date.now();
      const db = initFirebaseAdmin();

      // Try to read from a test collection
      await db.collection("_health_check").limit(1).get();

      health.checks.firebase = {
        status: "pass",
        responseTime: Date.now() - firebaseStart,
      };
    } catch (error) {
      health.checks.firebase = {
        status: "fail",
        message: error instanceof Error ? error.message : "Unknown error",
      };
      health.status = "degraded";
    }
  } else {
    // Skip if environment check failed
    health.checks.firebase = {
      status: "fail",
      message: "Skipped due to environment configuration errors",
    };
  }

  // Check 3: Brevo API
  // Only check if environment is valid
  if (health.status !== "unhealthy") {
    try {
      const brevoStart = Date.now();
      const accountAPI = getAccountAPI();

      // Lightweight API check - get account info
      // This validates the API key without sending emails
      await accountAPI.getAccount();

      health.checks.brevo = {
        status: "pass",
        responseTime: Date.now() - brevoStart,
      };
    } catch (error) {
      health.checks.brevo = {
        status: "fail",
        message: error instanceof Error ? error.message : "Unknown error",
      };
      health.status = "degraded";
    }
  } else {
    // Skip if environment check failed
    health.checks.brevo = {
      status: "fail",
      message: "Skipped due to environment configuration errors",
    };
  }

  // Determine HTTP status code
  let httpStatus = 200;
  if (health.status === "unhealthy") {
    httpStatus = 503; // Service Unavailable
  } else if (health.status === "degraded") {
    httpStatus = 200; // Still operational but with issues
  }

  if (!detailed) {
    lastPublic = { at: startTime, status: health.status, httpStatus };
  }

  return NextResponse.json(detailed ? health : { status: health.status, timestamp: health.timestamp }, {
    status: httpStatus,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Response-Time": `${Date.now() - startTime}ms`,
    },
  });
}
