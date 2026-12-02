/**
 * Email Templates for Pricing Lead Form
 */

import { escapeHtml, stripLineBreaks } from "@/lib/utils/sanitize";

export interface AiEstimateForEmail {
  lowEstimate: number;
  highEstimate: number;
  timeRangeLow: number;
  timeRangeHigh: number;
  confidence: number;
  assumptions: string[];
}

export interface PricingLeadData {
  name: string;
  email: string;
  company?: string;
  projectDescription?: string;
  platform: string;
  estimatedPrice: number;
  wizardSummary: string;
  /** Custom-flow only: the AI's structured estimate at submission time */
  aiEstimate?: AiEstimateForEmail;
  /** Custom-flow only: full chat transcript (role + content), pre-formatted */
  chatTranscript?: string;
}

/**
 * Admin Notification Email Template
 */
export function getPricingLeadAdminTemplate(data: PricingLeadData): {
  subject: string;
  htmlContent: string;
} {
  const summaryRows = data.wizardSummary
    .split("\n")
    .filter(Boolean)
    .map(
      (line) => `
      <div style="margin-bottom: 8px;">
        <span style="color: #111827;">${escapeHtml(line)}</span>
      </div>`,
    )
    .join("");

  const aiEstimateBlock = data.aiEstimate
    ? `
        <!-- AI Estimate (Custom flow) -->
        <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
          <h2 style="margin: 0 0 16px; color: #111827; font-size: 18px; font-weight: 600;">
            AI Estimate
          </h2>
          <div style="margin-bottom: 12px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Cost Range:</strong>
            <span style="color: #111827; font-size: 18px; font-weight: 600;">$${data.aiEstimate.lowEstimate.toLocaleString("en-US")} – $${data.aiEstimate.highEstimate.toLocaleString("en-US")}</span>
          </div>
          <div style="margin-bottom: 12px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Time Range:</strong>
            <span style="color: #111827;">${data.aiEstimate.timeRangeLow}–${data.aiEstimate.timeRangeHigh} weeks</span>
          </div>
          <div style="margin-bottom: 12px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Confidence:</strong>
            <span style="color: #111827;">${data.aiEstimate.confidence} / 5</span>
          </div>
          ${
            data.aiEstimate.assumptions.length > 0
              ? `
          <div>
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Assumptions:</strong>
            <ul style="margin: 0; padding-left: 20px; color: #111827;">
              ${data.aiEstimate.assumptions.map((a) => `<li>${escapeHtml(a)}</li>`).join("")}
            </ul>
          </div>
          `
              : ""
          }
        </div>`
    : "";

  const transcriptBlock = data.chatTranscript
    ? `
        <!-- Chat Transcript -->
        <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
          <h2 style="margin: 0 0 12px; color: #111827; font-size: 18px; font-weight: 600;">
            Chat Transcript
          </h2>
          <pre style="margin: 0; color: #374151; font-size: 13px; line-height: 1.6; white-space: pre-wrap; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;">${escapeHtml(data.chatTranscript)}</pre>
        </div>`
    : "";

  return {
    subject: stripLineBreaks(
      `New Pricing Lead: ${escapeHtml(data.platform)} - ${escapeHtml(data.name)}`,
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
          New Pricing Lead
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
            data.company
              ? `
          <div style="margin-bottom: 16px;">
            <strong style="color: #374151; display: block; margin-bottom: 4px;">Company:</strong>
            <span style="color: #111827;">${escapeHtml(data.company)}</span>
          </div>
          `
              : ""
          }
        </div>

        <!-- Project Configuration -->
        <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 24px; margin-bottom: 20px;">
          <h2 style="margin: 0 0 16px; color: #111827; font-size: 18px; font-weight: 600;">
            Project Configuration
          </h2>
          ${summaryRows}
          ${
            data.estimatedPrice > 0
              ? `
          <div style="margin-top: 16px; padding-top: 16px; border-top: 1px solid #bbf7d0;">
            <strong style="color: #111827; font-size: 20px;">Estimated: $${data.estimatedPrice}</strong>
          </div>
          `
              : ""
          }
        </div>

        ${aiEstimateBlock}
        ${transcriptBlock}

        ${
          data.projectDescription
            ? `
        <!-- Project Description -->
        <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px;">
          <h2 style="margin: 0 0 12px; color: #111827; font-size: 18px; font-weight: 600;">
            Project Description
          </h2>
          <p style="margin: 0; color: #374151; font-size: 14px; line-height: 1.6; white-space: pre-wrap;">${escapeHtml(data.projectDescription)}</p>
        </div>
        `
            : ""
        }
      </div>

      <!-- Footer -->
      <div style="padding: 20px 30px; text-align: center; background-color: #f9fafb; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0; color: #9ca3af; font-size: 12px;">
          NAVEGaid Pricing Lead Notification
        </p>
      </div>
    </div>
  </body>
</html>`,
  };
}

/**
 * User Confirmation Email Template
 */
export function getPricingLeadUserTemplate(
  data: PricingLeadData,
): {
  subject: string;
  htmlContent: string;
} {
  return {
    subject: "We received your project request - NAVEGaid",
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
          Thanks for your project request, ${escapeHtml(data.name)}!
        </h1>
        <p style="margin: 0 0 20px; color: #374151; font-size: 16px; line-height: 1.6;">
          We've received your ${escapeHtml(data.platform)} project request and our team is reviewing it.
          We'll get back to you within 24 hours with a detailed proposal.
        </p>
        ${
          data.estimatedPrice > 0
            ? `
        <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 24px; margin-bottom: 20px; text-align: center;">
          <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">Your Estimated Price</p>
          <p style="margin: 0; color: #111827; font-size: 32px; font-weight: 700;">$${data.estimatedPrice}</p>
        </div>
        `
            : ""
        }
        <p style="margin: 0 0 20px; color: #374151; font-size: 14px; line-height: 1.6;">
          In the meantime, feel free to book a free consultation call if you'd like to discuss your project in more detail.
        </p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="https://calendar.app.google/sHxVBPPJLUC4Nk9h8" style="display: inline-block; padding: 16px 40px; background-color: #0D1F1F; color: #ffffff; text-decoration: none; border-radius: 50px; font-weight: 600; font-size: 14px;">
            Book a Free Call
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
