import { createHash } from "node:crypto";
import { config } from "./config";
import { getPhoto, getPreview, patchPreview, savePreview } from "./previews";

const API = "https://api.github.com";
const TIMEOUT_MS = 20_000;

export const SITE_FILES = ["index.html", "styles.css", "script.js"] as const;
export type SiteFiles = Record<(typeof SITE_FILES)[number], string>;

// The site engine writes image lookups for Pixabay's API with a placeholder key. Published sites ask this site's
// image service instead (src/lib/outreach/images.ts), which holds the key, so no key ends up in a page.
const PIXABAY_API = /https?:\/\/(?:www\.)?pixabay\.com\/api\/?/g;
const KEY_PLACEHOLDER = "__PIXABAY_API_KEY__";
const SERVICE_KEY = "navegaid-images"; // what published sites send as their key; the image service ignores it

/** A file as published: image lookups go to the image service, any Pixabay key in it is replaced. */
export function forPages(text: string) {
  const { serviceUrl, pixabayKey } = config.images;
  const out = text.replace(PIXABAY_API, serviceUrl).replaceAll(KEY_PLACEHOLDER, SERVICE_KEY);
  return pixabayKey ? out.replaceAll(pixabayKey, SERVICE_KEY) : out;
}

/** A published file as the site engine wrote it (forPages undone), for a revision. */
export function fromPages(text: string) {
  return text.replaceAll(config.images.serviceUrl, "https://pixabay.com/api/").replaceAll(SERVICE_KEY, KEY_PLACEHOLDER);
}

function previewsRepo() {
  const { token, owner, repo, branch } = config.github;
  if (!token || !owner || !repo) {
    throw new Error("GitHub publishing isn't set up: add GITHUB_TOKEN, GITHUB_OWNER and GITHUB_PREVIEWS_REPO");
  }
  return { token, owner, repo, branch };
}

async function github(method: string, route: string, body?: unknown, accept = "application/vnd.github+json") {
  const { token, owner, repo } = previewsRepo();
  const res = await fetch(`${API}/repos/${owner}/${repo}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: accept,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "navegaid-outreach",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw Object.assign(new Error(`GitHub ${method} ${route} failed (HTTP ${res.status}): ${detail}`), { status: res.status });
  }
  return res;
}

const githubJson = async <T>(method: string, route: string, body?: unknown) => (await (await github(method, route, body)).json()) as T;

/**
 * Publishes a version of a prospect's site: stored in Firestore (previews.ts) and served at its private link,
 * https://www.navegaid.com/p/<token>/, which stays the same across versions. The files are kept as the engine wrote
 * them; what visitors see is made from them at each request (previewPage.ts). The Screenshots workflow is asked for
 * the photo the email shows.
 */
export async function publishSite(slug: string, engineFiles: SiteFiles, business: string) {
  const files = Object.fromEntries(SITE_FILES.map((name) => [name, forPages(engineFiles[name])])) as SiteFiles;
  const siteHash = sha256(files["index.html"]);
  const { previewUrl } = await savePreview(slug, { business, files, siteHash });
  await askForPhotos();
  return { previewUrl, commitUrl: null, siteHash };
}

/** A published site's files as the site engine wrote them. Sites from before 8 Dec 2026 are read from the old repo. */
export async function readSite(slug: string): Promise<SiteFiles> {
  const preview = await getPreview(slug);
  if (!preview) return readGithubSite(slug);
  return Object.fromEntries(SITE_FILES.map((name) => [name, fromPages(preview.files[name])])) as SiteFiles;
}

// A photo that hasn't come within this long is asked for again (a lost dispatch, a failed run).
const PHOTO_RETRY_MS = 10 * 60 * 1000;

/**
 * True once the photo of exactly this version is there: the page itself is served as soon as it is stored. While it
 * waits, the Screenshots workflow is started again every 10 minutes, in case a run was lost.
 */
export async function isLive(slug: string, siteHash: string): Promise<boolean> {
  const photo = await getPhoto(slug);
  if (photo?.siteHash === siteHash) return true;
  const preview = await getPreview(slug);
  if (preview?.needsPhoto && preview.siteHash === siteHash) {
    const asked = preview.photoAskedAt ? Date.parse(preview.photoAskedAt) : 0;
    if (Date.now() - asked > PHOTO_RETRY_MS && Date.now() - Date.parse(preview.publishedAt) > PHOTO_RETRY_MS) {
      await askForPhotos();
      await patchPreview(slug, { photoAskedAt: new Date().toISOString() }).catch(() => undefined);
    }
  }
  return false;
}

/**
 * Starts the Screenshots workflow in the previews repo (repository_dispatch, which the token's Contents write allows).
 * It reads the list of previews waiting for a photo from api/outreach/preview-photos, so one run takes them all and a
 * lost start only delays them. Best effort: never fails a publish.
 */
export async function askForPhotos() {
  const { token, owner, repo } = config.github;
  if (!token || !owner || !repo) {
    console.warn("[previews] GitHub isn't set up, so no photo was asked for (GITHUB_TOKEN, GITHUB_OWNER, GITHUB_PREVIEWS_REPO)");
    return;
  }
  try {
    await github("POST", "/dispatches", { event_type: "preview-photos" });
  } catch (err) {
    console.error("[previews] the Screenshots workflow wasn't started:", err instanceof Error ? err.message : err);
  }
}

/** A site as it was published to the old GitHub Pages repo (before 8 Dec 2026), for sites not moved yet. */
export async function readGithubSite(slug: string): Promise<SiteFiles> {
  const { branch } = previewsRepo();
  const texts = await Promise.all(
    SITE_FILES.map(async (name) => {
      const res = await github("GET", `/contents/${slug}/${name}?ref=${encodeURIComponent(branch)}`, undefined, "application/vnd.github.raw+json");
      return fromPages(await res.text());
    }),
  );
  return Object.fromEntries(SITE_FILES.map((name, i) => [name, texts[i]])) as SiteFiles;
}

/**
 * Empties the old GitHub Pages repo of sites, in one commit: every file but the Screenshots workflow (.github/) and
 * the README. The repo's history keeps them, so the repo must also be made private (docs/outreach.md).
 */
export async function deleteGithubSites(message: string, slugs?: string[]) {
  const { branch } = previewsRepo();
  const ref = await githubJson<{ object: { sha: string } }>("GET", `/git/ref/heads/${branch}`);
  const head = await githubJson<{ tree: { sha: string } }>("GET", `/git/commits/${ref.object.sha}`);
  const all = await githubJson<{ tree: { path: string; type: string }[]; truncated: boolean }>("GET", `/git/trees/${head.tree.sha}?recursive=1`);
  if (all.truncated) throw new Error("The previews repo's file list came back truncated; delete in smaller groups");
  const paths = all.tree.filter((e) => e.type === "blob" && !e.path.startsWith(".github/") && e.path !== "README.md").map((e) => e.path)
    .filter((path) => !slugs || slugs.some((slug) => path.startsWith(`${slug}/`)));
  if (!paths.length) return { deleted: 0, commitUrl: null };
  const tree = await githubJson<{ sha: string }>("POST", "/git/trees", {
    base_tree: head.tree.sha,
    tree: paths.map((path) => ({ path, mode: "100644", type: "blob", sha: null })),
  });
  const commit = await githubJson<{ sha: string; html_url: string }>("POST", "/git/commits", { message, tree: tree.sha, parents: [ref.object.sha] });
  await github("PATCH", `/git/refs/heads/${branch}`, { sha: commit.sha });
  return { deleted: paths.length, commitUrl: commit.html_url };
}

function sha256(text: string) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
