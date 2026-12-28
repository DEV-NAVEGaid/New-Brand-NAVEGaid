import type { AuditStage } from "@/lib/audit/runner";
import type { Category, CheckStatus, Severity } from "@/lib/audit/types";

export type AuditLocale = "en" | "de";

export interface AuditCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  domainLabel: string;
  domainPlaceholder: string;
  run: string;
  starting: string;
  promise: string[];
  politeness: string;
  resume: string;
  resumeDismiss: string;
  howTitle: string;
  how: { title: string; body: string }[];
  runningTitle: string;
  runningLeave: string;
  stages: Record<AuditStage | "queued", string>;
  stageDetail: Record<AuditStage, string>;
  pagesProgress: string;
  reportFor: string;
  auditedAt: string;
  cached: string;
  pagesInspected: string;
  scoreLabel: string;
  scoreOutOf: string;
  incompleteTitle: string;
  incompleteBody: string;
  incompleteMissing: string;
  severities: Record<Severity, string>;
  /** [one, other] pairs, picked with Intl.PluralRules. */
  hookBroken: [string, string];
  hookPages: [string, string];
  hookDescriptions: [string, string];
  hookConsole: [string, string];
  verifiedTitle: string;
  verifiedBadge: string;
  verifiedIntro: string;
  statuses: Record<CheckStatus, string>;
  categories: Record<Category, string>;
  checks: Record<string, string>;
  units: Record<string, string>;
  ofUnits: string;
  coverageTitle: string;
  coverageSampled: string;
  coverageSkipped: string;
  coverageNoRender: string;
  gateTitle: string;
  gateBody: string;
  gateList: string[];
  email: string;
  emailPlaceholder: string;
  marketingConsent: string;
  optional: string;
  unlock: string;
  unlocking: string;
  /** Shown in the email gate when Export (or a locked row) is clicked before unlocking. */
  unlockToExport: string;
  privacy: string;
  privacyLink: string;
  sentTo: string;
  detailsTitle: string;
  howToFix: string;
  foundOn: string;
  moreFindings: string;
  noFindings: string;
  aiTitle: string;
  aiBadge: string;
  aiIntro: string;
  aiRun: string;
  aiRunning: string;
  aiEmpty: string;
  aiPossible: string;
  print: string;
  another: string;
  agencyTitle: string;
  agencyBody: string;
  agencyCta: string;
  errorTitle: string;
  errors: Record<string, string>;
  retry: string;
  limitHint: string;
  reportTarget: string;
  monitorTitle: string;
  monitorBody: string;
  monitorCta: string;
  /** Agency call-to-action: under the score before unlock, in next steps after. */
  bookTitle: string;
  bookBody: string;
  bookCta: string;
  /** One real client result under the call-to-action, linked to the case study. */
  bookProof: string;
  /** Quote request: one click after unlock, sent to the unlock email. {email} is that address. */
  quoteCta: string;
  quoteSent: string;
  /** Stands in for {email} when the report was unlocked on an earlier visit. */
  quoteYourEmail: string;
  cachedNote: string;
  /** Shown when the scanned site carries no Shopify marks. */
  notShopifyNote: string;
}

const CHECKS_EN: Record<string, string> = {
  "link.internal.404": "Internal links that return 404",
  "asset.image.broken": "Broken images",
  "link.redirect.chain": "Redirect chains",
  "asset.mixed.content": "Insecure (http) resources on https pages",
  "link.external.broken": "Broken outbound links",
  "perf.lcp.lab": "Largest Contentful Paint (mobile lab)",
  "perf.cls.lab": "Layout shift (mobile lab)",
  "seo.title.missing": "Missing page titles",
  "seo.title.duplicate": "Duplicate page titles",
  "seo.description.missing": "Missing meta descriptions",
  "seo.canonical.missing": "Missing canonical tags",
  "seo.h1.missing": "Pages without an H1",
  "seo.h1.multiple": "Pages with several H1s",
  "seo.alt.missing": "Images without alt text",
  "sd.syntax.invalid": "Structured data that does not parse",
  "sd.product.missing": "Product pages without Product schema",
  "sd.offer.missing": "Product schema without price or availability",
  "sd.price.mismatch": "Schema price differs from the visible price",
  "js.console.error": "Browser console errors",
  "js.network.failure": "Failed script or data requests",
  "i18n.hreflang.malformed": "Invalid hreflang codes",
  "i18n.hreflang.asymmetric": "Language versions that don't link back",
  "mobile.viewport.missing": "Missing mobile viewport tag",
  "trust.policy.missing": "Policy pages linked",
  "trust.contact.missing": "Contact route",
  "link.navigation.empty": "Empty navigation links",
  "perf.lcp.field": "Largest Contentful Paint (real users)",
  "perf.inp.field": "Interaction delay (real users)",
  "perf.cls.field": "Layout shift (real users)",
  "perf.render.blocking": "Render-blocking resources",
  "perf.image.large": "Oversized images",
  "perf.image.format": "Images in older formats",
  "perf.script.count": "Too many scripts per page",
  "seo.title.length": "Page titles too long or short",
  "seo.description.duplicate": "Duplicate meta descriptions",
  "seo.description.thin": "Thin product descriptions",
  "seo.robots": "robots.txt rules",
  "seo.sitemap": "XML sitemap",
  "seo.orphan": "Pages nothing links to",
  "sd.availability.mismatch": "Schema stock differs from the page",
  "sd.breadcrumb.missing": "Pages without breadcrumb schema",
  "sd.organization.missing": "Missing Organization schema",
  "sd.product.fields": "Product schema missing fields",
  "sd.offer.fields": "Offer schema missing fields",
  "sd.breadcrumb.fields": "Breadcrumb schema missing fields",
  "sd.organization.fields": "Organization schema missing fields",
  "audit.template.coverage": "Key page types checked",
  "i18n.translation": "Untranslated text",
  "i18n.currency": "Currency matches the language",
  "mobile.overflow": "Content wider than the phone screen",
  "mobile.tap.target": "Tap targets too small",
  "mobile.font.size": "Text too small on phones",
  "trust.checkout.entry": "Checkout button reachable",
  "trust.shipping.info": "Shipping information",
  "content.placeholder.text": "Leftover placeholder text",
  "content.placeholder.image": "Leftover placeholder images",
  "theme.placeholder.text": "Placeholder text in theme files",
  "theme.disallowed.word": "Disallowed words in theme files",
};

const CHECKS_DE: Record<string, string> = {
  "link.internal.404": "Interne Links mit 404",
  "asset.image.broken": "Defekte Bilder",
  "link.redirect.chain": "Weiterleitungsketten",
  "asset.mixed.content": "Unsichere (http) Ressourcen auf https-Seiten",
  "link.external.broken": "Defekte externe Links",
  "perf.lcp.lab": "Largest Contentful Paint (mobiler Labortest)",
  "perf.cls.lab": "Layoutverschiebung (mobiler Labortest)",
  "seo.title.missing": "Fehlende Seitentitel",
  "seo.title.duplicate": "Doppelte Seitentitel",
  "seo.description.missing": "Fehlende Meta-Beschreibungen",
  "seo.canonical.missing": "Fehlende Canonical-Tags",
  "seo.h1.missing": "Seiten ohne H1",
  "seo.h1.multiple": "Seiten mit mehreren H1",
  "seo.alt.missing": "Bilder ohne Alt-Text",
  "sd.syntax.invalid": "Strukturierte Daten, die nicht lesbar sind",
  "sd.product.missing": "Produktseiten ohne Product-Schema",
  "sd.offer.missing": "Product-Schema ohne Preis oder Verfügbarkeit",
  "sd.price.mismatch": "Schema-Preis weicht vom sichtbaren Preis ab",
  "js.console.error": "Fehler in der Browser-Konsole",
  "js.network.failure": "Fehlgeschlagene Skript- oder Datenanfragen",
  "i18n.hreflang.malformed": "Ungültige hreflang-Codes",
  "i18n.hreflang.asymmetric": "Sprachversionen ohne Rückverweis",
  "mobile.viewport.missing": "Fehlendes Viewport-Tag für Mobilgeräte",
  "trust.policy.missing": "Verlinkte Richtlinienseiten",
  "trust.contact.missing": "Kontaktmöglichkeit",
  "link.navigation.empty": "Leere Navigationslinks",
  "perf.lcp.field": "Largest Contentful Paint (echte Nutzer)",
  "perf.inp.field": "Reaktionszeit (echte Nutzer)",
  "perf.cls.field": "Layoutverschiebung (echte Nutzer)",
  "perf.render.blocking": "Render-blockierende Ressourcen",
  "perf.image.large": "Zu große Bilder",
  "perf.image.format": "Bilder in älteren Formaten",
  "perf.script.count": "Zu viele Skripte pro Seite",
  "seo.title.length": "Seitentitel zu lang oder zu kurz",
  "seo.description.duplicate": "Doppelte Meta-Beschreibungen",
  "seo.description.thin": "Dünne Produktbeschreibungen",
  "seo.robots": "robots.txt-Regeln",
  "seo.sitemap": "XML-Sitemap",
  "seo.orphan": "Seiten ohne interne Verlinkung",
  "sd.availability.mismatch": "Schema-Bestand weicht von der Seite ab",
  "sd.breadcrumb.missing": "Seiten ohne Breadcrumb-Schema",
  "sd.organization.missing": "Fehlendes Organization-Schema",
  "sd.product.fields": "Product-Schema mit fehlenden Feldern",
  "sd.offer.fields": "Offer-Schema mit fehlenden Feldern",
  "sd.breadcrumb.fields": "Breadcrumb-Schema mit fehlenden Feldern",
  "sd.organization.fields": "Organization-Schema mit fehlenden Feldern",
  "audit.template.coverage": "Wichtige Seitentypen geprüft",
  "i18n.translation": "Nicht übersetzter Text",
  "i18n.currency": "Währung passt zur Sprache",
  "mobile.overflow": "Inhalt breiter als der Handybildschirm",
  "mobile.tap.target": "Zu kleine Tippflächen",
  "mobile.font.size": "Zu kleine Schrift auf Handys",
  "trust.checkout.entry": "Checkout-Button erreichbar",
  "trust.shipping.info": "Versandinformationen",
  "content.placeholder.text": "Vergessener Platzhaltertext",
  "content.placeholder.image": "Vergessene Platzhalterbilder",
  "theme.placeholder.text": "Platzhaltertext in Theme-Dateien",
  "theme.disallowed.word": "Unerwünschte Wörter in Theme-Dateien",
};

export const auditCopy: Record<AuditLocale, AuditCopy> = {
  en: {
    eyebrow: "SHOPIFY QA SCANNER · FREE AUDIT",
    title: "Find what's broken on your store before your customers do",
    subtitle:
      "Enter your store's address. We check up to 40 pages for broken links and images, SEO gaps, structured-data errors, console errors and mobile basics, then show your health score and every issue count. No email needed.",
    domainLabel: "Store address",
    domainPlaceholder: "yourstore.com",
    run: "Run free audit",
    starting: "Starting…",
    promise: ["Score and issue counts free", "Exact URLs and fixes with your email", "Read-only: we never change your store"],
    politeness:
      "We follow robots.txt, identify ourselves as NAVEGaidAuditBot and limit how fast we crawl. A store is re-checked at most once a day; repeat visits show the cached result and its age.",
    resume: "Open your last audit of {host}",
    resumeDismiss: "Forget it",
    howTitle: "Two kinds of result, never mixed",
    how: [
      {
        title: "Verified findings",
        body: "Fixed rules over the pages we fetched. A 404 is a 404. These, and only these, make up the score.",
      },
      {
        title: "What we could not check",
        body: "A timeout, a blocked page or a missing measurement is reported as unchecked, never as a pass. No report from us says “all good”.",
      },
      {
        title: "A sample, stated as one",
        body: "The free audit covers up to 40 pages. Counts describe those pages; we never extrapolate them to your whole catalog.",
      },
    ],
    runningTitle: "Auditing {host}",
    runningLeave: "This usually takes one to three minutes. You can close this tab: the report stays available on this device for 3 days.",
    stages: {
      queued: "Waiting for a crawler",
      crawl: "Reading your pages",
      probe: "Checking links and images",
      render: "Running a mobile browser test",
      score: "Scoring",
    },
    stageDetail: {
      crawl: "robots.txt, sitemap, home, collections, products, policies",
      probe: "Every internal link and image on the inspected pages",
      render: "Console errors and lab load times on up to 4 key pages",
      score: "Weighing verified findings by category",
    },
    pagesProgress: "{done} of up to {budget} pages",
    reportFor: "Report for",
    auditedAt: "Audited {date}",
    cached: "Cached result from {age} ago",
    pagesInspected: "{count} pages inspected",
    scoreLabel: "Store health score",
    scoreOutOf: "/100",
    incompleteTitle: "Audit incomplete — no score",
    incompleteBody:
      "Some required checks could not run, so we don't print a number that would look more certain than it is. Every verified finding below still stands.",
    incompleteMissing: "Not checked: {checks}",
    severities: { critical: "Critical", major: "Major", minor: "Minor", info: "Info" },
    hookBroken: ["{count} broken link", "{count} broken links"],
    hookPages: ["on {count} page", "on {count} pages"],
    hookDescriptions: ["{count} page without a meta description", "{count} pages without a meta description"],
    hookConsole: ["{count} console error", "{count} console errors"],
    verifiedTitle: "Every check we ran",
    verifiedBadge: "Verified · stated as fact",
    verifiedIntro: "Including the ones you passed and the ones we could not check.",
    statuses: { fail: "Issues", pass: "Passed", unknown: "Not checked", not_applicable: "Not applicable" },
    categories: {
      links: "Links and assets",
      performance: "Performance",
      seo: "SEO",
      "structured-data": "Structured data",
      "storefront-js": "Storefront JS",
      multilingual: "Multilingual",
      mobile: "Mobile",
      "trust-conversion": "Trust and conversion",
    },
    checks: CHECKS_EN,
    // Counts read "1 of 10 <unit>", so units are plural.
    units: {
      "internal link destination": "internal links",
      "image source": "images",
      "inspected https page": "https pages",
      "outbound link destination": "outbound links",
      "rendered page (mobile lab)": "pages tested in a mobile lab",
      "inspected page": "pages",
      image: "images",
      "JSON-LD block": "JSON-LD blocks",
      "product page": "product pages",
      "console error event": "console events",
      "failed request": "requests",
      "hreflang annotation": "hreflang tags",
      "hreflang pair": "hreflang pairs",
      "inspected site": "site checks",
      "inspected navigation link": "navigation links",
      "field metric URL": "URLs with real-user data",
      "rendered page run": "rendered pages",
      "rendered image request": "loaded images",
      "product description": "product descriptions",
      "robots document": "robots.txt files",
      "sitemap discovery": "sitemap checks",
      "catalogue page": "catalog pages",
      "product variant": "product variants",
      "JSON-LD schema node": "schema items",
      "required coverage requirement": "required page types",
      "script or data request": "script and data requests",
      "locale string": "text strings",
      "locale currency": "currency checks",
      "mobile page run": "mobile page tests",
      "policy link type": "policy types",
      "checkout entry": "checkout entries",
      "page text sample": "page text samples",
      "placeholder marker sample": "placeholder checks",
      "theme text file": "theme files",
    },
    ofUnits: "{failed} of {inspected} {unit}",
    coverageTitle: "What this audit covered",
    coverageSampled: "{inspected} pages inspected; {found} URLs found in your sitemap.",
    coverageSkipped: "{count} pages could not be fetched and were skipped, not counted as passes.",
    coverageNoRender: "The mobile browser test did not run, so console errors and load times are unchecked.",
    gateTitle: "See exactly where, and how to fix it",
    gateBody: "Counts are free. Enter your email to see the affected URLs and step-by-step fixes, and get a link to this report.",
    gateList: ["The exact URL behind every finding", "Plain-language fix steps", "A printable report for your developer"],
    email: "Work email",
    emailPlaceholder: "you@yourstore.com",
    marketingConsent: "Also send me occasional Shopify store tips from NAVEGaid. Unsubscribe anytime.",
    optional: "OPTIONAL",
    unlock: "Show the detailed report",
    unlocking: "Unlocking…",
    unlockToExport: "Enter your email to unlock and export the full report.",
    privacy: "We use your email to send this report. Marketing only if you tick the optional box.",
    privacyLink: "Privacy policy",
    sentTo: "Unlocked. We've emailed the report link to {email}.",
    detailsTitle: "Findings and fixes",
    howToFix: "How to fix",
    foundOn: "Found on",
    moreFindings: "+{count} more of the same kind",
    noFindings: "Nothing to fix here.",
    aiTitle: "Possible issues, review these",
    aiBadge: "AI-assisted · not verified",
    aiIntro: "An AI reviews screenshots of your key pages for overlapping elements, cut-off text, broken grids and placeholder copy. These are suggestions for a human to check. They never change your score.",
    aiRun: "Run the AI review",
    aiRunning: "Reviewing screenshots…",
    aiEmpty: "The AI review found nothing worth flagging. That is not a guarantee; it only covers the screenshots taken.",
    aiPossible: "Possible issue",
    print: "Print or save as PDF",
    another: "Audit another store",
    agencyTitle: "Want us to fix it?",
    agencyBody: "Book a store audit: a manual review, a call and a prioritized fix plan. NAVEGaid builds, fixes and maintains Shopify stores — send us this report and we'll quote the fixes.",
    agencyCta: "Talk to our team",
    errorTitle: "We couldn't run this audit",
    errors: {
      invalid: "Enter a store address like yourstore.com.",
      unresolvable: "We couldn't find that domain. Check the spelling.",
      burst: "You've started several audits in a few minutes. Try again shortly.",
      daily: "You've reached today's free audit limit. It resets at midnight UTC.",
      burstAt: "Free audits are limited to {limit} every 15 minutes. You can start another in {minutes} min (at {time}).",
      dailyAt: "You've used all {limit} free audits for today. You can run more from {time}.",
      busy: "We can't start a new audit of this store right now. Please try again later.",
      unavailable: "The scanner is temporarily unavailable. Please try again later.",
      failed: "The audit stopped before it finished.",
      expired: "This report has expired or the link is incomplete. Run a new audit.",
      generic: "Something went wrong. Please try again.",
    },
    retry: "Try again",
    limitHint: "Finished audits stay viewable on this device; you don't need to re-run them.",
    reportTarget: "Public storefront sample",
    monitorTitle: "Prefer it inside Shopify? Install Monitorly.",
    monitorBody: "This free audit is a one-off sample of up to 40 public pages. Monitorly, our Shopify app, re-scans your store daily or weekly and alerts you when new issues appear. Free plan available.",
    monitorCta: "Install Monitorly",
    bookTitle: "Want us to fix it?",
    bookBody: "Book a store audit: a manual review, a call and a prioritized fix plan, or request a quote from €30.",
    bookCta: "Or book a free call",
    bookProof: "Case study: after six weeks of our SEO work, a Shopify store got 653 clicks from Google in 38 days, up from 194.",
    quoteCta: "Request a quote by email",
    quoteSent: "Thank you. We'll email your quote to {email} within 48 hours. Check your spam folder too, or ask us in the chat.",
    quoteYourEmail: "your email",
    cachedNote: "Cached result from {age} ago",
    notShopifyNote: "This doesn't look like a Shopify store. Links, SEO, speed and trust checks still apply; checks that need Shopify data show as not applicable.",
  },
  de: {
    eyebrow: "SHOPIFY QA SCANNER · GRATIS-AUDIT",
    title: "Finden Sie Fehler in Ihrem Shop, bevor Ihre Kunden sie finden",
    subtitle:
      "Geben Sie die Adresse Ihres Shops ein. Wir prüfen bis zu 40 Seiten auf defekte Links und Bilder, SEO-Lücken, Fehler in strukturierten Daten, Konsolenfehler und mobile Grundlagen und zeigen Ihnen Health-Score und alle Fehlerzahlen. Ohne E-Mail.",
    domainLabel: "Shop-Adresse",
    domainPlaceholder: "ihrshop.de",
    run: "Kostenloses Audit starten",
    starting: "Startet…",
    promise: ["Score und Fehlerzahlen gratis", "Genaue URLs und Lösungen mit Ihrer E-Mail-Adresse", "Nur lesend: wir ändern nichts an Ihrem Shop"],
    politeness:
      "Wir beachten robots.txt, geben uns als NAVEGaidAuditBot zu erkennen und crawlen gedrosselt. Ein Shop wird höchstens einmal täglich neu geprüft; danach sehen Sie das zwischengespeicherte Ergebnis mit Alter.",
    resume: "Ihr letztes Audit von {host} öffnen",
    resumeDismiss: "Vergessen",
    howTitle: "Zwei Arten von Ergebnis, nie vermischt",
    how: [
      {
        title: "Geprüfte Befunde",
        body: "Feste Regeln über die abgerufenen Seiten. Ein 404 ist ein 404. Nur diese Befunde fließen in den Score ein.",
      },
      {
        title: "Was wir nicht prüfen konnten",
        body: "Ein Timeout, eine blockierte Seite oder eine fehlende Messung gilt als ungeprüft, nie als bestanden. Kein Bericht von uns sagt „alles gut“.",
      },
      {
        title: "Eine Stichprobe, klar benannt",
        body: "Das Gratis-Audit umfasst bis zu 40 Seiten. Die Zahlen beschreiben diese Seiten; wir rechnen sie nie auf Ihren ganzen Katalog hoch.",
      },
    ],
    runningTitle: "Audit von {host}",
    runningLeave: "Das dauert meist ein bis drei Minuten. Sie können den Tab schließen: Der Bericht bleibt 3 Tage auf diesem Gerät verfügbar.",
    stages: {
      queued: "Warten auf einen Crawler",
      crawl: "Seiten werden gelesen",
      probe: "Links und Bilder werden geprüft",
      render: "Mobiler Browsertest läuft",
      score: "Bewertung",
    },
    stageDetail: {
      crawl: "robots.txt, Sitemap, Startseite, Kollektionen, Produkte, Richtlinien",
      probe: "Jeder interne Link und jedes Bild auf den geprüften Seiten",
      render: "Konsolenfehler und Ladezeiten im Labortest auf bis zu 4 Kernseiten",
      score: "Geprüfte Befunde nach Kategorie gewichten",
    },
    pagesProgress: "{done} von bis zu {budget} Seiten",
    reportFor: "Bericht für",
    auditedAt: "Geprüft am {date}",
    cached: "Zwischengespeichertes Ergebnis von vor {age}",
    pagesInspected: "{count} Seiten geprüft",
    scoreLabel: "Shop-Health-Score",
    scoreOutOf: "/100",
    incompleteTitle: "Audit unvollständig – kein Score",
    incompleteBody:
      "Einige Pflichtprüfungen konnten nicht laufen. Deshalb zeigen wir keine Zahl, die sicherer wirkt, als sie ist. Alle geprüften Befunde unten gelten trotzdem.",
    incompleteMissing: "Nicht geprüft: {checks}",
    severities: { critical: "Kritisch", major: "Wichtig", minor: "Gering", info: "Info" },
    hookBroken: ["{count} defekter Link", "{count} defekte Links"],
    hookPages: ["auf {count} Seite", "auf {count} Seiten"],
    hookDescriptions: ["{count} Seite ohne Meta-Beschreibung", "{count} Seiten ohne Meta-Beschreibung"],
    hookConsole: ["{count} Konsolenfehler", "{count} Konsolenfehler"],
    verifiedTitle: "Alle durchgeführten Prüfungen",
    verifiedBadge: "Geprüft · als Fakt",
    verifiedIntro: "Auch die bestandenen und die, die wir nicht prüfen konnten.",
    statuses: { fail: "Probleme", pass: "Bestanden", unknown: "Nicht geprüft", not_applicable: "Nicht zutreffend" },
    categories: {
      links: "Links und Assets",
      performance: "Performance",
      seo: "SEO",
      "structured-data": "Strukturierte Daten",
      "storefront-js": "Storefront-JS",
      multilingual: "Mehrsprachigkeit",
      mobile: "Mobil",
      "trust-conversion": "Vertrauen und Conversion",
    },
    checks: CHECKS_DE,
    units: {
      "internal link destination": "internen Linkzielen",
      "image source": "Bildquellen",
      "inspected https page": "geprüften https-Seiten",
      "outbound link destination": "externen Linkzielen",
      "rendered page (mobile lab)": "gerenderten Seiten (mobil)",
      "inspected page": "geprüften Seiten",
      image: "Bildern",
      "JSON-LD block": "JSON-LD-Blöcken",
      "product page": "Produktseiten",
      "console error event": "Konsolenereignissen",
      "failed request": "Anfragen",
      "hreflang annotation": "hreflang-Angaben",
      "hreflang pair": "hreflang-Paaren",
      "inspected site": "Shop-Prüfungen",
      "inspected navigation link": "Navigationslinks",
      "field metric URL": "URLs mit Nutzerdaten",
      "rendered page run": "gerenderten Seiten",
      "rendered image request": "geladenen Bildern",
      "product description": "Produktbeschreibungen",
      "robots document": "robots.txt-Dateien",
      "sitemap discovery": "Sitemap-Prüfungen",
      "catalogue page": "Katalogseiten",
      "product variant": "Produktvarianten",
      "JSON-LD schema node": "Schema-Elementen",
      "required coverage requirement": "Pflicht-Seitentypen",
      "script or data request": "Skript- und Datenanfragen",
      "locale string": "Textstellen",
      "locale currency": "Währungsprüfungen",
      "mobile page run": "mobilen Seitentests",
      "policy link type": "Richtlinientypen",
      "checkout entry": "Checkout-Zugängen",
      "page text sample": "Textproben",
      "placeholder marker sample": "Platzhalterprüfungen",
      "theme text file": "Theme-Dateien",
    },
    ofUnits: "{failed} von {inspected} {unit}",
    coverageTitle: "Was dieses Audit abgedeckt hat",
    coverageSampled: "{inspected} Seiten geprüft; {found} URLs in Ihrer Sitemap gefunden.",
    coverageSkipped: "{count} Seiten konnten nicht abgerufen werden und wurden übersprungen, nicht als bestanden gezählt.",
    coverageNoRender: "Der mobile Browsertest lief nicht, daher sind Konsolenfehler und Ladezeiten ungeprüft.",
    gateTitle: "Sehen Sie genau, wo – und wie Sie es beheben",
    gateBody: "Die Zahlen sind gratis. Mit Ihrer E-Mail-Adresse sehen Sie die betroffenen URLs und Schritt-für-Schritt-Lösungen und bekommen einen Link zu diesem Bericht.",
    gateList: ["Die genaue URL hinter jedem Befund", "Lösungsschritte in klarer Sprache", "Ein druckbarer Bericht für Ihren Entwickler"],
    email: "Geschäftliche E-Mail",
    emailPlaceholder: "name@ihrshop.de",
    marketingConsent: "Schicken Sie mir auch gelegentlich Shopify-Tipps von NAVEGaid. Jederzeit abbestellbar.",
    optional: "OPTIONAL",
    unlock: "Ausführlichen Bericht anzeigen",
    unlocking: "Wird freigeschaltet…",
    unlockToExport: "Geben Sie Ihre E-Mail-Adresse ein, um den vollständigen Bericht freizuschalten und zu exportieren.",
    privacy: "Wir nutzen Ihre E-Mail-Adresse, um diesen Bericht zu senden. Marketing nur, wenn Sie das optionale Feld ankreuzen.",
    privacyLink: "Datenschutz",
    sentTo: "Freigeschaltet. Wir haben den Link an {email} geschickt.",
    detailsTitle: "Befunde und Lösungen",
    howToFix: "So beheben Sie es",
    foundOn: "Gefunden auf",
    moreFindings: "+{count} weitere derselben Art",
    noFindings: "Hier gibt es nichts zu beheben.",
    aiTitle: "Mögliche Probleme, bitte prüfen",
    aiBadge: "KI-gestützt · nicht verifiziert",
    aiIntro: "Eine KI prüft Screenshots Ihrer wichtigsten Seiten auf überlappende Elemente, abgeschnittenen Text, kaputte Raster und Platzhaltertexte. Das sind Hinweise für eine menschliche Prüfung. Sie verändern Ihren Score nie.",
    aiRun: "KI-Prüfung starten",
    aiRunning: "Screenshots werden geprüft…",
    aiEmpty: "Die KI-Prüfung hat nichts Auffälliges gefunden. Das ist keine Garantie; sie deckt nur die aufgenommenen Screenshots ab.",
    aiPossible: "Mögliches Problem",
    print: "Drucken oder als PDF speichern",
    another: "Anderen Shop prüfen",
    agencyTitle: "Sollen wir das für Sie beheben?",
    agencyBody: "Buchen Sie ein Shop-Audit: eine manuelle Prüfung, ein Gespräch und ein priorisierter Korrekturplan. NAVEGaid baut, repariert und betreut Shopify-Shops — schicken Sie uns diesen Bericht und wir erstellen ein Angebot für die Korrekturen.",
    agencyCta: "Sprechen Sie mit unserem Team",
    errorTitle: "Wir konnten dieses Audit nicht ausführen",
    errors: {
      invalid: "Geben Sie eine Shop-Adresse wie ihrshop.de ein.",
      unresolvable: "Diese Domain haben wir nicht gefunden. Prüfen Sie die Schreibweise.",
      burst: "Sie haben in kurzer Zeit mehrere Audits gestartet. Versuchen Sie es gleich noch einmal.",
      daily: "Sie haben das tägliche Gratis-Limit erreicht. Es setzt sich um Mitternacht UTC zurück.",
      burstAt: "Gratis-Audits sind auf {limit} pro 15 Minuten begrenzt. Das nächste können Sie in {minutes} Min. starten (um {time}).",
      dailyAt: "Sie haben alle {limit} Gratis-Audits für heute genutzt. Weitere sind ab {time} möglich.",
      busy: "Wir können gerade kein neues Audit für diesen Shop starten. Bitte versuchen Sie es später.",
      unavailable: "Der Scanner ist vorübergehend nicht verfügbar. Bitte versuchen Sie es später.",
      failed: "Das Audit wurde vor dem Ende abgebrochen.",
      expired: "Dieser Bericht ist abgelaufen oder der Link unvollständig. Starten Sie ein neues Audit.",
      generic: "Etwas ist schiefgelaufen. Bitte versuchen Sie es noch einmal.",
    },
    retry: "Erneut versuchen",
    limitHint: "Fertige Audits bleiben auf diesem Gerät sichtbar; Sie müssen sie nicht neu starten.",
    reportTarget: "Öffentliche Shop-Stichprobe",
    monitorTitle: "Lieber direkt in Shopify? Installieren Sie Monitorly.",
    monitorBody: "Dieses Gratis-Audit ist eine einmalige Stichprobe von bis zu 40 öffentlichen Seiten. Monitorly, unsere Shopify-App, prüft Ihren Shop täglich oder wöchentlich und meldet sich, sobald neue Probleme auftauchen. Mit kostenlosem Plan.",
    monitorCta: "Monitorly installieren",
    bookTitle: "Sollen wir das für Sie beheben?",
    bookBody: "Buchen Sie ein Shop-Audit: eine manuelle Prüfung, ein Gespräch und ein priorisierter Korrekturplan, oder fordern Sie ein Angebot ab 30 € an.",
    bookCta: "Oder kostenloses Gespräch buchen",
    bookProof: "Fallstudie: Nach sechs Wochen SEO-Arbeit kamen für einen Shopify-Shop in 38 Tagen 653 Klicks von Google statt zuvor 194.",
    quoteCta: "Angebot per E-Mail anfordern",
    quoteSent: "Vielen Dank. Wir schicken Ihr Angebot innerhalb von 48 Stunden an {email}. Schauen Sie auch im Spam-Ordner nach oder schreiben Sie uns im Chat.",
    quoteYourEmail: "Ihre E-Mail-Adresse",
    cachedNote: "Zwischengespeichertes Ergebnis von vor {age}",
    notShopifyNote: "Das sieht nicht nach einem Shopify-Shop aus. Links, SEO, Ladezeit und Vertrauen prüfen wir trotzdem; Prüfungen, die Shopify-Daten brauchen, erscheinen als nicht zutreffend.",
  },
};
