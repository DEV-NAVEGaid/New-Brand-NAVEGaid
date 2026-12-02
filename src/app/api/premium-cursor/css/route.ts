import { NextRequest, NextResponse } from "next/server";
import { cursorCss } from "@/lib/schemas/premiumCursor";
import { getCursor } from "@/lib/themes/cursor";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "premium-cursor-css" });

/**
 * The stylesheet each theme demo store loads from its theme.liquid. It gives every section
 * marked `data-navegaid-premium` the cursor uploaded in the admin. Short cache, so a new
 * upload reaches the stores within minutes without anyone touching the themes.
 */
export async function GET(request: NextRequest) {
  try {
    const css = cursorCss(await getCursor(), new URL("/api/premium-cursor", request.nextUrl.origin).toString());
    return new NextResponse(css, {
      headers: {
        "Content-Type": "text/css; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=300",
        "Access-Control-Allow-Origin": "*",
        "Cross-Origin-Resource-Policy": "cross-origin",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logger.error("Failed to build the premium cursor CSS", error);
    // An empty stylesheet: the stores keep their normal cursor.
    return new NextResponse("", { status: 503, headers: { "Content-Type": "text/css", "Cache-Control": "no-store" } });
  }
}
