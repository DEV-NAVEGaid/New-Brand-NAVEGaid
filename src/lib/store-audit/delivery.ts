import "server-only";
import type { Brevo } from "@getbrevo/brevo";
import { getTransactionalEmailsAPI } from "@/lib/brevo/client";
import { EMAIL_CONFIG } from "@/lib/config/email";
import { createLogger } from "@/lib/monitoring/logger";
import { scanLabel } from "@/app/[locale]/apps/shopify-qa-scanner/_workspace/model";
import { toDate } from "./server";
import type { StoreAuditJobRecord } from "./types";

/**
 * Report delivery goes straight through Brevo transactional mail, not the
 * shared email queue: the queue adds every recipient to the leads list, and a
 * delivery-only unlock must never become a marketing contact (plan §8).
 */

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.navegaid.com";
const logger = createLogger({ module: "sqa-report-delivery" });

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** The token travels in the fragment, so it never reaches server logs or referrers. */
export function reportLink(id: string, token: string, locale: "en" | "de") {
  return `${SITE}/${locale}/apps/shopify-qa-scanner/reports/${encodeURIComponent(id)}#token=${encodeURIComponent(token)}`;
}

/** Same booking target as the report page; store and scan ride in the fragment, away from analytics. */
export function bookingLink(id: string, record: Pick<StoreAuditJobRecord, "origin" | "locale" | "finishedAt" | "createdAt">) {
  const scan = scanLabel(id, toDate(record.finishedAt ?? record.createdAt).getTime());
  return `${SITE}/${record.locale}/booking?source=sqa-email#${new URLSearchParams({ store: new URL(record.origin).host, scan })}`;
}

const COPY = {
  en: {
    subject: (host: string) => `Your store audit for ${host}`,
    intro: (host: string) => `Your detailed audit of <b>${host}</b> is ready: every finding with its exact URL and how to fix it.`,
    score: "Health score",
    incomplete: "Audit incomplete — see the report for what we could not check",
    partial: "Health score (partial: some checks could not run)",
    counts: (c: number, m: number) => `${c} critical · ${m} major findings`,
    button: "Open the detailed report",
    expiry: (date: string) => `The link expires on ${date}. Anyone with the link can view the report.`,
    help: "Want us to fix these?",
    book: "Book a free call",
  },
  de: {
    subject: (host: string) => `Ihr Shop-Audit für ${host}`,
    intro: (host: string) => `Ihr ausführliches Audit für <b>${host}</b> ist fertig: jeder Befund mit genauer URL und Anleitung zur Behebung.`,
    score: "Health-Score",
    incomplete: "Audit unvollständig – im Bericht steht, was wir nicht prüfen konnten",
    partial: "Health-Score (Teil-Score: einige Prüfungen konnten nicht laufen)",
    counts: (c: number, m: number) => `${c} kritische · ${m} wichtige Befunde`,
    button: "Ausführlichen Bericht öffnen",
    expiry: (date: string) => `Der Link läuft am ${date} ab. Jeder mit dem Link kann den Bericht sehen.`,
    help: "Sollen wir das für Sie beheben?",
    book: "Kostenloses Gespräch buchen",
  },
} as const;

export async function sendAuditReport(args: {
  readonly email: string;
  readonly id: string;
  readonly token: string;
  readonly record: StoreAuditJobRecord;
}): Promise<boolean> {
  const { record } = args;
  const copy = COPY[record.locale];
  const host = escape(new URL(record.origin).host);
  const link = reportLink(args.id, args.token, record.locale);
  const booking = bookingLink(args.id, record);
  const digest = record.digest;
  const expiry = copy.expiry(toDate(record.expiresAt).toISOString().slice(0, 10));
  const scoreLine =
    digest?.score !== null && digest?.score !== undefined
      ? `<p style="font-size:32px;font-weight:700;margin:16px 0 4px;color:#0d1f1f">${digest.score}<span style="font-size:16px;color:#6b7280">/100</span></p><p style="margin:0;color:#6b7280">${digest.eligible ? copy.score : copy.partial}</p>`
      : `<p style="margin:16px 0 4px;color:#6b7280">${copy.incomplete}</p>`;

  const message: Brevo.SendTransacEmailRequest = {};
  message.sender = EMAIL_CONFIG.sender;
  message.to = [{ email: args.email }];
  message.replyTo = { email: EMAIL_CONFIG.replyTo };
  message.subject = copy.subject(new URL(record.origin).host);
  message.htmlContent = [
    `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0d1f1f;max-width:560px">`,
    `<p>${copy.intro(host)}</p>`,
    scoreLine,
    digest ? `<p style="margin:8px 0 20px">${copy.counts(digest.severityCounts.critical, digest.severityCounts.major)}</p>` : "",
    `<p><a href="${escape(link)}" style="display:inline-block;background:#0d1f1f;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${copy.button}</a></p>`,
    `<p style="color:#6b7280;font-size:13px">${expiry}</p>`,
    `<p style="margin:28px 0 8px;font-weight:700">${copy.help}</p>`,
    `<p><a href="${escape(booking)}" style="display:inline-block;border:1px solid #087a58;color:#087a58;padding:11px 18px;border-radius:8px;text-decoration:none;font-weight:600">${copy.book}</a></p>`,
    `</div>`,
  ].join("");
  message.textContent = `${copy.subject(new URL(record.origin).host)}\n${link}\n${expiry}\n\n${copy.help} ${copy.book}: ${booking}`;
  message.tags = ["store-audit"];

  try {
    await getTransactionalEmailsAPI().sendTransacEmail(message);
    return true;
  } catch {
    logger.error("Report email delivery failed", undefined, { jobId: args.id });
    return false;
  }
}

/**
 * Team alert for a new unlock, so the lead is seen while the store owner is
 * still reading the report. Reply-To is the lead only when they opted in to
 * marketing: a delivery-only unlock must not be contacted for sales (plan §8).
 * With `quote`, the visitor pressed "Request a quote by email" on the report:
 * they asked to be contacted, so Reply-To is them either way.
 */
export async function notifySalesOfUnlock(args: {
  readonly email: string;
  readonly id: string;
  readonly record: StoreAuditJobRecord;
  readonly marketingConsent: boolean;
  readonly quote?: boolean;
}): Promise<boolean> {
  const { record, marketingConsent, quote } = args;
  const host = new URL(record.origin).host;
  const digest = record.digest;
  const score = digest?.score !== null && digest?.score !== undefined ? `${digest.score}/100${digest.eligible ? "" : " (partial)"}` : "no score (incomplete)";
  const scan = scanLabel(args.id, toDate(record.finishedAt ?? record.createdAt).getTime());
  const followUp = quote
    ? "Asked for a quote to fix the issues in their report (the report says from €30). Reply to this email with the quote within 48 hours."
    : marketingConsent
    ? "Opted in to marketing: you may follow up. Reply to this email to reach them."
    : "Delivery only: do not contact them for sales. They can book from the report and its email.";
  const rows: [string, string][] = [
    ["Store", record.origin],
    ["Email", args.email],
    ["Follow-up", followUp],
    ["Score", score],
    ...(digest ? [
      ["Findings", `${digest.severityCounts.critical} critical · ${digest.severityCounts.major} major · ${digest.severityCounts.minor} minor`] as [string, string],
      ["Pages inspected", String(digest.pagesInspected)] as [string, string],
    ] : []),
    ["Scan", `${scan} (${record.locale.toUpperCase()})`],
  ];

  const message: Brevo.SendTransacEmailRequest = {};
  message.sender = EMAIL_CONFIG.sender;
  message.to = [{ email: process.env.SALES_NOTIFICATION_EMAIL ?? EMAIL_CONFIG.replyTo }];
  message.replyTo = { email: marketingConsent || quote ? args.email : EMAIL_CONFIG.replyTo };
  message.subject = quote
    ? `SQA quote request: ${host} · ${score}`
    : `New SQA lead: ${host} · ${score}${marketingConsent ? " · opted in" : ""}`;
  message.htmlContent = [
    `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#0d1f1f">`,
    `<p>${quote ? "A store owner asked for a quote to fix the issues in their SQA report." : "A store owner just unlocked their detailed SQA report."}</p>`,
    `<table style="border-collapse:collapse">`,
    ...rows.map(([label, value]) => `<tr><td style="padding:4px 16px 4px 0;color:#6b7280;vertical-align:top">${label}</td><td style="padding:4px 0">${escape(value)}</td></tr>`),
    `</table>`,
    `<p><a href="${escape(`${SITE}/en/admin`)}">Open the admin console</a> (Store Audit tab) for the full report.</p>`,
    `</div>`,
  ].join("");
  message.textContent = [message.subject, ...rows.map(([label, value]) => `${label}: ${value}`), `${SITE}/en/admin`].join("\n");
  message.tags = ["store-audit", quote ? "quote-request" : "sales-alert"];

  try {
    await getTransactionalEmailsAPI().sendTransacEmail(message);
    return true;
  } catch {
    logger.error("Sales alert for report unlock failed", undefined, { jobId: args.id });
    return false;
  }
}
