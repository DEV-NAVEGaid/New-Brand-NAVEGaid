import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Settings are read once at import, so they go in before anything loads.
vi.hoisted(() => {
  Object.assign(process.env, {
    SHEET_URL: "https://sheet.test/exec",
    SHEET_SECRET: "sheet-secret",
    SITE_ENGINE_URL: "https://engine.test/build",
    SITE_ENGINE_SECRET: "engine-secret",
    GITHUB_TOKEN: "gh-token",
    GITHUB_OWNER: "Navegaid",
    GITHUB_PREVIEWS_REPO: "previews",
    SMTP_HOST: "smtp.test",
    EMAIL_FROM: "hello@example.com",
    GENERATE_BATCH_SIZE: "10",
    PIXABAY_API_KEY: "pix-key",
    PREVIEW_PHOTO_SECRET: "photo-secret",
  });
});

const db = vi.hoisted(() => new Map<string, Record<string, unknown>>());
const previewDocs = vi.hoisted(() => new Map<string, Record<string, unknown>>()); // outreach_previews
const photoDocs = vi.hoisted(() => new Map<string, Record<string, unknown>>()); // outreach_preview_photos
const meta = vi.hoisted(() => new Map<string, Record<string, unknown>>()); // outreach_meta
const requestDocs = vi.hoisted(() => new Map<string, Record<string, unknown>>()); // outreach_feature_requests
const reads = vi.hoisted(() => ({ docs: 0 })); // docs returned by collection queries (Firestore bills each)
const mail = vi.hoisted(() => ({ sent: [] as { to: string; text: string }[], fail: false }));
// Saleshandy's API as the live tests found it (saleshandy.ts): async imports, an error report, enrollments.
const sh = vi.hoisted(() => ({
  imports: [] as { key: string | null; body: Record<string, unknown> }[],
  enrolled: new Map<string, { id: string; sequences: { stepId: string; title: string }[] }>(), // by email
  importResult: "ok" as "ok" | "rejected" | "pending" | "down",
}));
const HEADERS = ["Business Name", "City", "Address", "Contact Email", "Google Maps Link", "Website"];
const net = vi.hoisted(() => ({
  headers: [] as string[],
  rows: [] as string[][],
  updates: [] as unknown[], // what the admin wrote back to the sheet
  builds: [] as { id: string; row: Record<string, string> }[],
  job: null as object | null, // what the engine's /build answers with (null: an engine that runs builds itself)
  polls: [] as { builds: { id: string; job: object }[] }[],
  pollAnswer: {} as Record<string, object | null>,
  // A published file, "<id>/<name>", as stored for its private link.
  pushed: {
    get: (path: string) => {
      const [id, name] = path.split("/");
      return (previewDocs.get(id)?.files as Record<string, string> | undefined)?.[name];
    },
    has(path: string) {
      return this.get(path) !== undefined;
    },
    clear: () => previewDocs.clear(),
  },
  github: new Map<string, string>(), // files on the old GitHub Pages repo, "<id>/<name>"
  dispatches: 0, // Screenshots workflow runs asked for
  // The Screenshots workflow has photographed every preview's current version (live) - unless shot is false.
  live: false,
  shot: true,
  revisions: [] as { id: string; files: Record<string, string>; instruction: string }[],
  reviseError: null as string | null, // the engine refuses /revise with this error
  pixabay: [] as string[], // Pixabay API calls
}));

// Firestore as Maps: enough of the Admin SDK for store.ts (get, where, create, set, transactions).
vi.mock("@/lib/firebase/admin", () => {
  const collectionOf = (docs: Map<string, Record<string, unknown>>) => {
    const snap = (id: string) => {
      const data = docs.get(id);
      return { id, exists: data !== undefined, data: () => structuredClone(data), get: (field: string) => data?.[field] };
    };
    const ref = (id: string) => ({
      id,
      get: async () => snap(id),
      create: async (data: Record<string, unknown>) => {
        if (docs.has(id)) throw Object.assign(new Error("already exists"), { code: 6 });
        docs.set(id, structuredClone(data));
      },
      update: (data: Record<string, unknown>) => docs.set(id, { ...docs.get(id), ...structuredClone(data) }),
      set: (data: Record<string, unknown>) => docs.set(id, structuredClone(data)),
      delete: async () => docs.delete(id),
    });
    const query = (keep: (data: Record<string, unknown>) => boolean) => ({
      get: async () => {
        const found = [...docs].filter(([, data]) => keep(data)).map(([id]) => snap(id));
        reads.docs += found.length;
        return { docs: found };
      },
    });
    return {
      ...query(() => true),
      where: (field: string, op: "==" | ">", value: unknown) =>
        query((data) => (op === "==" ? data[field] === value : String(data[field]) > String(value))),
      doc: ref,
    };
  };
  // A photo the Screenshots workflow sent, or (net.live) the photo of whatever version is stored now.
  const photos = collectionOf(photoDocs);
  const photoCollection = {
    ...photos,
    doc: (id: string) => ({
      ...photos.doc(id),
      get: async () => {
        const preview = previewDocs.get(id);
        if (!photoDocs.has(id) && net.live && net.shot && preview) {
          const data = { siteHash: preview.siteHash, jpg: new Uint8Array([0xff, 0xd8, 0xff]), shotAt: "2026-12-01T00:00:00Z" };
          return { id, exists: true, data: () => data, get: (field: string) => (data as Record<string, unknown>)[field] };
        }
        return photos.doc(id).get();
      },
    }),
  };
  const collections = {
    outreach_prospects: collectionOf(db),
    outreach_meta: collectionOf(meta),
    outreach_previews: collectionOf(previewDocs),
    outreach_preview_photos: photoCollection,
    outreach_feature_requests: collectionOf(requestDocs),
  };
  type Ref = ReturnType<(typeof collections)["outreach_meta"]["doc"]>;
  const tx = {
    get: (r: Ref) => r.get(),
    update: (r: Ref, data: Record<string, unknown>) => r.update(data),
    set: (r: Ref, data: Record<string, unknown>) => r.set(data),
  };
  return {
    initFirebaseAdmin: () => ({
      collection: (name: keyof typeof collections) => collections[name],
      runTransaction: (fn: (t: typeof tx) => unknown) => fn(tx),
    }),
  };
});

// Outside Next.js there is no data cache: kept searches run every time (images.ts).
vi.mock("next/cache", () => ({ unstable_cache: <T>(fn: T) => fn }));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({
      sendMail: async (message: { to: string; text: string }) => {
        if (mail.fail) throw new Error("SMTP down");
        mail.sent.push(message);
      },
    }),
  },
}));

// The spreadsheet, the site engine, GitHub's Git Data API and GitHub Pages.
vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
  const url = String(input);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (url === "https://sheet.test/exec") {
    const req = JSON.parse(String(init?.body));
    if (req.action === "update") {
      net.updates.push(...req.updates);
      return json({ results: req.updates.map(() => true) });
    }
    return json({ headers: net.headers, rows: net.rows });
  }
  if (url === "https://engine.test/build") {
    net.builds.push(JSON.parse(String(init?.body)));
    return net.job ? json({ job: net.job }, 202) : new Response(null, { status: 202 });
  }
  if (url === "https://engine.test/revise") {
    net.revisions.push(JSON.parse(String(init?.body)));
    return net.reviseError ? json({ error: net.reviseError }, 502) : json({ job: { stage: "revise", batch: "r1" } }, 202);
  }
  if (url === "https://engine.test/poll") {
    net.polls.push(JSON.parse(String(init?.body)));
    return json({ jobs: net.pollAnswer });
  }
  if (url === "https://api.github.com/repos/Navegaid/previews/dispatches") {
    net.dispatches++;
    return new Response(null, { status: 204 });
  }
  if (url.startsWith("https://api.github.com/repos/Navegaid/previews/git/")) {
    const route = url.slice("https://api.github.com/repos/Navegaid/previews/git/".length);
    if (route.startsWith("ref/")) return json({ object: { sha: "head" } });
    if (route.startsWith("commits/")) return json({ tree: { sha: "tree0" } });
    if (route === "trees") {
      for (const file of JSON.parse(String(init?.body)).tree) {
        if (file.sha === null) net.github.delete(file.path);
        else net.github.set(file.path, file.content);
      }
      return json({ sha: "tree1" });
    }
    if (route === "commits") return json({ sha: "c1", html_url: "https://github.com/Navegaid/previews/commit/c1" });
    if (route.startsWith("refs/")) return json({});
    if (route.startsWith("trees/")) return json({ tree: [...net.github.keys()].map((path) => ({ path, type: "blob" })), truncated: false });
  }
  const file = url.match(/^https:\/\/api\.github\.com\/repos\/Navegaid\/previews\/contents\/(.+)\?ref=main$/);
  if (file) {
    const text = net.github.get(file[1]);
    return text === undefined ? new Response("not found", { status: 404 }) : new Response(text);
  }
  if (url.startsWith("https://pixabay.com/api/?")) {
    net.pixabay.push(url);
    if (new URL(url).searchParams.get("q")?.includes("zzz")) return json({ total: 0, totalHits: 0, hits: [] });
    return json({
      total: 2,
      totalHits: 2,
      hits: [
        {
          id: 1,
          pageURL: "https://pixabay.com/photos/rose-1/",
          tags: "rose",
          user: "anna",
          previewURL: "https://cdn.pixabay.com/photo/2024/03/08/12/34/rose-1_150.jpg",
          webformatURL: "https://pixabay.com/get/g1_640.jpg",
          webformatWidth: 640,
          webformatHeight: 427,
          largeImageURL: "https://pixabay.com/get/g1_1280.jpg",
          imageWidth: 4000,
          imageHeight: 2667,
        },
        { id: 2, previewURL: "https://pixabay.com/get/odd.jpg" }, // no file on the CDN: left out
      ],
    });
  }
  if (url === "https://cdn.pixabay.com/photo/2024/03/08/12/34/rose-1_640.jpg") {
    return new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/jpeg" } });
  }
  if (url.startsWith("https://open-api.saleshandy.com/v1/")) {
    const route = url.slice("https://open-api.saleshandy.com/v1/".length);
    if (route === "sequences/prospects/import-with-field-name") {
      if (sh.importResult === "down") throw new TypeError("fetch failed");
      const body = JSON.parse(String(init?.body));
      sh.imports.push({ key: new Headers(init?.headers).get("x-api-key"), body });
      if (sh.importResult === "ok") {
        const email = body.prospectList[0].Email;
        const known = sh.enrolled.get(email) ?? { id: `sh-${sh.enrolled.size + 1}`, sequences: [] };
        sh.enrolled.set(email, { ...known, sequences: [...known.sequences, { stepId: body.stepId, title: "Prototype builder" }] });
      }
      return json({ message: "Prospect import has started successfully.", payload: { requestId: "r1" } }, 201);
    }
    if (route === "prospects/import-status/r1") {
      if (sh.importResult === "pending") return json({ payload: { isCompleted: false } });
      const report = "https://leo-edge.saleshandy.com/contacts/export-prospect/file?fileName=report.csv";
      return json({ payload: sh.importResult === "rejected" ? { isCompleted: true, failedProspectsURL: report } : { isCompleted: true } });
    }
    const search = route.match(/^prospects\?search=([^&]+)/);
    if (search) {
      const email = decodeURIComponent(search[1]);
      const p = sh.enrolled.get(email);
      return json({ payload: p ? [{ id: p.id, email }] : [] });
    }
    const minimal = route.match(/^prospects\/([^/]+)\/minimal\/sequences$/);
    if (minimal) {
      const p = [...sh.enrolled.values()].find((e) => e.id === minimal[1]);
      return json({ payload: (p?.sequences ?? []).map((s) => ({ stepId: s.stepId, step: { sequence: { title: s.title } } })) });
    }
  }
  if (url.startsWith("https://leo-edge.saleshandy.com/")) {
    return new Response("email,failed_reason\nowner@rosen-atelier.at,Prospect is unsubscribed\n");
  }
  return new Response("not found", { status: 404 });
});

import { NextRequest } from "next/server";
import { GET as searchImages } from "@/app/api/outreach/images/route";
import { GET as getPhoto } from "@/app/api/outreach/images/photo/route";
import { config } from "./config";
import {
  approveAndSend,
  archiveProspect,
  checkLive,
  collectSites,
  rebuildProspect,
  receiveSite,
  restoreProspect,
  reviseProspect,
  runGeneration,
  runRevision,
  saveDraft,
  moveToPrivateLink,
  renewLink,
  skipProspect,
  startQueued,
  syncLeads,
  takeDownGithubLink,
  takeDownLink,
  unblockSend,
} from "./pipeline";
import { GET as servePreview, POST as postToPreview } from "@/app/p/[token]/[[...file]]/route";
import { deleteFeatureRequest, MAX_PER_PREVIEW } from "./featureRequests";
import { GET as photoQueueRoute } from "@/app/api/outreach/preview-photos/route";
import { POST as postPhoto } from "@/app/api/outreach/preview-photos/[id]/route";
import { widerSearches } from "./images";
import { draftEmail, OPT_OUT, parseDraft, personalLine, ratingLine } from "./outreach";
import { importWait } from "./saleshandy";
import { deleteGithubSites, readSite } from "./publish";
import { forVisitors } from "./previewPage";
import { sign } from "./siteEngine";
import { getProspect, listChangedSince, listProspects } from "./store";
import { costTotals, formatCost, mergeProspects } from "@/app/[locale]/admin/_components/OutreachPanel";

const row = (name: string, maps: string, website = "") => [name, "Wien", "Hauptstraße 1", "owner@rosen-atelier.at", maps, website];

/** The site engine's signed callback, as it sends it. */
function callback(payload: object, secret = "engine-secret") {
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  return receiveSite(body, timestamp, sign(timestamp, body, secret));
}

const SITE = { "index.html": "<h1>Rosen</h1>", "styles.css": "h1{}", "script.js": "" };

beforeEach(() => {
  db.clear();
  requestDocs.clear();
  meta.clear();
  net.job = null;
  net.polls = [];
  net.pollAnswer = {};
  net.headers = HEADERS;
  net.updates = [];
  mail.sent = [];
  mail.fail = false;
  sh.imports = [];
  sh.enrolled.clear();
  sh.importResult = "ok";
  net.builds = [];
  net.pushed.clear();
  photoDocs.clear();
  net.github.clear();
  net.dispatches = 0;
  net.live = false;
  net.shot = true;
  net.revisions = [];
  net.reviseError = null;
  net.pixabay = [];
});

/** A prospect whose site is published and live on Pages, ready for review. */
async function reviewed(files: Record<string, string> = SITE) {
  net.rows = [row("Rosen Atelier", "https://maps.test/1")];
  await syncLeads();
  const id = "rosen-atelier-wien";
  await callback({ id, files });
  net.live = true;
  return checkLive((await getProspect(id))!);
}

describe("outreach pipeline", () => {
  it("imports each business without a website once and sends the batch to the site engine", async () => {
    net.rows = [
      row("Rosen Atelier", "https://maps.test/1"),
      row("Has A Site", "https://maps.test/2", "https://example.com"),
      row("Rosen Atelier", "https://maps.test/1"), // the same business twice
      row("Rosen Atelier", "https://maps.test/3"), // another shop with the same name in the same city
    ];
    const first = await syncLeads();
    expect(first.added).toBe(2);
    expect(first.generate.map((p) => p.id)).toEqual(["rosen-atelier-wien", "rosen-atelier-wien-2"]);
    await Promise.all(first.generate.map(runGeneration));
    expect(net.builds.map((b) => b.id)).toEqual(["rosen-atelier-wien", "rosen-atelier-wien-2"]);

    // Rows moved: still the same prospects, and nothing goes to the engine twice.
    net.rows = [row("Rosen Atelier", "https://maps.test/3"), row("Rosen Atelier", "https://maps.test/1")];
    const second = await syncLeads();
    expect(second).toMatchObject({ added: 0, generate: [] });
    expect((await listProspects()).map((p) => p.status)).toEqual(["generating", "generating"]);
  });

  it("queues past GENERATE_BATCH_SIZE and starts the longest-waiting one when a build finishes", async () => {
    const size = config.batchSize;
    config.batchSize = 2;
    try {
      net.rows = [row("A One", "https://maps.test/1"), row("B Two", "https://maps.test/2"), row("C Three", "https://maps.test/3")];
      const first = await syncLeads();
      expect(first.generate.map((p) => p.id)).toEqual(["a-one-wien", "b-two-wien"]);
      expect(first.generate[0].buildStartedAt).toEqual(expect.any(String));
      expect(first.queued).toBe(1);
      expect(net.updates).toContainEqual({ id: "c-three-wien", set: { Status: "Queued" } });
      expect(await startQueued()).toEqual([]); // both slots taken

      await callback({ id: "a-one-wien", files: SITE });
      expect(await getProspect("a-one-wien")).toMatchObject({ status: "ready", generatedAt: expect.any(String) });
      expect((await startQueued()).map((p) => p.id)).toEqual(["c-three-wien"]);
      expect(net.updates.at(-1)).toEqual({ id: "c-three-wien", set: { Status: "Building" } });
    } finally {
      config.batchSize = size;
    }
  });

  it("refreshes with what changed and the builds, and reads the queue only for a free slot", async () => {
    const size = config.batchSize;
    config.batchSize = 2;
    try {
      net.rows = [row("A One", "https://maps.test/1"), row("B Two", "https://maps.test/2"), row("C Three", "https://maps.test/3")];
      await syncLeads();
      const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
      for (const doc of db.values()) doc.updatedAt = hourAgo;
      const asOf = new Date();
      const shown = await listProspects();

      reads.docs = 0;
      expect(await startQueued()).toEqual([]); // both slots build: the queued one isn't read
      expect(reads.docs).toBe(2);

      await callback({ id: "a-one-wien", files: SITE });
      reads.docs = 0;
      const changed = await listChangedSince(asOf);
      expect(changed.map((p) => [p.id, p.status])).toEqual([["a-one-wien", "ready"], ["b-two-wien", "generating"]]);
      expect(reads.docs).toBe(2); // not the queued one, unchanged since
      expect(mergeProspects(shown, changed).map((p) => [p.id, p.status])).toEqual([
        ["a-one-wien", "ready"],
        ["b-two-wien", "generating"],
        ["c-three-wien", "new"],
      ]);

      reads.docs = 0;
      expect((await startQueued()).map((p) => p.id)).toEqual(["c-three-wien"]);
      expect(reads.docs).toBe(2); // one build, one queued
    } finally {
      config.batchSize = size;
    }
  });

  it("adds prospects but builds nothing while the site engine isn't set up", async () => {
    const { url } = config.siteEngine;
    config.siteEngine.url = undefined;
    try {
      net.rows = [row("Rosen Atelier", "https://maps.test/1")];
      expect(await syncLeads()).toMatchObject({ added: 1, generate: [], engineReady: false });
      expect((await listProspects()).map((p) => p.status)).toEqual(["new"]);
      expect(net.builds).toEqual([]);
    } finally {
      config.siteEngine.url = url;
    }
    // Once it is set up, the next Sync sends the waiting prospect.
    expect((await syncLeads()).generate.map((p) => p.id)).toEqual(["rosen-atelier-wien"]);
  });

  it("takes only rows the sheet's checks passed and writes Lead ID and Status back", async () => {
    net.headers = ["Lead ID", ...HEADERS, "Missing info", "Compliance check", "Status"];
    const lead = (id: string, name: string, maps: string, info: string, compliance: string, status = "") =>
      [id, ...row(name, maps), info, compliance, status];
    net.rows = [
      lead("", "Rosen Atelier", "https://maps.test/1", "Complete", "OK", "Error: old run"),
      lead("L-7", "Bäckerei Huber", "https://maps.test/2", "complete", "ok"),
      lead("", "No Phone", "https://maps.test/3", "Missing phone", "OK"),
      lead("", "Blocked", "https://maps.test/4", "Complete", "Do not contact"),
    ];
    const { added, generate } = await syncLeads();
    expect(added).toBe(2);
    expect(generate.map((p) => p.id)).toEqual(["rosen-atelier-wien", "backerei-huber-wien"]);
    expect(net.updates).toEqual([
      // By row number, guarded: only while row 2 still holds this lead without an id.
      { row: 2, expect: { lead_id: "", business_name: "Rosen Atelier" }, set: { "Lead ID": "rosen-atelier-wien" } },
      { id: "rosen-atelier-wien", set: { Status: "Building" } },
      { id: "L-7", set: { Status: "Building" } }, // the sheet's own Lead ID
    ]);
    // Our own Status column never reaches the site engine.
    await runGeneration(generate[0]);
    expect(net.builds[0].row).not.toHaveProperty("status");

    await callback({ id: "backerei-huber-wien", error: "no photos" });
    expect(net.updates.at(-1)).toEqual({ id: "L-7", set: { Status: "Error: no photos" } });
  });

  it("keeps a batch engine's job, polls at most once a minute and waits 25 hours", async () => {
    net.job = { stage: "first", batch: "b1" };
    net.rows = [row("Rosen Atelier", "https://maps.test/1")];
    const id = "rosen-atelier-wien";
    await Promise.all((await syncLeads()).generate.map(runGeneration));
    expect((await getProspect(id))!.engineJob).toBe('{"stage":"first","batch":"b1"}');

    // The engine started the fix pass: its new job is kept.
    net.pollAnswer = { [id]: { stage: "fix", batch: "b2", first: "b1" } };
    await collectSites();
    expect(net.polls).toEqual([{ builds: [{ id, row: expect.objectContaining({ business_name: "Rosen Atelier" }), job: net.job }] }]);
    expect(JSON.parse((await getProspect(id))!.engineJob!)).toEqual({ stage: "fix", batch: "b2", first: "b1" });

    await collectSites(); // within the minute: no second poll
    expect(net.polls).toHaveLength(1);
    meta.clear();
    net.pollAnswer = {};
    await collectSites();
    expect(net.polls[1].builds[0].job).toEqual({ stage: "fix", batch: "b2", first: "b1" });

    // Four hours on, a batch build is still waiting (a build without a job would read as failed).
    db.set(id, { ...db.get(id), updatedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString() });
    expect((await getProspect(id))!.status).toBe("generating");
    db.set(id, { ...db.get(id), updatedAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString() });
    expect((await getProspect(id))!.status).toBe("failed");
  });

  it("points published image lookups at the image service, with no key in the page", async () => {
    const script = [
      'const PIXABAY_KEY = "__PIXABAY_API_KEY__";',
      "const url = `https://pixabay.com/api/?key=${PIXABAY_KEY}&q=${q}&per_page=10`;",
      'const old = "pix-key";', // a key written into an older page
    ].join("\n");
    const { id } = await reviewed({ ...SITE, "script.js": script });
    const published = net.pushed.get(`${id}/script.js`)!;
    expect(published).toBe(
      [
        'const PIXABAY_KEY = "navegaid-images";',
        "const url = `https://www.navegaid.com/api/outreach/images?key=${PIXABAY_KEY}&q=${q}&per_page=10`;",
        'const old = "navegaid-images";',
      ].join("\n"),
    );
    // A revision gets the files as the engine wrote them (the placeholder back, not our key).
    expect((await readSite(id))["script.js"]).toBe(script.replace('"pix-key"', '"__PIXABAY_API_KEY__"'));
  });

  it("answers Pixabay's search from the server's key, keeps it, and serves the photos from this site", async () => {
    const page = "https://www.navegaid.com/api/outreach/images?key=navegaid-images&q=Rose%20Bouquet&image_type=photo&orientation=horizontal&safesearch=true&per_page=10";
    const res = await searchImages(new NextRequest(page));
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toBe("public, max-age=86400, s-maxage=2592000, stale-while-revalidate=86400");
    const photo = (size: number) =>
      `https://www.navegaid.com/api/outreach/images/photo?p=2024%2F03%2F08%2F12%2F34%2Frose-1_${size}.jpg`;
    expect(await res.json()).toEqual({
      total: 1,
      totalHits: 1,
      hits: [
        {
          id: 1,
          pageURL: "https://pixabay.com/photos/rose-1/",
          tags: "rose",
          user: "anna",
          webformatWidth: 640,
          webformatHeight: 427,
          imageWidth: 4000,
          imageHeight: 2667,
          previewURL: photo(150),
          webformatURL: photo(640),
          largeImageURL: photo(1280),
        },
      ],
    });
    const asked = new URL(net.pixabay[0]).searchParams;
    expect(Object.fromEntries(asked)).toEqual({
      key: "pix-key",
      q: "rose bouquet",
      orientation: "horizontal",
      image_type: "photo",
      safesearch: "true",
      per_page: "20",
    });
    // The same search again (any per_page) is answered from memory: Pixabay asks for 24 hours of caching.
    await searchImages(new NextRequest(page.replace("per_page=10", "per_page=3")));
    expect(net.pixabay).toHaveLength(1);
    expect((await searchImages(new NextRequest("https://www.navegaid.com/api/outreach/images?q="))).status).toBe(400);

    const image = await getPhoto(new NextRequest(photo(640)));
    expect(image.status).toBe(200);
    expect(image.headers.get("content-type")).toBe("image/jpeg");
    expect(image.headers.get("cache-control")).toBe("public, max-age=31536000, s-maxage=31536000, immutable");
    expect([...new Uint8Array(await image.arrayBuffer())]).toEqual([1, 2, 3]);
    // A size Pixabay doesn't have falls back to 640 px; a photo it doesn't have at all is a 404.
    const large = await getPhoto(new NextRequest(photo(1280)));
    expect([large.status, [...new Uint8Array(await large.arrayBuffer())]]).toEqual([200, [1, 2, 3]]);
    const gone = "https://www.navegaid.com/api/outreach/images/photo?p=2024%2F03%2F08%2F12%2F34%2Fgone-9_640.jpg";
    expect((await getPhoto(new NextRequest(gone))).status).toBe(404);
    const elsewhere = "https://www.navegaid.com/api/outreach/images/photo?p=..%2F..%2Fsecret_640.jpg";
    expect((await getPhoto(new NextRequest(elsewhere))).status).toBe(400);
  });

  it("widens a search that finds nothing, so a photo slot isn't left empty", async () => {
    // At most two calls beyond the one asked: the route is public.
    expect(widerSearches("florist rose bouquet", "horizontal")).toEqual([
      ["florist rose bouquet", "horizontal"],
      ["bouquet", "all"],
      ["minimal interior", "all"],
    ]);
    expect(widerSearches("bouquet", "all")).toEqual([
      ["bouquet", "all"],
      ["minimal interior", "all"],
    ]);
    const res = await searchImages(new NextRequest("https://www.navegaid.com/api/outreach/images?q=zzz%20peony&orientation=vertical"));
    expect((await res.json()).hits.map((h: { id: number }) => h.id)).toEqual([1]);
    const asked = net.pixabay.map((u) => `${new URL(u).searchParams.get("q")}|${new URL(u).searchParams.get("orientation")}`);
    expect(asked).toEqual(["zzz peony|vertical", "peony|all"]);
  });

  it("revises a published site with the engine's exact edits and keeps the reviewer's email", async () => {
    const p = await reviewed();
    const draft = { ...p.email!, subject: "A new website for Rosen Atelier" };
    await saveDraft(p.id, draft);
    await expect(reviseProspect(p.id, { instruction: "ok" })).rejects.toThrow(/Describe the change/);

    const revision = await reviseProspect(p.id, { instruction: "  Put the city in the headline " });
    expect(revision.p).toMatchObject({ status: "generating", liveAt: expect.any(String), revisions: [{ state: "running" }] });
    expect(net.updates.at(-1)).toEqual({ id: p.id, set: { Status: "Revising" } });
    await expect(approveAndSend(p.id, draft)).rejects.toThrow(/approval/); // sending waits
    await runRevision(revision);
    expect(net.revisions).toEqual([
      { id: p.id, row: expect.any(Object), files: expect.objectContaining({ "styles.css": "h1{}" }), instruction: "Put the city in the headline" },
    ]);
    // The engine's job is polled like a build's.
    await collectSites();
    expect(net.polls[0].builds[0].job).toEqual({ stage: "revise", batch: "r1" });

    const edits = [{ file: "index.html", find: "<h1>Rosen</h1>", replace: "<h1>Rosen, Wien</h1>" }];
    expect(await callback({ id: p.id, edits, note: "The headline names the city." })).toMatchObject({ status: 200 });
    expect(net.pushed.get(`${p.id}/index.html`)).toBe("<h1>Rosen, Wien</h1>");
    const after = (await getProspect(p.id))!;
    expect(after).toMatchObject({ status: "ready", liveAt: null, engineJob: null, email: draft, error: null });
    expect(after.revisions).toEqual([
      expect.objectContaining({ instruction: "Put the city in the headline", state: "done", note: "The headline names the city." }),
    ]);
    expect(after.generatedAt).toBe(after.publishedAt);
    expect(net.updates.at(-1)).toEqual({ id: p.id, set: { Status: "Ready for review", "Preview link": after.previewUrl } });
    expect((await callback({ id: p.id, edits })).status).toBe(409); // nothing is waiting any more
  });

  it("keeps what Claude cost per build and revision, failed ones too, and the prospect's total", async () => {
    net.rows = [row("Rosen Atelier", "https://maps.test/1")];
    await syncLeads();
    const id = "rosen-atelier-wien";
    await callback({ id, files: SITE, cost: { usd: 0.61, steps: [{ step: "build", model: "claude-sonnet-5-5", usd: 0.61 }] } });
    expect(await getProspect(id)).toMatchObject({ buildCost: { usd: 0.61 }, spent: { usd: 0.61 } });

    await runRevision(await reviseProspect(id, { instruction: "Put the city in the headline" }));
    const edits = [{ file: "index.html", find: "<h1>Rosen</h1>", replace: "<h1>Rosen, Wien</h1>" }];
    await callback({ id, edits, note: "The headline names the city.", cost: { usd: 0.15 } });
    let p = (await getProspect(id))!;
    expect(p.revisions!.at(-1)).toMatchObject({ state: "done", cost: { usd: 0.15 } });
    expect(p).toMatchObject({ buildCost: { usd: 0.61 }, spent: { usd: 0.76 } });

    // A revision Claude answered without a change is billed too; a model without a price marks the total partial.
    await runRevision(await reviseProspect(id, { instruction: "Add a booking widget" }));
    await callback({ id, error: "Claude made no change: no widgets", cost: { usd: 0.02, partial: true } });
    p = (await getProspect(id))!;
    expect(p.revisions!.at(-1)).toMatchObject({ state: "failed", cost: { usd: 0.02, partial: true } });
    expect(p.spent).toEqual({ usd: 0.78, partial: true });

    // A cost that isn't one adds nothing.
    await runRevision(await reviseProspect(id, { instruction: "Shorter footer" }));
    await callback({ id, error: "Claude made no change", cost: { usd: "0.5" } });
    expect((await getProspect(id))!.spent).toEqual({ usd: 0.78, partial: true });

    const other = { ...p, id: "other", buildCost: { usd: 0.39 }, spent: { usd: 0.39 } };
    const unbuilt = { ...p, id: "new", buildCost: null, spent: null };
    expect(costTotals([p, other, unbuilt])).toEqual({
      spent: { usd: 1.17, partial: true },
      builds: 2,
      perBuild: { usd: 0.5 },
    });
    expect([formatCost({ usd: 0.5 }), formatCost({ usd: 0.0042 }), formatCost({ usd: 1.17, partial: true }), formatCost(null)]).toEqual([
      "$0.50",
      "$0.0042",
      "≥ $1.17",
      null,
    ]);
  });

  it("leaves the site as it was when a revision fails, can't start, or never comes back", async () => {
    const p = await reviewed();
    const before = net.pushed.get(`${p.id}/index.html`);

    // Edits that don't match the published files exactly.
    await runRevision(await reviseProspect(p.id, { instruction: "Change the headline" }));
    await callback({ id: p.id, edits: [{ file: "index.html", find: "<h2>", replace: "<h3>" }] });
    let now = (await getProspect(p.id))!;
    expect(now).toMatchObject({ status: "ready", liveAt: p.liveAt, error: null });
    expect(now.revisions!.at(-1)).toMatchObject({ state: "failed", error: "Edit 1 of 1 doesn't match index.html. Nothing was changed." });
    expect(net.pushed.get(`${p.id}/index.html`)).toBe(before);

    // The engine says why it made no change.
    await runRevision(await reviseProspect(p.id, { instruction: "Add a booking widget" }));
    await callback({ id: p.id, error: "Claude made no change: AGENTS.md allows no third-party widgets" });
    expect((await getProspect(p.id))!.revisions!.at(-1)).toMatchObject({ state: "failed", error: expect.stringMatching(/no third-party/) });

    // The engine refuses the request: the reviewer sees its reason.
    net.reviseError = "Claude API error: credit balance too low";
    await runRevision(await reviseProspect(p.id, { instruction: "Change the colours" }));
    now = (await getProspect(p.id))!;
    expect(now.status).toBe("ready");
    expect(now.revisions!.at(-1)).toMatchObject({
      state: "failed",
      error: "Not started: The site engine answered HTTP 502: Claude API error: credit balance too low",
    });

    // No answer within 25 hours: back to review, site unchanged.
    net.reviseError = null;
    await runRevision(await reviseProspect(p.id, { instruction: "Shorter footer" }));
    db.set(p.id, { ...db.get(p.id), updatedAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString() });
    now = (await getProspect(p.id))!;
    expect(now.status).toBe("ready");
    expect(now.revisions!.map((r) => r.state)).toEqual(["failed", "failed", "failed", "failed"]);
    expect(net.pushed.get(`${p.id}/index.html`)).toBe(before);
    await approveAndSend(p.id, now.email); // the site as it was can still go out
    expect(mail.sent).toHaveLength(1);
  });

  it("publishes a signed site, waits for its photo, then sends the reviewed email exactly once", async () => {
    net.rows = [row("Rosen Atelier", "https://maps.test/1")];
    await syncLeads();
    const id = "rosen-atelier-wien";

    expect((await callback({ id, files: SITE }, "wrong-secret")).status).toBe(401);
    expect(await callback({ id, files: SITE })).toMatchObject({ status: 200 });
    // Kept as the engine wrote it; visitors get it through previewPage.ts (noindex, banner, no reviews).
    expect(net.pushed.get(`${id}/index.html`)).toBe(SITE["index.html"]);
    expect(net.dispatches).toBe(1); // the Screenshots workflow is asked for the email's photo
    // A second callback for the same build is refused: the prospect is no longer waiting.
    expect((await callback({ id, files: SITE })).status).toBe(409);

    let p = (await getProspect(id))!;
    expect(p).toMatchObject({ status: "ready", previewUrl: expect.stringMatching(/^https:\/\/www\.navegaid\.com\/p\/[A-Za-z0-9_-]{22}\/$/), liveAt: null });
    expect(p.email!.body).toContain(p.previewUrl);
    // A cold email carries a postal address; the way out is added when it goes out (OPT_OUT).
    expect(p.email!.body).toMatch(/Nicosia, Cyprus$/);
    expect(p.email!.body).not.toContain(OPT_OUT);
    expect(net.updates.at(-1)).toEqual({ id, set: { Status: "Ready for review", "Preview link": p.previewUrl } });
    await expect(approveAndSend(id, p.email)).rejects.toThrow(/photo/);

    // The page is served, but the email's photo of it isn't taken yet: still waiting.
    net.live = true;
    net.shot = false;
    p = await checkLive(p);
    expect(p.liveAt).toBeNull();
    await expect(approveAndSend(id, p.email)).rejects.toThrow(/photo/);

    net.shot = true;
    p = await checkLive(p);
    expect(p.liveAt).not.toBeNull();

    expect(await approveAndSend(id, p.email)).toBe("Email sent.");
    expect(mail.sent.map((m) => m.to)).toEqual(["owner@rosen-atelier.at"]);
    // Without Saleshandy, SMTP adds the opt-out line Saleshandy would have added.
    expect(mail.sent[0].text).toBe(`${p.email!.body}\n\n${OPT_OUT}`);
    // The link works for 7 days from the send.
    const expires = Date.parse(String(previewDocs.get(id)!.expiresAt));
    expect(expires - Date.now()).toBeGreaterThan(6.9 * 24 * 60 * 60 * 1000);
    expect(expires - Date.now()).toBeLessThanOrEqual(7 * 24 * 60 * 60 * 1000);
    expect(net.updates.at(-1)).toEqual({ id, set: { Status: `Sent ${new Date().toISOString().slice(0, 10)}` } });
    await expect(approveAndSend(id, p.email)).rejects.toThrow(/approval/);
    await expect(skipProspect(id)).rejects.toThrow(/already contacted/);
    expect(mail.sent).toHaveLength(1);
  });

  it("frees a failed send, blocks an unfinished one until a person clears it, and rebuilds stale builds", async () => {
    net.rows = [row("Rosen Atelier", "https://maps.test/1")];
    await syncLeads();
    const id = "rosen-atelier-wien";
    await callback({ id, files: SITE });
    net.live = true;
    const p = await checkLive((await getProspect(id))!);

    mail.fail = true;
    await expect(approveAndSend(id, p.email)).rejects.toThrow("SMTP down");
    expect(await getProspect(id)).toMatchObject({ status: "ready", sentAt: null, error: "Not sent: SMTP down" });

    // A send that stopped half way (sentAt left behind) blocks sending until someone checks the sent mail.
    db.set(id, { ...db.get(id), sentAt: new Date().toISOString() });
    mail.fail = false;
    await expect(approveAndSend(id, p.email)).rejects.toThrow(/didn't finish/);
    await unblockSend(id);
    await approveAndSend(id, (await getProspect(id))!.email);
    expect(mail.sent).toHaveLength(1);
    await expect(rebuildProspect(id)).rejects.toThrow(/Only a failed build/);

    // A build the engine never sent back reads as failed after 3 hours; Sync leaves it, Rebuild sends it again.
    net.rows.push(row("Bäckerei Huber", "https://maps.test/9"));
    await syncLeads();
    const stale = "backerei-huber-wien";
    db.set(stale, { ...db.get(stale), updatedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString() });
    expect((await getProspect(stale))!.status).toBe("failed");
    expect((await syncLeads()).generate).toEqual([]);
    expect((await rebuildProspect(stale)).map((x) => x.id)).toEqual([stale]);
    expect(await getProspect(stale)).toMatchObject({ status: "generating", error: null, engineJob: null });
    expect(net.updates.slice(-2)).toEqual([
      { id: stale, set: { Status: "Queued" } },
      { id: stale, set: { Status: "Building" } },
    ]);
  });

  it("deletes into the archive, keeps everything and the site, Sync leaves it there, Restore puts it back", async () => {
    net.rows = [row("Rosen Atelier", "https://maps.test/1")];
    await syncLeads();
    const id = "rosen-atelier-wien";
    await expect(archiveProspect(id)).rejects.toThrow(/being built/); // its build would race the delete
    await callback({ id, files: SITE });
    const before = (await getProspect(id))!;

    await archiveProspect(id);
    expect(await getProspect(id)).toMatchObject({ status: "archived", archivedFrom: "ready", email: before.email, previewUrl: before.previewUrl });
    expect(net.pushed.has(`${id}/index.html`)).toBe(true);
    expect(net.updates.at(-1)).toEqual({ id, set: { Status: "Archived" } });
    await expect(archiveProspect(id)).rejects.toThrow(/already in the archive/);
    await expect(skipProspect(id)).rejects.toThrow(/Restore it first/);

    expect((await syncLeads()).added).toBe(0);
    expect((await getProspect(id))!.status).toBe("archived");

    await restoreProspect(id);
    expect(await getProspect(id)).toMatchObject({ status: "ready", archivedFrom: null, archivedAt: null, email: before.email });
    expect(net.updates.at(-1)).toEqual({ id, set: { Status: "Ready for review" } });
  });

  it("restores a contacted prospect as sent, so it can't be emailed twice", async () => {
    net.rows = [row("Rosen Atelier", "https://maps.test/1")];
    await syncLeads();
    const id = "rosen-atelier-wien";
    await callback({ id, files: SITE });
    net.live = true;
    const p = await checkLive((await getProspect(id))!);
    await approveAndSend(id, p.email);

    await archiveProspect(id);
    await restoreProspect(id);
    expect((await getProspect(id))!.status).toBe("sent");
    expect(net.updates.at(-1)).toEqual({ id, set: { Status: `Sent ${new Date().toISOString().slice(0, 10)}` } });
  });
});

describe("sending through Saleshandy", () => {
  const saved = { ...config.saleshandy };
  const wait = { ...importWait };
  beforeEach(() => {
    Object.assign(config.saleshandy, { apiKey: "sh-key", stepId: "step-1" });
    Object.assign(importWait, { pollMs: 0, polls: 2 });
  });
  afterEach(() => {
    Object.assign(config.saleshandy, saved);
    Object.assign(importWait, wait);
  });

  it("queues the reviewed email in the sequence, as written, instead of sending it over SMTP", async () => {
    const p = await reviewed();
    expect(await approveAndSend(p.id, p.email)).toMatch(/^Queued in Saleshandy/);

    expect(sh.imports).toEqual([
      {
        key: "sh-key",
        body: {
          prospectList: [
            {
              Email: "owner@rosen-atelier.at",
              Company: "Rosen Atelier",
              "Email Subject": p.email!.subject,
              // No Email Body: the HTML step never shows it, and with it Saleshandy dropped Personal Line 1 and AI Score.
              "Preview Link": p.previewUrl,
              "Personal Line 1": "", // the sample sheet has no rating: "on Google but couldn't find…"
            },
          ],
          stepId: "step-1",
          conflictAction: "overwrite",
          verifyProspects: false,
        },
      },
    ]);
    // Saleshandy drops every field after Preview Link, so it has to come last.
    expect(Object.keys((sh.imports[0].body.prospectList as Record<string, string>[])[0]).at(-1)).toBe("Preview Link");
    expect(mail.sent).toEqual([]);
    expect(await getProspect(p.id)).toMatchObject({ status: "sent", saleshandyId: "sh-1", error: null });
    expect(net.updates.at(-1)).toEqual({ id: p.id, set: { Status: `Sent ${new Date().toISOString().slice(0, 10)}` } });
    await expect(approveAndSend(p.id, p.email)).rejects.toThrow(/approval/);
  });

  it("refuses HTML, and an address already in a sequence, before anything is queued", async () => {
    const p = await reviewed();
    // Saleshandy blanks every field of an email with HTML in it.
    await expect(approveAndSend(p.id, { ...p.email, body: `<p>${p.email!.body}</p>` })).rejects.toThrow(/Remove the < and >/);
    expect(await getProspect(p.id)).toMatchObject({ status: "ready", sentAt: null });

    // Its pending email there would get this one's subject and body.
    sh.enrolled.set("owner@rosen-atelier.at", { id: "sh-9", sequences: [{ stepId: "other", title: "AI readiness" }] });
    await expect(approveAndSend(p.id, p.email)).rejects.toThrow(/already in Saleshandy \(AI readiness\)/);
    expect(sh.imports).toEqual([]);
    expect(await getProspect(p.id)).toMatchObject({ status: "ready", sentAt: null, error: expect.stringMatching(/^Not sent:/) });
  });

  it("frees a send Saleshandy refused, and blocks one it may have queued until a person checks", async () => {
    const p = await reviewed();
    sh.importResult = "rejected";
    await expect(approveAndSend(p.id, p.email)).rejects.toThrow("Saleshandy didn't add it: Prospect is unsubscribed");
    expect(await getProspect(p.id)).toMatchObject({ status: "ready", sentAt: null });

    sh.importResult = "pending"; // no answer in time
    await expect(approveAndSend(p.id, p.email)).rejects.toThrow(/still importing it[\s\S]*Check whether owner@rosen-atelier.at/);
    expect(await getProspect(p.id)).toMatchObject({ status: "ready", sentAt: expect.any(String) });
    await expect(approveAndSend(p.id, p.email)).rejects.toThrow(/didn't finish/);

    await unblockSend(p.id);
    sh.importResult = "down"; // the request may have reached it
    await expect(approveAndSend(p.id, p.email)).rejects.toThrow(/No answer from Saleshandy/);
    expect(await getProspect(p.id)).toMatchObject({ sentAt: expect.any(String) });
  });
});

describe("the draft email", () => {
  const lead = (rating: string, reviews_count: string) =>
    ({ name: "Rosen Atelier", email: "owner@rosen-atelier.at", rating, reviews_count }) as Parameters<typeof draftEmail>[0];

  it("is plain text with the preview link, the Google rating when the sheet has one, and the postal address", () => {
    const draft = draftEmail(lead("4,8", "1.204"), "https://navegaid.github.io/previews/rosen/");
    expect(draft.subject).toBe("A website for Rosen Atelier");
    expect(draft.body).toContain("We came across Rosen Atelier on Google (rated 4.8 stars from 1204 reviews) but couldn't find");
    expect(draft.body).toContain("\n\nhttps://navegaid.github.io/previews/rosen/\n\n");
    expect(draft.body).toMatch(/Nicosia, Cyprus$/);
    expect(draft.body).not.toMatch(/[<>]/); // Saleshandy blanks HTML

    expect(draftEmail(lead("", ""), null).body).toContain("We came across Rosen Atelier on Google but couldn't find");
    expect(ratingLine(lead("4.5", ""))).toBe("4.5 stars");
    expect(ratingLine(lead("n/a", "12"))).toBeNull();
  });

  it("gives the HTML email a personal line with its own dashes, or nothing without a rating", () => {
    expect(personalLine(lead("4,8", "120"))).toBe("— rated 4.8 stars from 120 reviews —");
    expect(personalLine(lead("4.5", ""))).toBe("— rated 4.5 stars —");
    expect(personalLine(lead("", "120"))).toBe("");
  });

  it("writes the draft and personal line in the lead's language", () => {
    const de = { ...lead("4.8", "120"), language: "Deutsch" };
    expect(draftEmail(de, null).subject).toBe("Eine Website für Rosen Atelier");
    expect(draftEmail(de, null).body).toContain("bei Google (mit 4,8 Sternen aus 120 Bewertungen) entdeckt");
    expect(personalLine(de)).toBe("– mit 4,8 Sternen aus 120 Bewertungen –");
    expect(personalLine({ ...lead("4.5", ""), language: "Indonesian" })).toBe("— dengan rating 4,5 bintang —");
  });

  it("won't go to a test address, which can only bounce", () => {
    const draft = draftEmail(lead("", ""), "https://navegaid.github.io/previews/rosen/");
    for (const to of ["hallo@rosenatelier.test", "a@shop.example", "x@example.com", "x@mail.example.org", "y@host.invalid"]) {
      expect(() => parseDraft({ ...draft, to })).toThrow(/test address/);
    }
    expect(parseDraft({ ...draft, to: "owner@rosen-atelier.at" }).to).toBe("owner@rosen-atelier.at");
    expect(parseDraft({ ...draft, to: "team@examples.com" }).to).toBe("team@examples.com"); // only the reserved names
  });
});

describe("private preview links", () => {
  const tokenOf = (url: string | null) => url!.match(/\/p\/([A-Za-z0-9_-]{22})\/$/)![1];
  const open = (token: string, file: string[] = ["index.html"]) =>
    servePreview(new Request(`https://www.navegaid.com/p/${token}/${file.join("/")}`), { params: Promise.resolve({ token, file }) });
  const ask = (token: string, body: unknown, file = ["feature-request"]) =>
    postToPreview(
      new Request(`https://www.navegaid.com/p/${token}/${file.join("/")}`, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8", Origin: "null" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      { params: Promise.resolve({ token, file }) },
    );

  it("carries a Request a feature button whose form posts next to the page, in the page's language", () => {
    const html = forVisitors(PAGE, "Hen and Boar Family Butchers");
    expect(html).toContain("data-nvg-fr-open");
    expect(html).toContain(">Request a feature</h2>");
    expect(html).toContain('fetch("feature-request"');
    expect(html).toMatch(/<option value="other">Other \(your own\)<\/option>/);
    expect(html).toContain('name="customCategory"');
    const de = forVisitors(PAGE.replace('lang="en-GB"', 'lang="de"'), "Metzgerei Ennich");
    expect(de).toContain("Funktion wünschen");
    expect(de).toContain("Neue Funktion");
  });

  it("takes a visitor's feature request under its token, with its own category, until the link closes", async () => {
    const p = await reviewed({ ...SITE, "index.html": PAGE });
    const token = tokenOf(p.previewUrl);
    const sent = await ask(token, { name: " Helen ", email: "helen@henandboar.co.uk", category: "other", customCategory: "Online booking", message: "Let people book a table." });
    expect(sent.status).toBe(201);
    expect(sent.headers.get("Access-Control-Allow-Origin")).toBe("*"); // the sandboxed page reads the answer
    const [[id, doc]] = [...requestDocs];
    expect(doc).toMatchObject({ prospectId: p.id, token, name: "Helen", category: "other", customCategory: "Online booking", message: "Let people book a table." });

    // Checked before anything is stored.
    expect((await ask(token, { category: "feature", message: "" })).status).toBe(400);
    expect((await ask(token, { category: "other", message: "Something else" })).status).toBe(400); // names its category
    expect((await ask(token, { category: "pricing", message: "Cheaper" })).status).toBe(400);
    expect((await ask(token, { category: "design", message: "Darker", email: "nope" })).status).toBe(400);
    expect((await ask(token, { category: "design", message: "Darker", website: "spam.example" })).status).toBe(400); // honeypot
    expect((await ask(token, "not json")).status).toBe(400);
    expect((await ask(token, { category: "design", message: "x".repeat(9_000) })).status).toBe(413);
    expect((await ask(token, { category: "design", message: "Darker" }, ["index.html"])).status).toBe(404);
    expect((await ask("A".repeat(22), { category: "design", message: "Darker" })).status).toBe(404);
    expect(requestDocs.size).toBe(1);

    // Only the custom category of "other" is kept.
    expect((await ask(token, { category: "design", customCategory: "ignored", message: "Darker header" })).status).toBe(201);
    expect([...requestDocs.values()].find((d) => d.category === "design")).toMatchObject({ customCategory: "" });

    // A cap per preview.
    for (let i = requestDocs.size; i < MAX_PER_PREVIEW; i++) await ask(token, { category: "feature", message: `Idea ${i}` });
    expect((await ask(token, { category: "feature", message: "One more" })).status).toBe(429);

    expect(await deleteFeatureRequest(id)).toBe(true);
    expect(await deleteFeatureRequest(id)).toBe(false);
    expect(await deleteFeatureRequest("../../etc")).toBe(false);

    await takeDownLink(p.id);
    expect((await ask(token, { category: "feature", message: "Still there?" })).status).toBe(410);
  });


  const PAGE = `<!doctype html><html lang="en-GB"><head><title>Hen</title><meta name="robots" content="index"></head><body>
<nav><ul><li><a href="#reviews">Reviews</a></li><li><a href="#menu">Menu</a></li></ul></nav>
<section data-section="menu-preview" id="menu"><h2>Menu</h2><p>Sirloin Steak £8.50</p></section>
<section class="section reviews" data-section="testimonials" id="reviews"><p>Best butcher in Bristol! Helen R.</p></section>
<footer data-section="footer"><p>© 2026 Hen and Boar Family Butchers. All rights reserved.</p><p><a href="#legal">Privacy</a></p></footer>
<script type="application/json" id="build-brief">{"generated_content":["Testimonials"]}</script></body></html>`;

  it("shows visitors a concept, not the business's site: banner, no reviews, example prices, no copyright", () => {
    const html = forVisitors(PAGE, "Hen and Boar Family Butchers");
    expect(html).toContain('<meta name="robots" content="noindex, nofollow, noarchive, noimageindex">');
    expect(html).not.toContain('content="index"');
    expect(html).toContain("Concept by Navegaid. Not affiliated with Hen and Boar Family Butchers");
    // Hidden and emptied, not removed: the engine's scripts set these elements up at start.
    expect(html).not.toMatch(/Helen R\.|Best butcher/);
    expect(html).toMatch(/<section class="section reviews nvg-hidden" data-section="testimonials" id="reviews" hidden="" aria-hidden="true"><p><\/p><\/section>/);
    expect(html).toMatch(/<li class="nvg-hidden" aria-hidden="true"><a href="#reviews"><\/a><\/li>|<li class="nvg-hidden" aria-hidden="true"><a href="#reviews">Reviews<\/a><\/li>/);
    expect(html).toContain('<li><a href="#menu">Menu</a></li>');
    expect(html).toMatch(/<section data-section="menu-preview" id="menu"><p class="nvg-example" role="note">Example prices/);
    expect(html).not.toMatch(/©|All rights reserved/);
    expect(html).toContain("Design concept by Navegaid. Not affiliated with Hen and Boar Family Butchers.");
    expect(html).not.toContain("build-brief");
    expect(html).toContain('id="nvg-storage"'); // carts and popups keep working in the sandbox

    const de = forVisitors(PAGE.replace('lang="en-GB"', 'lang="de"'), "Metzgerei Ennich");
    expect(de).toContain("Entwurf von Navegaid. Keine Verbindung zu Metzgerei Ennich");
    expect(de).toContain("Beispielpreise");
  });

  it("serves a preview only under its token, out of search, and closes it when taken down or 7 days after the send", async () => {
    const p = await reviewed({ ...SITE, "index.html": PAGE });
    const token = tokenOf(p.previewUrl);

    const page = await open(token);
    expect(page.status).toBe(200);
    expect(page.headers.get("X-Robots-Tag")).toBe("noindex, nofollow, noarchive, noimageindex");
    expect(page.headers.get("Content-Security-Policy")).toMatch(/^sandbox allow-scripts .*; frame-ancestors 'self' https:\/\/admin\.navegaid\.com$/);
    expect(await page.text()).toContain("Concept by Navegaid");
    expect((await open(token, ["styles.css"])).headers.get("Content-Type")).toMatch(/^text\/css/);
    const photo = await open(token, ["preview.jpg"]);
    expect([photo.status, photo.headers.get("X-Robots-Tag")]).toEqual([200, "noindex, nofollow, noarchive, noimageindex"]);
    // The link without its slash (Next drops it) goes on to the page, so its relative files resolve.
    const bare = await servePreview(new Request(`https://www.navegaid.com/p/${token}`), { params: Promise.resolve({ token }) });
    expect([bare.status, bare.headers.get("Location")]).toEqual([307, `/p/${token}/index.html`]);
    // Nothing else, and no other token.
    expect((await open(token, ["preview.json"])).status).toBe(404);
    expect((await open(token, ["..", "admin"])).status).toBe(404);
    expect((await open("A".repeat(22))).status).toBe(404);
    expect((await open("not-a-token")).status).toBe(404);

    // Taken down: the page and the email's photo close at once; Renew opens it again.
    expect(await takeDownLink(p.id)).toMatch(/taken down/);
    expect((await open(token)).status).toBe(410);
    expect((await open(token, ["preview.jpg"])).status).toBe(410);
    await expect(approveAndSend(p.id, p.email)).rejects.toThrow(/taken down/);
    expect(await renewLink(p.id)).toMatch(/^Link open again/); // not sent yet: still no expiry
    expect((await open(token)).status).toBe(200);

    // Sent: open for 7 days, then 410; Renew gives a lead who answered another 7 days, same link.
    await approveAndSend(p.id, p.email);
    previewDocs.set(p.id, { ...previewDocs.get(p.id), expiresAt: new Date(Date.now() - 1000).toISOString() });
    const expired = await open(token);
    expect([expired.status, await expired.text()]).toEqual([410, expect.stringMatching(/expired/)]);
    expect(await renewLink(p.id)).toMatch(/^Link open until \d{4}-\d\d-\d\d: https:\/\/www\.navegaid\.com\/p\//);
    expect((await open(token)).status).toBe(200);
  });

  it("keeps the token across versions and takes photos only of the version stored now", async () => {
    net.rows = [row("Rosen Atelier", "https://maps.test/1")];
    await syncLeads();
    const id = "rosen-atelier-wien";
    await callback({ id, files: SITE });
    let p = (await getProspect(id))!;
    const auth = { Authorization: "Bearer photo-secret" };

    expect((await photoQueueRoute(new Request("https://x/api/outreach/preview-photos"))).status).toBe(401);
    const queue = await (await photoQueueRoute(new Request("https://x/api/outreach/preview-photos", { headers: auth }))).json();
    expect(queue.previews).toEqual([{ id, siteHash: p.siteHash, url: `${p.previewUrl}index.html` }]);

    const send = (hash: string, body: Uint8Array<ArrayBuffer>, headers: Record<string, string> = auth) =>
      postPhoto(new Request(`https://x/api/outreach/preview-photos/${id}?siteHash=${hash}`, { method: "POST", headers, body }), {
        params: Promise.resolve({ id }),
      });
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    expect((await send(p.siteHash!, jpg, { Authorization: "Bearer nope" })).status).toBe(401);
    expect((await send(p.siteHash!, new Uint8Array([1, 2, 3]))).status).toBe(400); // not a JPEG
    expect((await send("0".repeat(64), jpg)).status).toBe(409); // another version
    expect((await send(p.siteHash!, jpg)).status).toBe(200);
    p = await checkLive(p);
    expect(p.liveAt).not.toBeNull();
    const queued = await (await photoQueueRoute(new Request("https://x/api/outreach/preview-photos", { headers: auth }))).json();
    expect(queued.previews).toEqual([]);

    // A revision keeps the link (the email draft stays valid) and needs a new photo.
    const link = p.previewUrl;
    await runRevision(await reviseProspect(id, { instruction: "Put the city in the headline" }));
    await callback({ id, edits: [{ file: "index.html", find: "<h1>Rosen</h1>", replace: "<h1>Rosen, Wien</h1>" }] });
    p = (await getProspect(id))!;
    expect(p).toMatchObject({ previewUrl: link, liveAt: null });
    expect((await checkLive(p)).liveAt).toBeNull(); // the old photo shows the old version
  });

  it("moves a site from the old GitHub Pages repo to a private link, then empties the repo", async () => {
    net.rows = [row("Rosen Atelier", "https://maps.test/1"), row("Hen and Boar", "https://maps.test/2")];
    await syncLeads();
    const old = (id: string) => `https://dev-navegaid.github.io/previews/${id}/`;
    const legacy = async (id: string, status: string) => {
      for (const [name, text] of Object.entries(SITE)) net.github.set(`${id}/${name}`, text);
      net.github.set(`${id}/preview.jpg`, "jpg");
      const now = new Date().toISOString();
      const email = { to: "a@b.at", subject: "s", body: `See ${old(id)} soon` };
      db.set(id, { ...db.get(id), status, previewUrl: old(id), publishedAt: now, liveAt: now, siteHash: "x", email });
      return (await getProspect(id))!;
    };
    const ready = await legacy("rosen-atelier-wien", "ready");
    const sent = await legacy("hen-and-boar-wien", "sent");
    net.github.set("README.md", "# previews");
    net.github.set(".github/workflows/screenshots.yml", "on: push");

    const moved = await moveToPrivateLink(ready);
    expect(moved).toMatchObject({ moved: true, closed: null });
    const r = (await getProspect(ready.id))!;
    expect(r.previewUrl).toBe(moved.previewUrl);
    expect(r.email!.body).toBe(`See ${moved.previewUrl} soon`); // the draft gets the new link
    expect(r.liveAt).toBeNull(); // waits for the photo again
    expect(net.pushed.get(`${ready.id}/index.html`)).toBe(SITE["index.html"]);
    expect(net.updates.at(-1)).toEqual({ id: ready.id, set: { "Preview link": moved.previewUrl } });
    expect(await moveToPrivateLink(r)).toMatchObject({ moved: false, reason: "already on a private link" });

    // A business that asked: taken down. A sent email keeps its text; the new link starts closed.
    const gone = await moveToPrivateLink(sent, { takeDown: true });
    expect(gone).toMatchObject({ moved: true, closed: "taken down" });
    expect((await getProspect(sent.id))!.email!.body).toBe(`See ${old(sent.id)} soon`);
    expect((await open(tokenOf(gone.previewUrl!))).status).toBe(410);

    expect(await deleteGithubSites("Remove the preview sites")).toMatchObject({ deleted: 8 });
    expect([...net.github.keys()]).toEqual(["README.md", ".github/workflows/screenshots.yml"]);
  });

  it("keeps the link's state on the prospect for the list's switch, and switches off a GitHub Pages site", async () => {
    const p = await reviewed(SITE);
    await takeDownLink(p.id);
    expect((await getProspect(p.id))!.linkRevokedAt).toEqual(expect.any(String));
    await renewLink(p.id);
    expect(await getProspect(p.id)).toMatchObject({ linkRevokedAt: null, linkExpiresAt: null });
    await approveAndSend(p.id, p.email);
    const sent = (await getProspect(p.id))!;
    expect(Date.parse(sent.linkExpiresAt!)).toBeGreaterThan(Date.now() + 6 * 24 * 60 * 60 * 1000);
    expect(sent.linkExpiresAt).toBe(previewDocs.get(p.id)!.expiresAt);
    await expect(takeDownGithubLink(p.id)).rejects.toThrow(/isn't on a GitHub Pages link/);

    // Still on the old public repo: off moves it to a private link that starts taken down, and deletes only its folder.
    net.rows = [row("Hen and Boar", "https://maps.test/2"), row("Rosen Atelier", "https://maps.test/1")];
    await syncLeads();
    const id = "hen-and-boar-wien";
    for (const slug of [id, "rosen-atelier-wien"]) for (const [name, text] of Object.entries(SITE)) net.github.set(`${slug}/${name}`, text);
    const old = `https://dev-navegaid.github.io/previews/${id}/`;
    const now = new Date().toISOString();
    db.set(id, { ...db.get(id), status: "sent", previewUrl: old, publishedAt: now, liveAt: now, siteHash: "x" });
    expect(await takeDownGithubLink(id)).toMatch(/taken down.*3 files deleted/);
    const gone = (await getProspect(id))!;
    expect(gone.previewUrl).toMatch(/^https:\/\/www\.navegaid\.com\/p\//);
    expect(gone.linkRevokedAt).toEqual(expect.any(String));
    expect((await open(tokenOf(gone.previewUrl))).status).toBe(410);
    expect([...net.github.keys()].every((path) => path.startsWith("rosen-atelier-wien/"))).toBe(true);
    // On again: Renew, 7 days (the email is out).
    expect(await renewLink(id)).toMatch(/^Link open until/);
    expect((await getProspect(id))!.linkRevokedAt).toBeNull();
  });
});
