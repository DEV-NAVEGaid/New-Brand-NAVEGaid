/**
 * Sends one test email through a real Saleshandy sequence, with the same code Approve & send uses
 * (src/lib/outreach/saleshandy.ts), without Firebase, the sheets or the engines.
 *
 *   npm run outreach:saleshandy -- you@example.com           site builder (SALESHANDY_SITES_STEP_ID)
 *   npm run outreach:saleshandy -- you@example.com --ai      AI readiness, English (SALESHANDY_AI_STEP_ID)
 *   npm run outreach:saleshandy -- you@example.com --ai-de   AI readiness, German (SALESHANDY_AI_STEP_ID_DE)
 *
 * Needs SALESHANDY_API_KEY and the step id in .env.local. It queues a real email: use your own address, and a
 * different one per test (an address already in a sequence is refused). Saleshandy sends it in the sequence's
 * sending window if the sequence is active.
 */
import { config } from "../../src/lib/outreach/config";
import { queueEmail, SaleshandyRejected, SaleshandyUnsure, saleshandyReady } from "../../src/lib/outreach/saleshandy";

const to = process.argv[2]?.trim();
const mode = process.argv[3] === "--ai" ? "ai" : process.argv[3] === "--ai-de" ? "ai-de" : "sites";
if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
  console.error("Give your own email address: npm run outreach:saleshandy -- you@example.com [--ai | --ai-de]");
  process.exit(1);
}
const stepId = { sites: config.saleshandy.stepId, ai: config.aiReadiness.stepId, "ai-de": config.aiReadiness.stepIdDe }[mode];
if (!saleshandyReady(stepId)) {
  const name = { sites: "SALESHANDY_SITES_STEP_ID", ai: "SALESHANDY_AI_STEP_ID", "ai-de": "SALESHANDY_AI_STEP_ID_DE" }[mode];
  console.error(`Set SALESHANDY_API_KEY and ${name} in .env.local first.`);
  process.exit(1);
}

const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
// The HTML steps read Company, Personal Line 1, Preview Link (and AI Score); Email Body only matters to a plain-text step.
const test =
  mode === "sites"
    ? {
        subject: `Saleshandy check ${stamp}`,
        previewUrl: "https://www.navegaid.com/",
        details: { company: "Saleshandy check", personalLine: "— rated 4.8 stars from 120 reviews —" },
      }
    : mode === "ai"
      ? {
          subject: `How AI shopping assistants see Test Store (check ${stamp})`,
          previewUrl: "https://www.hellomonitorly.com/",
          details: {
            company: "Test Store",
            personalLine: "Your product pages already answer the questions buyers ask most, which AI assistants pick up straight away.",
            fields: { "AI Score": "67" },
          },
        }
      : {
          subject: `Wie KI-Shopping-Assistenten Test Shop sehen (Test ${stamp})`,
          previewUrl: "https://www.hellomonitorly.com/",
          details: {
            company: "Test Shop",
            personalLine: "„PowerBox“ hat eine Bewertung von 4,9 Sternen, die KI-Assistenten aber nicht sehen können.",
            fields: { "AI Score": "67" },
          },
        };
const draft = {
  to,
  subject: test.subject,
  body: ["This is a test from scripts/outreach/saleshandy-check.ts.", "", test.previewUrl].join("\n"),
};

console.log(`Queuing a test email (${mode}) for ${to}…`);
queueEmail(draft, { ...test.details, previewUrl: test.previewUrl }, stepId).then(
  (id) => console.log(`Queued: Saleshandy prospect ${id}. It goes out in the sequence's sending window (if the sequence is active).`),
  (err) => {
    const kind = err instanceof SaleshandyRejected ? "Refused (nothing queued)" : err instanceof SaleshandyUnsure ? "Unclear (check Saleshandy)" : "Error";
    console.error(`${kind}: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  },
);
