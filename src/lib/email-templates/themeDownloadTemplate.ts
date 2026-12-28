/**
 * The free theme download email: theme screenshot, download button, a three-step install guide
 * and a help block. Table layout with inline styles, so it holds up in Gmail and Outlook.
 * Icons are PNG renders of the SVGs in public/email-assets/theme-download
 * (scripts/email/build-theme-download-icons.mjs): Gmail and Outlook show no SVG images.
 */

const COLORS = {
  dark: "#0D1F1F",
  darkSoft: "#12251E",
  mint: "#68FFBE",
  blue: "#2563EB",
  ink: "#111827",
  body: "#374151",
  muted: "#6B7280",
  line: "#E5E7EB",
  page: "#F0F1F5",
  white: "#FFFFFF",
} as const;

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const LOGO_PATH = "/email-assets/theme-download/logo-white.png";
const ICON_PATH = "/email-assets/theme-download";

const COMPANY = ["NAVEGAID LTD", "3 Polyviou Dimitrakopoulou, ANELLI COURT", "2nd floor, Flat/Office 201", "1090 Nicosia, Cyprus"];
const SOCIAL = [
  { name: "LinkedIn", icon: "social-linkedin", href: "https://www.linkedin.com/company/navegaid/" },
  { name: "Instagram", icon: "social-instagram", href: "https://www.instagram.com/navegaid/" },
  { name: "YouTube", icon: "social-youtube", href: "https://www.youtube.com/@navegaid_com" },
] as const;

const SHOPIFY_HELP = {
  upload: (lang: string) => `https://help.shopify.com/${lang}/manual/online-store/themes/adding-themes`,
  customize: (lang: string) => `https://help.shopify.com/${lang}/manual/online-store/themes/customizing-themes`,
};

type Step = { label: string; title: string; text: string; icon: string; href: (args: ThemeDownloadEmailInput) => string };

const COPY = {
  en: {
    subject: (name: string) => `Your free ${name} theme is ready to download`,
    preheader: (days: number) => `Download the ZIP and install it in 3 steps. Your link works for ${days} days.`,
    title: (name: string) => `Your ${name} Theme Is Ready`,
    intro: (name: string) =>
      `Thanks for downloading <b>${name}</b>. Your theme ZIP is one click away. Install it in your Shopify store in three steps and start making it yours.`,
    button: "Download Theme (ZIP)",
    expiry: (days: number) => `This link works for ${days} days. After that, request a new one on the theme page.`,
    stepsTitle: "Install Your Theme In 3 Steps",
    steps: [
      { label: "Step 1", title: "Download the ZIP", text: "Use the button above to save the theme file. Keep it zipped: Shopify uploads the ZIP as it is.", icon: "step-download", href: (a) => a.downloadUrl },
      { label: "Step 2", title: "Upload it to Shopify", text: "In your Shopify admin, open Online Store &rarr; Themes &rarr; Add theme &rarr; Upload zip file, and choose the file.", icon: "step-upload", href: () => SHOPIFY_HELP.upload("en") },
      { label: "Step 3", title: "Customize and publish", text: "Click Customize to add your logo, colors and products in the theme editor. When it looks right, click Publish.", icon: "step-customize", href: () => SHOPIFY_HELP.customize("en") },
    ] satisfies Step[],
    helpTitle: "Want It Set Up For You?",
    helpText: "Our Shopify team can install the theme, move your products and tailor the design to your brand, so you can launch sooner.",
    helpButton: "Book a Free Call",
    viewTheme: "View the theme",
    why: (name: string) => `You're receiving this email because you requested a free download of ${name} on navegaid.com.`,
    rights: "All rights reserved.",
  },
  de: {
    subject: (name: string) => `Ihr kostenloses Theme ${name} steht zum Download bereit`,
    preheader: (days: number) => `ZIP herunterladen und in 3 Schritten installieren. Der Link ist ${days} Tage gültig.`,
    title: (name: string) => `Ihr Theme ${name} Ist Bereit`,
    intro: (name: string) =>
      `Danke, dass Sie <b>${name}</b> heruntergeladen haben. Ihre Theme-ZIP ist nur einen Klick entfernt. Installieren Sie sie in drei Schritten in Ihrem Shopify-Shop und passen Sie sie an.`,
    button: "Theme herunterladen (ZIP)",
    expiry: (days: number) => `Dieser Link ist ${days} Tage gültig. Danach können Sie auf der Theme-Seite einen neuen anfordern.`,
    stepsTitle: "In 3 Schritten Installiert",
    steps: [
      { label: "Schritt 1", title: "ZIP herunterladen", text: "Speichern Sie die Theme-Datei über den Button oben. Nicht entpacken: Shopify lädt die ZIP-Datei direkt hoch.", icon: "step-download", href: (a) => a.downloadUrl },
      { label: "Schritt 2", title: "Bei Shopify hochladen", text: "Öffnen Sie im Shopify-Adminbereich Onlineshop &rarr; Themes &rarr; Theme hinzufügen &rarr; ZIP-Datei hochladen und wählen Sie die Datei.", icon: "step-upload", href: () => SHOPIFY_HELP.upload("de") },
      { label: "Schritt 3", title: "Anpassen und veröffentlichen", text: "Klicken Sie auf Anpassen, um Logo, Farben und Produkte im Theme-Editor einzufügen. Passt alles, klicken Sie auf Veröffentlichen.", icon: "step-customize", href: () => SHOPIFY_HELP.customize("de") },
    ] satisfies Step[],
    helpTitle: "Lieber Einrichten Lassen?",
    helpText: "Unser Shopify-Team installiert das Theme, überträgt Ihre Produkte und passt das Design an Ihre Marke an, damit Sie schneller live gehen.",
    helpButton: "Kostenloses Gespräch buchen",
    viewTheme: "Theme ansehen",
    why: (name: string) => `Sie erhalten diese E-Mail, weil Sie auf navegaid.com einen kostenlosen Download von ${name} angefordert haben.`,
    rights: "Alle Rechte vorbehalten.",
  },
} as const;

export type ThemeDownloadEmailInput = {
  readonly locale: "en" | "de";
  readonly themeName: string;
  readonly downloadUrl: string;
  /** Absolute URL of an email-safe (JPEG/PNG) screenshot, or null to leave it out. */
  readonly thumbnailUrl: string | null;
  readonly themeUrl: string;
  readonly siteUrl: string;
  readonly expiryDays: number;
};

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function button(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${COLORS.blue}" style="border-radius:999px;">
<a href="${escape(href)}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:15px;font-weight:600;line-height:1;color:${COLORS.white};text-decoration:none;border-radius:999px;">${label}</a>
</td></tr></table>`;
}

export function themeDownloadEmail(input: ThemeDownloadEmailInput): { subject: string; html: string; text: string } {
  const copy = COPY[input.locale];
  const site = input.siteUrl.replace(/\/$/, "");
  const icon = (name: string) => `${site}${ICON_PATH}/${name}.png`;
  const name = escape(input.themeName);
  const booking = `${site}/${input.locale}/booking?source=theme-download-email`;

  const steps = copy.steps
    .map((step, index) => {
      const divider = index === 0 ? "" : `border-top:1px solid rgba(255,255,255,0.12);`;
      return `<tr><td style="padding:24px 0;${divider}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="top" width="48" style="padding-right:16px;"><img src="${icon(step.icon)}" width="32" height="32" alt="" style="display:block;border:0;"></td>
<td valign="top" style="font-family:${FONT};">
<p style="margin:0 0 4px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${COLORS.mint};">${step.label}</p>
<p style="margin:0 0 6px;font-size:20px;font-weight:600;line-height:1.3;color:${COLORS.white};">${step.title}</p>
<p style="margin:0;font-size:14px;line-height:1.6;color:rgba(255,255,255,0.75);">${step.text}</p>
</td>
<td valign="top" width="40" align="right"><a href="${escape(step.href(input))}" target="_blank"><img src="${icon("arrow")}" width="24" height="24" alt="" style="display:block;border:0;"></a></td>
</tr></table>
</td></tr>`;
    })
    .join("");

  const thumbnail = input.thumbnailUrl
    ? `<tr><td style="padding:0 40px 32px;" class="px">
<a href="${escape(input.downloadUrl)}" target="_blank"><img src="${escape(input.thumbnailUrl)}" width="520" alt="${name}" style="display:block;width:100%;max-width:520px;height:auto;border:1px solid ${COLORS.line};border-radius:16px;"></a>
</td></tr>`
    : "";

  const social = SOCIAL.map(
    (s) => `<td style="padding:0 8px;"><a href="${s.href}" target="_blank"><img src="${icon(s.icon)}" width="28" height="28" alt="${s.name}" style="display:block;border:0;"></a></td>`,
  ).join("");

  const html = `<!DOCTYPE html>
<html lang="${input.locale}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escape(copy.subject(input.themeName))}</title>
<style>
  @media only screen and (max-width: 620px) {
    .container { width: 100% !important; }
    .px { padding-left: 20px !important; padding-right: 20px !important; }
    .stack, .stack td { display: block !important; width: 100% !important; }
    .stack .help-art { padding: 0 0 24px !important; }
    .title { font-size: 26px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(copy.preheader(input.expiryDays))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.page}"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background-color:${COLORS.white};border-radius:20px;overflow:hidden;">

<tr><td align="center" bgcolor="${COLORS.dark}" style="padding:20px 40px;">
<a href="${site}/${input.locale}" target="_blank"><img src="${site}${LOGO_PATH}" width="120" height="60" alt="NAVEGaid" style="display:block;border:0;"></a>
</td></tr>

<tr><td align="center" class="px" style="padding:40px 40px 28px;">
<h1 class="title" style="margin:0;font-family:${FONT};font-size:32px;font-weight:600;line-height:1.2;color:${COLORS.ink};">${escape(copy.title(input.themeName))}</h1>
</td></tr>

${thumbnail}

<tr><td align="center" class="px" style="padding:0 56px;">
<p style="margin:0 0 24px;font-family:${FONT};font-size:15px;line-height:1.6;color:${COLORS.body};">${copy.intro(name)}</p>
${button(input.downloadUrl, copy.button)}
<p style="margin:16px 0 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${COLORS.muted};">${copy.expiry(input.expiryDays)}</p>
</td></tr>

<tr><td class="px" style="padding:40px 40px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.dark}" style="border-radius:24px;">
<tr><td style="padding:32px 32px 8px;">
<p style="margin:0;font-family:${FONT};font-size:22px;font-weight:600;line-height:1.3;color:${COLORS.white};">${copy.stepsTitle}</p>
</td></tr>
<tr><td style="padding:0 32px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${steps}</table></td></tr>
</table>
</td></tr>

<tr><td class="px" style="padding:40px 40px 0;">
<table role="presentation" class="stack" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td class="help-art" valign="middle" width="190" style="padding-right:28px;">
<table role="presentation" width="190" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.darkSoft}" style="border-radius:24px;"><tr>
<td align="center" valign="middle" style="padding:59px 0;"><img src="${icon("help")}" width="72" height="72" alt="" style="display:block;border:0;"></td>
</tr></table>
</td>
<td valign="middle" style="font-family:${FONT};">
<p style="margin:0 0 8px;font-size:22px;font-weight:600;line-height:1.3;color:${COLORS.dark};">${copy.helpTitle}</p>
<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:${COLORS.body};">${copy.helpText}</p>
${button(booking, copy.helpButton)}
</td>
</tr></table>
</td></tr>

<tr><td align="center" style="padding:44px 40px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${social}</tr></table>
</td></tr>

<tr><td style="padding:0 40px;"><div style="height:1px;line-height:1px;background-color:${COLORS.line};">&nbsp;</div></td></tr>

<tr><td align="center" class="px" style="padding:24px 56px 36px;font-family:${FONT};">
<p style="margin:0 0 12px;font-size:12px;line-height:1.6;color:${COLORS.muted};">${escape(copy.why(input.themeName))} <a href="${escape(input.themeUrl)}" target="_blank" style="color:${COLORS.muted};text-decoration:underline;">${copy.viewTheme}</a></p>
<p style="margin:0;font-size:12px;line-height:1.6;color:${COLORS.ink};"><b>${COMPANY[0]}</b><br>${COMPANY.slice(1).join("<br>")}</p>
<p style="margin:12px 0 0;font-size:11px;color:${COLORS.muted};">&copy; ${new Date().getFullYear()} NAVEGaid. ${copy.rights}</p>
</td></tr>

</table>
</td></tr></table>
</body>
</html>`;

  const plain = (value: string) => value.replace(/<[^>]+>/g, "").replace(/&rarr;/g, "→");
  const text = [
    copy.title(input.themeName),
    "",
    plain(copy.intro(input.themeName)),
    "",
    `${copy.button}: ${input.downloadUrl}`,
    copy.expiry(input.expiryDays),
    "",
    copy.stepsTitle,
    ...copy.steps.map((step) => `${step.label}: ${step.title}. ${plain(step.text)}`),
    "",
    `${copy.helpTitle} ${copy.helpButton}: ${booking}`,
    "",
    copy.why(input.themeName),
    COMPANY.join(", "),
  ].join("\n");

  return { subject: copy.subject(input.themeName), html, text };
}
