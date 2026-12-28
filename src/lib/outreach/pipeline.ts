import { z } from "zod";
import { LANGUAGE_NAMES, outreachLanguage } from "@/lib/email-templates/outreachCopy";
import { config } from "./config";
import { leadKey, needsWebsite, slugify, toLead } from "./leads";
import { draftEmail, parseDraft, personalLine, sendSmtp, toDraft } from "./outreach";
import { errorMessage, queueEmail, saleshandyProblem, saleshandyReady, SaleshandyUnsure } from "./saleshandy";
import { deleteGithubSites, forPages, isLive, publishSite, readSite, SITE_FILES, type SiteFiles } from "./publish";
import { getPreview, LINK_DAYS, linkClosed, patchPreview } from "./previews";
import { applyTheme, isEmptyTheme, nicheById, readTheme, SiteTheme, stripTheme } from "./theme";
import { updateSheet, type SheetUpdate } from "./sheet";
import { extractContent, pollSites, renderDemo, renderTemplate, requestRevision, requestSite, SiteEngineError, verifySignature } from "./siteEngine";
import { fitsTemplate, templateById, templateOfHtml } from "./templates";
import {
  claimPoll,
  releasePoll,
  ConflictError,
  createProspect,
  findProspect,
  getProspect,
  getSiteContent,
  listProspects,
  prospectsWith,
  readRows,
  saveSiteContent,
  setSiteTemplate,
  updateProspect,
  updateProspects,
  type Cost,
  type Patch,
  type Prospect,
  type ProspectStatus,
  type Revision,
} from "./store";

async function mustGet(id: string) {
  const p = await getProspect(id);
  if (!p) throw new Error(`Prospect "${id}" not found`);
  return p;
}

// The columns this admin writes on a lead's sheet row; Code.gs adds any the sheet doesn't have.
const SHEET = { id: "Lead ID", status: "Status", link: "Preview link" } as const;
// Our own write-back, left out of the lead columns the site engine gets.
const OWN_COLUMNS = new Set(["status", "preview_link"]);

/** The row's Lead ID: the sheet's own, or the prospect id Sync wrote there. */
const sheetId = (p: Prospect) => p.fields.lead_id?.trim() || p.id;

const sheetStatus = (p: Prospect, status: string, more: Record<string, string> = {}): SheetUpdate => ({
  id: sheetId(p),
  set: { [SHEET.status]: status, ...more },
});

/**
 * Mirrors progress into the sheet for the team. Best effort: Firestore is the record and the
 * next step writes again, so a sheet that is down or not connected only logs.
 */
async function toSheet(updates: SheetUpdate[]) {
  if (updates.length === 0 || !config.sheet.url || !config.sheet.secret) return;
  try {
    await updateSheet(updates);
  } catch (err) {
    console.error("[sheet] write-back failed:", err);
  }
}

/**
 * Step 1, the only button before the email: reads the spreadsheet, adds each
 * business without a website as a prospect (or refreshes its lead columns),
 * and starts the queue: new ones, in sheet order, while fewer than
 * GENERATE_BATCH_SIZE build (the rest wait as new; startQueued() starts them
 * later). The caller sends the started ones with runGeneration(), in the
 * background. Failed builds wait for a person's Rebuild (rebuildProspect).
 */
export async function syncLeads() {
  const [rows, known] = await Promise.all([readRows(), listProspects()]);
  const byKey = new Map(known.map((p) => [p.key, p]));
  const taken = new Set(known.map((p) => p.id));
  const order: string[] = []; // prospect ids in sheet order
  const fresh: { id: string; key: string; fields: Record<string, string> }[] = [];
  const changed: [Prospect, Patch][] = [];
  const current = new Map<string, Prospect>();
  const seen = new Set<string>();
  const ids: SheetUpdate[] = []; // a Lead ID for each row taken that has none yet
  for (const [index, row] of rows.entries()) {
    const fields = Object.fromEntries(Object.entries(row).filter(([k]) => !OWN_COLUMNS.has(k)));
    const lead = toLead(fields);
    if (!needsWebsite(lead)) continue;
    const key = leadKey(lead);
    if (seen.has(key)) continue; // the same business twice in the sheet
    seen.add(key);
    const p = byKey.get(key);
    const rowId = (id: string) => {
      if (fields.lead_id?.trim()) return;
      // By row number, so only while that row still holds this lead without an id (rows can move).
      const name = ["business_name", "name"].find((k) => k in fields);
      const expect = { lead_id: fields.lead_id ?? "", ...(name ? { [name]: fields[name] } : {}) };
      ids.push({ row: index + 2, expect, set: { [SHEET.id]: id } });
    };
    if (p) {
      rowId(p.id);
      order.push(p.id);
      current.set(p.id, p);
      // Only before a build: a write to a building or reviewed prospect would race its callback or send.
      const waiting = p.status === "new" || p.status === "failed";
      if (waiting && !sameFields(p.fields, fields)) changed.push([p, { fields }]);
      continue;
    }
    const base = slugify(lead) || "lead";
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`; // two businesses with the same name and city
    taken.add(id);
    rowId(id);
    order.push(id);
    fresh.push({ id, key, fields });
  }
  // A Sync running at the same time may have taken an id first (null): the next Sync adds that row.
  const added = (await Promise.all(fresh.map((f) => createProspect(f.id, f.key, f.fields)))).filter((p) => p !== null);
  const refreshed = (await updateProspects(changed)).filter((p) => p !== null);
  for (const p of [...added, ...refreshed]) current.set(p.id, p);

  // Without the site engine nothing is claimed: prospects wait as new instead of failing one by one.
  const engineReady = Boolean(config.siteEngine.url && config.siteEngine.secret);
  const waiting = order.flatMap((id) => current.get(id) ?? []).filter((p) => p.status === "new");
  const generate = engineReady ? await claim(waiting.slice(0, freeSlots(known))) : [];
  const started = new Set(generate.map((p) => p.id));
  const queued = waiting.filter((p) => !started.has(p.id));
  // Ids first: the status writes in the same call find their rows by them.
  await toSheet([
    ...ids,
    ...generate.map((p) => sheetStatus(p, "Building")),
    ...added.filter((p) => !started.has(p.id)).map((p) => sheetStatus(p, "Queued")),
  ]);
  return {
    rows: rows.length,
    added: added.length,
    total: known.length + added.length,
    generate,
    queued: queued.length,
    engineReady,
  };
}

/** Build slots left: GENERATE_BATCH_SIZE sites build at once, the others wait as new (the queue). */
const freeSlots = (all: Prospect[]) => Math.max(0, config.batchSize - all.filter((p) => p.status === "generating").length);

/** Marks prospects as building. One that another Sync or tab claimed first is left out: that one sends it. */
async function claim(queue: Prospect[]) {
  const buildStartedAt = new Date().toISOString();
  const claimed = await updateProspects(
    queue.map((p) => [p, { status: "generating", error: null, engineJob: null, buildStartedAt }]),
  );
  return claimed.filter((p): p is Prospect => p !== null);
}

/**
 * The queue: while fewer than GENERATE_BATCH_SIZE sites build, the longest-waiting new prospects
 * start (the prospect list calls this on each load, so the queue moves while the panel is open).
 * Returns the started ones for runGeneration(). Never throws. `list`, when given, holds every prospect;
 * without it only the builds are read, and the queue only when a slot is free.
 */
export async function startQueued(list?: Prospect[]) {
  try {
    if (!config.siteEngine.url || !config.siteEngine.secret) return [];
    const slots = freeSlots(list ?? (await prospectsWith("generating")));
    if (slots === 0) return [];
    // ponytail: oldest update first; rows added by one Sync in the same millisecond start in any order.
    // Reads the whole queue once per freed slot; past a few hundred queued, a composite index
    // (status, updatedAt) with orderBy + limit(slots) reads only the ones that start.
    const next = (list ?? (await prospectsWith("new")))
      .filter((p) => p.status === "new")
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
      .slice(0, slots);
    const started = await claim(next);
    await toSheet(started.map((p) => sheetStatus(p, "Building")));
    return started;
  } catch (err) {
    console.error("[queue]", err);
    return [];
  }
}

/** Rebuild: a failed build goes back in the queue, and starts at once when a build slot is free. */
export async function rebuildProspect(id: string) {
  const p = await mustGet(id);
  if (p.status !== "failed") throw new Error("Only a failed build can be rebuilt");
  await updateProspect(p, { status: "new", error: null, engineJob: null, buildStartedAt: null });
  await toSheet([sheetStatus(p, "Queued")]);
  return startQueued();
}

function sameFields(a: Record<string, string>, b: Record<string, string>) {
  const sorted = (o: Record<string, string>) => JSON.stringify(Object.entries(o).sort(([x], [y]) => x.localeCompare(y)));
  return sorted(a) === sorted(b);
}

/**
 * Step 2: asks the site engine (a separate project) to build the site. The
 * site arrives later through receiveSite(). Never throws.
 */
export async function runGeneration(p: Prospect) {
  try {
    const job = await requestSite(p.id, p.fields);
    // Skipped when the prospect moved on meanwhile (e.g. the engine's error callback came first).
    if (job) {
      await updateProspect(p, { engineJob: job }).catch((err) => {
        if (!(err instanceof ConflictError)) console.error(`[generate] ${p.id}: job not saved, so not polled:`, err);
      });
    }
  } catch (err) {
    console.error(`[generate] ${p.id}:`, err);
    // A timeout or dropped connection may still have queued the build: stay generating,
    // so its callback lands; if it never comes, the 3 h stale check marks it failed.
    if (!(err instanceof SiteEngineError)) return;
    // Skipped when the prospect moved on meanwhile (e.g. the site already came back).
    await updateProspect(p, { status: "failed", error: errorMessage(err) })
      .then(() => toSheet([sheetStatus(p, `Error: ${errorMessage(err)}`)]))
      .catch(() => undefined);
  }
}

/**
 * Step 2b, for a site engine that builds through polls (it returned a job): asks it about the builds
 * still waiting, at most once a minute. Finished sites still arrive through receiveSite(). The panel
 * calls this on each load, which it repeats every minute while anything builds. Never throws.
 */
export async function collectSites(list?: Prospect[]) {
  try {
    if (!config.siteEngine.url || !config.siteEngine.secret) return;
    const waiting = (list ?? (await prospectsWith("generating"))).flatMap((p) =>
      p.status === "generating" && p.engineJob ? [{ p, job: p.engineJob }] : [],
    );
    if (waiting.length === 0 || !(await claimPoll())) return;
    try {
      const jobs = await pollSites(waiting.map(({ p, job }) => ({ id: p.id, row: p.fields, job })));
      // A delivered build (null) was already saved by its callback; only a new job is written here.
      await updateProspects(
        waiting.flatMap(({ p }): [Prospect, Patch][] => {
          const job = jobs.get(p.id);
          return job ? [[p, { engineJob: job }]] : [];
        }),
      );
    } finally {
      await releasePoll(); // after the new jobs are saved, so the next poll sends them
    }
  } catch (err) {
    console.error("[collect]", err);
  }
}

const MAX_SITE_CHARS = 3_000_000;
const MAX_REVISIONS = 20; // kept per prospect
const MAX_INSTRUCTION = 1_000;

/**
 * Revise site: a reviewer's change to a published site that waits for review. The site engine turns it into
 * edits of the published files (a Claude batch, minutes); until they come back (receiveSite) the prospect is
 * "generating" and the site stays online as it is. Returns what runRevision() sends, in the background.
 */
export async function reviseProspect(id: string, input: unknown) {
  const raw = typeof input === "object" && input !== null ? (input as { instruction?: unknown }).instruction : undefined;
  const instruction = typeof raw === "string" ? raw.trim() : "";
  if (instruction.length < 3) throw new Error("Describe the change you want");
  if (instruction.length > MAX_INSTRUCTION) throw new Error(`Keep the change under ${MAX_INSTRUCTION.toLocaleString("en")} characters`);
  if (!config.siteEngine.url || !config.siteEngine.secret) throw new Error("Set SITE_ENGINE_URL and SITE_ENGINE_SECRET");
  const p = await mustGet(id);
  if (p.status !== "ready" || !p.publishedAt) throw new Error("Only a published site waiting for review can be revised");
  if (p.sentAt) throw new Error("The email is out or being sent, so the site can't change now");
  // Read before the claim: when the files can't be read nothing has changed yet.
  const files = await readSite(p.id);
  const requestedAt = new Date().toISOString();
  const revision: Revision = { instruction, requestedAt, state: "running" };
  const claimed = await updateProspect(p, {
    status: "generating",
    engineJob: null,
    buildStartedAt: requestedAt,
    revisions: [...(p.revisions ?? []), revision].slice(-MAX_REVISIONS),
  });
  await toSheet([sheetStatus(p, "Revising")]);
  return { p: claimed, files, instruction };
}

/** Why a site's theme can't change now, or null when it can. */
function themeBlocked(p: Prospect) {
  if (p.status !== "ready" || !p.publishedAt) return "Only a published site waiting for review can change its theme";
  if (p.sentAt) return "The email is out or being sent, so the site can't change now";
  return null;
}

/**
 * Theme editor: the published site for its live preview (styles.css without any theme applied, so the preview
 * shows the template under the reviewer's theme) and the theme it has now.
 */
export async function themeSite(id: string) {
  const p = await mustGet(id);
  if (!p.publishedAt || !p.previewUrl) throw new Error("This site isn't published yet");
  const [files, stored] = await Promise.all([readSite(p.id), getSiteContent(p.id)]);
  return {
    html: forPages(files["index.html"]),
    css: forPages(stripTheme(files["styles.css"])),
    theme: readTheme(files["styles.css"]),
    baseUrl: p.previewUrl,
    blocked: themeBlocked(p),
    // The Layout picker. `kept: false`: built before content was kept; the first switch reads it back from the page.
    template: stored
      ? { current: stored.template, siteType: stored.siteType, kept: true }
      : { ...(templateOfHtml(files["index.html"]) ?? { current: "", siteType: null }), kept: false },
  };
}

/**
 * The site's content as built, for a switch. A site built before builds sent it has it read back from its published
 * page once (the engine's POST /extract, the fix model: a minute or two, a few cents, added to what it spent).
 */
async function siteContent(p: Prospect) {
  const stored = await getSiteContent(p.id);
  if (stored) return stored;
  const files = await readSite(p.id);
  const read = await extractContent(p.id, p.fields, files["index.html"]);
  await saveSiteContent(p.id, { template: read.template, siteType: read.siteType, content: read.content });
  const cost = toCost(read.cost);
  if (cost) await updateProspect(p, { spent: addCost(p.spent, cost) }).catch((err) => console.error(`[layout] ${p.id}: extract cost not added:`, err));
  const saved = await getSiteContent(p.id);
  if (!saved) throw new Error("The site's content was read but not saved. Try again.");
  return saved;
}

/** The site in another template, from its content as built (the engine's POST /render). */
async function switched(p: Prospect, to: string) {
  const target = templateById(to);
  if (!target) throw new Error("Unknown template");
  if (!config.siteEngine.url || !config.siteEngine.secret) throw new Error("Set SITE_ENGINE_URL and SITE_ENGINE_SECRET");
  let stored;
  try {
    stored = await siteContent(p);
  } catch (err) {
    if (err instanceof SiteEngineError) throw new Error(`Couldn't read this site's content: ${err.message}`);
    throw err;
  }
  if (!fitsTemplate(target, stored.siteType)) throw new Error(`${target.name} doesn't fit this ${stored.siteType === "online_store" ? "store" : "company profile"}`);
  try {
    return { stored, target, site: await renderTemplate(p.id, p.fields, stored.content, stored.source, target.id) };
  } catch (err) {
    if (err instanceof SiteEngineError) throw new Error(err.message);
    throw err;
  }
}

/**
 * Layout picker's preview: the site in another template (its CSS without a theme; the editor lays the theme over
 * it as for the published site). A small Claude call translates UI labels the old template didn't have; that
 * preview cost isn't recorded (well under a cent), the saved switch's is.
 */
export async function previewTemplate(id: string, input: unknown) {
  const to = typeof input === "object" && input !== null ? (input as { template?: unknown }).template : undefined;
  if (typeof to !== "string") throw new Error("Pick a template");
  const p = await mustGet(id);
  if (!p.publishedAt || !p.previewUrl) throw new Error("This site isn't published yet");
  const { site } = await switched(p, to);
  return {
    html: forPages(site.files["index.html"]),
    css: forPages(site.files["styles.css"]),
    js: forPages(site.files["script.js"]),
    hidden: site.emptySections,
    warnings: site.warnings,
  };
}

/** Layout picker's Demo: the template with its example (dummy) content and this business's facts. Nothing is saved. */
export async function demoTemplate(id: string, input: unknown) {
  const to = typeof input === "object" && input !== null ? (input as { template?: unknown }).template : undefined;
  const target = typeof to === "string" ? templateById(to) : null;
  if (!target) throw new Error("Pick a template");
  if (!config.siteEngine.url || !config.siteEngine.secret) throw new Error("Set SITE_ENGINE_URL and SITE_ENGINE_SECRET");
  const p = await mustGet(id);
  try {
    const files = await renderDemo(p.id, p.fields, target.id);
    return { html: forPages(files["index.html"]), css: forPages(files["styles.css"]), js: forPages(files["script.js"]) };
  } catch (err) {
    if (err instanceof SiteEngineError) throw new Error(err.message);
    throw err;
  }
}

/**
 * Layout picker's Save: the site moves to another template (same content, no rewrite) and is published with the
 * theme (colours, fonts, corners; section order starts over, since the sections differ). Changes made with Revise
 * site are in the published files only, so they don't come along.
 */
export async function saveTemplate(id: string, input: unknown) {
  const raw = typeof input === "object" && input !== null ? (input as { template?: unknown; theme?: unknown }) : {};
  if (typeof raw.template !== "string") throw new Error("Pick a template");
  const parsed = SiteTheme.safeParse(raw.theme ?? {});
  if (!parsed.success) throw new Error("That theme isn't valid. Reload and try again.");
  const theme = { ...parsed.data, layout: undefined };
  const p = await mustGet(id);
  const blocked = themeBlocked(p);
  if (blocked) throw new Error(blocked);
  const { stored, target, site } = await switched(p, raw.template);
  if (stored.template === target.id) throw new Error(`The site is already in ${target.name}`);
  const files: SiteFiles = {
    "index.html": site.files["index.html"],
    "styles.css": applyTheme(site.files["styles.css"], theme),
    "script.js": site.files["script.js"],
  };
  const published = relink(p, await publishSite(p.id, files, p.lead.name));
  const now = new Date().toISOString();
  const cost = toCost(site.cost);
  const from = templateById(stored.template)?.name ?? stored.template;
  const hidden = site.emptySections.length ? ` Hidden for lack of content: ${site.emptySections.join(", ")}.` : "";
  const revision: Revision = {
    instruction: `Layout: ${from} → ${target.name}`,
    requestedAt: now,
    state: "done",
    finishedAt: now,
    note: `Same content in the ${target.name} template.${hidden}`.slice(0, 1_000),
    cost,
  };
  await updateProspect(p, {
    ...published,
    publishedAt: now,
    generatedAt: now,
    liveAt: null,
    error: site.warnings.length ? `Site check: ${site.warnings.join("; ")}`.slice(0, 500) : null,
    revisions: [...(p.revisions ?? []), revision].slice(-MAX_REVISIONS),
    ...(cost ? { spent: addCost(p.spent, cost) } : {}),
  });
  await setSiteTemplate(p.id, target.id);
  return `Moved to ${target.name}. The preview link shows it now; the photo for the email follows in a few minutes.`;
}

/**
 * Theme editor's Save: colours, fonts and radii go straight into the published styles.css (no site-engine
 * call, no cost), as one revision in the history. An empty theme puts the template's own look back.
 */
export async function saveTheme(id: string, input: unknown) {
  const raw = typeof input === "object" && input !== null ? (input as { theme?: unknown }).theme : undefined;
  const parsed = SiteTheme.safeParse(raw ?? {});
  if (!parsed.success) throw new Error("That theme isn't valid. Reload and try again.");
  const theme = parsed.data;
  const p = await mustGet(id);
  const blocked = themeBlocked(p);
  if (blocked) throw new Error(blocked);
  const files = await readSite(p.id);
  const css = applyTheme(files["styles.css"], theme);
  if (css === files["styles.css"]) return "The theme was already like this.";
  const published = relink(p, await publishSite(p.id, { ...files, "styles.css": css }, p.lead.name));
  const now = new Date().toISOString();
  const niche = nicheById(theme.niche);
  const extra = theme.colors || theme.fonts || theme.radius;
  const look = niche ? `${niche.category} — ${niche.name} style${extra ? " + own changes" : ""}` : extra ? "custom" : null;
  const pages = Object.keys(theme.layout ?? {});
  const parts = [look, pages.length ? `sections rearranged on ${pages.join(", ")}` : null].filter(Boolean);
  const instruction = isEmptyTheme(theme) ? "Theme: back to the template's own" : `Theme: ${parts.join("; ")}`.slice(0, 1_000);
  const revision: Revision = { instruction, requestedAt: now, state: "done", finishedAt: now, note: "Applied in the theme editor.", cost: null };
  await updateProspect(p, {
    ...published,
    publishedAt: now,
    generatedAt: now,
    liveAt: null,
    revisions: [...(p.revisions ?? []), revision].slice(-MAX_REVISIONS),
  });
  return "Theme saved. The preview link shows it now; the photo for the email follows in a few minutes.";
}

/** Sends a claimed revision to the site engine. Never throws. */
export async function runRevision({ p, files, instruction }: Awaited<ReturnType<typeof reviseProspect>>) {
  try {
    const job = await requestRevision(p.id, p.fields, files, instruction);
    await updateProspect(p, { engineJob: job }).catch((err) => {
      if (!(err instanceof ConflictError)) console.error(`[revise] ${p.id}: job not saved, so not polled:`, err);
    });
  } catch (err) {
    console.error(`[revise] ${p.id}:`, err);
    // A timeout may still have queued it: it stays running until its edits land or the stale check gives up.
    if (!(err instanceof SiteEngineError)) return;
    await updateProspect(p, endRevision(p, { error: `Not started: ${errorMessage(err)}` }))
      .then(() => toSheet([sheetStatus(p, "Ready for review")]))
      .catch(() => undefined);
  }
}

/** Closes the running revision; the prospect goes back to review with its site as published. */
function endRevision(
  p: Prospect,
  end: { note: string } | { error: string },
  finishedAt = new Date().toISOString(),
  cost: Cost | null = null,
): Patch {
  const all = p.revisions ?? [];
  const { instruction, requestedAt } = all.at(-1) ?? { instruction: "", requestedAt: finishedAt };
  const closed: Revision =
    "note" in end
      ? { instruction, requestedAt, cost, state: "done", finishedAt, note: end.note }
      : { instruction, requestedAt, cost, state: "failed", finishedAt, error: end.error };
  return { status: "ready", engineJob: null, revisions: [...all.slice(0, -1), closed], ...(cost && { spent: addCost(p.spent, cost) }) };
}

/** The `cost` a site-engine callback carries ({ usd, partial? }), or null when it has none we can read. */
export function toCost(raw: unknown): Cost | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { usd, partial } = raw as { usd?: unknown; partial?: unknown };
  if (typeof usd !== "number" || !Number.isFinite(usd) || usd < 0) return null;
  return partial === true ? { usd, partial: true } : { usd };
}

export function addCost(total: Cost | null | undefined, more: Cost): Cost {
  const usd = Math.round(((total?.usd ?? 0) + more.usd) * 1e6) / 1e6;
  return total?.partial || more.partial ? { usd, partial: true } : { usd };
}

/** A build's callback: its cost becomes the last build's and adds to what the prospect has cost. */
const buildCostPatch = (p: Prospect, cost: Cost | null): Patch => (cost ? { buildCost: cost, spent: addCost(p.spent, cost) } : {});

const Edits = z
  .array(z.object({ file: z.enum(SITE_FILES), find: z.string().min(1), replace: z.string() }))
  .min(1)
  .max(100);

/** The edits applied in order, each `find` exactly once in its file as the edits before it left it. */
export function applyEdits(files: SiteFiles, edits: z.infer<typeof Edits>): SiteFiles {
  const out = { ...files };
  edits.forEach(({ file, find, replace }, i) => {
    const at = out[file].indexOf(find);
    if (at < 0) throw new Error(`Edit ${i + 1} of ${edits.length} doesn't match ${file}.`);
    if (out[file].includes(find, at + 1)) throw new Error(`Edit ${i + 1} of ${edits.length} matches ${file} more than once.`);
    out[file] = out[file].slice(0, at) + replace + out[file].slice(at + find.length);
  });
  return out;
}

/** The site engine's answer to a revision: edits to publish, or why there are none. */
async function receiveRevision(p: Prospect, { edits, note, error, cost: rawCost }: Record<string, unknown>) {
  const cost = toCost(rawCost);
  const fail = (reason: string) =>
    save(p, endRevision(p, { error: reason.slice(0, 500) }, undefined, cost), "Revision marked as failed.", sheetStatus(p, "Ready for review"));
  if (edits === undefined) return fail(typeof error === "string" && error.trim() ? error.trim() : "No change came back.");
  const parsed = Edits.safeParse(edits);
  if (!parsed.success) return fail("The site engine's edits weren't readable.");

  let current: SiteFiles;
  try {
    current = await readSite(p.id);
  } catch (err) {
    console.error(`[revise] ${p.id}: published files not read:`, err);
    return { status: 503, message: `Published files not read yet: ${errorMessage(err)}` };
  }
  let site: SiteFiles;
  try {
    site = applyEdits(current, parsed.data);
  } catch (err) {
    return fail(`${errorMessage(err)} Nothing was changed.`);
  }
  if (SITE_FILES.reduce((n, f) => n + site[f].length, 0) > MAX_SITE_CHARS) return fail("The revised site is larger than 3 MB.");

  let published;
  try {
    published = relink(p, await publishSite(p.id, site, p.lead.name));
  } catch (err) {
    console.error(`[publish] ${p.id}:`, err);
    return { status: 503, message: `Not published yet: ${errorMessage(err)}` };
  }
  const now = new Date().toISOString();
  const summary = typeof note === "string" && note.trim() ? note.trim().slice(0, 500) : "Changed as asked.";
  // The email draft stays as the reviewer left it: the link is the same.
  return save(
    p,
    { ...endRevision(p, { note: summary }, now, cost), generatedAt: now, ...published, publishedAt: now, liveAt: null },
    "Revision published and saved.",
    sheetStatus(p, "Ready for review", { [SHEET.link]: published.previewUrl }),
  );
}

/**
 * Step 3: the site engine's callback (POST /api/outreach/sites), a finished site or an
 * error for one prospect. A site is published (its private preview link) before it is saved
 * as ready, so every ready prospect has a published link. Answers another
 * server: 503 means "try again later", other 4xx are final.
 */
export async function receiveSite(body: string, timestamp: string | null, signature: string | null) {
  if (!config.siteEngine.secret) return { status: 503, message: "SITE_ENGINE_SECRET is not set" };
  if (!verifySignature(body, timestamp, signature)) return { status: 401, message: "Bad or expired signature" };
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return { status: 400, message: "Body must be JSON" };
  }
  const { id, files, error, warnings, cost, content, template, site_type } = (payload ?? {}) as Record<string, unknown>;
  if (typeof id !== "string") return { status: 400, message: "Missing id" };
  const p = await findProspect(id);
  if (!p) return { status: 404, message: `Unknown prospect "${id}"` };
  // Only while generating: a site that finishes after a send or skip is discarded,
  // so a contacted business is never re-opened.
  if (p.status !== "generating") return { status: 409, message: `${p.lead.name} is not waiting for a site` };
  if (p.revisions?.at(-1)?.state === "running") return receiveRevision(p, payload as Record<string, unknown>);

  if (files === undefined) {
    const reason = typeof error === "string" && error.trim() ? error.trim().slice(0, 500) : "no site returned";
    return save(
      p,
      { status: "failed", error: `Site engine: ${reason}`, ...buildCostPatch(p, toCost(cost)) },
      "Marked as failed.",
      sheetStatus(p, `Error: ${reason}`),
    );
  }
  const site = siteFiles(files);
  if (!site) return { status: 400, message: `files must hold ${SITE_FILES.join(", ")} as text` };
  if (SITE_FILES.reduce((n, f) => n + site[f].length, 0) > MAX_SITE_CHARS) {
    return { status: 413, message: "The site is larger than 3 MB" };
  }

  let published;
  try {
    published = await publishSite(id, site, p.lead.name);
  } catch (err) {
    console.error(`[publish] ${id}:`, err);
    return { status: 503, message: `Not published yet: ${errorMessage(err)}` };
  }
  // For the Layout picker (switch template without a rewrite). A site without it still works, so a failure only logs.
  if (typeof content === "object" && content !== null && !Array.isArray(content) && typeof template === "string") {
    await saveSiteContent(id, {
      template,
      siteType: typeof site_type === "string" ? site_type : null,
      content: content as Record<string, unknown>,
    }).catch((err) => console.error(`[outreach] ${id}: content not kept, so no template switch:`, err));
  }
  const notes = Array.isArray(warnings) ? warnings.filter((w): w is string => typeof w === "string") : [];
  const now = new Date().toISOString();
  return save(
    p,
    {
      status: "ready",
      generatedAt: now,
      ...published,
      publishedAt: now,
      liveAt: null,
      error: notes.length ? `Site check: ${notes.join("; ")}`.slice(0, 500) : null,
      email: draftEmail(p.lead, published.previewUrl),
      ...buildCostPatch(p, toCost(cost)),
    },
    "Published and saved.",
    sheetStatus(p, "Ready for review", { [SHEET.link]: published.previewUrl }),
  );
}

async function save(p: Prospect, patch: Parameters<typeof updateProspect>[1], message: string, sheet: SheetUpdate) {
  try {
    await updateProspect(p, patch);
    await toSheet([sheet]);
    return { status: 200, message };
  } catch (err) {
    if (err instanceof ConflictError) return { status: 409, message: "The prospect changed meanwhile; result discarded" };
    console.error(`[outreach] ${p.id} not saved:`, err);
    return { status: 503, message: `Not saved yet: ${errorMessage(err)}` };
  }
}

function siteFiles(files: unknown): SiteFiles | null {
  if (typeof files !== "object" || files === null) return null;
  const f = files as Record<string, unknown>;
  return SITE_FILES.every((name) => typeof f[name] === "string") ? (f as SiteFiles) : null;
}

/**
 * Step 4: marks the link live once the photo of the published version (for the email) is there; the page itself
 * is served as soon as it is stored. Cheap to call on every dashboard render while it is pending.
 */
export async function checkLive(p: Prospect): Promise<Prospect> {
  if (!p.previewUrl || !p.publishedAt || !p.siteHash || p.liveAt) return p;
  if (!(await isLive(p.id, p.siteHash))) return p;
  return updateProspect(p, { liveAt: new Date().toISOString() }).catch(() => p); // changed meanwhile: next render
}

export async function saveDraft(id: string, input: unknown) {
  const draft = toDraft(input);
  const p = await mustGet(id);
  if (p.status === "sent") throw new Error("This email was already sent");
  await updateProspect(p, { email: draft });
}

/** Step 5, the human approval gate: only runs when someone clicks Send. */
/** Sends the reviewed email: queued in Saleshandy when it's set up, else straight over SMTP. Returns what happened. */
export async function approveAndSend(id: string, input: unknown): Promise<string> {
  const draft = parseDraft(input);
  const p = await mustGet(id);
  // The sequence of the lead's language: its step's HTML is in that language, like the draft's subject.
  const language = outreachLanguage(p.lead);
  const stepId = language === "en" ? config.saleshandy.stepId : config.saleshandy.stepIds[language];
  if (config.saleshandy.apiKey && !stepId) {
    throw new Error(
      `${LANGUAGE_NAMES[language]} leads go out from the ${LANGUAGE_NAMES[language]} Saleshandy sequence: set SALESHANDY_SITES_STEP_ID${language === "en" ? "" : `_${language.toUpperCase()}`}.`,
    );
  }
  const viaSaleshandy = saleshandyReady(stepId);
  const problem = viaSaleshandy ? saleshandyProblem(draft) : null;
  if (problem) throw new Error(problem);
  if (p.status !== "ready") throw new Error("Only prospects awaiting approval can be emailed");
  if (p.sentAt) {
    throw new Error(
      `This email is being sent, or a send started ${p.sentAt} and didn't finish. Reload; if this stays, check the sent mail, then use Allow sending again (or Skip if it went out).`,
    );
  }
  if (!p.previewUrl || !p.publishedAt) throw new Error("The site isn't published yet, so the link wouldn't work");
  if (!p.liveAt) throw new Error("Wait until the photo of the site for the email is taken before sending");
  const preview = await getPreview(p.id);
  if (!preview) throw new Error("This site is still on the old GitHub Pages link. Move it to a private link first (scripts/outreach/migrate-previews.ts).");
  if (linkClosed(preview) === "revoked") throw new Error("This preview link was taken down. Renew it before sending.");
  if (!draft.body.includes(p.previewUrl)) throw new Error("The email body must include the preview link");

  // Claimed in Firestore first: of two clicks (or two admins) only one gets past this.
  const claimed = await updateProspect(p, { email: draft, sentAt: new Date().toISOString() });
  let saleshandyId: string | null = null;
  try {
    if (viaSaleshandy) {
      saleshandyId = await queueEmail(
        draft,
        { company: p.lead.name, previewUrl: p.previewUrl, personalLine: personalLine(p.lead, language) },
        stepId,
      );
    }
    else await sendSmtp(draft);
  } catch (err) {
    if (err instanceof SaleshandyUnsure) {
      // It may be queued: sentAt stays, so nothing is sent twice until a person has checked Saleshandy.
      const msg = `${err.message} Check whether ${draft.to} is in the Saleshandy sequence: if it is, click Skip; if not, allow sending again.`;
      await updateProspect(claimed, { error: msg }).catch(() => undefined);
      throw new Error(msg);
    }
    await updateProspect(claimed, { sentAt: null, error: `Not sent: ${errorMessage(err)}` }).catch(() => undefined);
    throw err;
  }
  // sentAt stays set, so a failed write here still blocks a second send.
  await updateProspect(claimed, { status: "sent", error: null, saleshandyId }).catch((err) => {
    throw new Error(`The email was sent, but it wasn't recorded (${errorMessage(err)}). Don't send it again; click Skip.`);
  });
  await toSheet([sheetStatus(p, `Sent ${new Date().toISOString().slice(0, 10)}`)]);
  // The link works for LINK_DAYS from now; Renew link opens it again for someone who answers later.
  const expiresAt = linkExpiry();
  await patchPreview(p.id, { expiresAt })
    .then(() => mirrorLink(p.id, { linkExpiresAt: expiresAt }))
    .catch((err) => console.error(`[previews] ${p.id}: expiry not set, so the link stays open until it is taken down:`, err));
  return viaSaleshandy
    ? "Queued in Saleshandy: it goes out from the sequence's mailbox in its next sending window."
    : "Email sent.";
}

const linkExpiry = () => new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000).toISOString();

/**
 * A publish that gave the prospect a new link (a site from before private links, moved on its first change): the
 * email draft gets the new link in place of the old one, so it still passes the send check.
 */
function relink<T extends { previewUrl: string }>(p: Prospect, published: T): T & { email?: Prospect["email"] } {
  if (!p.previewUrl || p.previewUrl === published.previewUrl || !p.email) return published;
  return { ...published, email: { ...p.email, body: p.email.body.replaceAll(p.previewUrl, published.previewUrl) } };
}

/**
 * Take down link: the page, its files and its photo answer 410 from now on, whatever the expiry. For a business that
 * asks for it, or a preview that should never have gone out. Renew link opens it again.
 */
export async function takeDownLink(id: string) {
  const p = await mustGet(id);
  const preview = await getPreview(p.id);
  if (!preview) throw new Error("This site has no private preview link yet");
  if (preview.revokedAt) return "The link was already taken down.";
  const revokedAt = new Date().toISOString();
  await patchPreview(p.id, { revokedAt });
  await mirrorLink(p.id, { linkRevokedAt: revokedAt });
  return "Link taken down: the preview and its photo no longer open.";
}

/**
 * Renew link: open for another LINK_DAYS days from now (a lead that answered after the link ran out, or one taken
 * down by mistake). Before the email goes out a link has no expiry, and keeps none.
 */
export async function renewLink(id: string) {
  const p = await mustGet(id);
  const preview = await getPreview(p.id);
  if (!preview) throw new Error("This site has no private preview link yet");
  const expiresAt = p.status === "sent" || preview.expiresAt ? linkExpiry() : null;
  await patchPreview(p.id, { revokedAt: null, expiresAt });
  await mirrorLink(p.id, { linkRevokedAt: null, linkExpiresAt: expiresAt });
  return expiresAt ? `Link open until ${expiresAt.slice(0, 10)}: ${p.previewUrl}` : `Link open again: ${p.previewUrl}`;
}

/**
 * Moves a site published before private links (the public GitHub Pages repo) to its private link, once
 * (scripts/outreach/migrate-previews.ts). The files are read from the repo as they are; visitors then get them with
 * the concept banner and without reviews (previewPage.ts). The link of a site whose email is out starts closed
 * (expired): Renew link opens it for 7 days for a lead that answers. One not sent yet stays open without an expiry,
 * and its email draft gets the new link. `takeDown`: closed for good (a business that asked).
 */
export async function moveToPrivateLink(p: Prospect, { takeDown = false } = {}) {
  if (!p.publishedAt || !p.previewUrl) return { id: p.id, moved: false, reason: "not published" };
  if (await getPreview(p.id)) return { id: p.id, moved: false, reason: "already on a private link" };
  const files = await readSite(p.id); // from GitHub: there is no private copy yet
  const published = await publishSite(p.id, files, p.lead.name);
  const now = new Date().toISOString();
  const link = { linkRevokedAt: takeDown ? now : null, linkExpiresAt: !takeDown && p.status === "sent" ? now : null };
  if (takeDown || p.status === "sent") await patchPreview(p.id, takeDown ? { revokedAt: now } : { expiresAt: now });
  const sent = p.status === "sent";
  await updateProspect(p, sent ? { ...published, ...link } : { ...relink(p, published), liveAt: null, ...link });
  await toSheet([{ id: sheetId(p), set: { [SHEET.link]: published.previewUrl } }]);
  return { id: p.id, moved: true, previewUrl: published.previewUrl, closed: takeDown ? "taken down" : sent ? "expired until renewed" : null };
}

/**
 * The list's switch for a site still on the old public GitHub Pages link: moves it to a private link that starts
 * taken down, and deletes its folder from the GitHub repo, so the public page goes away (GitHub Pages takes a minute
 * or two). Switching it on again is Renew link. The repo's history keeps the files until the repo is made private.
 */
export async function takeDownGithubLink(id: string) {
  const p = await mustGet(id);
  if (!p.previewUrl?.includes("github.io")) throw new Error("This site isn't on a GitHub Pages link");
  const moved = await moveToPrivateLink(p, { takeDown: true });
  if (!moved.moved && moved.reason !== "already on a private link") throw new Error(`Not moved: ${moved.reason}`);
  if (!moved.moved) await takeDownLink(id);
  const { deleted } = await deleteGithubSites(`Take down ${p.id}`, [p.id]);
  return `Link taken down: moved to a private link (closed) and ${deleted} file${deleted === 1 ? "" : "s"} deleted from GitHub Pages.`;
}

/** Writes the link's state onto the prospect too, so the list can show it without reading every preview. */
async function mirrorLink(id: string, link: Pick<Patch, "linkExpiresAt" | "linkRevokedAt">) {
  await updateProspect(await mustGet(id), link).catch((err) => console.error(`[previews] ${id}: list state not updated:`, err));
}

/** The preview link's state for the panel: open, expired or taken down, and until when. */
export async function linkState(id: string) {
  const preview = await getPreview(id);
  if (!preview) return null;
  return { closed: linkClosed(preview), expiresAt: preview.expiresAt, revokedAt: preview.revokedAt };
}

/** After a send that didn't finish: a person checked the sent mail and it didn't go out. */
export async function unblockSend(id: string) {
  const p = await mustGet(id);
  if (p.status !== "ready" || !p.sentAt) throw new Error("No unfinished send to clear");
  await updateProspect(p, { sentAt: null });
}

// "sent" is final: a contacted business can't be skipped, restored or re-sent.
export async function skipProspect(id: string) {
  const p = await mustGet(id);
  if (p.status === "sent") throw new Error(`${p.lead.name} was already contacted`);
  if (p.status === "archived") throw new Error(`${p.lead.name} is in the archive: Restore it first`);
  await updateProspect(p, { status: "skipped" });
  await toSheet([sheetStatus(p, "Skipped")]);
}

/** Restore: a skipped prospect back to work, an archived (deleted) one back to where it was. */
export async function restoreProspect(id: string) {
  const p = await mustGet(id);
  if (p.status === "archived") {
    const back = p.archivedFrom ?? (p.publishedAt ? "ready" : "new");
    await updateProspect(p, { status: back, archivedFrom: null, archivedAt: null });
    await toSheet([sheetStatus(p, sheetLabel(p, back))]);
    return;
  }
  if (p.status !== "skipped") throw new Error("Only skipped or archived prospects can be restored");
  await updateProspect(p, { status: p.publishedAt ? "ready" : "new" });
  await toSheet([sheetStatus(p, p.publishedAt ? "Ready for review" : "Queued")]);
}

/** What the sheet's Status said for a prospect in this status, for one that comes back from the archive. */
function sheetLabel(p: Prospect, status: ProspectStatus) {
  if (status === "sent") return `Sent ${(p.sentAt ?? "").slice(0, 10)}`.trim();
  if (status === "ready") return "Ready for review";
  if (status === "failed") return `Error: ${p.error ?? "build failed"}`;
  if (status === "skipped") return "Skipped";
  return "Queued";
}

/**
 * Delete is a soft delete: the prospect moves to the archive (status "archived") with everything it had, its
 * site stays online, and Restore puts it back where it was. Sync leaves it there (its row is known). Not while
 * the site engine works on it: its answer would land on an archived prospect.
 */
export async function archiveProspect(id: string) {
  const p = await mustGet(id);
  if (p.status === "archived") throw new Error(`${p.lead.name} is already in the archive`);
  if (p.status === "generating") throw new Error(`${p.lead.name} is being built. Delete it once the build finishes.`);
  await updateProspect(p, { status: "archived", archivedFrom: p.status, archivedAt: new Date().toISOString() });
  await toSheet([sheetStatus(p, "Archived")]);
}
