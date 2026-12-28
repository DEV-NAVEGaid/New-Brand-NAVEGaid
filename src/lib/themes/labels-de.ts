/**
 * German for the theme feature labels, which the CMS stores in English only
 * (`features`, `featureGroups`, `keywords`). Keys are lower-case; a label that
 * is not listed here is shown as stored.
 *
 * ponytail: lookup table instead of a localized CMS field. Move the labels to
 * `{ en, de }` in the theme schema if editors need to write their own German.
 */
const LABELS_DE: Record<string, string> = {
  // Sidebar features
  "component-based": "Komponentenbasiert",
  interactions: "Interaktionen",
  "gsap interactions": "GSAP-Interaktionen",
  "multiple layouts": "Mehrere Layouts",
  components: "Komponenten",
  responsive: "Responsiv",
  "easy to customize": "Einfach anpassbar",

  // Cart and checkout
  "cart and checkout": "Warenkorb & Checkout",
  "cart notes": "Bestellnotizen",
  "gift wrapping": "Geschenkverpackung",
  "in-store pickups": "Abholung im Geschäft",
  "pre-order": "Vorbestellung",
  "quick buy": "Schnellkauf",
  "slide-out cart": "Ausklappbarer Warenkorb",
  "sticky cart": "Fixierter Warenkorb",
  "quick order list": "Schnellbestellliste",
  "quantity pricing": "Mengenrabatte",

  // Marketing and conversion
  "marketing and conversion": "Marketing & Conversion",
  "back-in-stock alert": "Benachrichtigung bei Wiederverfügbarkeit",
  "countdown timer": "Countdown-Timer",
  "cross-selling": "Cross-Selling",
  "faq page": "FAQ-Seite",
  "product badges": "Produkt-Badges",
  "promo popups": "Aktions-Pop-ups",
  "promo banners": "Aktionsbanner",
  "quick view": "Schnellansicht",
  "trust badges": "Vertrauenssiegel",
  "age verifier": "Altersprüfung",
  blogs: "Blog",
  "customer reviews": "Kundenbewertungen",
  "product reviews": "Produktbewertungen",
  "eu translations (en, fr, it, de, es)": "EU-Übersetzungen (EN, FR, IT, DE, ES)",
  "press coverage": "Pressestimmen",
  "recommended products": "Empfohlene Produkte",
  "store locator": "Filialfinder",

  // Merchandising
  merchandising: "Merchandising",
  animation: "Animation",
  "before/after image slider": "Vorher-nachher-Bildvergleich",
  "color swatches": "Farbfelder",
  "high-resolution images": "Hochauflösende Bilder",
  "image galleries": "Bildergalerien",
  "image hotspot": "Bild-Hotspots",
  "image rollover": "Bild-Rollover",
  "image zoom": "Bildzoom",
  "in-menu promos": "Aktionen im Menü",
  "ingredients or nutritional information": "Zutaten & Nährwerte",
  lookbooks: "Lookbooks",
  "product options": "Produktoptionen",
  "product tabs": "Produkt-Tabs",
  "product videos": "Produktvideos",
  "shipping/delivery information": "Versand- & Lieferinformationen",
  "size chart": "Größentabelle",
  slideshow: "Slideshow",
  "stock counter": "Lagerbestandsanzeige",
  "usage information": "Anwendungshinweise",

  // Product discovery
  "product discovery": "Produktsuche & Entdeckung",
  "back-to-top button": "Nach-oben-Button",
  breadcrumbs: "Breadcrumbs",
  "collection page navigation": "Navigation auf Kollektionsseiten",
  "enhanced search": "Erweiterte Suche",
  "infinite scroll": "Endloses Scrollen",
  "mega menu": "Mega-Menü",
  "product filtering and sorting": "Produktfilter & Sortierung",
  "recently viewed": "Zuletzt angesehen",
  "sticky header": "Fixierter Header",
  "swatch filters": "Farbfilter",

  // Industries
  skincare: "Hautpflege",
  cosmetics: "Kosmetik",
  fashion: "Mode",
  jewelry: "Schmuck",
};

/**
 * Display text only: callers keep the stored label for React keys and comparisons, because two
 * stored labels can share one German translation.
 */
export function themeLabel(label: string, lang: "en" | "de"): string {
  if (lang !== "de") return label;
  const key = label.trim().toLowerCase();
  // Own keys only: a CMS label such as "constructor" must not resolve to Object.prototype members.
  return Object.hasOwn(LABELS_DE, key) ? LABELS_DE[key] : label;
}
