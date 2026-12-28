const SITE = "https://www.navegaid.com";

/** BreadcrumbList JSON-LD for the tools hub, or for one tool under it. */
export function appsBreadcrumb(locale: string, tool?: { name: string; path: string }) {
  const de = locale === "de";
  const trail = [
    { name: de ? "Startseite" : "Home", item: `${SITE}/${locale}` },
    { name: de ? "Shopify-Tools & Apps" : "Shopify Tools & Apps", item: `${SITE}/${locale}/apps` },
    ...(tool ? [{ name: tool.name, item: `${SITE}/${locale}/apps/${tool.path}` }] : []),
  ];
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((entry, index) => ({ "@type": "ListItem", position: index + 1, ...entry })),
  };
}
