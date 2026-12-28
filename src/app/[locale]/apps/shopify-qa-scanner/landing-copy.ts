import type { AuditLocale } from "./copy";

export type LandingIcon =
  | "link" | "gauge" | "search" | "braces" | "terminal" | "languages" | "badge" | "smartphone"
  | "globe" | "scan" | "list" | "store" | "panels" | "blocks" | "layout" | "message";

export interface LandingCopy {
  heroTitle: [string, string];
  heroSubtitle: string;
  domainLabel: string;
  domainPlaceholder: string;
  run: string;
  starting: string;
  heroNotes: string[];
  heroShotAlt: string;
  resume: string;
  resumeDismiss: string;
  risk: {
    index: string; label: string; title: string; description: string; metric: string; context: string;
    items: { number: string; title: string; description: string; badge: string }[];
  };
  how: {
    index: string; label: string; title: string; badge: string;
    steps: { title: string; description: string; meta: string; icon: LandingIcon }[];
  };
  access: {
    badge: string; title: string; description: string;
    columns: [string, string, string];
    rows: { feature: string; free: string; freeIncluded: boolean; unlocked: string }[];
  };
  catalogue: {
    index: string; label: string; title: string; badge: string; method: string;
    categories: { code: string; title: string; description: string; coverage: string; icon: LandingIcon }[];
  };
  ai: {
    label: string; title: [string, string]; description: string; badge: string; review: string;
    observations: { title: string; source: string; icon: LandingIcon }[];
  };
  audiences: {
    index: string; label: string; title: string; description: string;
    cards: { audience: string; title: string; description: string; benefits: string[]; icon: LandingIcon }[];
  };
  monitoring: {
    eyebrow: string; title: string; description: string; cta: string;
    events: { time: string; title: string; description: string; state: string }[];
  };
  unlock: {
    badge: string; title: string; description: string; emailLabel: string; placeholder: string; cta: string;
    needsAudit: string;
  };
  faq: {
    index: string; label: string; title: string; supportBefore: string; supportLink: string;
    items: { question: string; answer: string }[];
  };
  scanning: {
    title: string; description: string; leave: string;
    steps: string[];
  };
}

export const landingCopy: Record<AuditLocale, LandingCopy> = {
  en: {
    heroTitle: ["Broken stores don't make money.", "Find out what's broken"],
    heroSubtitle: "One domain in. A repeatable, evidence-backed Shopify QA audit out covering links, SEO, JavaScript, performance, structured data and more.",
    domainLabel: "Your store address",
    domainPlaceholder: "yourstore.com",
    run: "Run free audit",
    starting: "Starting…",
    heroNotes: ["No email required", "Public storefront only", "Read-only scan"],
    heroShotAlt: "The Shopify QA Scanner store health workspace: health score 54, 23 broken links, 41 missing meta descriptions and 7 console errors for a sample store.",
    resume: "Open your last audit of {host}",
    resumeDismiss: "Forget it",
    risk: {
      index: "01",
      label: "The risk",
      title: "Small storefront failures compound quietly.",
      description: "A campaign lands on a 404. Product pages ship without search snippets. A theme update throws errors only after handoff. The scanner turns hidden problems into a prioritized fix list.",
      metric: "71 verified findings",
      context: "From one sample storefront · No admin access",
      items: [
        { number: "01.1", title: "Broken paths leak paid traffic", description: "Every navigation, collection and product link on the inspected pages is checked, not spot-checked by hand.", badge: "23 found" },
        { number: "01.2", title: "SEO gaps hide in the catalog", description: "Missing descriptions and structured data become a count you can own, not a vague checklist.", badge: "41 found" },
        { number: "01.3", title: "Storefront scripts fail in production", description: "Console errors are captured across real page loads with evidence developers can reproduce.", badge: "7 errors" },
        { number: "01.4", title: "Handoffs go stale the moment they ship", description: "Run the same checks before launch, after theme changes and on a schedule.", badge: "Repeatable" },
      ],
    },
    how: {
      index: "02",
      label: "How it works",
      title: "One domain. Three steps. Nothing to install.",
      badge: "No app install",
      steps: [
        { title: "Enter the storefront domain", description: "Shopify QA Scanner scans the public, live experience a shopper can reach. We don't need admin access and we change nothing in your store.", meta: "Input · yourstore.com", icon: "globe" },
        { title: "Watch repeatable checks run", description: "The crawler maps your pages and runs the same fixed checks every time across links, metadata, scripts, locale routes and more.", meta: "Free sample · up to 40 pages", icon: "scan" },
        { title: "Prioritize with evidence", description: "Start with the free score and counts. Unlock exact URLs, fix steps, AI review and a shareable PDF by email.", meta: "Output · findings / evidence / PDF", icon: "list" },
      ],
    },
    access: {
      badge: "Transparent by design",
      title: "See whether there is a problem before giving us your email.",
      description: "The health score and category counts are free. Unlock only when the evidence is worth acting on.",
      columns: ["What you get", "Free · no email", "Unlock by email"],
      rows: [
        { feature: "Store health score", free: "54 / 100", freeIncluded: true, unlocked: "Included" },
        { feature: "Finding counts by category", free: "Visible", freeIncluded: true, unlocked: "Included" },
        { feature: "Exact affected URLs", free: "Count only", freeIncluded: true, unlocked: "Full location list" },
        { feature: "Fix instructions and evidence", free: "Summary only", freeIncluded: true, unlocked: "Step-by-step guidance" },
        { feature: "AI-assisted review + PDF", free: "Not included", freeIncluded: false, unlocked: "Review queue and report" },
      ],
    },
    catalogue: {
      index: "03",
      label: "The check catalogue",
      title: "Facts first. Eight areas, one consistent method.",
      badge: "Deterministic",
      method: "The same input produces the same test logic, with coverage and evidence attached.",
      categories: [
        { code: "CHK-01", title: "Links & assets", description: "HTTP status, redirect chains, missing images and inaccessible assets.", coverage: "1,842 links · 1,126 images", icon: "link" },
        { code: "CHK-02", title: "Performance", description: "Response timing, payload weight and page-level performance signals.", coverage: "316 pages · repeatable thresholds", icon: "gauge" },
        { code: "CHK-03", title: "SEO", description: "Titles, meta descriptions, canonical tags and indexability.", coverage: "238 products · 42 collections", icon: "search" },
        { code: "CHK-04", title: "Structured data", description: "Product schema presence, validity and required commerce fields.", coverage: "JSON-LD parsed on every template", icon: "braces" },
        { code: "CHK-05", title: "Storefront JavaScript", description: "Console errors captured while storefront pages load in a real browser.", coverage: "12 page types · evidence attached", icon: "terminal" },
        { code: "CHK-06", title: "Multilingual", description: "Hreflang tags that link back, locale routes and untranslated metadata.", coverage: "632 locale URLs", icon: "languages" },
        { code: "CHK-07", title: "Trust & conversion", description: "Policy links, contact routes and essential checkout trust signals.", coverage: "Deterministic presence checks only", icon: "badge" },
        { code: "CHK-08", title: "Mobile", description: "Viewport setup and mobile basics a machine can verify.", coverage: "No claim of reliable visual bug detection", icon: "smartphone" },
      ],
    },
    ai: {
      label: "AI-assisted · Provisional",
      title: ["Possible issues", "review these"],
      description: "These observations are not confirmed findings. They are suggestions for a human reviewer, kept apart from verified results.",
      badge: "Human review required",
      review: "Review",
      observations: [
        { title: "Possible mobile overlap near add-to-cart", source: "Products / trail-lantern · Model observation", icon: "smartphone" },
        { title: "Possible hierarchy inconsistency on collection pages", source: "3 collection templates · Model observation", icon: "layout" },
        { title: "Returns copy may be difficult to find before checkout", source: "Trust review · Model observation", icon: "message" },
      ],
    },
    audiences: {
      index: "04",
      label: "Who it is for",
      title: "One QA report your whole team can read.",
      description: "Specific enough for developers. Clear enough for the person accountable for revenue.",
      cards: [
        { audience: "Merchants", title: "Know what needs attention before the next campaign.", description: "Replace launch-day guesswork with a prioritized, readable health report.", benefits: ["Check after theme or catalog changes", "Share fixes with a freelancer", "Track store health over time"], icon: "store" },
        { audience: "Agencies", title: "Standardize pre-handover QA without another spreadsheet.", description: "Give every project the same test suite, evidence format and client-ready report.", benefits: ["Repeatable acceptance checks", "Exact URLs for tickets", "PDF for client handover"], icon: "panels" },
        { audience: "Shopify app teams", title: "Catch storefront side effects before merchants do.", description: "Scan reference stores before release and monitor the live footprint after rollout.", benefits: ["Regression signals by release", "Console evidence for debugging", "Multi-store professional plan"], icon: "blocks" },
      ],
    },
    monitoring: {
      eyebrow: "Re-scan after every change",
      title: "Before handover. After launch. Before the next change.",
      description: "Run a one-off audit before each release. Prefer it inside Shopify? Install Monitorly from the Shopify App Store to re-scan your store as catalogs, apps and themes change.",
      cta: "Explore monitoring",
      events: [
        { time: "T−48H", title: "Pre-handover baseline", description: "Capture issues before client review", state: "Complete" },
        { time: "T−2H", title: "Pre-launch verification", description: "Confirm fixes and new critical findings", state: "Ready" },
        { time: "T+24H", title: "Post-launch scan", description: "Check production routes and scripts", state: "Scheduled" },
        { time: "Weekly", title: "Ongoing monitoring", description: "Compare health and alert on regressions", state: "Active" },
      ],
    },
    unlock: {
      badge: "Unlock the evidence",
      title: "Get exact URLs, fix instructions and the PDF report.",
      description: "Your score and counts stay free. Use an email only when you want the actionable report.",
      emailLabel: "Work email",
      placeholder: "you@company.com",
      cta: "Email my report",
      needsAudit: "Run a free audit first. Once your score is ready, unlock the full report with your email.",
    },
    faq: {
      index: "05",
      label: "FAQ",
      title: "Details worth checking before you scan.",
      supportBefore: "Need the methodology or a procurement answer?",
      supportLink: "Talk to our team",
      items: [
        { question: "Is the audit free?", answer: "Yes. Enter your store domain and see your health score and finding counts by category for free, no email needed. Exact URLs, evidence, fix guidance, the AI review and the PDF come when you unlock the report with your email." },
        { question: "Does Shopify QA Scanner change anything in my Shopify store?", answer: "No. Shopify QA Scanner is read-only. It scans public storefront pages and never changes your theme, catalog, navigation or settings." },
        { question: "Do I need admin access or a Shopify app?", answer: "No. The free audit needs only a public storefront domain and runs externally. Prefer it inside Shopify? Install Monitorly for full-catalog scans, history and re-scans." },
        { question: "What does Shopify QA Scanner check?", answer: "Eight areas: links and assets, performance, SEO, structured data, storefront JavaScript, multilingual setup, trust and conversion, and mobile basics." },
        { question: "When should I run an audit?", answer: "Before handover, after launch and before every bigger change, such as a theme update or a new campaign." },
        { question: "How many free audits can I run?", answer: "Up to 3 every 15 minutes and 10 a day. Each store gets a fresh scan up to 3 times a day; checking it again within 24 hours opens the saved result instantly. If you hit a limit, we show exactly when you can run the next one." },
        { question: "Are AI observations confirmed bugs?", answer: "No. They are clearly labeled suggestions for human review and are kept separate from verified, deterministic findings. They never change your score." },
        { question: "Can Shopify QA Scanner reliably detect visual bugs?", answer: "No tool can promise that. The scanner only states verifiable facts as findings; visual concerns are offered as possible issues for a person to check." },
        { question: "Can agencies use reports for handover?", answer: "Yes. Reports support release gates, client sign-off and a shared record of what was checked, including what could not be checked." },
      ],
    },
    scanning: {
      title: "Scanning your store…",
      description: "Shopify QA Scanner is checking your store in the background. This usually takes 2–3 minutes.",
      leave: "You can leave this page. The audit keeps running, and this page or its bookmark reopens it on this device.",
      steps: [
        "Waiting for a scanner…",
        "Reading robots.txt, sitemap and up to 40 pages…",
        "Checking links & images · mobile browser test running…",
        "Finishing the mobile browser test…",
        "Scoring and preparing your report…",
      ],
    },
  },
  de: {
    heroTitle: ["Defekte Shops verdienen kein Geld.", "Finden Sie heraus, was kaputt ist"],
    heroSubtitle: "Eine Domain rein. Ein wiederholbares, belegtes Shopify-QA-Audit raus – für Links, SEO, JavaScript, Performance, strukturierte Daten und mehr.",
    domainLabel: "Ihre Shop-Adresse",
    domainPlaceholder: "ihrshop.de",
    run: "Gratis-Audit starten",
    starting: "Wird gestartet…",
    heroNotes: ["Keine E-Mail nötig", "Nur öffentlicher Shop", "Nur Lesezugriff"],
    heroShotAlt: "Der Shopify-QA-Scanner-Arbeitsbereich zum Shop-Zustand: Health-Score 54, 23 defekte Links, 41 fehlende Meta-Beschreibungen und 7 Konsolenfehler in einem Beispielshop.",
    resume: "Ihr letztes Audit von {host} öffnen",
    resumeDismiss: "Vergessen",
    risk: {
      index: "01",
      label: "Das Risiko",
      title: "Kleine Shop-Fehler summieren sich still.",
      description: "Eine Kampagne landet auf einer 404. Produktseiten gehen ohne Such-Snippets live. Ein Theme-Update wirft erst nach der Übergabe Fehler. Der Scanner macht aus versteckten Problemen eine priorisierte Korrekturliste.",
      metric: "71 geprüfte Befunde",
      context: "Aus einem Beispielshop · Ohne Admin-Zugriff",
      items: [
        { number: "01.1", title: "Defekte Pfade verbrennen bezahlten Traffic", description: "Jeder Navigations-, Kollektions- und Produktlink auf den geprüften Seiten wird geprüft, nicht von Hand stichprobenartig.", badge: "23 gefunden" },
        { number: "01.2", title: "SEO-Lücken verstecken sich im Katalog", description: "Fehlende Beschreibungen und strukturierte Daten werden zu einer konkreten Zahl statt einer vagen Checkliste.", badge: "41 gefunden" },
        { number: "01.3", title: "Shop-Skripte scheitern im Live-Betrieb", description: "Konsolenfehler werden bei echten Seitenaufrufen erfasst – mit Belegen, die Entwickler nachvollziehen können.", badge: "7 Fehler" },
        { number: "01.4", title: "Übergaben veralten, sobald sie live sind", description: "Dieselben Prüfungen vor dem Launch, nach Theme-Änderungen und nach Zeitplan.", badge: "Wiederholbar" },
      ],
    },
    how: {
      index: "02",
      label: "So funktioniert es",
      title: "Eine Domain. Drei Schritte. Nichts zu installieren.",
      badge: "Keine App-Installation",
      steps: [
        { title: "Shop-Domain eingeben", description: "Der Shopify QA Scanner prüft den öffentlichen Live-Shop, den Kunden erreichen. Wir brauchen keinen Admin-Zugriff und ändern nichts an Ihrem Shop.", meta: "Eingabe · ihrshop.de", icon: "globe" },
        { title: "Wiederholbare Prüfungen laufen sehen", description: "Der Crawler erfasst Ihre Seiten und führt jedes Mal dieselben festen Prüfungen für Links, Metadaten, Skripte, Sprachrouten und mehr aus.", meta: "Gratis-Stichprobe · bis zu 40 Seiten", icon: "scan" },
        { title: "Mit Belegen priorisieren", description: "Starten Sie gratis mit Score und Zahlen. Genaue URLs, Lösungsschritte, KI-Prüfung und ein teilbares PDF schalten Sie per E-Mail frei.", meta: "Ergebnis · Befunde / Belege / PDF", icon: "list" },
      ],
    },
    access: {
      badge: "Transparent gebaut",
      title: "Sehen Sie, ob es ein Problem gibt, bevor Sie uns Ihre E-Mail-Adresse geben.",
      description: "Health-Score und Zahlen pro Kategorie sind kostenlos. Schalten Sie erst frei, wenn sich das Handeln lohnt.",
      columns: ["Was Sie bekommen", "Gratis · ohne E-Mail", "Per E-Mail freischalten"],
      rows: [
        { feature: "Health-Score des Shops", free: "54 / 100", freeIncluded: true, unlocked: "Enthalten" },
        { feature: "Befunde pro Kategorie", free: "Sichtbar", freeIncluded: true, unlocked: "Enthalten" },
        { feature: "Genaue betroffene URLs", free: "Nur Anzahl", freeIncluded: true, unlocked: "Vollständige Liste" },
        { feature: "Anleitungen und Belege", free: "Nur Übersicht", freeIncluded: true, unlocked: "Schritt für Schritt" },
        { feature: "KI-Prüfung + PDF", free: "Nicht enthalten", freeIncluded: false, unlocked: "Prüfliste und Bericht" },
      ],
    },
    catalogue: {
      index: "03",
      label: "Der Prüfkatalog",
      title: "Fakten zuerst. Acht Bereiche, eine einheitliche Methodik.",
      badge: "Deterministisch",
      method: "Dieselbe Eingabe ergibt dieselbe Prüflogik – mit Abdeckung und Belegen.",
      categories: [
        { code: "CHK-01", title: "Links & Assets", description: "HTTP-Status, Weiterleitungsketten, fehlende Bilder und unerreichbare Assets.", coverage: "1.842 Links · 1.126 Bilder", icon: "link" },
        { code: "CHK-02", title: "Performance", description: "Antwortzeiten, Seitengewicht und Performance-Signale pro Seite.", coverage: "316 Seiten · wiederholbare Schwellen", icon: "gauge" },
        { code: "CHK-03", title: "SEO", description: "Titel, Meta-Beschreibungen, Canonical-Tags und Indexierbarkeit.", coverage: "238 Produkte · 42 Kollektionen", icon: "search" },
        { code: "CHK-04", title: "Strukturierte Daten", description: "Vorhandensein, Gültigkeit und Pflichtfelder des Product-Schemas.", coverage: "JSON-LD auf jedem Template ausgewertet", icon: "braces" },
        { code: "CHK-05", title: "Shop-JavaScript", description: "Konsolenfehler, erfasst beim Laden der Shop-Seiten in einem echten Browser.", coverage: "12 Seitentypen · mit Belegen", icon: "terminal" },
        { code: "CHK-06", title: "Mehrsprachigkeit", description: "Hreflang-Rückverweise, Sprachrouten und nicht übersetzte Metadaten.", coverage: "632 Sprach-URLs", icon: "languages" },
        { code: "CHK-07", title: "Vertrauen & Conversion", description: "Richtlinien-Links, Kontaktwege und wichtige Vertrauenssignale vor dem Checkout.", coverage: "Nur deterministische Präsenzprüfungen", icon: "badge" },
        { code: "CHK-08", title: "Mobil", description: "Viewport-Konfiguration und mobile Grundlagen, die sich maschinell prüfen lassen.", coverage: "Kein Versprechen zuverlässiger visueller Fehlererkennung", icon: "smartphone" },
      ],
    },
    ai: {
      label: "KI-gestützt · Vorläufig",
      title: ["Mögliche Probleme", "bitte prüfen"],
      description: "Diese Hinweise sind keine bestätigten Befunde. Es sind Vorschläge für eine menschliche Prüfung, getrennt von geprüften Ergebnissen.",
      badge: "Menschliche Prüfung nötig",
      review: "Prüfen",
      observations: [
        { title: "Mögliche Überlappung am Warenkorb-Button auf Mobilgeräten", source: "Produkte / trail-lantern · Modellhinweis", icon: "smartphone" },
        { title: "Mögliche uneinheitliche Hierarchie auf Kollektionsseiten", source: "3 Kollektions-Templates · Modellhinweis", icon: "layout" },
        { title: "Rückgabe-Infos vor dem Checkout eventuell schwer zu finden", source: "Vertrauensprüfung · Modellhinweis", icon: "message" },
      ],
    },
    audiences: {
      index: "04",
      label: "Für wen",
      title: "Ein QA-Bericht, den Ihr ganzes Team versteht.",
      description: "Konkret genug für Entwickler. Klar genug für die Person, die den Umsatz verantwortet.",
      cards: [
        { audience: "Händler", title: "Wissen, was vor der nächsten Kampagne zu tun ist.", description: "Ersetzen Sie Rätselraten am Launch-Tag durch einen priorisierten, lesbaren Bericht.", benefits: ["Nach Theme- oder Katalogänderungen prüfen", "Lösungen mit Freelancern teilen", "Shop-Zustand über die Zeit verfolgen"], icon: "store" },
        { audience: "Agenturen", title: "QA vor der Übergabe standardisieren – ohne weitere Tabelle.", description: "Jedes Projekt bekommt dieselben Prüfungen, dasselbe Belegformat und einen kundenfertigen Bericht.", benefits: ["Wiederholbare Abnahmeprüfungen", "Genaue URLs für Tickets", "PDF für die Kundenübergabe"], icon: "panels" },
        { audience: "Shopify-App-Teams", title: "Nebenwirkungen im Shop erkennen, bevor Händler es tun.", description: "Referenzshops vor dem Release prüfen und den Live-Fußabdruck danach beobachten.", benefits: ["Regressionssignale pro Release", "Konsolenbelege zum Debuggen", "Professional-Plan für mehrere Shops"], icon: "blocks" },
      ],
    },
    monitoring: {
      eyebrow: "Nach jeder Änderung neu prüfen",
      title: "Vor der Übergabe. Nach dem Launch. Vor der nächsten Änderung.",
      description: "Starten Sie vor jedem Release ein einzelnes Audit. Lieber direkt in Shopify? Installieren Sie Monitorly aus dem Shopify App Store, um Regressionen bei Katalog-, App- und Theme-Änderungen automatisch zu erkennen.",
      cta: "Monitoring entdecken",
      events: [
        { time: "T−48 Std.", title: "Basis vor der Übergabe", description: "Probleme vor der Kundenprüfung erfassen", state: "Erledigt" },
        { time: "T−2 Std.", title: "Prüfung vor dem Launch", description: "Korrekturen und neue kritische Befunde bestätigen", state: "Bereit" },
        { time: "T+24 Std.", title: "Scan nach dem Launch", description: "Live-Routen und Skripte prüfen", state: "Geplant" },
        { time: "Wöchentlich", title: "Laufendes Monitoring", description: "Zustand vergleichen und bei Regressionen warnen", state: "Aktiv" },
      ],
    },
    unlock: {
      badge: "Belege freischalten",
      title: "Genaue URLs, Anleitungen und den PDF-Bericht erhalten.",
      description: "Score und Zahlen bleiben gratis. Geben Sie Ihre E-Mail-Adresse nur an, wenn Sie den umsetzbaren Bericht möchten.",
      emailLabel: "Geschäftliche E-Mail",
      placeholder: "name@firma.de",
      cta: "Bericht per E-Mail",
      needsAudit: "Starten Sie zuerst ein Gratis-Audit. Sobald Ihr Score fertig ist, schalten Sie den vollständigen Bericht per E-Mail frei.",
    },
    faq: {
      index: "05",
      label: "FAQ",
      title: "Details, die Sie vor dem Scan prüfen sollten.",
      supportBefore: "Brauchen Sie die Methodik oder Antworten für den Einkauf?",
      supportLink: "Sprechen Sie mit unserem Team",
      items: [
        { question: "Ist das Audit kostenlos?", answer: "Ja. Sie geben Ihre Shop-Domain ein und sehen Health-Score und Befunde pro Kategorie kostenlos, ohne E-Mail. Genaue URLs, Belege, Anleitungen, die KI-Prüfung und den PDF-Bericht erhalten Sie, wenn Sie den Bericht mit Ihrer E-Mail-Adresse freischalten." },
        { question: "Ändert der Shopify QA Scanner etwas an meinem Shopify-Shop?", answer: "Nein. Der Shopify QA Scanner hat nur Lesezugriff. Er prüft öffentliche Shop-Seiten und ändert nie Ihr Theme, Ihren Katalog, Ihre Navigation oder Ihre Einstellungen." },
        { question: "Brauche ich Admin-Zugriff oder eine Shopify-App?", answer: "Nein. Das Gratis-Audit braucht nur eine öffentliche Shop-Domain und läuft extern. Lieber direkt in Shopify? Installieren Sie Monitorly für Scans des gesamten Katalogs, einen Verlauf und erneute Scans." },
        { question: "Was prüft der Shopify QA Scanner?", answer: "Acht Bereiche: Links & Assets, Performance, SEO, strukturierte Daten, Shop-JavaScript, Mehrsprachigkeit, Vertrauen & Conversion sowie mobile Grundlagen." },
        { question: "Wann sollte ich ein Audit starten?", answer: "Vor der Übergabe, nach dem Launch und vor jeder größeren Änderung, zum Beispiel einem Theme-Update oder einer neuen Kampagne." },
        { question: "Wie viele Gratis-Audits kann ich starten?", answer: "Bis zu 3 pro 15 Minuten und 10 pro Tag. Jeder Shop wird bis zu 3-mal täglich neu gescannt; eine erneute Prüfung innerhalb von 24 Stunden öffnet sofort das gespeicherte Ergebnis. Erreichen Sie ein Limit, zeigen wir Ihnen genau, wann das nächste Audit möglich ist." },
        { question: "Sind KI-Hinweise bestätigte Fehler?", answer: "Nein. Es sind klar gekennzeichnete Vorschläge für eine menschliche Prüfung, getrennt von geprüften, deterministischen Befunden. Sie verändern Ihren Score nie." },
        { question: "Erkennt der Shopify QA Scanner visuelle Fehler zuverlässig?", answer: "Das kann kein Tool versprechen. Der Scanner nennt nur prüfbare Fakten als Befunde; visuelle Auffälligkeiten erscheinen als mögliche Probleme zur menschlichen Prüfung." },
        { question: "Können Agenturen Berichte für Übergaben nutzen?", answer: "Ja. Berichte unterstützen Release-Gates, Kundenabnahmen und einen gemeinsamen Nachweis, was geprüft wurde – und was nicht geprüft werden konnte." },
      ],
    },
    scanning: {
      title: "Ihr Shop wird geprüft…",
      description: "Der Shopify QA Scanner prüft Ihren Shop im Hintergrund. Das dauert meist 2–3 Minuten.",
      leave: "Sie können die Seite verlassen. Das Audit läuft weiter; diese Seite oder ihr Lesezeichen öffnet es auf diesem Gerät wieder.",
      steps: [
        "Warten auf einen Scanner…",
        "robots.txt, Sitemap und bis zu 40 Seiten werden gelesen…",
        "Links & Bilder werden geprüft · mobiler Browsertest läuft…",
        "Mobiler Browsertest wird abgeschlossen…",
        "Score und Bericht werden erstellt…",
      ],
    },
  },
};
