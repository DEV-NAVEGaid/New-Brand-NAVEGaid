import "server-only";
import { shopifyConfig } from "./config";
import { decryptToken, shopDomain, SqaError } from "./security";
import type { CatalogueState, ShopifyTenant } from "./types";

export async function adminQuery<T>(tenant: ShopifyTenant, query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const config = shopifyConfig();
  const shop = shopDomain(tenant.shop);
  const response = await fetch(`https://${shop}/admin/api/${config.apiVersion}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": decryptToken(tenant.encryptedToken, shop, config.encryptionKey) },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(25_000),
    redirect: "error",
    cache: "no-store",
  });
  if (response.status === 401 || response.status === 403) throw new SqaError(401, "Shopify authorization or required permissions are unavailable.");
  if (response.status === 429) throw new SqaError(429, "Shopify API rate limit reached. Retry later.");
  if (!response.ok) throw new SqaError(502, "Shopify could not complete the request.");
  const result = await response.json() as { data?: T; errors?: { message: string }[] };
  if (result.errors?.length || !result.data) throw new SqaError(502, "Shopify could not supply the requested data or permissions.");
  return result.data;
}

export async function startCatalogue(tenant: ShopifyTenant): Promise<CatalogueState> {
  const result = await adminQuery<{ shop: { primaryDomain: { url: string } } }>(tenant, "query SqaShop { shop { primaryDomain { url } } }");
  const origin = new URL(result.shop.primaryDomain.url).origin;
  if (!origin.startsWith("https://")) throw new SqaError(422, "The connected store must have an HTTPS storefront.");
  return { origin, productsCursor: null, collectionsCursor: null, productsDone: false, collectionsDone: false,
    seeds: [origin + "/", origin + "/cart"], unpublishedProducts: 0, enumeratedProducts: 0,
    enumeratedCollections: 0, complete: false, truncated: false };
}

/** One Admin API page per durable tick. Unpublished products are counted, never invented as live URLs. */
export async function cataloguePage(tenant: ShopifyTenant, state: CatalogueState): Promise<CatalogueState> {
  const cap = Math.max(100, Math.min(50_000, Number(process.env.SQA_SHOPIFY_CATALOGUE_LIMIT) || 10_000));
  if (state.productsDone && state.collectionsDone) return { ...state, complete: !state.truncated };
  const seeds = new Set(state.seeds);
  if (!state.productsDone) {
    const data = await adminQuery<{ products: { nodes: { onlineStoreUrl: string | null }[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } } }>(tenant,
      "query SqaProducts($after: String) { products(first: 100, after: $after) { nodes { onlineStoreUrl } pageInfo { hasNextPage endCursor } } }", { after: state.productsCursor });
    let unpublishedProducts = state.unpublishedProducts;
    for (const product of data.products.nodes) {
      if (!product.onlineStoreUrl) { unpublishedProducts++; continue; }
      const url = new URL(product.onlineStoreUrl);
      if (url.origin !== state.origin) throw new SqaError(422, "Catalogue URL does not match the connected storefront.");
      seeds.add(url.toString());
    }
    const enumeratedProducts = state.enumeratedProducts + data.products.nodes.length;
    const truncated = data.products.pageInfo.hasNextPage && enumeratedProducts >= cap;
    if (data.products.pageInfo.hasNextPage && !data.products.pageInfo.endCursor) throw new SqaError(502, "Shopify returned an incomplete catalogue cursor.");
    return { ...state, seeds: [...seeds], unpublishedProducts, enumeratedProducts, productsCursor: data.products.pageInfo.endCursor,
      productsDone: !data.products.pageInfo.hasNextPage || truncated, truncated: state.truncated || truncated };
  }
  const data = await adminQuery<{ collections: { nodes: { handle: string }[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } } }>(tenant,
    "query SqaCollections($after: String) { collections(first: 100, after: $after) { nodes { handle } pageInfo { hasNextPage endCursor } } }", { after: state.collectionsCursor });
  for (const collection of data.collections.nodes) seeds.add(`${state.origin}/collections/${encodeURIComponent(collection.handle)}`);
  const enumeratedCollections = state.enumeratedCollections + data.collections.nodes.length;
  const truncated = data.collections.pageInfo.hasNextPage && enumeratedCollections >= cap;
  if (data.collections.pageInfo.hasNextPage && !data.collections.pageInfo.endCursor) throw new SqaError(502, "Shopify returned an incomplete collection cursor.");
  const collectionsDone = !data.collections.pageInfo.hasNextPage || truncated;
  return { ...state, seeds: [...seeds], enumeratedCollections, collectionsCursor: data.collections.pageInfo.endCursor,
    collectionsDone, truncated: state.truncated || truncated, complete: collectionsDone && !state.truncated && !truncated };
}

export async function readThemes(tenant: ShopifyTenant) {
  return adminQuery<{ themes: { nodes: { id: string; name: string; role: string }[]; pageInfo: { hasNextPage: boolean } } }>(tenant,
    "query SqaThemes { themes(first: 100) { nodes { id name role } pageInfo { hasNextPage } } }");
}

export async function readThemeFiles(tenant: ShopifyTenant, themeId: string, after: string | null = null) {
  if (!/^gid:\/\/shopify\/OnlineStoreTheme\/\d+$/.test(themeId)) throw new SqaError(400, "A Shopify theme ID is required.");
  // The API resolves the ID against the authenticated shop, enforcing tenant ownership.
  return adminQuery<{ theme: { id: string; name: string; files: { nodes: { filename: string; size: number; body: { content?: string; contentBase64?: string; url?: string } }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null }; userErrors: { code: string; filename: string }[] } } | null }>(tenant,
    "query SqaThemeFiles($id: ID!, $after: String) { theme(id: $id) { id name files(first: 50, after: $after) { nodes { filename size body { ... on OnlineStoreThemeFileBodyText { content } } } pageInfo { hasNextPage endCursor } userErrors { code filename } } } }", { id: themeId, after });
}

/** Display name and primary domain for the app header; read-only and available to any installed app. */
export async function readShop(tenant: ShopifyTenant): Promise<{ name: string; domain: string }> {
  const data = await adminQuery<{ shop: { name: string; primaryDomain: { host: string } } }>(tenant, "query SqaShop { shop { name primaryDomain { host } } }");
  return { name: data.shop.name, domain: data.shop.primaryDomain.host };
}
