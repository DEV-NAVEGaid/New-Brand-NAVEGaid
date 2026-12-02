import { NextRequest, NextResponse } from "next/server";
import { getPrivate } from "@/lib/firebase/storage";
import { THEME_IMAGE_FILE, THEME_IMAGE_TYPES, themeImageStoragePath } from "@/lib/themes/images";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "theme-images" });

const CONTENT_TYPES = Object.fromEntries(
  Object.entries(THEME_IMAGE_TYPES).map(([type, extension]) => [extension, type]),
) as Record<string, string>;

/**
 * Public read of an uploaded theme screenshot. Names are unique per upload and never
 * rewritten, so the CDN can keep them forever and Firestore is read once per edge.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!THEME_IMAGE_FILE.test(file)) {
    return new NextResponse(null, { status: 404 });
  }

  try {
    const bytes = await getPrivate(themeImageStoragePath(file));
    if (!bytes) return new NextResponse(null, { status: 404 });

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": CONTENT_TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream",
        "Content-Length": String(bytes.length),
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logger.error("Failed to read theme image", error);
    // Not cached: a Firestore hiccup must not stick at the edge.
    return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
