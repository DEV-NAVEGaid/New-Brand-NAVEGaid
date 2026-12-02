// The detail page shows a theme's demo store in an iframe. Stores decide whether other sites may
// frame them (Shopify demo stores default to `frame-ancestors *`, many live stores send DENY),
// so the page checks the store's headers first and falls back to screenshots when it's blocked.

/** Whether a response with these headers may be shown in an iframe on another site. */
export function allowsFraming(headers: Headers): boolean {
  const csp = headers.get("content-security-policy") ?? "";
  const ancestors = csp
    .split(";")
    .map((directive) => directive.trim().split(/\s+/))
    .find(([name]) => name?.toLowerCase() === "frame-ancestors");
  // frame-ancestors wins over X-Frame-Options when both are present.
  if (ancestors) {
    const sources = ancestors.slice(1);
    return sources.includes("*") || sources.some((source) => /navegaid\.com/i.test(source));
  }
  const xfo = headers.get("x-frame-options")?.trim().toUpperCase();
  return !xfo || (xfo !== "DENY" && xfo !== "SAMEORIGIN");
}

/** Checks the live store once a day; a store that can't be reached is treated as not embeddable. */
export async function canEmbedPreview(url: string): Promise<boolean> {
  if (!url) return false;
  try {
    // HEAD: only the headers matter, and storefront pages (~2MB) are too big for Next's fetch cache.
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NAVEGaid theme preview check)" },
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 86_400 },
    });
    return response.ok && allowsFraming(response.headers);
  } catch {
    return false;
  }
}
