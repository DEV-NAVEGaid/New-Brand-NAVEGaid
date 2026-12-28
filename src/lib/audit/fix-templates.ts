/**
 * Plain-language fix instructions per check, in both site languages. Templated
 * on purpose (plan §5 / PRD G-5): generic AI phrasing is not actionable, and a
 * template can be reviewed once and trusted on every report.
 */

export type FixLocale = "en" | "de";

export interface FixTemplate {
  readonly title: string;
  readonly steps: readonly string[];
}

const TEMPLATES: Record<string, Record<FixLocale, FixTemplate>> = {
  "link.internal.404": {
    en: {
      title: "Point the link at a page that exists",
      steps: [
        "Open the page listed under each finding and find the link.",
        "In Shopify: Online Store › Navigation for menu links, or the theme editor for section buttons.",
        "Change the link to the right page, or add a redirect under Navigation › URL redirects if the page moved.",
      ],
    },
    de: {
      title: "Link auf eine existierende Seite setzen",
      steps: [
        "Öffnen Sie die genannte Seite und suchen Sie den Link.",
        "In Shopify: Onlineshop › Navigation für Menülinks, oder den Theme-Editor für Buttons in Abschnitten.",
        "Setzen Sie den Link auf die richtige Seite oder legen Sie unter Navigation › URL-Weiterleitungen eine Weiterleitung an, falls die Seite umgezogen ist.",
      ],
    },
  },
  "asset.image.broken": {
    en: {
      title: "Replace the missing image",
      steps: [
        "Find the section or product that shows the image on the listed page.",
        "Upload the image again in the theme editor or the product's media, then save.",
      ],
    },
    de: {
      title: "Fehlendes Bild ersetzen",
      steps: [
        "Suchen Sie auf der genannten Seite den Abschnitt oder das Produkt mit dem Bild.",
        "Laden Sie das Bild im Theme-Editor oder in den Produktmedien neu hoch und speichern Sie.",
      ],
    },
  },
  "link.redirect.chain": {
    en: {
      title: "Link straight to the final address",
      steps: [
        "Each extra redirect hop slows the visit and dilutes SEO signals.",
        "Update the link to the last URL in the chain, or point the first redirect directly at it under Navigation › URL redirects.",
      ],
    },
    de: {
      title: "Direkt auf die Zieladresse verlinken",
      steps: [
        "Jede zusätzliche Weiterleitung verlangsamt den Aufruf und schwächt SEO-Signale.",
        "Setzen Sie den Link auf die letzte URL der Kette oder lassen Sie die erste Weiterleitung unter Navigation › URL-Weiterleitungen direkt dorthin zeigen.",
      ],
    },
  },
  "asset.mixed.content": {
    en: {
      title: "Load the resource over https",
      steps: [
        "Change the http:// address to https:// in the theme code or app embed that adds it.",
        "If the host has no https version, replace the resource or upload it to Shopify Files.",
      ],
    },
    de: {
      title: "Ressource über https laden",
      steps: [
        "Ändern Sie http:// zu https:// im Theme-Code oder App-Embed, das die Ressource einbindet.",
        "Gibt es keine https-Version, ersetzen Sie die Ressource oder laden Sie sie unter Shopify › Dateien hoch.",
      ],
    },
  },
  "link.external.broken": {
    en: {
      title: "Update or remove the outbound link",
      steps: ["Social and partner links change. Update the address in Theme settings or remove the link."],
    },
    de: {
      title: "Externen Link aktualisieren oder entfernen",
      steps: ["Social- und Partnerlinks ändern sich. Aktualisieren Sie die Adresse in den Theme-Einstellungen oder entfernen Sie den Link."],
    },
  },
  "perf.lcp.lab": {
    en: {
      title: "Make the main image or heading appear sooner",
      steps: [
        "Usually the hero image: export it as WebP under ~300 KB and at most 2048 px wide.",
        "Make sure the first image on the page is not lazy-loaded.",
        "Remove apps you no longer use; their scripts compete for bandwidth.",
      ],
    },
    de: {
      title: "Hauptbild oder Überschrift schneller anzeigen",
      steps: [
        "Meist das Hero-Bild: als WebP unter ca. 300 KB und höchstens 2048 px breit exportieren.",
        "Das erste Bild der Seite darf nicht per Lazy-Loading geladen werden.",
        "Entfernen Sie nicht mehr genutzte Apps; ihre Skripte konkurrieren um Bandbreite.",
      ],
    },
  },
  "perf.cls.lab": {
    en: {
      title: "Reserve space for content that loads late",
      steps: [
        "Give images width and height, or an aspect ratio, so the layout does not jump.",
        "Banners, review widgets and announcement bars injected by apps are common causes; ask the app for a fixed-height placeholder.",
      ],
    },
    de: {
      title: "Platz für spät geladene Inhalte reservieren",
      steps: [
        "Geben Sie Bildern Breite und Höhe oder ein Seitenverhältnis, damit das Layout nicht springt.",
        "Häufige Ursachen sind Banner, Bewertungs-Widgets und Ankündigungsleisten von Apps; fragen Sie nach einem Platzhalter mit fester Höhe.",
      ],
    },
  },
  "seo.title.missing": {
    en: { title: "Add a page title", steps: ["Set the title in the page's Search engine listing in Shopify admin."] },
    de: { title: "Seitentitel ergänzen", steps: ["Setzen Sie den Titel im Suchmaschinen-Eintrag der Seite im Shopify-Admin."] },
  },
  "seo.title.duplicate": {
    en: {
      title: "Give each page its own title",
      steps: ["Edit the Search engine listing of the pages that share a title and make each one specific."],
    },
    de: {
      title: "Jeder Seite einen eigenen Titel geben",
      steps: ["Bearbeiten Sie den Suchmaschinen-Eintrag der Seiten mit gleichem Titel und formulieren Sie jeden eindeutig."],
    },
  },
  "seo.description.missing": {
    en: {
      title: "Write a meta description",
      steps: [
        "Products › open the product › Search engine listing › Edit.",
        "Write one or two sentences (about 150 characters) on what the product is and who it is for.",
      ],
    },
    de: {
      title: "Meta-Beschreibung schreiben",
      steps: [
        "Produkte › Produkt öffnen › Suchmaschinen-Eintrag › Bearbeiten.",
        "Schreiben Sie ein bis zwei Sätze (ca. 150 Zeichen) dazu, was das Produkt ist und für wen.",
      ],
    },
  },
  "seo.canonical.missing": {
    en: {
      title: "Add a canonical tag",
      steps: ["Shopify themes output one by default. If it is missing, restore `{{ canonical_url }}` in theme.liquid or ask your developer."],
    },
    de: {
      title: "Canonical-Tag ergänzen",
      steps: ["Shopify-Themes geben es standardmäßig aus. Fehlt es, stellen Sie `{{ canonical_url }}` in theme.liquid wieder her oder fragen Sie Ihren Entwickler."],
    },
  },
  "seo.h1.missing": {
    en: { title: "Add one main heading", steps: ["Give the page a single visible H1 that says what it is about."] },
    de: { title: "Eine Hauptüberschrift ergänzen", steps: ["Geben Sie der Seite genau eine sichtbare H1, die sagt, worum es geht."] },
  },
  "seo.h1.multiple": {
    en: { title: "Keep one H1 per page", steps: ["Change the extra headings to H2 in the section settings or theme code."] },
    de: { title: "Nur eine H1 pro Seite", steps: ["Ändern Sie zusätzliche Überschriften in den Abschnittseinstellungen oder im Theme-Code zu H2."] },
  },
  "seo.alt.missing": {
    en: {
      title: "Describe the image",
      steps: [
        "Products › Media › click the image › Add alt text. For section images, use the theme editor's image settings.",
        "Purely decorative images can use an empty alt text instead.",
      ],
    },
    de: {
      title: "Bild beschreiben",
      steps: [
        "Produkte › Medien › Bild anklicken › Alt-Text hinzufügen. Für Abschnittsbilder die Bildeinstellungen im Theme-Editor nutzen.",
        "Rein dekorative Bilder dürfen einen leeren Alt-Text haben.",
      ],
    },
  },
  "sd.syntax.invalid": {
    en: {
      title: "Fix the broken structured data",
      steps: ["The JSON-LD block does not parse. Test it in Google's Rich Results Test and correct the theme or app that outputs it."],
    },
    de: {
      title: "Defekte strukturierte Daten reparieren",
      steps: ["Der JSON-LD-Block ist nicht lesbar. Prüfen Sie ihn im Rich-Results-Test von Google und korrigieren Sie Theme oder App, die ihn ausgeben."],
    },
  },
  "sd.product.missing": {
    en: {
      title: "Output Product schema on product pages",
      steps: ["Most current Shopify themes include it. Update the theme, or add a product JSON-LD snippet to the product template."],
    },
    de: {
      title: "Product-Schema auf Produktseiten ausgeben",
      steps: ["Aktuelle Shopify-Themes enthalten es meist. Aktualisieren Sie das Theme oder ergänzen Sie ein JSON-LD-Snippet im Produkt-Template."],
    },
  },
  "sd.offer.missing": {
    en: {
      title: "Add price and availability to the schema",
      steps: ["The Product schema needs an offers block with price, priceCurrency and availability for rich results."],
    },
    de: {
      title: "Preis und Verfügbarkeit im Schema ergänzen",
      steps: ["Das Product-Schema braucht einen offers-Block mit price, priceCurrency und availability für Rich Results."],
    },
  },
  "sd.price.mismatch": {
    en: {
      title: "Make the schema price match the page",
      steps: [
        "Search engines can drop or flag listings whose structured price differs from what the store charges.",
        "Usually a hard-coded or app-cached price in the theme's JSON-LD; it should use each variant's live price.",
      ],
    },
    de: {
      title: "Schema-Preis an die Seite angleichen",
      steps: [
        "Suchmaschinen können Einträge ausblenden, wenn der strukturierte Preis vom tatsächlichen Shop-Preis abweicht.",
        "Meist ein fest eingetragener oder von einer App zwischengespeicherter Preis im JSON-LD des Themes; er sollte den aktuellen Preis jeder Variante nutzen.",
      ],
    },
  },
  "js.console.error": {
    en: {
      title: "Check the script behind the error",
      steps: [
        "The source file and line show which theme file or app caused it.",
        "Disable recently installed apps one by one to find the culprit, or send this report to your developer.",
      ],
    },
    de: {
      title: "Skript hinter dem Fehler prüfen",
      steps: [
        "Quelldatei und Zeile zeigen, welche Theme-Datei oder App ihn ausgelöst hat.",
        "Deaktivieren Sie zuletzt installierte Apps nacheinander oder schicken Sie diesen Bericht an Ihren Entwickler.",
      ],
    },
  },
  "js.network.failure": {
    en: {
      title: "Fix or remove the failing request",
      steps: ["A script or data request returned an error status. Check the app or theme file that loads it."],
    },
    de: {
      title: "Fehlerhafte Anfrage beheben oder entfernen",
      steps: ["Eine Skript- oder Datenanfrage lieferte einen Fehlerstatus. Prüfen Sie die App oder Theme-Datei, die sie lädt."],
    },
  },
  "i18n.hreflang.malformed": {
    en: {
      title: "Use valid language codes",
      steps: ["hreflang values must be ISO codes such as de, en-gb or x-default. Check the Markets and language settings or the theme code."],
    },
    de: {
      title: "Gültige Sprachcodes verwenden",
      steps: ["hreflang-Werte müssen ISO-Codes sein, z. B. de, en-gb oder x-default. Prüfen Sie Märkte, Spracheinstellungen oder den Theme-Code."],
    },
  },
  "i18n.hreflang.asymmetric": {
    en: {
      title: "Make language versions link to each other",
      steps: ["Every language version must list all others, including itself. Publish the translation in Settings › Languages so Shopify outputs both sides."],
    },
    de: {
      title: "Sprachversionen gegenseitig verlinken",
      steps: ["Jede Sprachversion muss alle anderen und sich selbst nennen. Veröffentlichen Sie die Übersetzung unter Einstellungen › Sprachen, damit Shopify beide Seiten ausgibt."],
    },
  },
  "mobile.viewport.missing": {
    en: {
      title: "Add the viewport meta tag",
      steps: ['theme.liquid needs <meta name="viewport" content="width=device-width, initial-scale=1"> in the head.'],
    },
    de: {
      title: "Viewport-Meta-Tag ergänzen",
      steps: ['theme.liquid braucht <meta name="viewport" content="width=device-width, initial-scale=1"> im Head.'],
    },
  },
  "trust.policy.missing": {
    en: {
      title: "Publish and link your policies",
      steps: ["Settings › Policies: fill in refund, privacy, terms and shipping, then add them to the footer menu."],
    },
    de: {
      title: "Richtlinien veröffentlichen und verlinken",
      steps: ["Einstellungen › Richtlinien: Rückerstattung, Datenschutz, AGB und Versand ausfüllen und im Footer-Menü verlinken."],
    },
  },
  "trust.contact.missing": {
    en: {
      title: "Give shoppers a way to reach you",
      steps: ["Add a contact page, email link or phone number to the footer menu."],
    },
    de: {
      title: "Kontaktmöglichkeit anbieten",
      steps: ["Ergänzen Sie eine Kontaktseite, E-Mail-Adresse oder Telefonnummer im Footer-Menü."],
    },
  },
};

const ADDITIONAL_TEMPLATES: Record<string, { en: readonly [string, string]; de: readonly [string, string] }> = {
  "content.placeholder.text": { en: ["Review the exact text match", "Check the matched phrase in its page context and replace confirmed placeholder copy. Approved intentional phrases can be allowlisted."], de: ["Exakten Texttreffer prüfen", "Prüfen Sie den Ausdruck im Seitenkontext und ersetzen Sie bestätigte Platzhalter. Absichtliche Formulierungen können freigegeben werden."] },
  "content.placeholder.image": { en: ["Review the placeholder marker", "Check the marked SVG or Liquid source branch in the live storefront. Replace confirmed visible fallback illustrations with the intended imagery."], de: ["Platzhalter-Markierung prüfen", "Prüfen Sie das markierte SVG oder den Liquid-Zweig im Shop. Ersetzen Sie bestätigte sichtbare Platzhalter durch die vorgesehenen Bilder."] },
  "link.navigation.empty": { en: ["Review the navigation anchor", "Give page links a real destination. Use buttons for menu toggles and verify any JavaScript interaction before replacing it."], de: ["Navigationslink prüfen", "Geben Sie Seitenlinks ein echtes Ziel. Verwenden Sie Buttons für Menüschalter und prüfen Sie JavaScript-Verhalten vor Änderungen."] },
  "audit.template.coverage": { en: ["Complete template coverage", "Inspect a home, collection, product and cart page with HTML and browser console evidence. Respect robots restrictions; omitted templates remain unverified."], de: ["Template-Abdeckung vervollständigen", "Prüfen Sie Startseite, Kollektion, Produkt und Warenkorb mit HTML und Browser-Konsole. Beachten Sie robots-Regeln; ausgelassene Templates bleiben ungeprüft."] },
  "theme.placeholder.text": { en: ["Review the configured source string", "Inspect the source location and its rendered context. Replace confirmed placeholder content; source presence alone does not prove visible content."], de: ["Konfigurierten Quelltext prüfen", "Prüfen Sie die Quelltextstelle und ihren sichtbaren Kontext. Ersetzen Sie bestätigte Platzhalter; Quelltext allein beweist keine sichtbaren Inhalte."] },
  "theme.disallowed.word": { en: ["Review the configured source string", "Check the exact matched word in its source and storefront context against your approved copy rules."], de: ["Konfigurierten Quelltext prüfen", "Prüfen Sie das exakt gefundene Wort im Quelltext und im Shop anhand Ihrer freigegebenen Textregeln."] },
  "seo.title.length": { en: ["Review the long title", "Keep the important product or page name first. Preview the title before shortening it; character count alone does not predict truncation."], de: ["Langen Titel prüfen", "Setzen Sie den wichtigsten Produkt- oder Seitennamen zuerst. Prüfen Sie die Vorschau; die Zeichenzahl allein sagt keine Kürzung voraus."] },
  "seo.description.duplicate": { en: ["Write a distinct description", "Edit each affected page's search engine listing so its description explains that specific page."], de: ["Eigene Beschreibung schreiben", "Bearbeiten Sie den Suchmaschinen-Eintrag jeder betroffenen Seite mit einer passenden eigenen Beschreibung."] },
  "seo.description.thin": { en: ["Write a fuller product description", "In Shopify admin → Products, describe materials, fit or size, care and what is in the box. Aim for at least 50 words of the product's own text."], de: ["Produktbeschreibung ausbauen", "Beschreiben Sie in Shopify unter Produkte Material, Passform oder Größe, Pflege und Lieferumfang. Ziel: mindestens 50 Wörter eigener Produkttext."] },
  "seo.orphan": { en: ["Inspect catalogue link coverage", "Run a full catalogue crawl before treating a page as orphaned. Add navigation or collection links if the complete link graph confirms no inbound link."], de: ["Katalog-Verlinkung prüfen", "Prüfen Sie den vollständigen Katalog, bevor eine Seite als unverlinkt gilt. Ergänzen Sie erst bei bestätigtem Befund passende Links."] },
  "seo.robots": { en: ["Review crawler access", "Check robots.txt and the audit bot's access policy. Keep intentional restrictions; retry transient server failures."], de: ["Crawler-Zugriff prüfen", "Prüfen Sie robots.txt und die Zugriffsregeln des Audit-Bots. Behalten Sie beabsichtigte Einschränkungen und wiederholen Sie den Abruf bei vorübergehenden Fehlern."] },
  "seo.sitemap": { en: ["Check sitemap discovery", "Open the site's sitemap and confirm it is available and lists canonical public pages. A discovery failure alone does not prove it is missing."], de: ["Sitemap-Erkennung prüfen", "Öffnen Sie die Sitemap und prüfen Sie Erreichbarkeit sowie kanonische öffentliche URLs. Fehlende Erkennung beweist keine fehlende Sitemap."] },
  "sd.breadcrumb.missing": { en: ["Review breadcrumb markup", "If the page has breadcrumbs, output matching BreadcrumbList JSON-LD in its template."], de: ["Breadcrumb-Markup prüfen", "Geben Sie bei vorhandenen Breadcrumbs passendes BreadcrumbList-JSON-LD im Template aus."] },
  "sd.organization.missing": { en: ["Review organization markup", "Add Organization JSON-LD with the store's real business details where appropriate."], de: ["Organization-Markup prüfen", "Ergänzen Sie gegebenenfalls Organization-JSON-LD mit den tatsächlichen Unternehmensdaten."] },
  "sd.product.fields": { en: ["Complete the Product declaration", "Review the listed JSON-LD fields and ensure the Product name describes the product. Validate the complete markup separately."], de: ["Product-Deklaration ergänzen", "Prüfen Sie die genannten JSON-LD-Felder und den Produktnamen. Validieren Sie das vollständige Markup separat."] },
  "sd.offer.fields": { en: ["Review the Offer fields", "Output an unambiguous decimal price and currency for the offer. Check referenced offers and price specifications separately."], de: ["Offer-Felder prüfen", "Geben Sie einen eindeutigen Dezimalpreis und eine Währung aus. Prüfen Sie referenzierte Angebote und Preisspezifikationen separat."] },
  "sd.breadcrumb.fields": { en: ["Review breadcrumb positions", "Give each breadcrumb entry its correct positive integer position in itemListElement."], de: ["Breadcrumb-Positionen prüfen", "Geben Sie jedem Breadcrumb-Eintrag die richtige positive ganzzahlige Position in itemListElement."] },
  "sd.organization.fields": { en: ["Review organization fields", "Provide the actual organization name in the listed JSON-LD declaration."], de: ["Organization-Felder prüfen", "Geben Sie den tatsächlichen Unternehmensnamen in der genannten JSON-LD-Deklaration an."] },
  "sd.availability.mismatch": { en: ["Make the schema stock match the store", "The theme snippet or SEO app that writes the Product JSON-LD should read each variant's live availability, not a fixed or cached value."], de: ["Schema-Bestand an den Shop angleichen", "Das Theme-Snippet oder die SEO-App, die das Product-JSON-LD schreibt, sollte die aktuelle Verfügbarkeit jeder Variante lesen, keinen festen oder zwischengespeicherten Wert."] },
  "perf.image.large": { en: ["Reduce image transfer size", "Compare resized and compressed versions of the listed image at the size actually displayed."], de: ["Bild-Übertragungsgröße verringern", "Vergleichen Sie verkleinerte und komprimierte Versionen des Bilds in der tatsächlich angezeigten Größe."] },
  "perf.image.format": { en: ["Compare modern image formats", "Test WebP or AVIF against the current image's quality and transfer size before replacing it."], de: ["Moderne Bildformate vergleichen", "Vergleichen Sie WebP oder AVIF mit Qualität und Übertragungsgröße des aktuellen Bilds."] },
  "perf.script.count": { en: ["Review loaded scripts", "Use the request log to identify unused scripts. Remove confirmed unused app embeds and measure again."], de: ["Geladene Skripte prüfen", "Identifizieren Sie ungenutzte Skripte im Anfrageprotokoll. Entfernen Sie bestätigte ungenutzte App-Embeds und messen Sie erneut."] },
  "perf.render.blocking": { en: ["Review blocking resources", "Ask your developer to defer nonessential scripts or styles identified by Lighthouse, then verify page appearance and interactions."], de: ["Blockierende Ressourcen prüfen", "Lassen Sie nicht benötigte Skripte oder Styles aus dem Lighthouse-Befund verzögert laden und prüfen Sie Darstellung sowie Interaktionen."] },
  "mobile.overflow": { en: ["Measure mobile overflow", "Use a browser at the reported mobile viewport and compare document scroll width with viewport width before identifying an overflowing element."], de: ["Mobilen Überlauf messen", "Vergleichen Sie im Browser bei mobiler Ansichtsbreite Dokumentbreite und Ansichtsbreite, bevor ein überlaufendes Element bestimmt wird."] },
  "mobile.tap.target": { en: ["Review touch targets", "Increase the size or spacing of the controls named by the mobile Lighthouse audit and test them on a phone."], de: ["Touch-Ziele prüfen", "Vergrößern Sie die genannten Bedienelemente oder ihre Abstände und testen Sie sie auf einem Telefon."] },
  "mobile.font.size": { en: ["Review mobile text", "Check the text named by Lighthouse at a phone viewport and adjust its size where reading is difficult."], de: ["Mobilen Text prüfen", "Prüfen Sie den von Lighthouse genannten Text bei mobiler Ansichtsbreite und passen Sie schwer lesbare Schriftgrößen an."] },
  "trust.checkout.entry": { en: ["Verify the shopping flow", "In a test session, add an available product to the cart and confirm the checkout entry opens. Do not complete an order."], de: ["Einkaufsablauf prüfen", "Legen Sie ein verfügbares Produkt im Test in den Warenkorb und prüfen Sie den Checkout-Einstieg. Schließen Sie keine Bestellung ab."] },
  "trust.shipping.info": { en: ["Review pre-cart shipping information", "Check whether the selected product's delivery expectations are available before adding it to the cart, for the selected market."], de: ["Versandinformationen vor dem Warenkorb prüfen", "Prüfe, ob Lieferinformationen für das gewählte Produkt und den gewählten Markt vor dem Warenkorb verfügbar sind."] },
  "i18n.translation": { en: ["Compare translated content", "Compare storefront strings with an approved translation catalogue. Brand names and intentionally shared wording may remain unchanged."], de: ["Übersetzte Inhalte vergleichen", "Vergleichen Sie Shop-Texte mit einem freigegebenen Übersetzungskatalog. Marken und bewusst gemeinsame Formulierungen können gleich bleiben."] },
  "i18n.currency": { en: ["Verify market and currency", "Select the market and locale in a browser, then compare the same variant's displayed and structured currency."], de: ["Markt und Währung prüfen", "Wählen Sie Markt und Sprache im Browser und vergleichen Sie angezeigte sowie strukturierte Währung derselben Variante."] },
};

for (const [id, template] of Object.entries(ADDITIONAL_TEMPLATES)) {
  TEMPLATES[id] = { en: { title: template.en[0], steps: [template.en[1]] }, de: { title: template.de[0], steps: [template.de[1]] } };
}
TEMPLATES["perf.lcp.field"] = TEMPLATES["perf.lcp.lab"];
TEMPLATES["perf.cls.field"] = TEMPLATES["perf.cls.lab"];
TEMPLATES["perf.inp.field"] = {
  en: { title: "Improve interaction responsiveness", steps: ["Profile slow interactions in a browser. Reduce long JavaScript tasks and unnecessary app scripts, then monitor real-user INP again."] },
  de: { title: "Reaktion auf Eingaben verbessern", steps: ["Analysieren Sie langsame Interaktionen im Browser. Reduzieren Sie lange JavaScript-Aufgaben und unnötige App-Skripte und prüfen Sie reale INP-Werte erneut."] },
};

export function fixTemplate(id: string | undefined, locale: FixLocale): FixTemplate | null {
  if (!id) return null;
  return TEMPLATES[id]?.[locale] ?? null;
}

/** For tests: every public check must have a template in both languages. */
export function hasFixTemplate(id: string): boolean {
  return TEMPLATES[id] !== undefined;
}
