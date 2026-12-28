// How many photos each free source finds for the previews' photo searches, so a new niche can be checked before
// its prospects go out. The searches are in image-subjects.txt next to this file.
//
//   PowerShell: $env:PIXABAY_API_KEY = "<key>"; npm run outreach:images
//
// Pixabay is the source the previews use (src/lib/outreach/images.ts). Openverse (no key) is shown for comparison,
// limited to what a preview could use without crediting each photo: CC0 and public-domain photographs.
// Both allow 100 calls a minute; Openverse 1,000 a day per address. One call per source per second here.
import { readFile } from "node:fs/promises";

const MIN = 5; // fewer photos than this and a preview repeats photos or falls back to a wider search
const ORIENTATIONS = ["all", "horizontal", "vertical"];
const PIXABAY_KEY = process.env.PIXABAY_API_KEY;

async function getJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "navegaid-image-check" }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`); // never the URL: Pixabay's has the key in it
  return res.json();
}

const sources = {
  pixabay: async (q, orientation) => {
    const params = new URLSearchParams({ key: PIXABAY_KEY, q, orientation, image_type: "photo", safesearch: "true", per_page: "20" });
    return (await getJson(`https://pixabay.com/api/?${params}`)).hits.length;
  },
  openverse: async (q, orientation) => {
    const params = new URLSearchParams({ q, license: "cc0,pdm", category: "photograph", page_size: "20" });
    if (orientation !== "all") params.set("aspect_ratio", orientation === "horizontal" ? "wide" : "tall");
    return (await getJson(`https://api.openverse.org/v1/images/?${params}`)).results.length;
  },
};
if (!PIXABAY_KEY) {
  console.warn("PIXABAY_API_KEY is not set, so Pixabay is left out.\n");
  delete sources.pixabay;
}

const text = await readFile(new URL("image-subjects.txt", import.meta.url), "utf8");
const subjects = text
  .split(/\r?\n/)
  .map((line) => line.replace(/#.*/, "").trim())
  .filter(Boolean)
  .map((line) => {
    const [q, orientation = "all"] = line.split("|").map((part) => part.trim().toLowerCase());
    if (!q || q.length > 100 || !ORIENTATIONS.includes(orientation)) throw new Error(`Can't read this line: ${line}`);
    return { q, orientation, label: orientation === "all" ? q : `${q} | ${orientation}` };
  });

const names = Object.keys(sources);
const width = Math.max(...subjects.map((s) => s.label.length)) + 2;
const short = Object.fromEntries(names.map((name) => [name, []]));
console.log("search".padEnd(width) + names.map((name) => name.padStart(11)).join(""));

for (const subject of subjects) {
  const cells = [];
  for (const name of names) {
    let found;
    try {
      found = await sources[name](subject.q, subject.orientation);
    } catch (error) {
      found = error instanceof Error ? error.message : String(error);
    }
    if (typeof found !== "number" || found < MIN) short[name].push(subject.label);
    cells.push(String(found).padStart(11));
  }
  console.log(subject.label.padEnd(width) + cells.join(""));
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

console.log(`\n${subjects.length} searches; 20 is the most asked for. Fewer than ${MIN} photos or an error:`);
for (const name of names) console.log(`  ${name}: ${short[name].length}${short[name].length ? ` (${short[name].join(", ")})` : ""}`);
if (short.pixabay?.length) console.log("For Pixabay the image service then tries the search's last word, then a neutral scene.");
