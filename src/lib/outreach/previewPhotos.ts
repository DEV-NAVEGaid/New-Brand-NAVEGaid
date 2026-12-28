import { createHash, timingSafeEqual } from "node:crypto";
import { config } from "./config";
import { MAX_PHOTO_BYTES, previewLink, previewsNeedingPhotos, savePhoto } from "./previews";

/**
 * The previews repo's Screenshots workflow (scripts/outreach/previews-repo/) asks which previews need a photo for the
 * email, opens each at its private link, and sends the JPEG back. Both calls carry PREVIEW_PHOTO_SECRET as a bearer
 * token (a repository secret there, an env var here).
 */
export function photoAuth(header: string | null): "ok" | "unset" | "denied" {
  const secret = config.previews.photoSecret;
  if (!secret) return "unset";
  const given = header?.match(/^Bearer (.+)$/)?.[1] ?? "";
  // Hashed first: timingSafeEqual needs equal lengths.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b) ? "ok" : "denied";
}

/** Previews waiting for a photo of their current version, with the link to photograph. */
export async function photoQueue() {
  const waiting = await previewsNeedingPhotos();
  return waiting.map(({ id, preview }) => ({ id, siteHash: preview.siteHash, url: `${previewLink(preview.token)}index.html` }));
}

const JPEG = [0xff, 0xd8, 0xff];

/** A photo from the workflow. Kept only while it shows the version stored now. */
export async function receivePhoto(id: string, siteHash: string | null, body: ArrayBuffer) {
  if (!siteHash || !/^[a-f0-9]{64}$/.test(siteHash)) return { status: 400, message: "siteHash missing" };
  const jpg = Buffer.from(body);
  if (!jpg.length || JPEG.some((b, i) => jpg[i] !== b)) return { status: 400, message: "Not a JPEG" };
  if (jpg.length > MAX_PHOTO_BYTES) return { status: 413, message: `Larger than ${MAX_PHOTO_BYTES} bytes` };
  const kept = await savePhoto(id, siteHash, jpg);
  return kept ? { status: 200, message: "Saved" } : { status: 409, message: "The site changed since; photograph it again" };
}
