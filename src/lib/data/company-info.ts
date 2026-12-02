// Single source of truth for facts the chatbots inject into their system
// prompts. Derived from pricing-wizard.ts so prices stay in sync if the
// wizard changes. Locale-aware: EN and DE strings live side by side.

import type { PlatformId } from "./pricing-wizard";
import {
  PLATFORMS,
  WIX_TIERS,
  CALCULATOR_CONFIG,
  getStartingPrice,
} from "./pricing-wizard";

import { SEO_PLANS } from "./seoPackages";
import {
  ANONYMOUS_SAMPLE_PRODUCTS,
  EMAIL_UNLOCK_MAX_PRODUCTS,
} from "@/lib/product-optimizer/types";

import enMessages from "../../../messages/en.json";
import deMessages from "../../../messages/de.json";

export type PromptLocale = "en" | "de";

const SITE = "https://www.navegaid.com";
const CHATBOT_SOURCE = "chatbot";

export function getPricingDeepLink(
  platformId: PlatformId,
  locale: PromptLocale,
  source: string | null = CHATBOT_SOURCE,
): string {
  const params = new URLSearchParams({ platform: platformId });
  if (source) params.set("from", source);
  return `${SITE}/${locale}/pricing?${params.toString()}`;
}

// EN comes from PLATFORMS[].description (canonical wizard copy);
// DE is hand-translated here so we don't bloat the wizard data file.
const PLATFORM_DESCRIPTIONS_DE: Record<PlatformId, string> = {
  shopify: "Optimal für E-Commerce-Marken und produktbasierte Unternehmen",
  wordpress: "Flexible Inhalte und E-Commerce mit WooCommerce",
  wix: "Ideal für kleine Unternehmenswebsites und einfache Shops",
  custom: "Vollständig individuelle Websites und Anwendungen",
};

export function getCompanyFacts(locale: PromptLocale): string {
  if (locale === "de") {
    return `
Firmenname: NAVEGaid (auch geschrieben „Navegaid").
Slogan: „Websites und E-Commerce, die Unternehmen wachsen lassen."
Gegründet: 2023.
Bediente Regionen: Weltweit, mit Teampräsenz für englische und deutsche Kunden.
Hauptwebsite: ${SITE}/de
Kontaktseite: ${SITE}/de/contact
Buchungsseite (kostenloses 30-min Gespräch): ${SITE}/de/booking
Preisseite: ${SITE}/de/pricing
Über uns: ${SITE}/de/about
Testimonials: ${SITE}/de/testimonials
Blog: ${SITE}/de/blog

Was NAVEGaid macht:
- Webentwicklung (Marketing-Sites, Unternehmenswebsites, Broschüren-Sites) — auch auf Webflow (kein Wizard-Paket, Angebot über den Schätzungs-Chat)
- E-Commerce-Entwicklung (Shopify Plus, WooCommerce, individueller E-Commerce)
- Shopify-Plus-Entwicklung (NAVEGaid ist Shopify-Plus-Partner)
- Geschäftsautomatisierung (Workflows, Integrationen, interne Tools)
- KI-gesteuerte Tools und Produkte (individuelle KI-Funktionen für Unternehmen)
- Entwicklung digitaler Produkte (SaaS, Web-Apps, Mobile-Apps)
- Conversion-Optimierung (CRO an bestehenden Shops/Sites)

Wen NAVEGaid bedient: Kleine und mittelständische Unternehmen, Gründer und wachsende Marken — wir helfen, Ideen und Expertise in skalierbare digitale Produkte zu verwandeln.

Ergebnisse (wie auf der Über-uns-Seite): ${deMessages.AboutPage.hero.stats}
`.trim();
  }
  return `
Company name: NAVEGaid (also written "Navegaid").
Tagline: "Websites and Ecommerce That Help Businesses Grow".
Founded: 2023.
Areas served: Worldwide, with team presence supporting English and German clients.
Primary website: ${SITE}/en
Contact page: ${SITE}/en/contact
Booking page (free 30-min call): ${SITE}/en/booking
Pricing page: ${SITE}/en/pricing
About page: ${SITE}/en/about
Testimonials: ${SITE}/en/testimonials
Blog: ${SITE}/en/blog

What NAVEGaid does:
- Website development (marketing sites, business sites, brochure sites) — including Webflow (no wizard package; quoted through the estimator chat)
- Ecommerce development (Shopify Plus, WooCommerce, custom ecommerce)
- Shopify Plus development (NAVEGaid is a Shopify Plus Partner)
- Business automation (workflows, integrations, internal tools)
- AI-driven tools and products (custom AI features for client businesses)
- Digital product development (SaaS, web apps, mobile apps)
- Conversion optimization (CRO work on existing stores/sites)

Who NAVEGaid serves: Small and medium businesses, entrepreneurs, and growing brands — helping them transform ideas and expertise into scalable digital products.

Track record (as stated on the about page): ${enMessages.AboutPage.hero.stats}
`.trim();
}

export function getPlatformOfferings(locale: PromptLocale): string {
  return PLATFORMS.map((p) => {
    const desc =
      locale === "de" ? PLATFORM_DESCRIPTIONS_DE[p.id] : p.description;
    const link = getPricingDeepLink(p.id, locale);
    const start = getStartingPrice(p.id);
    if (locale === "de") {
      const startStr = start ? ` Ab ${start}.` : "";
      return `- ${p.name}: ${desc}.${startStr} Wizard: ${link}`;
    }
    const startStr = start ? ` Starts at ${start}.` : "";
    return `- ${p.name}: ${desc}.${startStr} Wizard: ${link}`;
  }).join("\n");
}

export function getStarterPackages(locale: PromptLocale): string {
  const [wixBasic, wixStandard, wixPremium] = WIX_TIERS;
  const sho = CALCULATOR_CONFIG.shopify;
  const wp = CALCULATOR_CONFIG.wordpress;

  if (locale === "de") {
    return [
      `Wix-Tiers (Festpreis, schnelle Lieferung):`,
      `  - Basic: ${wixBasic.price} $ — 5 Seiten, Lieferung 2–3 Tage`,
      `  - Standard: ${wixStandard.price} $ — 6–10 Seiten, UI/UX-Verbesserungen, CMS-Integration, Lieferung 5–7 Tage`,
      `  - Premium: ${wixPremium.price} $ — Standard plus Automatisierungs-Setup und individueller Code, Lieferung 7–10 Tage`,
      ``,
      `Shopify (ab ${sho.basePrice} $ Basispreis):`,
      `  - Zusätzliche Seiten: ${sho.additionalPagePrice} $ pro Seite`,
      `  - Plugin-Setup: ${sho.pluginPrice} $ pro Plugin`,
      `  - Produktimport: ab 50 $ (1–100 Produkte) bis 200 $ (1.000+)`,
      `  - Add-ons: SEO-Setup 150 $, Speed 100 $, Analytics 75 $, App-Integrationen 125 $`,
      ``,
      `WordPress mit WooCommerce (ab ${wp.basePrice} $ Basispreis):`,
      `  - Zusätzliche Seiten: ${wp.additionalPagePrice} $ pro Seite`,
      `  - Plugin-Setup: ${wp.pluginPrice} $ pro Plugin`,
      `  - Produktimport: ab 70 $ (1–100 Produkte) bis 300 $ (1.000+)`,
      `  - Add-ons: SEO-Setup 150 $, Speed 100 $, Analytics 75 $, App-Integrationen 125 $`,
      ``,
      `Custom Code:`,
      `  - Kein fester Wizard-Preis. Verwende den Schätzungs-Chat (Custom-Tier 400 $ – 12.000 $).`,
    ].join("\n");
  }
  return [
    `Wix tiers (fixed-price, fast delivery):`,
    `  - Basic: $${wixBasic.price} — 5 pages, delivered in 2–3 days`,
    `  - Standard: $${wixStandard.price} — 6–10 pages, UI/UX improvements, CMS integration, delivered in 5–7 days`,
    `  - Premium: $${wixPremium.price} — Standard plus automation setup and custom code, delivered in 7–10 days`,
    ``,
    `Shopify (from $${sho.basePrice} base):`,
    `  - Additional pages: $${sho.additionalPagePrice} each`,
    `  - Plugin setup: $${sho.pluginPrice} per plugin`,
    `  - Product import: from $50 (1–100 products) up to $200 (1,000+)`,
    `  - Add-ons: SEO setup $150, speed $100, analytics $75, app integrations $125`,
    ``,
    `WordPress with WooCommerce (from $${wp.basePrice} base):`,
    `  - Additional pages: $${wp.additionalPagePrice} each`,
    `  - Plugin setup: $${wp.pluginPrice} per plugin`,
    `  - Product import: from $70 (1–100 products) up to $300 (1,000+)`,
    `  - Add-ons: SEO setup $150, speed $100, analytics $75, app integrations $125`,
    ``,
    `Custom Code:`,
    `  - No fixed wizard pricing. Use the estimator chat (custom tier $400–$12,000).`,
  ].join("\n");
}

// FAQ text comes from the same messages the pricing page renders, so the
// chatbot never drifts from what visitors read.
export function getPricingFaqHighlights(locale: PromptLocale): string {
  const messages = locale === "de" ? deMessages : enMessages;
  return messages.PricingFAQ.items
    .map((faq) => `Q: ${faq.question}\nA: ${faq.answer}`)
    .join("\n\n");
}

export function getTwoQuotePaths(locale: PromptLocale): string {
  if (locale === "de") {
    return `Es gibt zwei Wege zu einem Angebot:
1. Strukturierter Wizard auf ${SITE}/de/pricing — schnell, Festpreis, ideal für getemplatete Shopify-, WordPress- oder Wix-Projekte mit klarem Umfang.
2. KI-Schätzungs-Chat (Tab „Projektkostenschätzung erhalten" im Widget oder der Custom-Pfad auf der Preisseite) — ideal für individuelle Entwicklung, unklaren Scope oder komplexe Anforderungen.`;
  }
  return `There are two paths to a quote:
1. Structured wizard at ${SITE}/en/pricing — fast, fixed-price, ideal for templated Shopify, WordPress, or Wix projects with clear scope.
2. AI estimator chat (the "Get a project fee estimate" tab in this widget, or the Custom flow on the pricing page) — ideal for custom development, unclear scope, or complex requirements.`;
}

// ─── Team roster ─────────────────────────────────────────────────────────────
// Source of truth for who is on the team. Mirrors src/app/[locale]/about/_components/Team.tsx.
// Keep this list in sync if team membership changes.

interface TeamMemberFact {
  name: string;
  roleEn: string;
  roleDe: string;
  shortBioEn: string;
  shortBioDe: string;
}

const TEAM: TeamMemberFact[] = [
  {
    name: "Henry",
    roleEn: "CEO & Founder",
    roleDe: "CEO & Gründer",
    shortBioEn:
      "Leads strategy, client relationships, and overall direction. Founded NAVEGaid in 2023.",
    shortBioDe:
      "Leitet Strategie, Kundenbeziehungen und Gesamtausrichtung. Gründete NAVEGaid 2023.",
  },
  {
    name: "Sofiyah",
    roleEn: "Client Success Manager",
    roleDe: "Client Success Managerin",
    shortBioEn:
      "Onboards new clients and is the day-to-day point of contact during projects.",
    shortBioDe:
      "Begleitet neue Kunden im Onboarding und ist Ansprechpartnerin während des Projekts.",
  },
  {
    name: "Meidian",
    roleEn: "Project & App Manager",
    roleDe: "Projekt- & App-Manager",
    shortBioEn:
      "Coordinates timelines and scope across web and app builds.",
    shortBioDe:
      "Koordiniert Zeitpläne und Scope für Web- und App-Projekte.",
  },
  {
    name: "Anindya",
    roleEn: "Developer",
    roleDe: "Entwicklerin",
    shortBioEn:
      "Builds and ships features across NAVEGaid's web and ecommerce projects.",
    shortBioDe:
      "Entwickelt und liefert Features für NAVEGaids Web- und E-Commerce-Projekte.",
  },
  {
    name: "Auzan",
    roleEn: "Developer",
    roleDe: "Entwickler",
    shortBioEn:
      "Builds and ships features across NAVEGaid's web and ecommerce projects.",
    shortBioDe:
      "Entwickelt und liefert Features für NAVEGaids Web- und E-Commerce-Projekte.",
  },
  {
    name: "Serena",
    roleEn: "Marketing Specialist",
    roleDe: "Marketing-Spezialistin",
    shortBioEn:
      "Handles content, SEO, and growth marketing for NAVEGaid and its clients.",
    shortBioDe:
      "Verantwortet Content, SEO und Growth-Marketing für NAVEGaid und Kunden.",
  },
  {
    name: "Alfionina",
    roleEn: "UI/UX Designer",
    roleDe: "UI/UX-Designerin",
    shortBioEn:
      "Designs user interfaces and conversion-focused flows for client projects.",
    shortBioDe:
      "Gestaltet UI und conversion-optimierte Flows für Kundenprojekte.",
  },
];

export function getTeamRoster(locale: PromptLocale): string {
  const aboutUrl = `${SITE}/${locale}/about`;
  const lines = TEAM.map((m) => {
    const role = locale === "de" ? m.roleDe : m.roleEn;
    const bio = locale === "de" ? m.shortBioDe : m.shortBioEn;
    return `- ${m.name} — ${role}. ${bio}`;
  });
  if (locale === "de") {
    return [
      `NAVEGaid ist ein internationales Team. Aktuelle Mitglieder:`,
      ...lines,
      ``,
      `Vollständige Profile (mit LinkedIn): ${aboutUrl}`,
      `Hinweis: Erfinde keine Mitarbeiter, die hier nicht gelistet sind.`,
    ].join("\n");
  }
  return [
    `NAVEGaid is an international team. Current members:`,
    ...lines,
    ``,
    `Full bios (with LinkedIn): ${aboutUrl}`,
    `Note: do not invent team members who are not listed here.`,
  ].join("\n");
}

// ─── Services depth ──────────────────────────────────────────────────────────
// Detailed service descriptions. Use these to answer "what exactly do you do
// for X" questions without bloating the company-facts block.

export function getServicesDetails(locale: PromptLocale): string {
  if (locale === "de") {
    return [
      `Webentwicklung: Marketing-Sites, Unternehmens-Sites, Multi-Page-Websites mit CMS-Anbindung. Performance-, SEO- und Accessibility-orientiert.`,
      `E-Commerce: Shopify Plus (Partner-Status), WooCommerce (WordPress) und individuelle Shop-Lösungen — Theme-Anpassung, Produktimport, Plugin-Integration, Payment- und Shipping-Setup.`,
      `Conversion-Optimierung (CRO): Audit, A/B-Testing-Setup und gezielte Optimierungen an bestehenden Stores oder Sites.`,
      `Geschäftsautomatisierung: Workflow-Automatisierung, Drittanbieter-Integrationen (CRM, ERP, Marketing-Tools), interne Tools und Dashboards.`,
      `KI-Tools: Custom AI Features (Chatbots, Empfehlungen, Inhaltsgenerierung) — eingebettet in bestehende Sites oder als eigenständige Produkte.`,
      `Digital Products: SaaS-Apps, Web-Apps und Mobile-Apps — von der Discovery über MVP bis zum Launch.`,
      `Wartung & Support: Laufende Pflege, Sicherheitsupdates, Performance-Monitoring; Pakete besprechen wir nach Launch.`,
      ``,
      `NICHT im Angebot (offen kommunizieren, wenn gefragt): Bezahltes Werbe-Management (Google/Meta-Ads-Buying), reine Grafik-/Logo-Designaufträge ohne Web-Kontext, klassisches PR-Management.`,
    ].join("\n");
  }
  return [
    `Web development: marketing sites, business sites, multi-page sites with CMS integration. Performance-, SEO-, and accessibility-focused.`,
    `Ecommerce: Shopify Plus (Partner status), WooCommerce (WordPress), and custom storefronts — theme work, product imports, plugin/app integration, payment and shipping setup.`,
    `Conversion optimization (CRO): audits, A/B-testing setup, and targeted improvements on existing stores or sites.`,
    `Business automation: workflow automation, third-party integrations (CRM, ERP, marketing tools), internal tools and dashboards.`,
    `AI tools: custom AI features (chatbots, recommendations, content generation) — embedded in existing sites or as standalone products.`,
    `Digital products: SaaS apps, web apps, and mobile apps — discovery → MVP → launch.`,
    `Maintenance & support: ongoing care, security updates, performance monitoring; packages are discussed post-launch.`,
    ``,
    `NOT offered (be upfront if asked): paid ad-buying management (Google/Meta ads), standalone graphic/logo design without a web context, traditional PR management.`,
  ].join("\n");
}

// ─── How we work ─────────────────────────────────────────────────────────────

export function getHowWeWork(locale: PromptLocale): string {
  if (locale === "de") {
    return [
      `So läuft ein Projekt typischerweise:`,
      `1. Erstkontakt: Kontaktformular, Pricing-Wizard oder kostenloses 30-min Gespräch (${SITE}/de/booking).`,
      `2. Discovery: Wir klären Scope, Anforderungen und Ziele — schriftlich oder im Call.`,
      `3. Angebot: Festpreis (Wizard) oder individuelles Angebot mit Aufschlüsselung (Custom).`,
      `4. Build: Wöchentliche Updates, Staging-Umgebung zum Review, klare Abnahme-Phasen.`,
      `5. Launch: Deployment, QA, Go-Live-Checks.`,
      `6. Support: Optionaler Wartungsplan oder Stundenkontingent.`,
      ``,
      `Antwortzeit: Innerhalb von 24–48 Stunden an Werktagen.`,
      `Sprachen: Englisch und Deutsch (für deutschsprachige Kunden).`,
      `Zusammenarbeit: Asynchron via E-Mail/Slack plus geplante Calls; Zeitzonen werden flexibel gehandhabt.`,
    ].join("\n");
  }
  return [
    `Typical project flow:`,
    `1. First contact: contact form, pricing wizard, or a free 30-min call (${SITE}/en/booking).`,
    `2. Discovery: we align on scope, requirements, and goals — async or in a call.`,
    `3. Quote: fixed-price (wizard) or itemized custom proposal (custom flow).`,
    `4. Build: weekly updates, staging environment for review, clear sign-off milestones.`,
    `5. Launch: deployment, QA, go-live checks.`,
    `6. Support: optional maintenance plan or hourly retainer.`,
    ``,
    `Response time: within 24–48 hours on business days.`,
    `Languages: English and German (for German-speaking clients).`,
    `Collaboration: async via email/Slack plus scheduled calls; flexible across time zones.`,
  ].join("\n");
}

// ─── Frequently-asked off-the-wizard questions ───────────────────────────────

export function getCommonQuestions(locale: PromptLocale): string {
  if (locale === "de") {
    return [
      `Q: Übernehmt ihr Hosting / Domain-Setup?`,
      `A: Wir setzen Hosting bei Standardanbietern (Vercel, Shopify, dem WordPress-Host des Kunden, etc.) auf und konfigurieren DNS — Hosting selbst rechnen die Anbieter direkt mit dir ab.`,
      ``,
      `Q: Was passiert nach dem Launch?`,
      `A: Optional bieten wir Wartungspakete (Updates, Backups, kleine Änderungen) an. Wenn du nichts buchst, übergeben wir die Site sauber dokumentiert.`,
      ``,
      `Q: Wie viele Revisionen sind enthalten?`,
      `A: Im Wizard-Festpreis sind sinnvolle Revisionsrunden im Scope; größere Änderungen am Scope sind Change-Requests und werden separat abgerechnet.`,
      ``,
      `Q: Wem gehört der Code / die Site?`,
      `A: Dem Kunden — nach Bezahlung gehören Code, Design und alle Assets dem Kunden. NAVEGaid behält keine Eigentumsrechte.`,
      ``,
      `Q: Arbeitet ihr international?`,
      `A: Ja — Kunden in Europa, Nordamerika und darüber hinaus; das Team arbeitet remote und über Zeitzonen hinweg.`,
    ].join("\n");
  }
  return [
    `Q: Do you handle hosting / domain setup?`,
    `A: We set up hosting on standard providers (Vercel, Shopify, the client's WordPress host, etc.) and configure DNS — hosting itself is billed by the provider directly to you.`,
    ``,
    `Q: What happens after launch?`,
    `A: We offer optional maintenance packages (updates, backups, small changes). If you don't book one, we hand over the site with clear docs.`,
    ``,
    `Q: How many revisions are included?`,
    `A: Wizard fixed-price scopes include reasonable revision rounds; bigger scope changes are change-requests and billed separately.`,
    ``,
    `Q: Who owns the code / site?`,
    `A: The client. Once paid, code, design, and assets belong to the client. NAVEGaid retains no ownership.`,
    ``,
    `Q: Do you work internationally?`,
    `A: Yes — clients in Europe, North America, and beyond; the team is remote-first across time zones.`,
  ].join("\n");
}

// ─── SEO packages & own products ─────────────────────────────────────────────
// SEO plans come from the same data/messages the /seo-package page renders.
// App facts mirror the /apps pages and Shopify App Store listings.

export function getSeoAndApps(locale: PromptLocale): string {
  const seo = (locale === "de" ? deMessages : enMessages).SeoPackagePage;
  const plans = SEO_PLANS.map((plan) => {
    const copy = seo.plans[plan.id];
    return `  - ${copy.name}: ${plan.price}/${locale === "de" ? "Monat" : "month"}, ${plan.hours} h — ${copy.features.join("; ")}`;
  });
  const seoUrl = `${SITE}/${locale}/seo-package`;
  const optimizerUrl = `${SITE}/${locale}/apps/product-optimizer`;
  const scannerUrl = `${SITE}/${locale}/apps/shopify-qa-scanner`;

  if (locale === "de") {
    return [
      `Monatliche SEO-Pakete (${seoUrl}):`,
      ...plans,
      `  - Laufzeit: ${seo.compare.contractSummaries.threeMonths} Enterprise: ${seo.compare.contractSummaries.sixMonths}`,
      `  - ${seo.compare.footnote} Keine Ranking-Garantie.`,
      ``,
      `Eigene Apps & kostenlose Tools:`,
      `  - Product Optimizer (${optimizerUrl}): bereinigt Shopify-Produkt-CSV-Exporte (Titel, Beschreibungen, SEO-Felder). Die ersten ${ANONYMOUS_SAMPLE_PRODUCTS} Produkte kostenlos, bis ${EMAIL_UNLOCK_MAX_PRODUCTS} mit E-Mail. Als Shopify-App: https://apps.shopify.com/dropshipping-product-optimizer`,
      `  - Shopify QA Scanner (${scannerUrl}): kostenloser, rein lesender Audit eines Shops (bis 40 Seiten); vollständiger Bericht per E-Mail.`,
      `  - ProductSpin AI (Shopify-App, https://apps.shopify.com/prodspin): KI-generierte 360°-Produktansichten; Gratis-Plan, bezahlte Pläne laut Listing.`,
      `  - Metaflow (Shopify-App, https://apps.shopify.com/customizable-dynamic-fields): Formulare, deren Eingaben in Metafeldern landen; Gratis-Plan, bezahlter Plan laut Listing.`,
    ].join("\n");
  }
  return [
    `Monthly SEO packages (${seoUrl}):`,
    ...plans,
    `  - Terms: ${seo.compare.contractSummaries.threeMonths} Enterprise: ${seo.compare.contractSummaries.sixMonths}`,
    `  - ${seo.compare.footnote} No ranking guarantees.`,
    ``,
    `Our own apps & free tools:`,
    `  - Product Optimizer (${optimizerUrl}): cleans up Shopify product CSV exports (titles, descriptions, SEO fields). First ${ANONYMOUS_SAMPLE_PRODUCTS} products free, up to ${EMAIL_UNLOCK_MAX_PRODUCTS} with an email. Also a Shopify app: https://apps.shopify.com/dropshipping-product-optimizer`,
    `  - Shopify QA Scanner (${scannerUrl}): free, read-only store audit (up to 40 pages); full report by email.`,
    `  - ProductSpin AI (Shopify app, https://apps.shopify.com/prodspin): AI-generated 360° product spins; free plan, paid plans on the listing.`,
    `  - Metaflow (Shopify app, https://apps.shopify.com/customizable-dynamic-fields): forms whose answers save to metafields; free plan, paid plan on the listing.`,
  ].join("\n");
}
