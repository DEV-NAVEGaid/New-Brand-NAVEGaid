import { createHash } from "node:crypto";
import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { addContactToBrevo } from "@/lib/actions/addContact";
import { BREVO_CONFIG } from "@/lib/brevo/config";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { createLogger } from "@/lib/monitoring/logger";
import { consume } from "@/lib/rate-limit/limiter";
import { sendThemeDownloadEmail } from "@/lib/themes/downloadEmail";
import { THEME_DOWNLOAD_LINK_ROUTE, THEME_DOWNLOAD_TOKEN_TTL_MS, createThemeDownloadToken, themeDownloadSecret } from "@/lib/themes/downloadToken";
import { themeEmailThumbnailUrl } from "@/lib/themes/emailThumbnail";
import { getPublishedTheme } from "@/lib/themes/store";
import { getClientIp } from "@/lib/utils/adminSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const logger = createLogger({ module: "theme-download-request" });
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.navegaid.com";

const downloadRequestSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  locale: z.enum(["en", "de"]).default("en"),
  deliveryConsent: z.literal(true),
  marketingConsent: z.boolean().default(false),
});

type ErrorCode = "invalid" | "not_found" | "rate_limited" | "unavailable";
const fail = (code: ErrorCode, status: number) => NextResponse.json({ error: code }, { status, headers });
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

/**
 * Free theme download, step 1: the visitor leaves an email and gets a signed 7-day link to the
 * ZIP. The response never says whether the email went out, only that the request was taken.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return fail("invalid", 403);

  const parsed = downloadRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("invalid", 400);
  const { slug, email, locale, marketingConsent } = parsed.data;

  const secret = themeDownloadSecret();
  if (!secret) {
    logger.error("THEME_DOWNLOAD_SECRET is not set (min. 32 characters)");
    return fail("unavailable", 503);
  }

  try {
    const theme = await getPublishedTheme(slug);
    if (!theme?.download) return fail("not_found", 404);

    const ipHash = hash(getClientIp(request)).slice(0, 32);
    const emailHash = hash(email);
    const allowed =
      (await consume(`theme-download:ip:${ipHash}`, 10, 3600)) &&
      (await consume(`theme-download:email:${emailHash.slice(0, 32)}`, 5, 86400));
    if (!allowed) return fail("rate_limited", 429);

    const token = createThemeDownloadToken({ theme: theme.id, download: theme.download.id, locale }, secret);
    const link = `${SITE}${THEME_DOWNLOAD_LINK_ROUTE}${token}`;
    const themeName = `${theme.name} ${theme.variant}`.trim();
    const now = new Date();

    // The lead shows up in the admin Submissions list (Email tab) right away.
    const lead = await initFirebaseAdmin().collection("email_submissions").add({
      email,
      emailHash,
      name: "",
      message: `Free download: ${themeName}`,
      source: "theme_download",
      themeId: theme.id,
      themeSlug: theme.slug,
      locale,
      ipHash,
      deliveryConsent: true,
      marketingConsent,
      consentedAt: now,
      status: "queued",
      timestamp: now,
    });

    after(async () => {
      // Global cap on the Brevo quota the contact forms share.
      const sent =
        (await consume("theme-download:email-global", 300, 86400)) &&
        (await sendThemeDownloadEmail({
          email,
          locale,
          themeName,
          downloadUrl: link,
          thumbnailUrl: themeEmailThumbnailUrl(theme.homeImage.src, SITE),
          themeUrl: `${SITE}/${locale}/our-shopify-themes/${theme.slug}`,
          siteUrl: SITE,
          expiryDays: Math.round(THEME_DOWNLOAD_TOKEN_TTL_MS / 86_400_000),
        }));
      await lead.update({ status: sent ? "sent" : "failed" }).catch(() => {
        logger.error("Could not record download email status", undefined, { lead: lead.id });
      });

      // Only an explicit opt-in joins the marketing list.
      if (marketingConsent && BREVO_CONFIG.lists.leads > 0) {
        const added = await addContactToBrevo({
          email,
          listIds: [BREVO_CONFIG.lists.leads],
          attributes: { SOURCE: "theme_download", SIGNUP_DATE: now.toISOString() },
          updateEnabled: true,
        }).catch(() => null);
        if (!added?.success) logger.error("Marketing opt-in could not be added to Brevo", undefined, { lead: lead.id });
      }
    });

    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    logger.error("Theme download request failed", error);
    return fail("unavailable", 503);
  }
}
