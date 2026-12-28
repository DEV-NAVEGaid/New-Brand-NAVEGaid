import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { findPhotos, ImagesUnavailable, ORIENTATIONS, PER_PAGE, sized } from "@/lib/outreach/images";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "outreach-images" });

// A search refused by Pixabay's per-minute limit waits for the next minute (images.ts).
export const maxDuration = 90;

/**
 * Pixabay's image search for published preview sites, which ask here instead of pixabay.com/api/ (publish.ts points
 * them here). Same request, same answer, except that the photo links lead to ./photo. Public: the previews are on
 * GitHub Pages, and the admin panel shows them in a sandboxed frame whose origin is null.
 */
const Query = z.object({
  q: z.string().trim().toLowerCase().min(1).max(100), // Pixabay's own limit is 100 characters
  orientation: z.enum(ORIENTATIONS).catch("all"),
  per_page: z.coerce.number().int().min(3).max(PER_PAGE).catch(10),
});

const PUBLIC = { "Access-Control-Allow-Origin": "*" };
// Pixabay asks for searches to be kept 24 hours: browsers keep an answer a day, Vercel's CDN 30 days.
const KEPT = { ...PUBLIC, "Cache-Control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400" };
const NOT_KEPT = { ...PUBLIC, "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const query = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return NextResponse.json({ error: "Add a search term (q), at most 100 characters." }, { status: 400, headers: NOT_KEPT });
  const { q, orientation, per_page } = query.data;

  try {
    const photos = await findPhotos(q, orientation);
    const link = (path: string) => {
      const url = new URL("/api/outreach/images/photo", request.nextUrl.origin);
      url.searchParams.set("p", path);
      return url.toString();
    };
    const hits = photos.slice(0, per_page).map(({ path, ...photo }) => ({
      ...photo,
      previewURL: link(path),
      webformatURL: link(sized(path, 640)),
      largeImageURL: link(sized(path, 1280)),
    }));
    return NextResponse.json({ total: photos.length, totalHits: photos.length, hits }, { headers: KEPT });
  } catch (error) {
    if (error instanceof ImagesUnavailable) logger.warn("Image search failed", { reason: error.message });
    else logger.error("Image search failed", error);
    return NextResponse.json({ error: "Images are unavailable right now." }, { status: 503, headers: NOT_KEPT });
  }
}
