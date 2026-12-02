/**
 * Chrome/Edge discovery, DOM rendering, and redirect-chain probing for the
 * NAVEGAID SEO audit.
 *
 * Redirect chains are followed manually: `redirect: "follow"` collapses
 * /en/product-optimizer -> /en/apps/product-optimizer into a single 200 and
 * hides the hops the audit needs to report.
 */

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const UA =
  "Mozilla/5.0 (compatible; NavegaidSEOAudit/1.0; +https://www.navegaid.com)";

const MAX_HOPS = 5;
const REQUEST_TIMEOUT_MS = 30_000;
const RENDER_TIMEOUT_MS = 60_000;

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe")
    : null,
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);

export function findChrome() {
  const found = CHROME_CANDIDATES.find((p) => existsSync(p));
  if (!found) {
    console.error("No Chrome/Edge binary found. Set CHROME_PATH.");
    process.exit(1);
  }
  return found;
}

export async function renderDom(chrome, profileDir, url) {
  const { stdout } = await execFileAsync(
    chrome,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--user-data-dir=${profileDir}`,
      "--virtual-time-budget=10000",
      "--dump-dom",
      url,
    ],
    { maxBuffer: 64 * 1024 * 1024, encoding: "utf8", windowsHide: true, timeout: RENDER_TIMEOUT_MS },
  );
  return stdout;
}

async function probe(url) {
  const init = {
    redirect: "manual",
    headers: { "user-agent": UA, accept: "*/*" },
    // A host that accepts the connection and never answers would otherwise
    // stall the whole crawl at this URL.
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  };
  let res = await fetch(url, { ...init, method: "HEAD" });
  if (res.status === 405 || res.status === 501) {
    await res.body?.cancel();
    res = await fetch(url, { ...init, method: "GET", headers: { ...init.headers, range: "bytes=0-0" } });
  }
  return res;
}

/**
 * Follows redirects one hop at a time.
 * @returns {{status: number|"ERR", finalStatus: number|"ERR", chain: string[], finalUrl: string, error: string}}
 *   `status` is what the requested URL itself answers (so a temporary 307 stays
 *   visible), `finalStatus` is the last hop. `chain` is empty when the URL
 *   answered directly.
 */
export async function headWithChain(url, { maxHops = MAX_HOPS } = {}) {
  const hops = [];
  let current = url;
  let firstStatus = "ERR";
  let lastStatus = "ERR";

  for (let hop = 0; hop <= maxHops; hop++) {
    let res;
    try {
      res = await probe(current);
    } catch (err) {
      return {
        status: hop === 0 ? "ERR" : firstStatus,
        finalStatus: "ERR",
        chain: hops,
        finalUrl: current,
        error: err.message,
      };
    }

    const status = res.status;
    if (hop === 0) firstStatus = status;
    lastStatus = status;

    if (status >= 300 && status < 400) {
      const location = res.headers.get("location");
      await res.body?.cancel();
      hops.push(current);
      if (!location) break;
      current = new URL(location, current).toString();
      continue;
    }

    // Consume/cancel every response: an abandoned body keeps the socket open.
    await res.body?.cancel();
    hops.push(current);
    break;
  }

  return {
    status: firstStatus,
    finalStatus: lastStatus,
    chain: hops.length > 1 ? hops : [],
    finalUrl: hops.at(-1) ?? url,
    error: "",
  };
}
