import { getPhoto, linkClosed, previewByToken } from "@/lib/outreach/previews";
import { forVisitors } from "@/lib/outreach/previewPage";
import { MAX_BODY_BYTES, parseFeatureRequest, saveFeatureRequest } from "@/lib/outreach/featureRequests";

export const dynamic = "force-dynamic";

/**
 * A prospect's preview site (Outreach > Site builder), linked from the email: https://www.navegaid.com/p/<token>/ and
 * its styles.css, script.js and preview.jpg (the photo the email shows). Nothing else is served under a token.
 * Next drops the link's trailing slash (308 to /p/<token>), where the page's relative styles.css would point at
 * /p/styles.css; so that address sends on to /p/<token>/index.html, which serves the page.
 *
 * - Private: the token is the only way in (128 random bits); an unknown one is a plain 404, so tokens can't be probed
 *   for which exist.
 * - Out of search and AI crawlers: X-Robots-Tag on every file, the photo included (a meta tag covers only the HTML),
 *   and robots.txt disallows /p/ for AI crawlers (public/robots.txt).
 * - Expires LINK_DAYS after the email goes out, or when taken down in the admin: 410 for the page and every file.
 * - The page runs sandboxed, as an opaque origin (like the AI readiness report): its scripts can't read this site's
 *   cookies or call the admin's APIs. Its CSS and JS are inlined into it (previewPage.ts), so it needs no request of
 *   its own for them. The admin frames it for review (frame-ancestors 'self' and admin.navegaid.com).
 */
const FILES = {
  "index.html": "text/html; charset=utf-8",
  "styles.css": "text/css; charset=utf-8",
  "script.js": "text/javascript; charset=utf-8",
  "preview.jpg": "image/jpeg",
} as const;
type File = keyof typeof FILES;

const SANDBOX = "sandbox allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox";
const HEADERS = {
  "X-Robots-Tag": "noindex, nofollow, noarchive, noimageindex",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

const CLOSED = {
  expired: "This preview has expired. Reply to our email if you'd like to see it again.",
  revoked: "This preview is no longer available.",
};

export async function GET(request: Request, { params }: { params: Promise<{ token: string; file?: string[] }> }) {
  const { token, file: parts } = await params;
  const file = (parts ?? []).join("/");
  if (!file) {
    const page = new URL(`/p/${encodeURIComponent(token)}/index.html`, request.url);
    page.search = new URL(request.url).search;
    return new Response(null, { status: 307, headers: { ...HEADERS, Location: page.pathname + page.search, "Cache-Control": "no-store" } });
  }
  if (!Object.hasOwn(FILES, file)) return text("Not found.", 404);
  try {
    const found = await previewByToken(token);
    if (!found) return text("Not found.", 404);
    const { id, preview } = found;
    const closed = linkClosed(preview);
    if (closed) return text(CLOSED[closed], 410);

    // Short private caching only: a take-down or a new version shows within a minute.
    const headers = { ...HEADERS, "Content-Type": FILES[file as File], "Cache-Control": "private, max-age=60" };
    if (file === "preview.jpg") {
      const photo = await getPhoto(id);
      if (!photo) return text("Not found.", 404);
      return new Response(new Uint8Array(photo.jpg), { headers });
    }
    if (file === "index.html") {
      const { "index.html": html, "styles.css": css, "script.js": js } = preview.files;
      return new Response(forVisitors(html, preview.business, { css, js }), {
        headers: { ...headers, "Content-Security-Policy": `${SANDBOX}; frame-ancestors 'self' https://admin.navegaid.com` },
      });
    }
    return new Response(preview.files[file as "styles.css" | "script.js"], { headers });
  } catch (error) {
    console.error("Preview error:", error);
    return text("Something went wrong. Please try again.", 500);
  }
}

// The page is an opaque origin (sandboxed), so its fetch is cross-origin: it sends text/plain (no preflight) and
// reads the answer under this header. The token in the path is what lets it in, not the origin.
const CORS = { "Access-Control-Allow-Origin": "*" };
const json = (body: object, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...HEADERS, ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

/** The floating "Request a feature" form on a preview (previewPage.ts): POST /p/<token>/feature-request. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string; file?: string[] }> }) {
  const { token, file: parts } = await params;
  if ((parts ?? []).join("/") !== "feature-request") return json({ error: "Not found." }, 404);
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json({ error: "That is too long." }, 413);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Invalid request." }, 400);
    }
    const parsed = parseFeatureRequest(body);
    if (!parsed.ok) return json({ error: parsed.error }, 400);
    const found = await previewByToken(token);
    if (!found) return json({ error: "Not found." }, 404);
    if (linkClosed(found.preview)) return json({ error: "This preview is closed." }, 410);
    const saved = await saveFeatureRequest(found.id, found.preview.business, token, parsed.data);
    if (!saved) return json({ error: "We already have plenty of requests from this preview. Thank you!" }, 429);
    return json({ ok: true }, 201);
  } catch (error) {
    console.error("Feature request error:", error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}
