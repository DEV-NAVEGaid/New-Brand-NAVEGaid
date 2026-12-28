import { randomBytes } from "node:crypto";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import type { SiteFiles } from "./publish";

/**
 * Preview sites, kept here and served at https://www.navegaid.com/p/<token>/ (src/app/p/[token]) instead of a public
 * GitHub Pages repo, since 8 Dec 2026 (docs/private-previews-plan.md):
 *
 * - `outreach_previews/<prospect id>`: the three files as the engine wrote them (the image service's address in place
 *   of Pixabay's, publish.ts forPages), the link's token, and whether the link works (expiry, taken down).
 * - `outreach_preview_photos/<prospect id>`: the photo of the home page the email shows, taken by the previews repo's
 *   Screenshots workflow from the token link (api/outreach/preview-photos).
 *
 * A prospect keeps its token across revisions, theme changes and template switches, so a link already emailed keeps
 * working. The token is the only way in: 128 random bits, never derived from the business.
 */
export interface PreviewDoc {
  token: string;
  business: string; // the lead's name, for the "not affiliated with" banner (previewPage.ts)
  files: SiteFiles;
  siteHash: string; // sha256 of index.html as stored, which the photo must match
  publishedAt: string;
  needsPhoto: boolean; // a photo of this version is still to be taken
  photoAskedAt: string | null; // when the Screenshots workflow was last started for it
  expiresAt: string | null; // null while it waits for review; 7 days after the email goes out
  revokedAt: string | null; // taken down in the admin
}

export interface PreviewPhoto {
  siteHash: string;
  jpg: Buffer;
  shotAt: string;
}

export const LINK_DAYS = 7;
export const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/;
const ID_RE = /^[a-z0-9-]{1,200}$/;
// Firestore keeps up to 1 MiB a document; the largest preview photo so far is ~320 KB.
export const MAX_PHOTO_BYTES = 900_000;

const previews = () => initFirebaseAdmin().collection("outreach_previews");
const photos = () => initFirebaseAdmin().collection("outreach_preview_photos");

export const newToken = () => randomBytes(16).toString("base64url");

export function previewBase() {
  return (process.env.PREVIEW_BASE_URL?.trim() || "https://www.navegaid.com").replace(/\/$/, "");
}

export const previewLink = (token: string) => `${previewBase()}/p/${token}/`;

function mustId(id: string) {
  if (!ID_RE.test(id)) throw new Error(`Invalid prospect id "${id}"`);
}

/** A prospect's preview, by prospect id. */
export async function getPreview(id: string): Promise<PreviewDoc | null> {
  if (!ID_RE.test(id)) return null;
  const snap = await previews().doc(id).get();
  return snap.exists ? (snap.data() as PreviewDoc) : null;
}

/** A preview by its link's token, with its prospect id. */
export async function previewByToken(token: string): Promise<{ id: string; preview: PreviewDoc } | null> {
  if (!TOKEN_RE.test(token)) return null;
  const snap = await previews().where("token", "==", token).get();
  const doc = snap.docs[0];
  return doc ? { id: doc.id, preview: doc.data() as PreviewDoc } : null;
}

/** Why a link doesn't work now, or null when it does. */
export function linkClosed(p: Pick<PreviewDoc, "expiresAt" | "revokedAt">, now = Date.now()): "revoked" | "expired" | null {
  if (p.revokedAt) return "revoked";
  if (p.expiresAt && Date.parse(p.expiresAt) <= now) return "expired";
  return null;
}

/**
 * Stores a version of the site. The token, expiry and take-down stay as they were (a new preview gets a token and no
 * expiry). Returns the link.
 */
export async function savePreview(id: string, value: { business: string; files: SiteFiles; siteHash: string }) {
  mustId(id);
  const db = initFirebaseAdmin();
  const ref = previews().doc(id);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const old = snap.exists ? (snap.data() as PreviewDoc) : null;
    const doc: PreviewDoc = {
      token: old?.token ?? newToken(),
      business: value.business,
      files: value.files,
      siteHash: value.siteHash,
      publishedAt: new Date().toISOString(),
      needsPhoto: true,
      photoAskedAt: null,
      expiresAt: old?.expiresAt ?? null,
      revokedAt: old?.revokedAt ?? null,
    };
    tx.set(ref, doc);
    return { token: doc.token, previewUrl: previewLink(doc.token) };
  });
}

/** Changes a preview's link state (expiry, take-down, photo bookkeeping). */
export async function patchPreview(id: string, patch: Partial<Pick<PreviewDoc, "expiresAt" | "revokedAt" | "photoAskedAt">>) {
  mustId(id);
  const ref = previews().doc(id);
  if (!(await ref.get()).exists) throw new Error("This site has no preview link yet");
  await ref.update(patch);
}

/** Previews whose current version has no photo yet, for the Screenshots workflow. */
export async function previewsNeedingPhotos(): Promise<{ id: string; preview: PreviewDoc }[]> {
  const snap = await previews().where("needsPhoto", "==", true).get();
  return snap.docs.map((d) => ({ id: d.id, preview: d.data() as PreviewDoc }));
}

/** Keeps the photo if it shows the version stored now; false when the site changed since it was taken. */
export async function savePhoto(id: string, siteHash: string, jpg: Buffer): Promise<boolean> {
  mustId(id);
  if (jpg.length > MAX_PHOTO_BYTES) throw new Error(`The photo is larger than ${MAX_PHOTO_BYTES} bytes`);
  const db = initFirebaseAdmin();
  const ref = previews().doc(id);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get("siteHash") !== siteHash) return false;
    tx.set(photos().doc(id), { siteHash, jpg, shotAt: new Date().toISOString() } satisfies PreviewPhoto);
    tx.update(ref, { needsPhoto: false });
    return true;
  });
}

export async function getPhoto(id: string): Promise<PreviewPhoto | null> {
  if (!ID_RE.test(id)) return null;
  const snap = await photos().doc(id).get();
  if (!snap.exists) return null;
  const data = snap.data() as { siteHash: string; jpg: Uint8Array; shotAt: string };
  return { siteHash: data.siteHash, jpg: Buffer.from(data.jpg), shotAt: data.shotAt };
}
