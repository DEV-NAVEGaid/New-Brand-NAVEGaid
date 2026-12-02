import { NextRequest, NextResponse, after } from "next/server";
import { addContactToBrevo } from "@/lib/actions/addContact";
import { BREVO_CONFIG } from "@/lib/brevo/config";
import { readOptimizerToken } from "@/lib/product-optimizer/auth";
import { allowOptimizerUnlock } from "@/lib/product-optimizer/rateLimit";
import { getAuthorizedJob, hashEmail } from "@/lib/product-optimizer/server";
import { EMAIL_UNLOCK_MAX_PRODUCTS, type OptimizerJobStatus } from "@/lib/product-optimizer/types";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { advanceOptimizerJob } from "@/lib/product-optimizer/processor";
import { notifySalesOfUnlock } from "@/lib/product-optimizer/delivery";

export const runtime = "nodejs";
export const maxDuration = 60;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const authorized = await getAuthorizedJob(id, readOptimizerToken(request));
  if (!authorized) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  const { record, ref } = authorized;
  if (record.status !== "email_unlock_required") {
    const message: Partial<Record<OptimizerJobStatus, string>> = {
      complete: "This catalog is already complete.",
    };
    return NextResponse.json(
      { error: message[record.status] ?? "The sample is not ready yet." },
      { status: 409 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    deliveryConsent?: boolean;
    marketingConsent?: boolean;
  };
  const email = body.email?.trim().toLowerCase() ?? "";
  if (!EMAIL.test(email) || !body.deliveryConsent) {
    return NextResponse.json({ error: "Enter a valid email and confirm CSV delivery." }, { status: 400 });
  }
  const emailDigest = hashEmail(email);
  const unlockedProducts =
    Math.min(record.totalProducts, EMAIL_UNLOCK_MAX_PRODUCTS) - record.processedProducts;
  if (!(await allowOptimizerUnlock(emailDigest, unlockedProducts))) {
    return NextResponse.json({ error: "This email has reached today's unlock limit." }, { status: 429 });
  }

  const now = new Date();
  await ref.update({
    unlocked: true,
    emailDigest,
    status: "ready",
    updatedAt: now,
  });
  await Promise.all([
    initFirebaseAdmin().collection("email_submissions").add({
      email,
      emailHash: emailDigest,
      source: "product_optimizer_unlock",
      jobId: id,
      catalogSize: record.catalogProducts ?? record.totalProducts,
      // PRD WFR-45 lead tags: A = within the unlock cap, B = over it (agency follow-up).
      journey: (record.catalogProducts ?? record.totalProducts) > EMAIL_UNLOCK_MAX_PRODUCTS ? "B" : "A",
      registered: true,
      productsOptimized: record.processedProducts,
      issueCounts: {
        messyVariantLabels: record.diagnostics.messyVariantLabels,
        shipsFromOptions: record.diagnostics.shipsFromOptions,
        missingSeoDescriptions: record.diagnostics.missingSeoDescriptions,
        unidentifiedOptionCodes: record.diagnostics.unidentifiedOptionCodes,
        unroundedPrices: record.diagnostics.unroundedPrices,
        duplicateVariants: record.diagnostics.duplicateVariants,
      },
      marketingConsent: Boolean(body.marketingConsent),
      consentedAt: now,
      status: "unlocked",
      createdAt: now,
    }),
    body.marketingConsent && BREVO_CONFIG.lists.leads > 0
      ? addContactToBrevo({
          email,
          listIds: [BREVO_CONFIG.lists.leads],
          attributes: {
            SOURCE: "product_optimizer_unlock",
            SIGNUP_DATE: now.toISOString(),
          },
          updateEnabled: true,
        }).catch(() => undefined)
      : Promise.resolve(),
    notifySalesOfUnlock(id, email),
  ]);
  after(async () => {
    // Hobby-plan fallback: if the visitor closes the tab right after
    // unlocking, this processes one batch server-side before the function
    // budget ends; the daily cron finishes the rest. The lease serializes
    // this with concurrent browser ticks.
    await advanceOptimizerJob(id, ref).catch(() => undefined);
  });
  return NextResponse.json({ unlocked: true });
}
