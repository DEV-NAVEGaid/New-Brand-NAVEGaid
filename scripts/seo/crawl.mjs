/**
 * Technical crawl for the NAVEGAID SEO audit.
 *
 * Renders every URL in docs/seo/urls.txt with headless Chrome (raw fetch gives
 * wrong heading order on Next.js streaming pages), follows redirects hop by
 * hop, and writes:
 *
 *   docs/seo/page-structure.csv  — one row per URL; the analysis columns
 *                                  (Severity/Suggested Fix/File Reference) stay
 *                                  empty here and are filled by report.mjs.
 *   docs/seo/hreflang-edges.csv  — every alternate edge plus its reciprocity,
 *                                  which no single-page row can express.
 *   docs/seo/sitemap-urls.csv    — every <loc> in the live sitemap and whether
 *                                  the crawler saw it.
 *
 * Usage:
 *   node scripts/seo/crawl.mjs [--base=https://www.navegaid.com] [--only=/de/]
 *
 * `--only` narrows the crawl, and the page-structure.csv / hreflang-edges.csv it
 * writes are narrowed with it — a filtered run is a partial artifact, not a
 * filtered view of the full one. Re-run without --only before committing the
 * CSVs. sitemap-urls.csv is always the complete live sitemap.
 */

import { existsSync, rmSync } from "node:fs";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { UA, findChrome, headWithChain, renderDom } from "./lib/chrome.mjs";
import { parseCsv, writeCsv } from "./lib/csv.mjs";
import {
  extractHeadings,
  headingIssues,
  matchCanonical,
  matchHreflangs,
  matchHtmlLang,
  matchImgs,
  matchJsonLd,
  matchMetaByName,
  matchMetaByProperty,
  matchRobotsMeta,
  matchTitle,
  matchViewport,
  scannabilityIssues,
} from "./lib/html.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..", "..");
const URLS_FILE = join(ROOT, "docs", "seo", "urls.txt");
const PAGE_MAP_FILE = join(ROOT, "docs", "seo", "page-map.csv");
const OUT_FILE = join(ROOT, "docs", "seo", "page-structure.csv");
const HREFLANG_FILE = join(ROOT, "docs", "seo", "hreflang-edges.csv");
const SITEMAP_FILE = join(ROOT, "docs", "seo", "sitemap-urls.csv");
const BLOG_DATA_FILE = join(ROOT, "src", "lib", "data", "blog.ts");
const DELAY_MS = 150;

const HEADER = [
  "URL", "Locale", "Page Type", "HTTP Status", "Final URL", "Redirect Chain",
  "Title", "Title Length", "Meta Description", "Meta Desc Length", "Canonical",
  "Canonical Self", "Hreflang Count", "Hreflang Codes", "HTML Lang", "Robots Meta",
  "Viewport", "OG Title", "OG Image", "JSON-LD Types", "Img Count",
  "Missing Alt Count", "Empty Alt Count", "H1 Count", "H1 Text", "H2 List",
  "H3 List", "Level Skips", "Heading Issues", "Scannability Issues", "Severity",
  "Suggested Fix", "Target Keyword", "File Reference", "Status",
];

function parseArgs(argv) {
  const args = { base: null, only: null };
  for (const arg of argv) {
    const match = arg.match(/^--(base|only)=(.*)$/s);
    if (match) args[match[1]] = match[2];
  }
  return args;
}

function readUrls(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => new URL(line).toString());
}

function localeOf(url) {
  const pathname = new URL(url).pathname;
  if (pathname === "/de" || pathname.startsWith("/de/")) return "de";
  if (pathname === "/en" || pathname.startsWith("/en/")) return "en";
  return "x-default";
}

function pageTypeFromPath(pathname) {
  if (pathname.includes("/blog/")) return "blog-post";
  if (/^\/(en|de)\/blog$/.test(pathname)) return "blog-index";
  if (pathname.includes("privacy")) return "privacy";
  if (pathname.includes("terms")) return "terms";
  if (pathname.includes("legal")) return "legal";
  if (pathname.includes("seo-package")) return "service-seo";
  if (pathname.includes("pricing")) return "pricing";
  if (pathname.includes("contact")) return "contact";
  if (pathname.includes("about")) return "about";
  if (pathname.includes("testimonials")) return "testimonials";
  if (pathname.includes("booking")) return "booking";
  if (pathname.includes("product-optimizer")) return "campaign";
  if (pathname.includes("plugins/")) return "campaign";
  return "other";
}

/** page-map.csv is the authority on page type. Its paths are written for the
 * `/en` surface, so `/de/...` is matched against the mirrored `/en` path. */
function resolvePageType(rows, pathname) {
  const key = pathname.replace(/^\/(en|de)(?=\/|$)/, "/en");
  for (const row of rows) {
    for (const candidate of row["URL Path"].split(",").map((part) => part.trim())) {
      if (!candidate.startsWith("/")) continue;
      if (candidate.endsWith("<slug>")) {
        const base = candidate.replace(/<slug>$/, "");
        if (key.startsWith(base) && key !== base.replace(/\/$/, "")) return row["Page Type"];
      } else if (key === candidate || key === `${candidate}/`) {
        return row["Page Type"];
      }
    }
  }
  return "";
}

/**
 * Top-level @type values, or `invalid:<message>` when a block does not parse —
 * the only place the crawler can surface a malformed payload.
 */
function jsonLdTypes(blocks) {
  const types = [];
  for (const block of blocks) {
    let data;
    try {
      data = JSON.parse(block);
    } catch (err) {
      types.push(`invalid:${err.message.replace(/,/g, ";")}`);
      continue;
    }
    const nodes = Array.isArray(data?.["@graph"]) ? data["@graph"] : [data];
    for (const node of nodes) {
      const type = node?.["@type"];
      if (typeof type === "string") types.push(type);
      else if (Array.isArray(type)) types.push(...type.filter((t) => typeof t === "string"));
    }
  }
  return [...new Set(types)];
}

function blogSlugs(source) {
  return [...source.matchAll(/slug:\s*"([^"]+)"/g)].map((m) => m[1]);
}

function normalize(value) {
  return value.replace(/\/$/, "");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const chrome = findChrome();

  let urls = readUrls(await readFile(URLS_FILE, "utf8"));
  if (args.only) urls = urls.filter((url) => url.includes(args.only));
  if (!urls.length) {
    console.error("No URLs selected — check docs/seo/urls.txt and --only.");
    process.exit(1);
  }

  const base = (args.base ?? new URL(urls[0]).origin).replace(/\/$/, "");
  const pageMap = existsSync(PAGE_MAP_FILE)
    ? parseCsv(await readFile(PAGE_MAP_FILE, "utf8"))
    : [];

  const slugs = existsSync(BLOG_DATA_FILE)
    ? blogSlugs(await readFile(BLOG_DATA_FILE, "utf8"))
    : [];
  const inventory = new Set(readUrls(await readFile(URLS_FILE, "utf8")));
  const inventoryOrigin = new URL(urls[0]).origin;
  const missingSlugUrls = ["en", "de"].flatMap((locale) =>
    slugs
      .map((slug) => `${inventoryOrigin}/${locale}/blog/${slug}`)
      .filter((url) => !inventory.has(url)),
  );
  if (missingSlugUrls.length) {
    console.warn(`urls.txt is missing ${missingSlugUrls.length} blog URL(s):`);
    for (const url of missingSlugUrls) console.warn(`  ${url}`);
  }

  const profileDir = await mkdtemp(join(tmpdir(), "navegaid-seo-"));
  // Chrome's temp profile must not outlive the run; every exit path goes through
  // the process exit handler, including the top-level catch below.
  process.once("exit", () => {
    try {
      rmSync(profileDir, { recursive: true, force: true });
    } catch (err) {
      console.error(`Could not remove temp Chrome profile ${profileDir}: ${err.message}`);
    }
  });
  console.log(`Auditing ${urls.length} URLs with ${chrome}`);
  console.log(`Fetch origin: ${base}${args.only ? ` (filter: ${args.only})` : ""}`);
  console.log(`Profile: ${profileDir}\n`);

  const rows = [];
  const edges = [];
  const edgeKeys = new Set();

  for (const url of urls) {
    const pathname = new URL(url).pathname;
    const locale = localeOf(url);
    const fetchUrl = new URL(`${new URL(url).pathname}${new URL(url).search}`, base).toString();
    const row = Object.fromEntries(HEADER.map((key) => [key, ""]));

    row.URL = url;
    row.Locale = locale;
    row["Page Type"] = resolvePageType(pageMap, pathname) || pageTypeFromPath(pathname);

    try {
      const [head, html] = await Promise.all([
        headWithChain(fetchUrl),
        renderDom(chrome, profileDir, fetchUrl),
      ]);

      const headings = extractHeadings(html);
      row["HTTP Status"] = head.status;
      row["Final URL"] = head.status === "ERR" ? "" : head.finalUrl;
      const chainEndedBadly = head.finalStatus === "ERR" || head.finalStatus >= 400;
      row["Redirect Chain"] =
        head.chain.join(" -> ") +
        (head.chain.length && chainEndedBadly ? ` (HTTP ${head.finalStatus})` : "");

      const title = matchTitle(html);
      const description = matchMetaByName(html, "description");
      const canonical = matchCanonical(html);
      const hreflangs = matchHreflangs(html);
      const imgs = matchImgs(html);
      const jsonLd = jsonLdTypes(matchJsonLd(html));
      const issues = headingIssues(headings);

      row.Title = title;
      row["Title Length"] = title.length;
      row["Meta Description"] = description;
      row["Meta Desc Length"] = description.length;
      row.Canonical = canonical;
      row["Canonical Self"] = canonical
        ? normalize(canonical) === normalize(url)
          ? "yes"
          : "no"
        : "";
      row["Hreflang Count"] = hreflangs.length;
      row["Hreflang Codes"] = hreflangs.map((h) => h.hreflang).join(", ");
      row["HTML Lang"] = matchHtmlLang(html);
      row["Robots Meta"] = matchRobotsMeta(html);
      row.Viewport = matchViewport(html);
      row["OG Title"] = matchMetaByProperty(html, "og:title");
      row["OG Image"] = matchMetaByProperty(html, "og:image");
      row["JSON-LD Types"] = jsonLd.join(", ");
      row["Img Count"] = imgs.length;
      row["Missing Alt Count"] = imgs.filter((img) => img.alt === null).length;
      row["Empty Alt Count"] = imgs.filter((img) => img.alt !== null && !img.alt.trim()).length;
      row["H1 Count"] = headings.filter((h) => h.level === 1).length;
      row["H1 Text"] = headings.find((h) => h.level === 1)?.text ?? "";
      row["H2 List"] = headings
        .filter((h) => h.level === 2)
        .map((h) => h.text)
        .join(" | ");
      row["H3 List"] = headings
        .filter((h) => h.level === 3)
        .map((h) => h.text)
        .join(" | ");
      row["Level Skips"] = issues
        .filter((issue) => issue.startsWith("level skip"))
        .join("; ");
      row["Heading Issues"] = issues.join("; ");
      row["Scannability Issues"] = scannabilityIssues(html, headings).join(", ");

      // Redirect rows render the destination page; only the destination's
      // own 200 row should contribute hreflang edges.
      if (head.status === 200) {
        for (const edge of hreflangs) {
          const key = `${url}|${edge.hreflang}|${edge.href}`;
          if (edgeKeys.has(key)) continue;
          edgeKeys.add(key);
          edges.push({ URL: url, Hreflang: edge.hreflang, Target: edge.href, Reciprocal: "unknown" });
        }
      }

      console.log(
        `  ${head.status} ${pathname} — H1:${row["H1 Count"]} title:${title.length} issues:${issues.length} noAlt:${row["Missing Alt Count"]} emptyAlt:${row["Empty Alt Count"]}`,
      );
    } catch (err) {
      row["HTTP Status"] = row["HTTP Status"] === "" ? "ERR" : row["HTTP Status"];
      row["Scannability Issues"] = `render-error: ${err.message}`;
      console.log(`  ERR ${pathname} — ${err.message}`);
    }

    rows.push(row);
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
  }

  // Reciprocity is a cross-page property: an edge is reciprocal when the target
  // page lists this URL back as one of its alternates.
  const crawled = new Set(rows.map((row) => normalize(row.URL)));
  const hrefsByUrl = new Map();
  for (const edge of edges) {
    if (!hrefsByUrl.has(normalize(edge.URL))) hrefsByUrl.set(normalize(edge.URL), new Set());
    hrefsByUrl.get(normalize(edge.URL)).add(normalize(edge.Target));
  }
  for (const edge of edges) {
    if (!crawled.has(normalize(edge.Target))) {
      edge.Reciprocal = "unknown";
      continue;
    }
    edge.Reciprocal = hrefsByUrl.get(normalize(edge.Target))?.has(normalize(edge.URL)) ? "yes" : "no";
  }

  // Sitemap coverage: <loc> values that the inventory does not already cover
  // need their own status so stale entries can be told apart from missing ones.
  // A failed fetch is never written as an empty sitemap: report.mjs treats this
  // file as the authority on what the sitemap contains, so an empty one turns
  // into a high-severity "missing from sitemap" finding on every indexable URL.
  let sitemapRows = null;
  try {
    const res = await fetch(`${base}/sitemap.xml`, {
      headers: { "user-agent": UA },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const locs = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((m) => m[1].trim());
    if (!locs.length) throw new Error("response contains no <loc> entries");
    const statusByUrl = new Map(rows.map((row) => [normalize(row.URL), row["HTTP Status"]]));
    sitemapRows = [];
    for (const loc of locs) {
      const key = normalize(loc);
      const inInventory = statusByUrl.has(key);
      const status = inInventory ? statusByUrl.get(key) : (await headWithChain(loc)).status;
      sitemapRows.push({
        URL: loc,
        "HTTP Status": status,
        "In URL Inventory": inInventory ? "yes" : "no",
      });
    }
    console.log(`\nSitemap: ${locs.length} <loc> entries (${res.status})`);
  } catch (err) {
    console.log(`\nSitemap fetch failed — ${err.message}`);
  }

  await writeCsv(OUT_FILE, HEADER, rows.map((row) => HEADER.map((key) => row[key])));
  await writeCsv(
    HREFLANG_FILE,
    ["URL", "Hreflang", "Target", "Reciprocal"],
    edges.map((edge) => [edge.URL, edge.Hreflang, edge.Target, edge.Reciprocal]),
  );
  if (sitemapRows) {
    await writeCsv(
      SITEMAP_FILE,
      ["URL", "HTTP Status", "In URL Inventory"],
      sitemapRows.map((row) => [row.URL, row["HTTP Status"], row["In URL Inventory"]]),
    );
  }

  console.log(`\nWrote ${OUT_FILE}`);
  console.log(`Wrote ${HREFLANG_FILE} (${edges.length} edges)`);
  if (sitemapRows) {
    console.log(`Wrote ${SITEMAP_FILE} (${sitemapRows.length} locs)`);
  } else {
    // Non-zero so `seo:audit` stops before report.mjs runs against a stale
    // sitemap file it cannot tell apart from a fresh one.
    console.error(
      `\nKept the previous ${SITEMAP_FILE} — re-run the crawl to refresh it before report.mjs.`,
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
