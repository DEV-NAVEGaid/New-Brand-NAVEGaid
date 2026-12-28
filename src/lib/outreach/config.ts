import { LANGUAGE_NAMES } from "@/lib/email-templates/outreachCopy";

const env = (key: string) => process.env[key]?.trim() || undefined;

/** Outreach settings, from env vars only (Vercel's in production, .env.local in dev). */
export const config = {
  // The leads spreadsheet's Apps Script web app (scripts/outreach/Code.gs): leads in, prospect state out.
  sheet: {
    url: env("SHEET_URL"),
    secret: env("SHEET_SECRET"),
  },

  // Most sites building at once; the rest wait as Queued (pipeline.ts startQueued). Kept low so a run's new
  // previews don't all ask for their photos at once (Pixabay: 100 searches a minute) and Claude's spend stays paced.
  batchSize: Number(env("GENERATE_BATCH_SIZE") ?? 5),

  // The separate project that builds the HTML; contract in siteEngine.ts.
  siteEngine: {
    url: env("SITE_ENGINE_URL"),
    secret: env("SITE_ENGINE_SECRET"),
  },

  github: {
    token: env("GITHUB_TOKEN"),
    owner: env("GITHUB_OWNER"),
    repo: env("GITHUB_PREVIEWS_REPO"),
    branch: env("GITHUB_BRANCH") ?? "main",
    pagesBaseUrl: env("PAGES_BASE_URL"),
  },

  // Preview sites are served here at /p/<token>/ (previews.ts). The previews repo's Screenshots workflow photographs
  // them for the email and sends the photos back to api/outreach/preview-photos with this shared secret.
  previews: {
    photoSecret: env("PREVIEW_PHOTO_SECRET"),
  },

  // Preview images: published sites ask this site's image service (api/outreach/images), which holds the key.
  images: {
    pixabayKey: env("PIXABAY_API_KEY"),
    // Where published previews send their image lookups; another value only to test with a local server.
    serviceUrl: env("OUTREACH_IMAGES_URL") ?? "https://www.navegaid.com/api/outreach/images",
  },

  // Saleshandy sends the approved emails (saleshandy.ts). Without it, SMTP below sends them directly.
  saleshandy: {
    apiKey: env("SALESHANDY_API_KEY"),
    // The step of the site-preview sequence (subject {{Email Subject}}, body the HTML of outreachTemplate.ts).
    // English leads, and leads in a language with no email of its own.
    stepId: env("SALESHANDY_SITES_STEP_ID"),
    // One sequence per other language the email is written in (outreachCopy.ts), its step's HTML in that language.
    stepIds: {
      // English leads outside GB, US, AU, CA, IE and NZ: the plain "international English" email.
      intl: env("SALESHANDY_SITES_STEP_ID_INTL"),
      de: env("SALESHANDY_SITES_STEP_ID_DE"),
      fr: env("SALESHANDY_SITES_STEP_ID_FR"),
      nl: env("SALESHANDY_SITES_STEP_ID_NL"),
      id: env("SALESHANDY_SITES_STEP_ID_ID"),
      ar: env("SALESHANDY_SITES_STEP_ID_AR"),
    },
  },

  // AI readiness (Outreach > AI readiness): the store prospects sheet, the separate engine that scans a store
  // (aiEngine.ts), and the Saleshandy step its emails go out from. Reports are kept here and served on this site.
  aiReadiness: {
    sheet: { url: env("AI_SHEET_URL"), secret: env("AI_SHEET_SECRET") },
    engine: { url: env("AI_ENGINE_URL"), secret: env("AI_ENGINE_SECRET") },
    // One HTML step per language (monitorlyTemplate.ts): English stores, and German ones (DE/AT/CH/LI).
    stepId: env("SALESHANDY_AI_STEP_ID"),
    stepIdDe: env("SALESHANDY_AI_STEP_ID_DE"),
    // Scans at once; each takes 30-150 s inside one 300 s function.
    batchSize: Number(env("AI_SCAN_BATCH_SIZE") ?? 3),
    // Stores emailed (queued in Saleshandy, or sent over SMTP) in any 24 hours. Default 10 while the Monitorly
    // sequence is 1 step (10 emails/day under the 15/day warming cap); if day-3/day-7 follow-ups are added later,
    // 10 stores/day becomes ~30 emails/day so raise the mailbox cap or lower AI_DAILY_SEND_LIMIT back to 8.
    dailyLimit: Number(env("AI_DAILY_SEND_LIMIT") ?? 10),
    // Countries whose stores are never emailed (Sync skips them, so they aren't scanned either), as ISO codes; the
    // sheet's Country column may write the code or the name in English or German. Default AT,CH,LI: cold email to a
    // business there needs its consent first (TKG §174 in Austria, UWG Art. 3 in Switzerland). Germany has the same
    // rule (UWG §7) but is emailed since 4 Dec 2026, a business decision; set the env var with DE in it to stop that.
    // "NONE" emails every country; only once the sending has been cleared for those markets.
    noEmailCountries: new Set(
      (env("AI_NO_EMAIL_COUNTRIES") ?? "AT,CH,LI").split(",").map((c) => c.trim().toUpperCase()).filter((c) => c && c !== "NONE"),
    ),
    // Report links in the emails: this site's own address.
    siteUrl: (env("NEXT_PUBLIC_SITE_URL") ?? "https://www.navegaid.com").replace(/\/+$/, ""),
    // Came back by itself (google.ts): calls booked on this Google account's calendar and the Search Console
    // properties stores add it to. A refresh token with calendar.events.readonly and webmasters.readonly.
    google: {
      clientId: env("AI_GOOGLE_CLIENT_ID"),
      clientSecret: env("AI_GOOGLE_CLIENT_SECRET"),
      refreshToken: env("AI_GOOGLE_REFRESH_TOKEN"),
      calendarId: env("AI_BOOKING_CALENDAR_ID") ?? "primary",
    },
  },

  // Fallback without Saleshandy: no follow-ups or Unified Inbox, and the opt-out line is added at send time.
  smtp: {
    host: env("SMTP_HOST"),
    port: Number(env("SMTP_PORT") ?? 587),
    user: env("SMTP_USER"),
    pass: env("SMTP_PASS"),
    from: env("EMAIL_FROM"),
    replyTo: env("EMAIL_REPLY_TO"),
  },
};

/** What is set up, for the admin panel. Never includes secrets. */
export function getSetupStatus() {
  const { github, smtp, saleshandy, siteEngine, sheet, images } = config;
  return [
    { name: "Spreadsheet", ok: Boolean(sheet.url && sheet.secret), env: "SHEET_URL, SHEET_SECRET" },
    { name: "Site engine", ok: Boolean(siteEngine.url && siteEngine.secret), env: "SITE_ENGINE_URL, SITE_ENGINE_SECRET" },
    {
      name: "Photos for the email (Screenshots workflow)",
      ok: Boolean(github.token && github.owner && github.repo && config.previews.photoSecret),
      env: "GITHUB_TOKEN, GITHUB_OWNER, GITHUB_PREVIEWS_REPO, PREVIEW_PHOTO_SECRET",
    },
    { name: "Preview images", ok: Boolean(images.pixabayKey), env: "PIXABAY_API_KEY" },
    {
      name: "Email",
      ok: Boolean((saleshandy.apiKey && saleshandy.stepId) || (smtp.host && smtp.from)),
      env: "SALESHANDY_API_KEY, SALESHANDY_SITES_STEP_ID (or SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM)",
    },
    ...(["intl", "de", "fr", "nl", "id", "ar"] as const).map((language) => ({
      name: `Email to ${LANGUAGE_NAMES[language]} leads`,
      ok: Boolean((saleshandy.apiKey && saleshandy.stepIds[language]) || (!saleshandy.apiKey && smtp.host && smtp.from)),
      env: `SALESHANDY_SITES_STEP_ID_${language.toUpperCase()} (the ${LANGUAGE_NAMES[language]} sequence's step)`,
    })),
  ];
}

/**
 * What is set up for AI readiness, for its panel. Never includes secrets. `engine`: which of the engine's own optional
 * keys are set, from its /health (engineFeatures in aiEngine.ts); null when that couldn't be read.
 */
export function getAiSetupStatus(engine: { answers: boolean; visibility: boolean } | null = null) {
  const { aiReadiness: ai, saleshandy, smtp } = config;
  const onEngine = (vars: string) => (engine ? `${vars} on the engine's Vercel project, then redeploy it` : "the engine's /health didn't say");
  return [
    { name: "Spreadsheet", ok: Boolean(ai.sheet.url && ai.sheet.secret), env: "AI_SHEET_URL, AI_SHEET_SECRET" },
    { name: "AI readiness engine", ok: Boolean(ai.engine.url && ai.engine.secret), env: "AI_ENGINE_URL, AI_ENGINE_SECRET" },
    { name: "Buyer answers off Shopify (Claude on the engine)", ok: Boolean(engine?.answers), env: onEngine("ANTHROPIC_API_KEY") },
    { name: "AI visibility (DataForSEO on the engine)", ok: Boolean(engine?.visibility), env: onEngine("DATAFORSEO_LOGIN, DATAFORSEO_PASSWORD") },
    {
      name: "Email",
      ok: Boolean((saleshandy.apiKey && ai.stepId) || (smtp.host && smtp.from)),
      env: "SALESHANDY_API_KEY, SALESHANDY_AI_STEP_ID (or SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM)",
    },
    {
      name: "Email to German stores",
      ok: Boolean((saleshandy.apiKey && ai.stepIdDe) || (!saleshandy.apiKey && smtp.host && smtp.from)),
      env: "SALESHANDY_AI_STEP_ID_DE (the German sequence's step)",
    },
    {
      name: "Bookings and Search Console shares (Google)",
      ok: Boolean(ai.google.clientId && ai.google.clientSecret && ai.google.refreshToken),
      env: "AI_GOOGLE_CLIENT_ID, AI_GOOGLE_CLIENT_SECRET, AI_GOOGLE_REFRESH_TOKEN (AI_BOOKING_CALENDAR_ID, default primary)",
    },
  ];
}
