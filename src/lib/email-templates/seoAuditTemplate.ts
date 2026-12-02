/**
 * Email templates for the SEO Free Audit & Strategy Call modal.
 *
 * Deliberately separate from pricingLeadTemplate — the two funnels sell
 * different things and their admin notifications should never be confused.
 */

import { escapeHtml, stripLineBreaks } from "@/lib/utils/sanitize";
import { CALENDLY_URLS } from "@/lib/constants/calendly";

/** Bare hostname, so the lead's email never carries a submitted link. */
function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export interface SeoAuditLeadData {
  name: string;
  email: string;
  phone?: string;
  websiteUrl: string;
  sells?: string;
  revenueBand?: string;
  markets?: string;
  seoProvider?: string;
  mainGoal?: string;
  platform?: string;
  /** Which pricing card opened the modal. */
  plan?: string;
}

/** Qualification answers, in the order the modal asks them. Skipped ones drop out. */
function answerRows(data: SeoAuditLeadData): string {
  const rows: Array<[string, string | undefined]> = [
    ["What they sell", data.sells],
    ["Revenue / traffic band", data.revenueBand],
    ["Countries & languages", data.markets],
    ["Current SEO provider", data.seoProvider],
    ["Main goal", data.mainGoal],
    ["Platform", data.platform],
    ["Plan viewed", data.plan],
  ];

  const filled = rows.filter(([, value]) => value && value.trim() !== "");

  if (filled.length === 0) {
    return `<p style="margin: 0; color: #6b7280; font-size: 14px;">Every optional question was skipped.</p>`;
  }

  return filled
    .map(
      ([label, value]) => `
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">${escapeHtml(label)}:</strong>
            <span style="color: #111827;">${escapeHtml(value as string)}</span>
          </div>`,
    )
    .join("");
}

/**
 * Admin notification.
 */
export function getSeoAuditAdminTemplate(data: SeoAuditLeadData): {
  subject: string;
  htmlContent: string;
} {
  return {
    subject: stripLineBreaks(
      `New SEO Audit Request: ${escapeHtml(data.websiteUrl)} - ${escapeHtml(data.name)}`,
    ),
    htmlContent: `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>
  <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif; background-color: #f3f4f6;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">

      <!-- Header -->
      <div style="padding: 40px 30px; text-align: center; background-color: #0D1F1F;">
        <span style="color: #ffffff; font-size: 24px; font-weight: 600; letter-spacing: 0.5px;">NAVEGaid</span>
      </div>

      <!-- Main Content -->
      <div style="padding: 40px 30px;">
        <h1 style="margin: 0 0 10px; color: #111827; font-size: 24px; font-weight: 600;">
          New SEO Audit Request
        </h1>
        <p style="margin: 0 0 30px; color: #6b7280; font-size: 14px;">
          Received ${new Date().toLocaleString()}
        </p>

        <!-- Contact Details -->
        <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Name:</strong>
            <span style="color: #111827;">${escapeHtml(data.name)}</span>
          </div>
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Email:</strong>
            <a href="mailto:${escapeHtml(data.email)}" style="color: #4270EC; text-decoration: none;">${escapeHtml(data.email)}</a>
          </div>
          ${
            data.phone
              ? `
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Phone:</strong>
            <span style="color: #111827;">${escapeHtml(data.phone)}</span>
          </div>
          `
              : ""
          }
          <div>
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Website:</strong>
            <a href="${escapeHtml(data.websiteUrl)}" style="color: #4270EC; text-decoration: none;">${escapeHtml(data.websiteUrl)}</a>
          </div>
        </div>

        <!-- Qualification Answers -->
        <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
          <h2 style="margin: 0 0 16px; color: #111827; font-size: 18px; font-weight: 600;">
            Qualification
          </h2>
          ${answerRows(data)}
        </div>

        <div style="text-align: center; margin: 30px 0;">
          <a href="mailto:${escapeHtml(data.email)}" style="display: inline-block; padding: 16px 40px; background-color: #0D1F1F; color: #ffffff; text-decoration: none; border-radius: 50px; font-weight: 600; font-size: 14px;">
            Reply to ${escapeHtml(data.name)}
          </a>
        </div>
      </div>

      <!-- Footer -->
      <div style="padding: 20px 30px; text-align: center; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0; color: #9ca3af; font-size: 12px;">
          NAVEGaid &bull; SEO audit funnel
        </p>
      </div>
    </div>
  </body>
</html>`,
  };
}

/**
 * Confirmation to the lead — repeats the Schedule Call link so the booking is
 * still reachable if they closed the modal before using the Thank You CTA.
 */
export function getSeoAuditUserTemplate(data: SeoAuditLeadData): {
  subject: string;
  htmlContent: string;
} {
  return {
    subject: "Your free SEO audit request - NAVEGaid",
    htmlContent: `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>
  <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif; background-color: #f3f4f6;">
    <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">

      <!-- Header -->
      <div style="padding: 40px 30px; text-align: center; background-color: #0D1F1F;">
        <span style="color: #ffffff; font-size: 24px; font-weight: 600; letter-spacing: 0.5px;">NAVEGaid</span>
      </div>

      <!-- Main Content -->
      <div style="padding: 40px 30px;">
        <h1 style="margin: 0 0 20px; color: #111827; font-size: 24px; font-weight: 600;">
          Thanks, ${escapeHtml(data.name)} — we've got your details
        </h1>
        <p style="margin: 0 0 20px; color: #374151; font-size: 16px; line-height: 1.6;">
          We're starting a free audit of <strong>${escapeHtml(hostnameOf(data.websiteUrl))}</strong>
          and will walk you through what we find on the strategy call.
        </p>
        <p style="margin: 0 0 20px; color: #374151; font-size: 14px; line-height: 1.6;">
          You're one step away — pick a time that suits you:
        </p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${CALENDLY_URLS.HENRY}" style="display: inline-block; padding: 16px 40px; background-color: #0D1F1F; color: #ffffff; text-decoration: none; border-radius: 50px; font-weight: 600; font-size: 14px;">
            Schedule Call
          </a>
        </div>
      </div>

      <!-- Footer -->
      <div style="padding: 20px 30px; text-align: center; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0; color: #9ca3af; font-size: 12px;">
          NAVEGaid &bull; <a href="https://www.navegaid.com" style="color: #9ca3af;">navegaid.com</a>
        </p>
      </div>
    </div>
  </body>
</html>`,
  };
}
