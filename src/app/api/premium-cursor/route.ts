import { NextResponse } from "next/server";
import { getCursorImage } from "@/lib/themes/cursor";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "premium-cursor" });

/**
 * Public read of the premium cursor image, used by the theme demo stores (see ./css).
 * The CSS links it with ?v={version}, so a new upload gets a new URL and the long cache is safe.
 */
export async function GET() {
  try {
    const bytes = await getCursorImage();
    if (!bytes) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "public, max-age=60" } });

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(bytes.length),
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
        "Access-Control-Allow-Origin": "*",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logger.error("Failed to read the premium cursor", error);
    return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
