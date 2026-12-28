/**
 * Tells Bing, Yandex and the other IndexNow engines which pages exist, so they read them now instead of
 * whenever they come by. ChatGPT's search uses Bing's index. Google doesn't take part: use seo:sitemap for it.
 * Run it only once the new version is live: the engines fetch the live pages and the key file.
 *
 * Usage: npm run seo:indexnow                      every page in the live sitemap
 *        npm run seo:indexnow -- /en/services/...  only these paths
 *        npm run seo:indexnow -- --dry-run         print the list, send nothing
 */

// Public by design: the engines compare it with https://www.navegaid.com/<key>.txt (public/<key>.txt).
const KEY = "1003ea9d6d127400fa8a4c88b0200931";
const HOST = "www.navegaid.com";
const ORIGIN = `https://${HOST}`;

const args = process.argv.slice(2);
const paths = args.filter((arg) => arg.startsWith("/"));

let urlList = paths.map((path) => ORIGIN + path);
if (urlList.length === 0) {
  const sitemap = await fetch(`${ORIGIN}/sitemap.xml`);
  if (!sitemap.ok) throw new Error(`The sitemap answered ${sitemap.status}`);
  urlList = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}
if (urlList.length === 0) throw new Error("No pages found in the sitemap");

console.log(urlList.join("\n"));
if (args.includes("--dry-run")) process.exit(0);

const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, urlList }),
});
// 200 = taken, 202 = taken, key still being checked; 403 = key file not found, 422 = wrong host.
console.log(`IndexNow answered ${response.status} for ${urlList.length} pages`);
if (!response.ok) process.exit(1);
