import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { getPrivate } from "@/lib/firebase/storage";
import { createLogger } from "@/lib/monitoring/logger";
import { THEME_IMAGE_FILE, themeImageStoragePath } from "@/lib/themes/images";
import { THEME_EMAIL_THUMBNAIL } from "@/lib/themes/emailThumbnail";

export const runtime = "nodejs";

const logger = createLogger({ module: "theme-email-thumbnail" });

/**
 * A theme screenshot as an email header: the top of the page as a JPEG. Outlook shows no WebP,
 * and homepage screenshots are far too tall for an inbox. The source name never changes, so
 * the CDN keeps each render forever.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const source = file.replace(/\.jpg$/, "");
  if (!file.endsWith(".jpg") || !THEME_IMAGE_FILE.test(source)) return new NextResponse(null, { status: 404 });

  try {
    const bytes = await getPrivate(themeImageStoragePath(source));
    if (!bytes) return new NextResponse(null, { status: 404 });

    const jpeg = await sharp(bytes)
      .resize({ width: THEME_EMAIL_THUMBNAIL.width, height: THEME_EMAIL_THUMBNAIL.height, fit: "cover", position: "top" })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();

    return new NextResponse(new Uint8Array(jpeg), {
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(jpeg.length),
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logger.error("Failed to render theme email thumbnail", error);
    return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
