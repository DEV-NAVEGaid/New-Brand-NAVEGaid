/**
 * Regex-based HTML extraction helpers for the NAVEGAID SEO audit.
 * The crawler feeds these server-rendered (Chrome --dump-dom) markup, so the
 * input is well-formed markup, not arbitrary user HTML.
 */

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
};

export function decodeEntities(str) {
  return str
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

/** Block-level boundaries separate words; inline tags (span, b, a…) must not,
 * or per-character animation markup ("<span>A</span><span>B</span>") reads as
 * "A B" instead of "AB". */
const BLOCK_BOUNDARY =
  /<\/?(?:p|div|li|ul|ol|h[1-6]|br|hr|tr|td|th|section|article|header|footer|nav|main|aside|blockquote|pre|table|form|figure|figcaption|address|dl|dt|dd)\b[^>]*>/gi;

export function stripTags(html) {
  return decodeEntities(html.replace(BLOCK_BOUNDARY, " ").replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

/** Every opening tag of `name`, quote-aware so a ">" inside an attribute value
 * does not end the tag early. */
function tags(html, name) {
  const re = new RegExp(`<${name}\\b(?:"[^"]*"|'[^']*'|[^>"'])*>`, "gi");
  return html.match(re) ?? [];
}

function attrs(tag) {
  const out = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m;
  while ((m = re.exec(tag)) !== null) {
    out[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return out;
}

function hasAttr(tag, name) {
  return new RegExp(`\\b${name}\\s*=`, "i").test(tag);
}

function metaContent(html, key, value) {
  const wanted = value.toLowerCase();
  for (const tag of tags(html, "meta")) {
    const a = attrs(tag);
    if ((a[key] ?? "").toLowerCase() === wanted) return a.content ?? "";
  }
  return "";
}

export function matchMetaByName(html, name) {
  return metaContent(html, "name", name);
}

export function matchMetaByProperty(html, property) {
  return metaContent(html, "property", property);
}

export function matchRobotsMeta(html) {
  return matchMetaByName(html, "robots");
}

export function matchViewport(html) {
  return matchMetaByName(html, "viewport");
}

export function matchTitle(html) {
  return decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "");
}

function links(html) {
  return tags(html, "link").map((tag) => ({ tag, attrs: attrs(tag) }));
}

export function matchCanonical(html) {
  for (const { attrs: a } of links(html)) {
    if ((a.rel ?? "").toLowerCase().split(/\s+/).includes("canonical")) return a.href ?? "";
  }
  return "";
}

/** Next.js renders these as `hrefLang` (camelCase); HTML attribute names are
 * case-insensitive, so the parser must be too. */
export function matchHreflangs(html) {
  const out = [];
  for (const { tag, attrs: a } of links(html)) {
    if (!hasAttr(tag, "hreflang")) continue;
    if (!(a.rel ?? "").toLowerCase().split(/\s+/).includes("alternate")) continue;
    out.push({ hreflang: a.hreflang ?? "", href: a.href ?? "" });
  }
  return out;
}

export function matchImgs(html) {
  return tags(html, "img").map((tag) => ({
    src: attrs(tag).src ?? "",
    alt: hasAttr(tag, "alt") ? attrs(tag).alt : null,
  }));
}

export function matchJsonLd(html) {
  const re = /<script\b(?:"[^"]*"|'[^']*'|[^>"'])*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const blocks = [];
  let m;
  while ((m = re.exec(html)) !== null) blocks.push(m[1].trim());
  return blocks;
}

export function matchHtmlLang(html) {
  const [tag] = tags(html, "html");
  return tag ? (attrs(tag).lang ?? "") : "";
}

export function scanHeadings(html) {
  const headings = [];
  const re = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    headings.push({
      level: Number(m[1]),
      text: stripTags(m[2]),
      start: m.index,
      end: m.index + m[0].length,
    });
  }
  return headings;
}

export function extractHeadings(html) {
  return scanHeadings(html).map(({ level, text }) => ({ level, text }));
}

export function headingIssues(headings) {
  const issues = [];
  const h1s = headings.filter((h) => h.level === 1);
  if (h1s.length === 0) issues.push("missing H1");
  if (h1s.length > 1) issues.push(`${h1s.length}x H1`);
  if (h1s.length === 1 && headings[0] && headings[0].level !== 1)
    issues.push("H1 not first heading");

  let prev = 0;
  for (const h of headings) {
    if (prev && h.level > prev + 1) issues.push(`level skip H${prev}>H${h.level}`);
    prev = h.level;
  }

  const seen = new Map();
  for (const h of headings) {
    if (!h.text) continue;
    const key = h.text.toLowerCase();
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const dupes = [...seen.entries()].filter(([, count]) => count > 1);
  if (dupes.length)
    issues.push(`duplicate headings: ${dupes.map(([t]) => t).slice(0, 3).join(" / ")}`);

  return issues;
}

/** Readability heuristics: heading length, heading-only sections, and short
 * headings that actually introduce a wall of prose. */
export function scannabilityIssues(html, headings) {
  const issues = [];
  const h2s = headings.filter((h) => h.level === 2);

  for (const h of h2s) if (h.text.length > 70) issues.push(`long-h2:${h.text.length}`);

  for (let i = 0; i < headings.length; i++) {
    const heading = headings[i];
    if (heading.text.length >= 15) continue;
    const nextStart = headings[i + 1]?.start ?? html.length;
    const textRun = stripTags(html.slice(heading.end, nextStart));
    if (textRun.length > 400) issues.push(`paragraph-heading:${heading.text}`);
  }

  if (h2s.length >= 5 && !headings.some((h) => h.level === 3)) {
    issues.push("heading-only-section");
  }

  return issues;
}
