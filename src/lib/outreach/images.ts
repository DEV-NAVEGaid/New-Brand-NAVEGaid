import { unstable_cache } from "next/cache";
import { config } from "./config";

/**
 * Photos for published previews: GET /api/outreach/images answers Pixabay's search request in Pixabay's format,
 * GET /api/outreach/images/photo serves one photo. Pixabay's API terms (pixabay.com/api/docs) ask for searches to be
 * cached for 24 hours and allow its image links only for showing search results for a while ("permanent hotlinking
 * ... is not allowed", webformatURL lasts 24 hours): a site that keeps photos downloads them to its own server.
 * Done from each preview's browser it also failed in practice: pixabay.com/get/ links answer 429 after a burst, and
 * the API allows 100 calls a minute per key, shared by all previews, with the key readable in every page.
 * Here the key stays on the server, searches are kept, and each photo is fetched once from Pixabay's CDN and served
 * from this site, where Vercel's CDN keeps it (route.ts files).
 *
 * So that a slot always gets a photo: searches are kept in Vercel's data cache, which survives deploys and keeps
 * answering with the last result while Pixabay is down or refusing (unstable_cache); a search with no photos tries
 * its last word in any orientation, then a neutral scene. Measured 25 Nov 2026: all 129 searches of the first two
 * previews found at least 5 photos, so the wider searches are rare.
 */

export const ORIENTATIONS = ["all", "horizontal", "vertical"] as const;
export type Orientation = (typeof ORIENTATIONS)[number];

/** A hit of Pixabay's answer, `path` in place of the image links: its file on Pixabay's CDN in the 150 px size. */
export interface Photo {
  id: number;
  pageURL: string;
  tags: string;
  user: string;
  path: string;
  webformatWidth: number;
  webformatHeight: number;
  imageWidth: number;
  imageHeight: number;
}

export class ImagesUnavailable extends Error {}
/** Pixabay found nothing. Thrown rather than returned, so made-up searches don't fill the data cache. */
class NoPhotos extends Error {}

const API = "https://pixabay.com/api/";
const CDN = "https://cdn.pixabay.com/photo/";
export const PER_PAGE = 20; // asked of Pixabay every time, so one kept search serves every per_page the route allows
const KEEP = 500; // searches kept per server instance, in front of the data cache
const KEEP_S = 30 * 24 * 60 * 60; // after this a kept search is asked again in the background, the old answer meanwhile
const LAST_RESORT = "minimal interior"; // a neutral scene for a search nothing else answers
const MAX_WAIT_S = 60; // Pixabay's limit is per minute: a refused search waits for the next minute once
const MAX_PHOTO_BYTES = 5_000_000; // a 1280 px photo is well under 1 MB

/** A photo's file under cdn.pixabay.com/photo/, e.g. 2024/03/08/12/34/rose-8620609_640.jpg. */
export const PHOTO_PATH = /^\d{4}\/\d{2}\/\d{2}\/\d{2}\/\d{2}\/[\w-]+_(?:150|640|1280)\.(?:jpe?g|png)$/i;
// The sizes Pixabay keeps of each photo: 150 (previewURL), 640 (webformatURL), 1280 (largeImageURL).
export const sized = (path: string, size: 150 | 640 | 1280) => path.replace(/_\d+(\.\w+)$/, `_${size}$1`);

const searches = new Map<string, Promise<Photo[]>>();

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Pixabay's hits that have a file on its CDN (the previewURL); the others are left out. */
function toPhotos(data: unknown): Photo[] {
  const hits = typeof data === "object" && data !== null && "hits" in data ? data.hits : null;
  if (!Array.isArray(hits)) throw new ImagesUnavailable("Pixabay's answer had no hits");
  return hits.flatMap((item: unknown): Photo[] => {
    const h = (typeof item === "object" && item !== null ? item : {}) as Record<string, unknown>;
    const preview = str(h.previewURL);
    const path = preview.startsWith(CDN) ? preview.slice(CDN.length) : "";
    if (!PHOTO_PATH.test(path)) return [];
    return [
      {
        id: num(h.id),
        pageURL: str(h.pageURL),
        tags: str(h.tags),
        user: str(h.user),
        path,
        webformatWidth: num(h.webformatWidth),
        webformatHeight: num(h.webformatHeight),
        imageWidth: num(h.imageWidth),
        imageHeight: num(h.imageHeight),
      },
    ];
  });
}

async function search(q: string, orientation: Orientation): Promise<Photo[]> {
  const key = config.images.pixabayKey;
  if (!key) throw new ImagesUnavailable("PIXABAY_API_KEY is not set");
  const params = new URLSearchParams({ key, q, orientation, image_type: "photo", safesearch: "true", per_page: String(PER_PAGE) });
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}?${params}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (res.ok) {
      const photos = toPhotos(await res.json());
      if (photos.length === 0) throw new NoPhotos(); // thrown, so unstable_cache doesn't keep it
      return photos;
    }
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    if (res.status === 429 && attempt === 1 && reset >= 0 && reset <= MAX_WAIT_S) {
      await new Promise((resolve) => setTimeout(resolve, (reset + 1) * 1000));
      continue;
    }
    throw new ImagesUnavailable(`Pixabay answered HTTP ${res.status}`);
  }
}

// Arguments are part of the key; the version string changes the key when the answer's shape changes.
const keptSearch = unstable_cache(search, ["outreach-pixabay-search", "v1"], { revalidate: KEEP_S });

/**
 * The searches to try, in order: as asked, its last word (the thing itself) in any orientation, a neutral scene.
 * Two at most beyond the one asked: the route is public, so a made-up search must not cost many of the key's
 * 100 calls a minute (the neutral scene is kept after its first time, so in practice it is one).
 */
export function widerSearches(q: string, orientation: Orientation): [string, Orientation][] {
  const last = q.split(/\s+/).at(-1) ?? q;
  const tries: [string, Orientation][] = [[q, orientation], [last, "all"], [LAST_RESORT, "all"]];
  return tries.filter(([term, o], i) => tries.findIndex(([t, x]) => t === term && x === o) === i);
}

async function searchWider(q: string, orientation: Orientation): Promise<Photo[]> {
  for (const [term, o] of widerSearches(q, orientation)) {
    try {
      return await keptSearch(term, o);
    } catch (err) {
      if (!(err instanceof NoPhotos)) throw err;
    }
  }
  return [];
}

/** Up to 20 photos for a search (never none while Pixabay answers); a failed search is asked again next time. */
export function findPhotos(q: string, orientation: Orientation): Promise<Photo[]> {
  const id = `${orientation}|${q}`;
  const known = searches.get(id);
  if (known) return known;
  const found = searchWider(q, orientation);
  found.catch(() => searches.delete(id));
  if (searches.size >= KEEP) {
    const oldest = searches.keys().next().value;
    if (oldest !== undefined) searches.delete(oldest);
  }
  searches.set(id, found);
  return found;
}

/** One photo from Pixabay's CDN (`path` matches PHOTO_PATH); null when Pixabay has no such file. */
export async function fetchPhoto(path: string): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  const res = await fetch(CDN + path, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (res.status === 404 || res.status === 410) return null;
  if (!res.ok) throw new ImagesUnavailable(`Pixabay's CDN answered HTTP ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "image/jpeg" && type !== "image/png") throw new ImagesUnavailable(`Pixabay's CDN sent ${type || "no type"}`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES) throw new ImagesUnavailable("The photo is too large");
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > MAX_PHOTO_BYTES) throw new ImagesUnavailable("The photo is too large");
  return { bytes, type };
}
