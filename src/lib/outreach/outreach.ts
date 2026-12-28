import nodemailer from "nodemailer";
import { config } from "./config";
import type { Lead } from "./leads";
import { fill, OUTREACH_COPY, outreachLanguage } from "@/lib/email-templates/outreachCopy";
import { ratingLine } from "./personalLine";
import type { EmailDraft } from "./store";

/** Stands in for the GitHub Pages link until the site is published; swapped in by publishProspect. */
export const LINK_PLACEHOLDER = "[preview link]";

// One plain ASCII address, the <input type="email"> (WHATWG) rule plus a dotted domain:
// no display names, groups ("a:b@c"), lists or control characters that change who receives it.
export const EMAIL_RE =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export { personalLine, ratingLine } from "./personalLine";

/** Under every cold email, as on the site's legal notice. */
export const POSTAL_ADDRESS = "NAVEGaid, 3 Polyviou Dimitrakopoulou, ANELLI COURT, 2nd floor, Flat/Office 201, 1090 Nicosia, Cyprus";

/**
 * The plain-text email, in the lead's language (outreachCopy.ts): what the SMTP fallback sends, and the {{Email Body}} a plain-text Saleshandy step would
 * use. The HTML step (src/lib/email-templates/outreachTemplate.ts) has the same words. Plain text because
 * Saleshandy blanks fields with HTML. A human reviews it in the dashboard before it is sent.
 */
export function draftEmail(lead: Lead, previewUrl: string | null): EmailDraft {
  const language = outreachLanguage(lead);
  const copy = OUTREACH_COPY[language];
  const rating = ratingLine(lead, language);
  const say = (text: string, values: Record<string, string> = {}) =>
    fill(text, { name: lead.name, ...values }).replace(/ {2,}/g, " ");
  // The rating in brackets here ("(rated 4.8 stars)"), where the HTML step has the personal line between dashes.
  const aside = rating ? `(${fill(copy.rated, { rating }).replace(/^[—–]\s*|\s*[—–]$/g, "")})` : "";
  return {
    to: lead.email ?? "",
    subject: say(copy.subject),
    body: [
      say(copy.greeting),
      "",
      `${say(copy.found, { line: aside })} ${say(copy.rightNow)}`,
      "",
      say(copy.builtList),
      "",
      previewUrl ?? LINK_PLACEHOLDER,
      "",
      say(copy.keep),
      "",
      "Henry",
      "NAVEGaid · getnavegaid.com",
      "",
      "--",
      // Cold email needs a postal address (same as the site's legal notice) and a way out. The way out is
      // added when it goes out: Saleshandy appends OPT_OUT itself, sendSmtp appends the same line.
      POSTAL_ADDRESS,
    ].join("\n"),
  };
}

/**
 * A draft as it arrives from the dashboard (an admin API request body, so
 * untrusted). Saving allows an unfinished draft; sending uses parseDraft.
 */
export function toDraft(input: unknown): EmailDraft {
  const d = typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const draft = { to: text(d.to).trim(), subject: text(d.subject).trim(), body: text(d.body) };
  if (draft.to.length > 254 || draft.subject.length > 200 || draft.body.length > 20_000) {
    throw new Error("The email is too long");
  }
  return draft;
}

/** A draft that is safe to send: one recipient, a one-line subject, a body. */
export function parseDraft(input: unknown): EmailDraft {
  const draft = toDraft(input);
  if (!EMAIL_RE.test(draft.to)) throw new Error("Enter one valid recipient email address");
  // Test and documentation domains (RFC 2606/6761) never receive mail: sending there is a bounce, which hurts
  // the new mailbox's reputation. The sheet's sample leads use them.
  if (/(\.(test|example|invalid|localhost)|@(.+\.)?example\.(com|net|org))$/i.test(draft.to)) {
    throw new Error(`${draft.to} is a test address that can't receive email. Put a real address in To.`);
  }
  if (!draft.subject || /[\r\n]/.test(draft.subject)) throw new Error("The subject must be a single line");
  if (!draft.body.trim()) throw new Error("The message is empty");
  return draft;
}

/** The opt-out line under every email: Saleshandy's sequence footer, word for word, so both ways read the same. */
export const OPT_OUT = "Reply 'Stop' if you'd prefer not to receive messages at this time.";

/** The fallback when Saleshandy isn't set up: straight from the mailbox, with the opt-out line Saleshandy would add. */
export async function sendSmtp(draft: EmailDraft) {
  const { host, port, user, pass, from, replyTo } = config.smtp;
  if (!host || !from) {
    throw new Error(
      "Email isn't set up: add SALESHANDY_API_KEY and SALESHANDY_SITES_STEP_ID (or SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM) to the env vars",
    );
  }
  const localRelay = host === "localhost" || host === "127.0.0.1";
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // implicit TLS
    // Any other port must upgrade with STARTTLS or the send fails, so the password and
    // the email never cross the network in clear text. Only a relay on this machine may skip it.
    requireTLS: port !== 465 && !localRelay,
    auth: user ? { user, pass } : undefined,
  });
  await transport.sendMail({ from, replyTo, to: draft.to, subject: draft.subject, text: `${draft.body}\n\n${OPT_OUT}` });
}
