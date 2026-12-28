/**
 * The HTML version of the site-preview outreach email ("I built you a website. Without asking."):
 * a dark hero with the preview button and a photo of the prospect's site, the personal note, three feature cards,
 * Henry's sign-off and a dark footer. Table layout with inline styles, so it holds up in Gmail and Outlook.
 *
 * The words are in outreachCopy.ts, one set per language; each language has its own Saleshandy sequence step.
 *
 * The site's photo is <preview link>preview.jpg on GitHub Pages. The other images live in
 * public/email-assets/outreach (icons: scripts/email/build-outreach-icons.mjs) and must be deployed
 * before a sent email can show them.
 *
 * Saleshandy can't take this through the {{Email Body}} field (HTML in a field value blanks every field
 * of the prospect), so outreachStepHtml() renders it once per language with Saleshandy merge tags in place of the
 * prospect's values, to paste into that language's sequence step: scripts/email/build-outreach-email.ts writes them.
 */

import { fill, OUTREACH_COPY, type OutreachLanguage } from "./outreachCopy";

const COLORS = {
  dark: "#0D1F1F",
  darkPanel: "#152827",
  darkLine: "#2A3D3C",
  blue: "#3B82F6",
  blueSoft: "#93C5FD",
  heroText: "#C9D3D2",
  heroMuted: "#8FA3A1",
  ink: "#111827",
  body: "#374151",
  muted: "#6B7280",
  line: "#E5E7EB",
  page: "#F0F1F5",
  white: "#FFFFFF",
} as const;

const FONT = "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const ASSET_PATH = "/email-assets/outreach";
/** The sending domain, as the design shows it. Text only: it serves no website yet. */
const BRAND_DOMAIN = "getnavegaid.com";
const SENDER = "Henry";
/** Cold email has to carry a postal address (the site's legal notice). */
const POSTAL = "NAVEGaid, 3 Polyviou Dimitrakopoulou, ANELLI COURT, 2nd floor, Flat/Office 201, 1090 Nicosia, Cyprus";

const FEATURE_ICONS = ["icon-photos", "icon-hours", "icon-reviews"] as const;

export type OutreachEmailInput = {
  readonly businessName: string;
  /**
   * Follows "on Google " with its own punctuation, e.g. "— rated 4.8 stars from 120 reviews —" (personalLine()
   * in src/lib/outreach/outreach.ts), or "" / null to leave it out.
   */
  readonly personalLine: string | null;
  readonly previewUrl: string;
  /** Where the footer links point, e.g. https://www.navegaid.com */
  readonly siteUrl: string;
  /** Where the images load from; defaults to siteUrl. */
  readonly assetsUrl?: string;
  /** Adds an "unsubscribe" link to the footer. Leave it out when the sender appends its own opt-out line. */
  readonly unsubscribeUrl?: string | null;
  /** The email's language (outreachLanguage(lead) in outreachCopy.ts); English when left out. */
  readonly language?: OutreachLanguage;
};

/** The Saleshandy merge tags the step version uses: Company is a standard field, the others custom fields. */
export const SALESHANDY_TAGS = {
  businessName: "{{Company}}",
  personalLine: "{{Personal Line 1}}",
  previewUrl: "{{Preview Link}}",
} as const;

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const outreachSubject = (businessName: string, language: OutreachLanguage = "en") =>
  fill(OUTREACH_COPY[language].subject, { name: businessName });

export function outreachEmail(input: OutreachEmailInput): { subject: string; html: string; text: string } {
  const language = input.language ?? "en";
  const copy = OUTREACH_COPY[language];
  const subject = outreachSubject(input.businessName, language);
  // On the tables too, not only <html>: the Saleshandy step keeps the body's tables and drops <html>.
  const dir = copy.rtl ? ' dir="rtl"' : "";
  const site = input.siteUrl.replace(/\/$/, "");
  const asset = (file: string) => `${(input.assetsUrl ?? site).replace(/\/$/, "")}${ASSET_PATH}/${file}`;
  const name = escape(input.businessName);
  const preview = escape(input.previewUrl);
  // The photo of the prospect's home page (1280x800), next to the site on GitHub Pages: the previews repo's
  // Screenshots workflow takes it, and the send waits for it (publish.ts isLive). The link ends in "/".
  const shot = escape(`${input.previewUrl.split(/[?#]/)[0]}preview.jpg`);
  const links = ["testimonials", "about", "booking?source=outreach-email"].map((path, i) => ({
    label: escape(copy.links[i]),
    href: `${site}/${copy.siteLocale}/${path}`,
  }));
  /** A sentence of the copy, escaped, with the prospect's values (already HTML) put in. */
  const say = (text: string, values: Record<string, string> = {}) => fill(escape(text), { name, ...values });
  const bold = (color: string) => `<b style="color:${color};">${name}</b>`;
  // Spaces on both sides, as in the saved Saleshandy step: an empty line leaves two, which HTML shows as one.
  const found = say(copy.found, { line: escape(input.personalLine ?? "") });
  const optOut = input.unsubscribeUrl
    ? ` ${escape(copy.or)} <a href="${escape(input.unsubscribeUrl)}" target="_blank" style="color:${COLORS.heroMuted};text-decoration:underline;">${escape(copy.unsubscribe)}</a>`
    : "";

  const cards = copy.features.map(
    (f, i) => `${i ? `<td class="gap" width="12" style="width:12px;font-size:0;line-height:0;">&nbsp;</td>` : ""}<td class="card" valign="top" width="118" style="width:118px;padding:20px;border:1px solid ${COLORS.line};border-radius:12px;font-family:${FONT};">
<img src="${asset(`${FEATURE_ICONS[i]}.png`)}" width="20" height="20" alt="" style="display:block;border:0;">
<p style="margin:14px 0 6px;font-size:15px;font-weight:600;line-height:1.3;color:${COLORS.ink};">${escape(f.title)}</p>
<p style="margin:0;font-size:13px;line-height:1.5;color:${COLORS.muted};">${escape(f.text)}</p>
</td>`,
  ).join("");

  const html = `<!DOCTYPE html>
<html lang="${copy.htmlLang ?? language}"${dir} xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escape(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
<style>
  @media only screen and (max-width: 620px) {
    .container { width: 100% !important; }
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .title { font-size: 30px !important; }
    .shot { padding-left: 20px !important; padding-right: 20px !important; }
    .shot img { width: 100% !important; height: auto !important; }
    .card { display: block !important; width: auto !important; margin-bottom: 12px !important; }
    .gap { display: none !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(copy.preheader)}</div>
<table role="presentation"${dir} width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.page}"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation"${dir} class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background-color:${COLORS.white};border-radius:20px;overflow:hidden;">

<tr><td bgcolor="${COLORS.dark}" style="padding:24px 24px 0;background-color:${COLORS.dark};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.darkPanel}" style="border:1px solid ${COLORS.darkLine};border-radius:12px;"><tr>
<td style="padding:14px 18px;"><img src="${asset("navegaid-logo.png")}" width="78" height="33" alt="NAVEGaid" style="display:block;border:0;"></td>
<td align="${copy.rtl ? "left" : "right"}" style="padding:14px 18px;font-family:${FONT};font-size:13px;color:${COLORS.heroMuted};">${BRAND_DOMAIN}</td>
</tr></table>
</td></tr>

<tr><td align="center" bgcolor="${COLORS.dark}" class="px" style="padding:48px 48px 0;background-color:${COLORS.dark};font-family:${FONT};">
<h1 class="title" style="margin:0;font-size:38px;font-weight:700;line-height:1.15;letter-spacing:-0.02em;color:${COLORS.white};">${escape(copy.title[0])}<br><span style="color:${COLORS.blue};">${escape(copy.title[1])}</span></h1>
<p style="margin:20px 0 28px;font-size:16px;line-height:1.6;color:${COLORS.heroText};">${say(copy.hero, { name: bold(COLORS.blueSoft) })}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td align="center" bgcolor="${COLORS.blue}" style="border-radius:8px;">
<a href="${preview}" target="_blank" style="display:inline-block;padding:15px 28px;font-family:${FONT};font-size:16px;font-weight:600;line-height:1;color:${COLORS.white};text-decoration:none;border-radius:8px;">${escape(copy.button)}</a>
</td></tr></table>
<p style="margin:20px 0 40px;font-size:12px;line-height:1.5;color:${COLORS.heroMuted};">${escape(copy.preheader)}</p>
</td></tr>

<tr><td align="center" bgcolor="${COLORS.dark}" class="shot" style="padding:0 80px;background-color:${COLORS.dark};background-image:radial-gradient(ellipse at 50% 60%, rgba(59,130,246,0.22) 0%, rgba(13,31,31,0) 65%);">
<a href="${preview}" target="_blank"><img src="${shot}" width="440" height="275" alt="${escape(copy.shotAlt)}" style="display:block;width:440px;max-width:100%;height:auto;border:1px solid ${COLORS.darkLine};border-bottom:0;border-radius:12px 12px 0 0;"></a>
</td></tr>

<tr><td class="px" style="padding:40px 48px 0;font-family:${FONT};">
<p style="margin:0 0 18px;font-size:16px;line-height:1.7;color:${COLORS.body};">${say(copy.greeting)}</p>
<p style="margin:0 0 18px;font-size:16px;line-height:1.7;color:${COLORS.body};">${found} ${say(copy.rightNow)}</p>
<p style="margin:0 0 18px;font-size:16px;line-height:1.7;color:${COLORS.body};">${say(copy.built)}</p>
<p style="margin:0;font-size:16px;line-height:1.7;color:${COLORS.body};">${say(copy.keep)}</p>
</td></tr>

<tr><td class="px" style="padding:28px 48px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cards}</tr></table>
</td></tr>

<tr><td class="px" style="padding:32px 48px 0;"><div style="height:1px;line-height:1px;font-size:0;background-color:${COLORS.line};">&nbsp;</div></td></tr>

<tr><td class="px" style="padding:20px 48px 40px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="middle" width="44" height="44" align="center" bgcolor="${COLORS.blue}" style="width:44px;height:44px;border-radius:22px;font-family:${FONT};font-size:18px;font-weight:600;line-height:44px;color:${COLORS.white};">${SENDER[0]}</td>
<td valign="middle" style="padding-${copy.rtl ? "right" : "left"}:14px;font-family:${FONT};">
<p style="margin:0;font-size:16px;font-weight:600;line-height:1.3;color:${COLORS.ink};">${SENDER}</p>
<p style="margin:2px 0 0;font-size:14px;line-height:1.4;color:${COLORS.muted};">NAVEGaid &middot; ${BRAND_DOMAIN}</p>
</td>
</tr></table>
</td></tr>

<tr><td bgcolor="${COLORS.dark}" class="px" style="padding:36px 48px;background-color:${COLORS.dark};font-family:${FONT};">
<img src="${asset("navegaid-logo.png")}" width="78" height="33" alt="NAVEGaid" style="display:block;border:0;">
<p style="margin:16px 0 18px;font-size:14px;line-height:1.5;color:${COLORS.heroText};">${escape(copy.tagline)}</p>
<p style="margin:0;font-size:14px;line-height:1.5;">${links
    .map((l) => `<a href="${escape(l.href)}" target="_blank" style="color:${COLORS.white};text-decoration:none;">${l.label}</a>`)
    .join(`<span style="color:${COLORS.dark};">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>`)}</p>
<div style="height:1px;line-height:1px;font-size:0;margin:22px 0 18px;background-color:${COLORS.darkLine};">&nbsp;</div>
<p style="margin:0 0 8px;font-size:11px;line-height:1.6;color:${COLORS.heroMuted};">${say(copy.why, { name: bold(COLORS.heroText), optout: optOut })}</p>
<p style="margin:0;font-size:11px;line-height:1.6;color:${COLORS.heroMuted};">${escape(POSTAL)}</p>
</td></tr>

</table>
</td></tr></table>
</body>
</html>`;

  const plain = (text: string, values: Record<string, string> = {}) =>
    fill(text, { name: input.businessName, ...values }).replace(/ {2,}/g, " ");
  const text = [
    plain(copy.greeting),
    "",
    `${plain(copy.found, { line: input.personalLine ?? "" })} ${plain(copy.rightNow)}`,
    "",
    plain(copy.builtList),
    "",
    input.previewUrl,
    "",
    plain(copy.keep),
    "",
    SENDER,
    `NAVEGaid · ${BRAND_DOMAIN}`,
    "",
    "--",
    plain(copy.why, { optout: input.unsubscribeUrl ? ` ${copy.or} ${copy.unsubscribe}: ${input.unsubscribeUrl}` : "" }),
    POSTAL,
  ].join("\n");

  return { subject, html, text };
}

/** The email with Saleshandy merge tags in place of the prospect's values, for that language's sequence step. */
export function outreachStepHtml(siteUrl: string, language: OutreachLanguage = "en"): string {
  // Saleshandy appends its own opt-out footer, so no unsubscribe link here.
  return outreachEmail({ ...SALESHANDY_TAGS, siteUrl, language }).html;
}
