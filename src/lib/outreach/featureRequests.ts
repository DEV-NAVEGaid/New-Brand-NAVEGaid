import { randomBytes } from "node:crypto";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { CATEGORIES, MAX_PER_PREVIEW, type Category, type FeatureRequestDoc, type FeatureRequestInput, type FeatureRequestRow } from "./featureRequestFields";

export * from "./featureRequestFields";

/**
 * Feature requests a prospect sends from the floating button on their preview (`/p/<token>/`, previewPage.ts), kept
 * in `outreach_feature_requests/<random id>` and listed in the admin under Site builder.
 *
 * The preview runs sandboxed as an opaque origin, so the form posts JSON as text/plain (a simple request, no
 * preflight) to `/p/<token>/feature-request`. The token says which prospect it's from; a closed link takes none.
 */
const requests = () => initFirebaseAdmin().collection("outreach_feature_requests");

/** Stores one; false when the preview already has MAX_PER_PREVIEW. */
export async function saveFeatureRequest(
  prospectId: string,
  business: string,
  token: string,
  data: FeatureRequestInput,
): Promise<boolean> {
  const sent = await requests().where("prospectId", "==", prospectId).get();
  if (sent.docs.length >= MAX_PER_PREVIEW) return false;
  const doc: FeatureRequestDoc = { ...data, prospectId, business, token, createdAt: new Date().toISOString() };
  await requests().doc(randomBytes(12).toString("base64url")).set(doc);
  return true;
}

/** The newest 500, for the admin. */
export async function listFeatureRequests(): Promise<FeatureRequestRow[]> {
  // ponytail: newest 500; page it if requests ever outgrow that.
  const snap = await requests().orderBy("createdAt", "desc").limit(500).get();
  return snap.docs.map((doc) => {
    const d = doc.data() as Partial<FeatureRequestDoc>;
    return {
      id: doc.id,
      prospectId: String(d.prospectId ?? ""),
      business: String(d.business ?? ""),
      name: String(d.name ?? ""),
      email: String(d.email ?? ""),
      category: CATEGORIES.includes(d.category as Category) ? (d.category as Category) : "other",
      customCategory: String(d.customCategory ?? ""),
      message: String(d.message ?? ""),
      createdAt: String(d.createdAt ?? ""),
    };
  });
}

export const REQUEST_ID_RE = /^[A-Za-z0-9_-]{16}$/;

export async function deleteFeatureRequest(id: string): Promise<boolean> {
  if (!REQUEST_ID_RE.test(id)) return false;
  const ref = requests().doc(id);
  if (!(await ref.get()).exists) return false;
  await ref.delete();
  return true;
}
