// Photographs the home page of every outreach preview whose current version has no photo yet, for the email.
// Run by .github/workflows/screenshots.yml; locally: npm i --prefix .github/screenshots playwright, then
// NAVEGAID_URL=... PREVIEW_PHOTO_SECRET=... node .github/screenshots/shoot.mjs. Copy of
// navegaidweb/scripts/outreach/previews-repo/.
//
// Since 8 Dec 2026 the previews live on navegaid.com behind private links (/p/<token>/), not in this repo. The
// dashboard lists the ones waiting (GET /api/outreach/preview-photos: id, url, siteHash), this opens each link as a
// visitor sees it and sends the JPEG back (POST /api/outreach/preview-photos/<id>?siteHash=). The dashboard keeps it
// only if siteHash is still the version it stores, and lets the email go out once it has it (publish.ts isLive).

import { chromium } from "playwright";

const BASE = (process.env.NAVEGAID_URL || "https://www.navegaid.com").replace(/\/$/, "");
const SECRET = process.env.PREVIEW_PHOTO_SECRET ?? "";
const CONCURRENCY = Math.max(1, Number(process.env.SHOT_CONCURRENCY ?? 4));
const VIEWPORT = { width: 1280, height: 800 }; // the email shows it about 520px wide: sharp on retina, ~100-200 KB
const TRIES = 2;

if (!SECRET) {
  console.error("PREVIEW_PHOTO_SECRET is not set (Settings > Secrets and variables > Actions)");
  process.exit(1);
}

/** The previews waiting for a photo, from the dashboard. */
async function waiting() {
  const res = await fetch(`${BASE}/api/outreach/preview-photos`, { headers: { Authorization: `Bearer ${SECRET}` } });
  if (!res.ok) throw new Error(`queue not read: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).previews;
}

async function shoot(browser, { id, url, siteHash }) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1, reducedMotion: "reduce" });
  try {
    // Shops open a newsletter popup (a <dialog>, showModal() after 6 s) that would cover the hero: no dialog
    // opens in the photo. Seen 1 Dec on backerei-lindner-graz and bluebonnet-candle-co-san-antonio.
    await context.addInitScript(() => {
      HTMLDialogElement.prototype.showModal = function () {};
      HTMLDialogElement.prototype.show = function () {};
    });
    const page = await context.newPage();
    // networkidle: the photos are looked up by script after load. Some pages never go quiet (a slider, a map),
    // so a timeout there still takes the photo of what is on screen.
    await page.goto(url, { waitUntil: "load", timeout: 45_000 });
    await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => undefined);
    await page.evaluate(() => document.fonts.ready);
    // Images above the fold that are still loading, then a moment for entrance animations.
    await page
      .waitForFunction(() => [...document.images].every((img) => img.complete || img.getBoundingClientRect().top > innerHeight), null, {
        timeout: 15_000,
      })
      .catch(() => undefined);
    await page.waitForTimeout(1_500);
    // A dialog opened another way (the open attribute) is closed as well.
    await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
    const jpg = await page.screenshot({ type: "jpeg", quality: 80 });
    // The site may have changed while it was photographed: the dashboard answers 409 and lists it again.
    const res = await fetch(`${BASE}/api/outreach/preview-photos/${encodeURIComponent(id)}?siteHash=${siteHash}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${SECRET}`, "Content-Type": "image/jpeg" },
      body: jpg,
    });
    if (!res.ok && res.status !== 409) throw new Error(`photo not saved: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  } finally {
    await context.close();
  }
}

/** Runs `work` over `items`, at most `limit` at a time. */
async function pool(items, limit, work) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await work(items[next++]);
  });
  await Promise.all(workers);
}

const sites = await waiting();
console.log(sites.length ? `${sites.length} preview(s) to photograph: ${sites.map((s) => s.id).join(", ")}` : "Every photo is current");
if (sites.length) {
  // SHOT_CHANNEL=msedge or chrome: an installed browser instead of Playwright's Chromium, for a local run.
  const browser = await chromium.launch(process.env.SHOT_CHANNEL ? { channel: process.env.SHOT_CHANNEL } : {});
  const failed = [];
  try {
    await pool(sites, CONCURRENCY, async (site) => {
      for (let attempt = 1; attempt <= TRIES; attempt++) {
        try {
          await shoot(browser, site);
          console.log(`ok   ${site.id}`);
          return;
        } catch (err) {
          console.warn(`fail ${site.id} (try ${attempt}/${TRIES}): ${err instanceof Error ? err.message : err}`);
        }
      }
      failed.push(site.id);
    });
  } finally {
    await browser.close();
  }
  if (failed.length) {
    // The others are saved anyway; the dashboard starts another run for these after 10 minutes (or Run workflow).
    console.error(`Not photographed: ${failed.join(", ")}`);
    process.exitCode = 1;
  }
}
