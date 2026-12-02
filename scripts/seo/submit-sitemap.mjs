/**
 * Resubmits the sitemaps to Google Search Console so Google re-reads them after a deploy.
 * Run it only once the new version is live: Google fetches the live sitemap, not the local one.
 *
 * Needs the same credentials as gsc.mjs, with at least Full permission on the property
 * (submitting is a write, so it uses the non-readonly scope).
 *
 * Usage: npm run seo:sitemap            submit and print the status Google reports
 *        npm run seo:sitemap -- --check  print the status only
 */

import { readFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";

import { JWT } from "google-auth-library";

import { ROOT, loadEnv, requireEnv } from "./lib/env.mjs";

const SITEMAPS = ["https://www.navegaid.com/sitemap.xml", "https://www.navegaid.com/sitemap-images.xml"];
const API = "https://searchconsole.googleapis.com/webmasters/v3/sites";

loadEnv();
requireEnv(["GSC_SERVICE_ACCOUNT_PATH", "GSC_PROPERTY"]);

const keyPath = process.env.GSC_SERVICE_ACCOUNT_PATH;
const key = JSON.parse(await readFile(isAbsolute(keyPath) ? keyPath : join(ROOT, keyPath), "utf8"));
const client = new JWT({
  email: key.client_email,
  key: key.private_key,
  scopes: ["https://www.googleapis.com/auth/webmasters"],
});
const site = encodeURIComponent(process.env.GSC_PROPERTY);
const checkOnly = process.argv.includes("--check");

for (const sitemap of SITEMAPS) {
  const url = `${API}/${site}/sitemaps/${encodeURIComponent(sitemap)}`;
  if (!checkOnly) {
    await client.request({ url, method: "PUT" });
    console.log(`Submitted ${sitemap}`);
  }
  const { data } = await client.request({ url });
  const counts = (data.contents ?? []).map((c) => `${c.type} ${c.submitted}`).join(", ");
  console.log(
    `  last submitted ${data.lastSubmitted ?? "-"} | last read ${data.lastDownloaded ?? "-"} | ` +
      `pending ${data.isPending} | errors ${data.errors} | warnings ${data.warnings} | URLs ${counts || "-"}`,
  );
}
