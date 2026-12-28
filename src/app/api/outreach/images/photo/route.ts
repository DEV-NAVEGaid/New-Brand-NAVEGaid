import { NextRequest, NextResponse } from "next/server";
import { fetchPhoto, ImagesUnavailable, PHOTO_PATH, sized } from "@/lib/outreach/images";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "outreach-images" });

/**
 * One Pixabay photo for the published previews (links from ../route.ts): downloaded from Pixabay's CDN and served
 * from this site, as Pixabay's terms ask. A photo never changes, so Vercel's CDN and browsers keep it a year and
 * the function runs about once per photo, region and deployment.
 */
const HEADERS = { "Cross-Origin-Resource-Policy": "cross-origin", "X-Content-Type-Options": "nosniff" };

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get("p") ?? "";
  if (!PHOTO_PATH.test(path)) return new NextResponse(null, { status: 400, headers: { ...HEADERS, "Cache-Control": "no-store" } });

  try {
    // A size Pixabay doesn't have falls back to the 640 px one, which every photo has.
    const photo = (await fetchPhoto(path)) ?? (sized(path, 640) !== path ? await fetchPhoto(sized(path, 640)) : null);
    if (!photo) return new NextResponse(null, { status: 404, headers: { ...HEADERS, "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
    return new NextResponse(photo.bytes, {
      headers: {
        ...HEADERS,
        "Content-Type": photo.type,
        "Content-Length": String(photo.bytes.byteLength),
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      },
    });
  } catch (error) {
    if (error instanceof ImagesUnavailable) logger.warn("Photo download failed", { path, reason: error.message });
    else logger.error("Photo download failed", error, { path });
    return new NextResponse(null, { status: 502, headers: { ...HEADERS, "Cache-Control": "no-store" } });
  }
}
