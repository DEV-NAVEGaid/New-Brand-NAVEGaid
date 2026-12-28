/**
 * The HTML version of the AI readiness outreach email (NAVEGaid, sent from the AI readiness Saleshandy mailbox), in the
 * report's colours: a teal header with the white logo and a question as the headline, the engine's personal line, the
 * score on a teal panel, an emerald button to the report, the offer and the reply-yes ask with a booking link, Henry's
 * sign-off and the postal address. Left-aligned, 17px text, one button. English, and German for DE/AT/CH/LI. Table
 * layout with inline styles and bgcolor, so it holds up in Gmail and Outlook; everything but the logo and score is
 * live text. No <style> block or conditional comments: Saleshandy's editor strips both, so the phone layout has to
 * come from the inline widths and % padding for the admin's preview to show what is sent.
 *
 * The score is the report's own, on the report cover's gauge with its letter and band colour, as an image per score:
 * public/email-assets/ai-readiness/score-<0..100|na>.png (scripts/email/build-monitorly-scores.mjs). Images must be
 * deployed before a sent email can show them; the old Monitorly rings in email-assets/monitorly stay for the emails
 * already sent.
 *
 * Saleshandy can't take this through the {{Email Body}} field (HTML in a field value blanks every field of the
 * prospect), so aiReadinessStepHtml() renders it with merge tags in place of the store's values, to paste into the
 * AI readiness sequences' steps (one per language): scripts/email/build-monitorly-email.ts writes them out.
 */

import { CALENDLY_URLS } from "../constants/calendly";

export type AiEmailLanguage = "en" | "de";

// Near-black on white for the text (it survives dark mode better); NAVEGaid's teal and emerald, as on the report.
const COLORS = {
  ink: "#1A1A1A",
  body: "#3A3A3A",
  muted: "#6B6B6B",
  page: "#F2F2F0",
  white: "#FFFFFF",
  teal: "#0D1F1F",
  mint: "#6EE7B7",
  sage: "#BBCABF",
  emerald: "#10B981",
  emeraldInk: "#047857",
} as const;

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const ASSET_PATH = "/email-assets/ai-readiness";
const BRAND_DOMAIN = "navegaid.com";
const BRAND_URL = "https://www.navegaid.com";
const SENDER = "Henry";
/** Henry's booking page; calls booked there show up under Came back (AI_BOOKING_CALENDAR_ID). */
const BOOKING_URL = CALENDLY_URLS.HENRY;
/** Cold email has to carry a postal address (the site's legal notice). */
const POSTAL = "NAVEGaid, 3 Polyviou Dimitrakopoulou, ANELLI COURT, 2nd floor, Flat/Office 201, 1090 Nicosia, Cyprus";

const COPY = {
  en: {
    preheader: "What AI tells shoppers about your store, and who it suggests instead",
    // The hook is a question the report answers: curiosity and what's at stake, nothing the scan didn't find.
    headline: "Shoppers are asking AI where to buy.",
    headlineEnd: "Does it send them to you?",
    hi: (name: string) => `Hi ${name} team,`,
    intro: (name: string) =>
      `we checked how AI assistants like ChatGPT see ${name}: what they can answer, what they get wrong and which stores they suggest instead.`,
    gradeLabel: "Your store&rsquo;s AI score",
    gradeNote: "Every gap here is a reason AI assistants send shoppers elsewhere.",
    button: "See what AI found &rarr;",
    // True as long as the engine keeps reports for 90 days (config.reportDays there).
    expires: "Free, no sign-up. Your report stays online for 90 days.",
    // The two offers and the Search Console ask (OTH-235), in plain words, with no price.
    offers:
      "We handle every fix in this audit for you, or go further and improve the pages that bring in your buyers, working from your own Google search data with read-only access.",
    // One yes/no ask, last and on its own: asking for interest gets more answers than asking for a meeting (Gong).
    // The booking link sits under it for those who'd rather talk.
    ask: "Want us to fix it? Just reply &ldquo;yes&rdquo;.",
    book: "Rather talk first?",
    bookLink: "Book a free call",
    why: (name: string) => `You&rsquo;re getting this because we ran a read-only check of <b>${name}</b>&rsquo;s public pages. Not interested? Reply &ldquo;Stop&rdquo;`,
    unsubscribe: "unsubscribe",
    whyEnd: " and we won&rsquo;t email you again.",
    alt: (score: string) => `AI grade, score ${score} out of 100`,
  },
  de: {
    preheader: "Was KI Ihren Kunden &uuml;ber Ihren Shop sagt und wen sie stattdessen nennt",
    headline: "Ihre Kunden fragen die KI, wo sie kaufen sollen.",
    headlineEnd: "Landen sie bei Ihnen?",
    hi: (name: string) => `Hallo ${name}-Team,`,
    intro: (name: string) =>
      `wir haben gepr&uuml;ft, wie KI-Assistenten wie ChatGPT ${name} sehen: was sie beantworten k&ouml;nnen, was sie falsch verstehen und welche Shops sie stattdessen nennen.`,
    gradeLabel: "Der KI-Score Ihres Shops",
    gradeNote: "Jede L&uuml;cke hier ist ein Grund, warum KI Kunden woanders hinschickt.",
    button: "Sehen, was KI gefunden hat &rarr;",
    expires: "Kostenlos, ohne Anmeldung. Ihr Bericht bleibt 90 Tage online.",
    offers:
      "Wir setzen jede Korrektur aus diesem Audit f&uuml;r Sie um oder gehen weiter und verbessern die Seiten, &uuml;ber die Ihre K&auml;ufer kommen, mit Ihren eigenen Google-Suchdaten und nur lesendem Zugriff.",
    ask: "Sollen wir das beheben? Antworten Sie einfach mit &bdquo;Ja&ldquo;.",
    book: "Lieber erst sprechen?",
    bookLink: "Kostenloses Gespr&auml;ch buchen",
    why: (name: string) =>
      `Sie erhalten diese E-Mail, weil wir die &ouml;ffentlichen Seiten von <b>${name}</b> nur lesend gepr&uuml;ft haben. Kein Interesse? Antworten Sie mit &bdquo;Stop&ldquo;`,
    unsubscribe: "abmelden",
    whyEnd: ", und wir schreiben Ihnen nicht wieder.",
    alt: (score: string) => `KI-Note, ${score} von 100 Punkten`,
  },
} as const;

export type AiReadinessEmailInput = {
  readonly storeName: string;
  /** The engine's first personal line, a full sentence in the email's language; "" or null leaves it out. */
  readonly personalLine: string | null;
  readonly reportUrl: string;
  /** 0-100 (aiScore()), null without one. The step version passes the merge tag instead. */
  readonly score: number | string | null;
  readonly language: AiEmailLanguage;
  /** Where the images load from, e.g. https://www.navegaid.com */
  readonly siteUrl: string;
  /** Overrides siteUrl for images only (a local preview). */
  readonly assetsUrl?: string;
  /** Adds an "unsubscribe" link to the footer. Leave it out when the sender appends its own opt-out line. */
  readonly unsubscribeUrl?: string | null;
};

/** The Saleshandy merge tags the step version uses: Company is a standard field, the others custom fields. */
export const AI_SALESHANDY_TAGS = {
  storeName: "{{Company}}",
  personalLine: "{{Personal Line 1}}",
  reportUrl: "{{Preview Link}}",
  score: "{{AI Score}}",
} as const;

/** The score in the email: checks passed as a share of 100 ("8/12" -> 67), or null when the scan gave none. */
export function aiScore(checksPassed: string | null | undefined): number | null {
  const m = checksPassed?.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!m || Number(m[2]) === 0) return null;
  return Math.max(0, Math.min(100, Math.round((Number(m[1]) / Number(m[2])) * 100)));
}

/** What the step's {{AI Score}} field holds: the score, or "na" (score-na.png) without one. */
export const aiScoreField = (score: number | null) => (score === null ? "na" : String(score));

/** German for DE/AT/CH/LI stores (the engine writes their report and lines in German), else English. */
export const aiEmailLanguage = (country: string | null | undefined): AiEmailLanguage =>
  ["DE", "AT", "CH", "LI"].includes((country ?? "").trim().toUpperCase()) ? "de" : "en";

/** The engine's first line, as {{Personal Line 1}}: plain text on one line (HTML in a field blanks the email). */
export const aiPersonalLine = (lines: readonly string[]) => (lines[0] ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim();

/** "we scored …" as a sentence of its own, once the personal line sits between it and the greeting. */
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function aiReadinessEmail(input: AiReadinessEmailInput): { html: string; text: string } {
  const t = COPY[input.language];
  const asset = (file: string) => `${(input.assetsUrl ?? input.siteUrl).replace(/\/$/, "")}${ASSET_PATH}/${file}`;
  const name = escape(input.storeName);
  const report = escape(input.reportUrl);
  const scoreText = typeof input.score === "number" ? String(input.score) : (input.score ?? "na");
  const personal = input.personalLine?.trim() ? escape(input.personalLine.trim()) : "";
  const optOut = input.unsubscribeUrl
    ? ` ${input.language === "de" ? "oder" : "or"} <a href="${escape(input.unsubscribeUrl)}" target="_blank" style="color:${COLORS.muted};text-decoration:underline;">${t.unsubscribe}</a>`
    : "";
  const p = `margin:0 0 20px;font-family:${FONT};font-size:17px;line-height:1.6;color:${COLORS.body};`;
  const small = `font-family:${FONT};font-size:15px;line-height:1.5;color:${COLORS.muted};`;
  // Side padding: 48px at 600px, less on a phone. Outlook has no % padding and reads mso-padding-alt.
  const sides = (top: string, bottom: string) => `padding:${top} 8% ${bottom};mso-padding-alt:${top} 48px ${bottom} 48px;`;

  const html = `<!DOCTYPE html>
<html lang="${input.language}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>NAVEGaid</title>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${personal ? `${personal} ` : ""}${t.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.page}" style="width:100%;table-layout:fixed;"><tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background-color:${COLORS.white};border-radius:12px;">

<tr><td bgcolor="${COLORS.teal}" style="${sides("36px", "40px")}background-color:${COLORS.teal};border-radius:12px 12px 0 0;">
<img src="${asset("navegaid-logo-white.png")}" width="96" height="40" alt="NAVEGaid" style="display:block;border:0;color:${COLORS.white};font-family:${FONT};font-size:18px;font-weight:700;">
<h1 style="margin:28px 0 0;font-family:${FONT};font-size:30px;font-weight:700;line-height:1.25;letter-spacing:-0.02em;color:${COLORS.white};">${t.headline}<br><span style="color:${COLORS.mint};">${t.headlineEnd}</span></h1>
</td></tr>

<tr><td style="${sides("36px", "0")}">
${personal ? `<p style="${p}">${t.hi(name)}</p>
<p style="${p}font-weight:600;color:${COLORS.ink};">${personal}</p>
<p style="${p}">${upper(t.intro(name))}</p>` : `<p style="${p}">${t.hi(name)} ${t.intro(name)}</p>`}
</td></tr>

<tr><td style="${sides("4px", "0")}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.teal}" style="background-color:${COLORS.teal};border-radius:12px;"><tr><td align="center" style="padding:28px 24px;">
<p style="margin:0 0 16px;font-family:${FONT};font-size:14px;font-weight:700;line-height:1.4;letter-spacing:0.08em;text-transform:uppercase;color:${COLORS.mint};">${t.gradeLabel}</p>
<img src="${asset(`score-${escape(scoreText)}.png`)}" width="240" height="200" alt="${escape(t.alt(scoreText))}" style="display:block;width:100%;max-width:240px;height:auto;margin:0 auto;border:0;color:${COLORS.white};font-family:${FONT};font-size:17px;">
<p style="margin:18px 0 0;font-family:${FONT};font-size:17px;line-height:1.5;color:${COLORS.white};">${t.gradeNote}</p>
</td></tr></table>
</td></tr>

<tr><td style="${sides("28px", "0")}">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${COLORS.emerald}" style="border-radius:10px;">
<a href="${report}" target="_blank" style="display:inline-block;padding:17px 30px;font-family:${FONT};font-size:17px;font-weight:700;line-height:1;color:${COLORS.teal};text-decoration:none;border-radius:10px;">${t.button}</a>
</td></tr></table>
<p style="margin:12px 0 0;${small}">${t.expires}</p>
</td></tr>

<tr><td style="${sides("32px", "0")}">
<p style="${p}">${t.offers}</p>
<p style="margin:0;font-family:${FONT};font-size:17px;font-weight:600;line-height:1.6;color:${COLORS.ink};">${t.ask}</p>
<p style="margin:4px 0 0;font-family:${FONT};font-size:17px;line-height:1.6;color:${COLORS.body};">${t.book} <a href="${escape(BOOKING_URL)}" target="_blank" style="color:${COLORS.emeraldInk};font-weight:700;text-decoration:underline;">${t.bookLink}</a></p>
</td></tr>

<tr><td style="${sides("32px", "40px")}">
<p style="margin:0;font-family:${FONT};font-size:17px;font-weight:600;line-height:1.4;color:${COLORS.ink};">${SENDER}</p>
<p style="margin:2px 0 0;${small}">NAVEGaid &middot; <a href="${BRAND_URL}" target="_blank" style="color:${COLORS.muted};text-decoration:none;">${BRAND_DOMAIN}</a></p>
</td></tr>

</table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;"><tr><td style="${sides("24px", "8px")}">
<p style="margin:0 0 8px;font-family:${FONT};font-size:14px;line-height:1.6;color:${COLORS.muted};">${t.why(name)}${optOut}${t.whyEnd}</p>
<p style="margin:0;font-family:${FONT};font-size:14px;line-height:1.6;color:${COLORS.muted};">${escape(POSTAL)}</p>
</td></tr></table>
</td></tr></table>
</body>
</html>`;

  // The copy's markup and entities become plain text; the store's name goes in afterwards, untouched.
  const NAME = "\u0000";
  const plain = (s: string) =>
    s
      .replace(/<[^>]+>/g, "")
      .replace(/\s*&rarr;/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&euro;/g, "€")
      .replace(/&middot;/g, "·")
      .replace(/&rsquo;/g, "'")
      .replace(/&ldquo;/g, "“")
      .replace(/&rdquo;/g, "”")
      .replace(/&bdquo;/g, "„")
      .replace(/&mdash;/g, "—")
      .replace(/&ndash;/g, "–")
      .replace(/&Auml;/g, "Ä")
      .replace(/&auml;/g, "ä")
      .replace(/&ouml;/g, "ö")
      .replace(/&uuml;/g, "ü")
      .replace(/&szlig;/g, "ß")
      .replaceAll(NAME, input.storeName);
  const unsubscribeText = input.unsubscribeUrl ? ` ${input.language === "de" ? "oder abmelden" : "or unsubscribe"}: ${input.unsubscribeUrl}` : "";
  const text = [
    ...(input.personalLine?.trim()
      ? [plain(t.hi(NAME)), "", input.personalLine.trim(), "", upper(plain(t.intro(NAME)))]
      : [`${plain(t.hi(NAME))} ${plain(t.intro(NAME))}`]),
    plain(t.gradeNote),
    "",
    `${plain(t.button)}:`,
    input.reportUrl,
    plain(t.expires),
    "",
    plain(t.offers),
    "",
    plain(t.ask),
    `${plain(t.book)} ${plain(t.bookLink)}: ${BOOKING_URL}`,
    "",
    SENDER,
    `NAVEGaid · ${BRAND_DOMAIN}`,
    "",
    "--",
    `${plain(t.why(NAME))}${unsubscribeText}${plain(t.whyEnd)}`,
    POSTAL,
  ].join("\n");

  return { html, text };
}

/**
 * The follow-ups (OTH-235/236): steps 2 and 3 of each AI readiness sequence, plain text with merge tags, sent in the
 * same thread (no subject) on the day given. The sequence's "stop on reply" and Saleshandy's unsubscribe stop them;
 * the SMTP fallback sends no follow-ups. Each ends with the postal address, as the first email does: every commercial
 * email has to carry one (CAN-SPAM), and Saleshandy adds only its unsubscribe text (on by default), no address.
 */
const FOLLOW_UP_FOOTER = `\n\n--\n${POSTAL}`;

export const AI_FOLLOW_UPS: Record<AiEmailLanguage, readonly { day: number; body: string }[]> = {
  en: [
    {
      day: 3,
      body: [
        `Hi ${AI_SALESHANDY_TAGS.storeName} team,`,
        "",
        "a quick follow-up in case my last email got buried. Your AI-readiness report is here:",
        AI_SALESHANDY_TAGS.reportUrl,
        "",
        "Every gap in the report is a reason AI sends buyers to other stores. Reply and we'll fix them for you, or go further with SEO work.",
        "",
        SENDER,
        `NAVEGaid · ${BRAND_DOMAIN}`,
      ].join("\n") + FOLLOW_UP_FOOTER,
    },
    {
      day: 7,
      body: [
        `Hi ${AI_SALESHANDY_TAGS.storeName} team,`,
        "",
        "one last note from me. Your report is still online:",
        AI_SALESHANDY_TAGS.reportUrl,
        "",
        "If now isn't the right time, no problem: you won't hear from us about it again.",
        "",
        SENDER,
        `NAVEGaid · ${BRAND_DOMAIN}`,
      ].join("\n") + FOLLOW_UP_FOOTER,
    },
  ],
  de: [
    {
      day: 3,
      body: [
        `Hallo ${AI_SALESHANDY_TAGS.storeName}-Team,`,
        "",
        "kurz nachgefragt, falls meine letzte E-Mail untergegangen ist. Ihr KI-Bereitschafts-Bericht ist hier:",
        AI_SALESHANDY_TAGS.reportUrl,
        "",
        "Jede Lücke im Bericht ist ein Grund, warum KI Käufer zu anderen Shops schickt. Antworten Sie, und wir beheben sie für Sie oder gehen mit SEO-Arbeit weiter.",
        "",
        SENDER,
        `NAVEGaid · ${BRAND_DOMAIN}`,
      ].join("\n") + FOLLOW_UP_FOOTER,
    },
    {
      day: 7,
      body: [
        `Hallo ${AI_SALESHANDY_TAGS.storeName}-Team,`,
        "",
        "eine letzte Nachricht von mir. Ihr Bericht ist weiterhin online:",
        AI_SALESHANDY_TAGS.reportUrl,
        "",
        "Wenn es gerade nicht passt, kein Problem: Wir schreiben Ihnen dazu nicht wieder.",
        "",
        SENDER,
        `NAVEGaid · ${BRAND_DOMAIN}`,
      ].join("\n") + FOLLOW_UP_FOOTER,
    },
  ],
};

/** The email with Saleshandy merge tags in place of the store's values, for a sequence step's body. */
export function aiReadinessStepHtml(siteUrl: string, language: AiEmailLanguage): string {
  // Saleshandy appends its own opt-out footer, so no unsubscribe link here.
  return aiReadinessEmail({ ...AI_SALESHANDY_TAGS, language, siteUrl }).html;
}
