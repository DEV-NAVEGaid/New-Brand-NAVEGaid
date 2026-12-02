// Live source for Shopify's Standard Product Taxonomy category names. Used to
// blank invalid `Product Category` values so re-imports skip them cleanly
// (Shopify warns and ignores invalid categories otherwise).
//
// The taxonomy is large (~95MB as JSON) but the plain-text category list is
// ~2MB. Fetched once per serverless instance and cached; a failed fetch
// returns null so callers fail open and leave categories untouched — never
// blank on our own infrastructure errors.

const TAXONOMY_CATEGORIES_URL =
  "https://raw.githubusercontent.com/Shopify/product-taxonomy/master/dist/en/categories.txt";

let pendingLeaves: Promise<Set<string> | null> | undefined;

export function getShopifyCategoryLeaves(): Promise<Set<string> | null> {
  pendingLeaves ??= fetchCategories();
  return pendingLeaves;
}

async function fetchCategories(): Promise<Set<string> | null> {
  try {
    const response = await fetch(TAXONOMY_CATEGORIES_URL, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`taxonomy fetch failed: ${response.status}`);
    const text = await response.text();
    // Line format: gid://shopify/TaxonomyCategory/ap-1 : Animals & Pet Supplies > Live Animals
    const leaves = new Set<string>();
    for (const line of text.split("\n")) {
      const separator = line.indexOf(" : ");
      if (separator < 0) continue;
      const name = line.slice(separator + 3).trim();
      if (name) leaves.add(name);
    }
    return leaves.size > 0 ? leaves : null;
  } catch {
    pendingLeaves = undefined;
    return null;
  }
}
