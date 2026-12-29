import "server-only";
import type { Brevo } from "@getbrevo/brevo";
import { getTransactionalEmailsAPI } from "@/lib/brevo/client";
import { EMAIL_CONFIG } from "@/lib/config/email";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { allowOptimizerEmail } from "./rateLimit";
import { readCsv } from "./server";
import { EMAIL_UNLOCK_MAX_PRODUCTS, type OptimizerJobRecord } from "./types";

/**
 * Email the cleaned CSV to the address captured at unlock. Used by the
 * orphan-resume cron when processing finishes without a browser watching.
 * Guarded by `csvDelivered` on the job so the cron never double-sends.
 */
export async function deliverCleanedCsv(jobId: string): Promise<boolean> {
  const db = initFirebaseAdmin();
  const jobRef = db.collection("product_optimizer_jobs").doc(jobId);
  const jobSnap = await jobRef.get();
  const record = jobSnap.data() as OptimizerJobRecord | undefined;
  if (!record?.cleanedPath || record.csvDelivered) return false;

  const leadSnap = await db
    .collection("email_submissions")
    .where("jobId", "==", jobId)
    .limit(1)
    .get();
  const email = leadSnap.docs[0]?.data()?.email as string | undefined;
  if (!email) return false;

  const csv = await readCsv(record.cleanedPath);
  const safeBase = record.sourceName.replace(/\.csv$/i, "").replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `${safeBase || "products"}-cleaned.csv`;
  const diagnostics = record.diagnostics;
  const summaryRows: [string, number][] = [
    ["Products optimized", record.processedProducts],
    ["Messy variant labels", diagnostics.messyVariantLabels],
    ["'Ships From' options", diagnostics.shipsFromOptions],
    ["Missing SEO descriptions", diagnostics.missingSeoDescriptions],
    ["Unidentified option codes", diagnostics.unidentifiedOptionCodes],
    // Only an issue for visitors who asked for .99 prices.
    ...(record.roundPrices ? [["Unrounded prices", diagnostics.unroundedPrices] as [string, number]] : []),
    ["Duplicate variants", diagnostics.duplicateVariants],
  ];
  const summaryTable = summaryRows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 0;color:#6b7280">${label}</td><td style="padding:6px 0;text-align:right;font-weight:600;color:#0d1f1f">${value}</td></tr>`,
    )
    .join("");
  const catalogProducts = record.catalogProducts ?? record.totalProducts;
  const contactUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.navegaid.com"}/${record.locale}/contact`;
  // PRD WFR-38: a trimmed 300+ catalog (Journey B) gets the agency hand-off.
  const agencyLine =
    catalogProducts > record.totalProducts
      ? `Your catalog has ${catalogProducts} products. We've optimized the first ${record.totalProducts}. To get the full catalog done, talk to our team: ${contactUrl}`
      : "";
  const message: Brevo.SendTransacEmailRequest = {};
  message.sender = EMAIL_CONFIG.sender;
  message.to = [{ email }];
  message.replyTo = { email: EMAIL_CONFIG.replyTo };
  message.subject = "Your cleaned Shopify product CSV";
  message.htmlContent = [
    "<p>Your cleaned Shopify product CSV is attached.</p>",
    ...(agencyLine
      ? [
          `<p><b>Your catalog has ${catalogProducts} products. We've optimized the first ${record.totalProducts}.</b> To get the full catalog done, <a href="${contactUrl}">talk to our team</a>.</p>`,
        ]
      : []),
    `<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;min-width:320px">${summaryTable}</table>`,
    `<p>This file is available for 24 hours. Need the whole catalog handled for you? <a href="${contactUrl}">Talk to our team</a>.</p>`,
  ].join("");
  message.textContent = [
    `Your cleaned Shopify product CSV is attached. Products optimized: ${record.processedProducts}.`,
    agencyLine,
    "This file is available for 24 hours.",
  ]
    .filter(Boolean)
    .join(" ");
  message.attachment = [{ content: Buffer.from(csv).toString("base64"), name: filename }];
  message.tags = ["product-optimizer"];

  // Over the daily cap counts as an undelivered send; the browser download still works.
  if (!(await allowOptimizerEmail())) return false;
  try {
    await getTransactionalEmailsAPI().sendTransacEmail(message);
  } catch {
    return false;
  }
  await jobRef.update({ csvDelivered: true, updatedAt: new Date() });
  return true;
}

/** Team notification so new unlock leads reach sales immediately. */
export async function notifySalesOfUnlock(jobId: string, email: string): Promise<void> {
  const db = initFirebaseAdmin();
  const jobSnap = await db.collection("product_optimizer_jobs").doc(jobId).get();
  const record = jobSnap.data() as OptimizerJobRecord | undefined;
  if (!record) return;

  const d = record.diagnostics;
  const message: Brevo.SendTransacEmailRequest = {};
  message.sender = EMAIL_CONFIG.sender;
  message.to = [{ email: process.env.SALES_NOTIFICATION_EMAIL ?? EMAIL_CONFIG.replyTo }];
  message.replyTo = { email: EMAIL_CONFIG.replyTo };
  const catalogProducts = record.catalogProducts ?? record.totalProducts;
  // The address is visitor input; the format check still allows < and >.
  const safeEmail = email.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
  message.subject = `New Product Optimizer lead: ${email}`;
  message.htmlContent = [
    "<p>A visitor unlocked their full catalog optimization:</p>",
    "<ul>",
    `<li><b>Email:</b> ${safeEmail}</li>`,
    `<li><b>Catalog size:</b> ${catalogProducts} products (journey ${catalogProducts > EMAIL_UNLOCK_MAX_PRODUCTS ? "B — agency" : "A"})</li>`,
    `<li><b>Messy variant labels:</b> ${d.messyVariantLabels}</li>`,
    `<li><b>'Ships From' options:</b> ${d.shipsFromOptions}</li>`,
    `<li><b>Missing SEO descriptions:</b> ${d.missingSeoDescriptions}</li>`,
    `<li><b>Unidentified option codes:</b> ${d.unidentifiedOptionCodes}</li>`,
    "</ul>",
    `<p>Job ID: ${jobId}</p>`,
  ].join("");
  message.textContent = `New Product Optimizer lead: ${email}. Catalog: ${catalogProducts} products.`;
  message.tags = ["product-optimizer"];
  // The lead is stored in email_submissions either way.
  if (!(await allowOptimizerEmail())) return;
  await getTransactionalEmailsAPI()
    .sendTransacEmail(message)
    .catch(() => undefined);
}
