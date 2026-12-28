import { NextRequest, NextResponse } from "next/server";
import { createLogger } from "@/lib/monitoring/logger";
import { themeDownloadSecret, verifyThemeDownloadToken } from "@/lib/themes/downloadToken";
import { getPublishedThemes } from "@/lib/themes/store";
import { themeZipResponse } from "@/lib/themes/zipResponse";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "theme-download-link" });
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

/**
 * The link from the download email. A link that ran out, or whose ZIP was replaced since,
 * goes back to the theme page's download form, so the visitor can ask for a fresh one.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const secret = themeDownloadSecret();
  if (!secret) {
    logger.error("THEME_DOWNLOAD_SECRET is not set");
    return new NextResponse("Downloads are temporarily unavailable.", { status: 503, headers });
  }

  const { token } = await params;
  const result = verifyThemeDownloadToken(decodeURIComponent(token), secret);
  if (!result.ok && result.reason === "invalid") return new NextResponse(null, { status: 404, headers });

  const { claims } = result;
  const theme = (await getPublishedThemes()).find((entry) => entry.id === claims.theme);
  // Unpublished or ZIP removed: nothing to send any more.
  if (!theme?.download) return new NextResponse(null, { status: 404, headers });

  if (!result.ok || theme.download.id !== claims.download) {
    const back = new URL(`/${claims.locale}/our-shopify-themes/${theme.slug}`, request.nextUrl.origin);
    back.searchParams.set("download", "expired");
    back.hash = "free-download";
    return NextResponse.redirect(back, { status: 303, headers });
  }

  return themeZipResponse({ ...theme, download: theme.download });
}
