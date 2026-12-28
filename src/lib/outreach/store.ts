import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { normalizeHeader, toLead, type Lead } from "./leads";
import { readSheet } from "./sheet";

/**
 * Leads come from the spreadsheet (read only). Each business's outreach state is a
 * Firestore doc in outreach_prospects, keyed by its prospect id (also its GitHub Pages
 * path). Every write is a compare-and-set on updatedAt inside a transaction, so two
 * clicks, two admins or a late site-engine callback can't both move the same prospect.
 */
export type ProspectStatus =
  | "new" // in the spreadsheet, no site yet
  | "generating" // the site engine is building the site
  | "ready" // site on GitHub Pages (publishedAt) -> seen live (liveAt) -> approve the email
  | "failed"
  | "sent"
  | "skipped"
  | "archived"; // deleted in the admin (a soft delete): hidden from the list, Restore brings it back

export interface EmailDraft {
  to: string;
  subject: string;
  body: string;
}

/**
 * What Claude cost, as the site engine estimated it (its replies' token usage at Anthropic's list prices, batch
 * half price) in USD. `partial`: a model had no price in the engine, so the real figure is higher.
 */
export interface Cost {
  usd: number;
  partial?: boolean;
}

/** A reviewer's change to a published site (Revise site). While one runs the prospect is "generating". */
export type Revision = { instruction: string; requestedAt: string; cost?: Cost | null } & (
  | { state: "running" }
  | { state: "done"; finishedAt: string; note: string }
  | { state: "failed"; finishedAt: string; error: string }
);

export interface Prospect {
  id: string;
  key: string; // which business this is (leadKey), so a moved or edited row stays the same prospect
  lead: Lead;
  fields: Record<string, string>; // the row's lead columns as of the last Sync, as the site engine gets them
  status: ProspectStatus;
  previewUrl: string | null; // public GitHub Pages link
  commitUrl: string | null; // GitHub commit that published the site
  siteHash: string | null; // sha256 of the published index.html, for the live check
  publishedAt: string | null; // when the site was pushed to GitHub
  liveAt: string | null; // when GitHub Pages was seen serving it
  email: EmailDraft | null;
  error: string | null;
  updatedAt: string;
  generatedAt: string | null;
  sentAt: string | null; // set before the email goes out, so a second click can't send it again
  saleshandyId?: string | null; // the Saleshandy prospect it was queued as (sent through Saleshandy, not SMTP)
  engineJob?: string | null; // the site engine's note on a batch build (JSON, opaque here), sent back on each poll
  buildStartedAt?: string | null; // when the current build started, for the build time
  revisions?: Revision[]; // oldest first, the last 20
  buildCost?: Cost | null; // the last build's (first site + fix pass), failed ones too: their replies are billed
  spent?: Cost | null; // everything Claude cost for this prospect: every build and revision, kept past the last 20
  archivedFrom?: ProspectStatus | null; // the status it was deleted from, for Restore
  archivedAt?: string | null; // when it was deleted (moved to the archive)
  linkExpiresAt?: string | null; // the private preview link's expiry, kept in step with outreach_previews for the list
  linkRevokedAt?: string | null; // when the link was taken down (switched off), likewise
}

type Stored = Omit<Prospect, "id" | "lead">;
export type Patch = Partial<Omit<Prospect, "id" | "key" | "lead" | "updatedAt">>;

// Builds queue in the site engine and each takes 10-30 minutes, so a batch can take hours.
const STALE_MS = 3 * 60 * 60 * 1000;
// A batch build (engineJob set) can take up to 24 hours on Claude's side.
const STALE_BATCH_MS = 25 * 60 * 60 * 1000;
const POLL_EVERY_MS = 60 * 1000;
const POLL_HOLD_MS = 300 * 1000; // the admin routes' maxDuration
// A write takes its updatedAt before its transaction commits, and server clocks differ a little, so a
// refresh reads back this far past the last load's start: those few docs again, nothing missed.
const SINCE_OVERLAP_MS = 5 * 60 * 1000;

// Prospect ids are slugs (leads.ts slugify); anything else can't be a Firestore doc of ours.
const ID_RE = /^[a-z0-9-]{1,200}$/;

export class ConflictError extends Error {}

const prospects = () => initFirebaseAdmin().collection("outreach_prospects");

/** The spreadsheet's rows: normalised header -> cell text. */
export async function readRows(): Promise<Record<string, string>[]> {
  const { headers, rows } = await readSheet();
  const keys = headers.map(normalizeHeader);
  return rows.map((values) => {
    const fields: Record<string, string> = {};
    keys.forEach((k, j) => k && (fields[k] = String(values[j] ?? "")));
    return fields;
  });
}

function toProspect(id: string, stored: Stored): Prospect {
  return { ...stored, id, lead: toLead(stored.fields ?? {}) };
}

/**
 * A site the engine never sent back shows up as failed; Rebuild sends it again. A revision that never came
 * back shows up as failed too, with the published site as it was, ready for review.
 */
function withStaleCheck(p: Prospect): Prospect {
  if (p.status !== "generating" || Date.now() - Date.parse(p.updatedAt) <= (p.engineJob ? STALE_BATCH_MS : STALE_MS)) return p;
  const last = p.revisions?.at(-1);
  if (last?.state === "running") {
    const error = "The revision didn't come back, so the site is unchanged. Try again.";
    const failed: Revision = { instruction: last.instruction, requestedAt: last.requestedAt, state: "failed", finishedAt: p.updatedAt, error };
    return { ...p, status: "ready", revisions: [...p.revisions!.slice(0, -1), failed] };
  }
  return { ...p, status: "failed", error: "The site engine didn't send the site back. Click Rebuild to try again." };
}

type Snap = { docs: { id: string; data: () => unknown }[] };

/** Docs of one or more queries, each once, most recently updated first. */
const read = (...snaps: Snap[]) =>
  [...new Map(snaps.flatMap((s) => s.docs).map((d) => [d.id, d])).values()]
    .map((d) => withStaleCheck(toProspect(d.id, d.data() as Stored)))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

/**
 * Every prospect, most recently updated first. One Firestore read each (Spark: 50k a day), so only for a
 * first load and Sync; refreshes use listChangedSince(), the queue prospectsWith().
 */
export async function listProspects(): Promise<Prospect[]> {
  return read(await prospects().get());
}

/** One status (an equality filter, so no composite index). */
export async function prospectsWith(status: ProspectStatus): Promise<Prospect[]> {
  return read(await prospects().where("status", "==", status).get());
}

/**
 * A refresh: the prospects written since `since` (a previous load's start), plus every build under way,
 * whose stale check can turn it failed without a write.
 */
export async function listChangedSince(since: Date): Promise<Prospect[]> {
  const from = new Date(since.getTime() - SINCE_OVERLAP_MS).toISOString();
  const [changed, building] = await Promise.all([
    prospects().where("updatedAt", ">", from).get(),
    prospects().where("status", "==", "generating").get(),
  ]);
  return read(changed, building);
}

export async function getProspect(id: string): Promise<Prospect | null> {
  const p = await findProspect(id);
  return p && withStaleCheck(p);
}

/** As stored, without the stale check: a late site for a timed-out build still lands. */
export async function findProspect(id: string): Promise<Prospect | null> {
  if (!ID_RE.test(id)) return null;
  const snap = await prospects().doc(id).get();
  return snap.exists ? toProspect(id, snap.data() as Stored) : null;
}

/** A new prospect, or null when the id was taken meanwhile (a Sync running at the same time). */
export async function createProspect(id: string, key: string, fields: Record<string, string>): Promise<Prospect | null> {
  const stored: Stored = {
    key,
    fields,
    status: "new",
    previewUrl: null,
    commitUrl: null,
    siteHash: null,
    publishedAt: null,
    liveAt: null,
    email: null,
    error: null,
    updatedAt: new Date().toISOString(),
    generatedAt: null,
    sentAt: null,
    engineJob: null,
    buildStartedAt: null,
  };
  try {
    await prospects().doc(id).create(stored);
  } catch (err) {
    if ((err as { code?: number }).code === 6) return null; // ALREADY_EXISTS
    throw err;
  }
  return toProspect(id, stored);
}

/**
 * Writes each patch only if nobody changed the prospect since `p` was read.
 * Returns the updated prospect, or null when it changed meanwhile.
 */
export async function updateProspects(changes: [Prospect, Patch][]): Promise<(Prospect | null)[]> {
  const db = initFirebaseAdmin();
  const updatedAt = new Date().toISOString();
  return Promise.all(
    changes.map(([p, patch]) =>
      db.runTransaction(async (tx) => {
        const ref = prospects().doc(p.id);
        const snap = await tx.get(ref);
        if (!snap.exists || snap.get("updatedAt") !== p.updatedAt) return null;
        tx.update(ref, { ...patch, updatedAt });
        return toProspect(p.id, { ...p, ...patch, updatedAt });
      }),
    ),
  );
}

const pollLock = () => initFirebaseAdmin().collection("outreach_meta").doc("engine_poll");

/**
 * One site-engine poll at a time, at most one a minute, across every admin, tab and server instance:
 * two polls at once could each start the same fix pass. True when this caller may poll now; it then
 * holds the lock until releasePoll(), or for 5 minutes (a function's longest run) if it never gets there.
 */
export async function claimPoll(): Promise<boolean> {
  const ref = pollLock();
  return initFirebaseAdmin().runTransaction(async (tx) => {
    const next = (await tx.get(ref)).get("next");
    if (typeof next === "string" && Date.now() < Date.parse(next)) return false;
    tx.set(ref, { next: new Date(Date.now() + POLL_HOLD_MS).toISOString() });
    return true;
  });
}

export async function releasePoll() {
  await pollLock().set({ next: new Date(Date.now() + POLL_EVERY_MS).toISOString() });
}

export async function updateProspect(p: Prospect, patch: Patch): Promise<Prospect> {
  const [updated] = await updateProspects([[p, patch]]);
  if (!updated) {
    throw new ConflictError(`${p.lead.name} changed meanwhile (another click, person or the site engine). Reload and try again.`);
  }
  return updated;
}

/**
 * A built site's content (the site engine's content JSON), kept apart from the prospect so the panel's list
 * doesn't carry it: the theme editor's Layout picker sends it to the engine's POST /render to move the site to
 * another template without a rewrite. Sites built before this have none.
 * The content stays as built, in the template it was written for (`source`): every switch maps it from there, so
 * going A -> B -> A gives back exactly the site as built, and nothing is lost on the way.
 */
export interface SiteContent {
  source: string; // the template the content was written for
  template: string; // the template the published site is in now
  siteType: string | null;
  content: Record<string, unknown>;
  savedAt: string;
}

const siteContents = () => initFirebaseAdmin().collection("outreach_site_content");

export async function getSiteContent(id: string): Promise<SiteContent | null> {
  if (!ID_RE.test(id)) return null;
  const doc = await siteContents().doc(id).get();
  if (!doc.exists) return null;
  const { source, template, siteType, content, savedAt } = (doc.data() ?? {}) as Record<string, unknown>;
  if (typeof source !== "string" || typeof template !== "string" || typeof content !== "string") return null;
  try {
    const parsed = JSON.parse(content) as unknown;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    return {
      source,
      template,
      siteType: typeof siteType === "string" ? siteType : null,
      content: parsed as Record<string, unknown>,
      savedAt: typeof savedAt === "string" ? savedAt : "",
    };
  } catch {
    return null;
  }
}

/** A new build's content. Stored as a JSON string: its nesting and lists don't have to suit Firestore's map rules. */
export async function saveSiteContent(id: string, value: { template: string; siteType: string | null; content: Record<string, unknown> }) {
  if (!ID_RE.test(id)) throw new Error(`Invalid prospect id "${id}"`);
  await siteContents().doc(id).set({
    source: value.template,
    template: value.template,
    siteType: value.siteType,
    content: JSON.stringify(value.content),
    savedAt: new Date().toISOString(),
  });
}

/** The published site moved to another template; the content stays as built. */
export async function setSiteTemplate(id: string, template: string) {
  if (!ID_RE.test(id)) throw new Error(`Invalid prospect id "${id}"`);
  await siteContents().doc(id).update({ template, savedAt: new Date().toISOString() });
}
