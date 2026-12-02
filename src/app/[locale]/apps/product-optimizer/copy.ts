import type { OptimizerNote } from "@/lib/product-optimizer/types";

export type OptimizerLocale = "en" | "de";

export interface OptimizerFeature {
  title: string;
  description: string;
  /** Illustration key: `/product-optimizer/feature-{image}.webp`, also the card layout modifier. */
  image: "compare" | "seo" | "flow" | "variants";
}

export interface OptimizerCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  browserHighlight: string;
  /** Desktop landing-only subtitle; {sample} is filled from the shared constant. */
  subtitleLanding: string;
  browserHighlightLanding: string;
  /** Optional next step under the uploader: DPO, this tool as a Shopify app, on the App Store. */
  appStoreLead: string;
  appStoreCta: string;
  upload: string;
  drop: string;
  select: string;
  support: string;
  /** Dropzone allowance strip; {sample}, {cap}, {left}, {total} and {time} are filled at render. */
  quotaFree: string;
  quotaEmail: string;
  quotaRuns: string;
  quotaRunsOut: string;
  /** Allowance ladder on results; `**x**` marks bold runs. */
  tierFree: string;
  tierEmail: string;
  tierTeam: string;
  meterDone: string;
  meterLeft: string;
  meterClear: string;
  allFree: string;
  dailyLimitReached: string;
  dailyLimitHint: string;
  dailyLimitTitle: string;
  burstLimitReached: string;
  burstLimitHint: string;
  burstTitle: string;
  gotIt: string;
  unlockDailyLimitTitle: string;
  unlockDailyLimit: string;
  unlockDailyLimitHint: string;
  processing: string;
  processed: string;
  retry: string;
  error: string;
  phaseUploading: string;
  phaseParsing: string;
  phaseOptimizing: string;
  phaseBuilding: string;
  phaseDone: string;
  lastOptimized: string;
  elapsed: string;
  remaining: string;
  tryAnother: string;
  errorTitle: string;
  errorHint: string;
  invalidFileTitle: string;
  invalidFile: string;
  emptyFile: string;
  invalidFileHint: string;
  fileTooLargeTitle: string;
  fileTooLarge: string;
  fileTooLargeHint: string;
  /** Over-limit panel; `**x**` marks bold runs, {max}/{count}/{file} are filled at render. */
  overLimitTitle: string;
  overLimitBody: string;
  overLimitFullMeta: string;
  overLimitFullTitle: string;
  overLimitFullBody: string;
  overLimitTalk: string;
  overLimitTryMeta: string;
  overLimitTryTitle: string;
  overLimitTryBody: string;
  overLimitTry: string;
  divider: string;
  featuresTitle: string;
  featuresIntro: string;
  features: OptimizerFeature[];
  /** Result banners; {sample}, {max}, {count}, {remaining} and {email} are filled at render. */
  sampleTextUnlock: string;
  sampleTextUnlockB: string;
  agencyText: string;
  sentTo: string;
  unlockCta: string;
  talk: string;
  foundLead: string;
  issues: string;
  foundTail: string;
  resultIntro: string;
  stats: [string, string, string, string, string, string];
  fixes: string;
  showing: string;
  before: string;
  after: string;
  fields: [string, string, string, string];
  noChanges: string;
  oneFix: string;
  manyFixes: string;
  /** Per-product notes, keyed by the code the server stores. */
  notes: Record<OptimizerNote, string>;
  /** Shown on a product whose copy the optimizer could not rewrite. */
  rowError: string;
  download: string;
  downloadSample: string;
  modalTitle: string;
  modalIntroLead: string;
  modalIntroBody: string;
  modalIntroTail: string;
  modalUnlocks: string;
  email: string;
  emailPlaceholder: string;
  required: string;
  optional: string;
  deliveryConsent: string;
  marketingConsent: string;
  send: string;
  privacy: string;
  privacyLink: string;
  close: string;
  /** Resume strip on the landing; {file} is the last uploaded file name. */
  resumeTitle: string;
  resumeBody: string;
  resumeOpen: string;
  resumeForget: string;
  /** Shown under the download: the last step happens in Shopify admin. */
  importTitle: string;
  importBackup: string;
  importSteps: string[];
  importDone: string;
}

export const optimizerCopy: Record<OptimizerLocale, OptimizerCopy> = {
  en: {
    eyebrow: "SHOPIFY PRODUCT OPTIMIZER",
    title: "The Shopify Product Optimizer That Cleans Up Supplier Data",
    subtitle:
      "Upload your Shopify product CSV and instantly see what's wrong (messy variant labels, missing SEO descriptions, junk options), with copy, SEO and prices cleaned automatically,",
    browserHighlight: "right in your browser.",
    subtitleLanding:
      "Upload your Shopify product CSV export and see exactly what's wrong across every product: messy variants, junk options, missing SEO. We'll clean your first {sample} for free.",
    browserHighlightLanding: "Right in your browser.",
    appStoreLead: "Prefer working inside Shopify? Our Product Optimizer is available in the Shopify App Store.",
    appStoreCta: "Install free on Shopify",
    upload: "Upload Files",
    drop: "Drag and drop your files here, or",
    select: "click to select",
    support: "Supports Shopify product export .csv",
    quotaFree: "First {sample} products free",
    quotaEmail: "Up to {cap} with your email",
    quotaRuns: "{left} of {total} free runs left today",
    quotaRunsOut: "No free runs left today · resets in {time}",
    tierFree: "Free",
    tierEmail: "With email",
    tierTeam: "Our team",
    meterDone: "**{done}** of **{count}** products optimized",
    meterLeft: "{left} left",
    meterClear: "All done",
    allFree: "Your whole catalog was optimized for free. No email needed, just download your CSV.",
    dailyLimitTitle: "You've used all 3 free runs for today",
    dailyLimitReached:
      "The free limit is per visitor, not per file — a different CSV won't add runs. It resets at midnight UTC, and tomorrow starts with 3 fresh runs.",
    // This panel has no Retry button, so the hint no longer points to one.
    dailyLimitHint: "Your finished runs stay downloadable for 24 hours.",
    burstTitle: "Take a short break",
    burstLimitReached:
      "You've run the free tool twice in the last 15 minutes. It's back in a few minutes — your runs aren't used up.",
    burstLimitHint: "This break keeps the free tool fast and abuse-free for everyone.",
    gotIt: "Got it",
    unlockDailyLimitTitle: "This email reached today's unlock limit",
    unlockDailyLimit:
      "Unlocks are limited to 3 per email per day; the counter resets at midnight UTC, exactly like your free runs.",
    unlockDailyLimitHint:
      "Need your whole catalog optimized today? Contact our team and we'll run it for you.",
    processing: "Cleaning your catalog",
    processed: "products checked",
    retry: "Retry",
    error: "Something went wrong. Please try again.",
    phaseUploading: "Uploading your CSV",
    phaseParsing: "Reading your catalog",
    phaseOptimizing: "Optimizing products",
    phaseBuilding: "Building your cleaned CSV",
    phaseDone: "All done",
    lastOptimized: "Last optimized",
    elapsed: "Elapsed",
    remaining: "Remaining",
    tryAnother: "Upload another CSV",
    errorTitle: "We hit a snag",
    errorHint: "Try a different file, or run the same one again — failed batches resume where they stopped.",
    invalidFileTitle: "This file can't be optimized",
    invalidFile: "Choose a Shopify product export saved as .csv.",
    emptyFile: "This file is empty: there are no products in it to optimize.",
    invalidFileHint: "In Shopify admin, open Products › Export, then upload the CSV you get.",
    fileTooLargeTitle: "This file is too large",
    fileTooLarge: "The free tool accepts CSV files up to {mb} MB, and this one is {size} MB.",
    fileTooLargeHint:
      "Remove columns you don't need (image URLs, metafields, variant images) or export fewer products, then upload again.",
    overLimitTitle: "This catalog is over the free limit",
    overLimitBody:
      "We're sorry, but the free tool processes up to **{max} products** per run. Your file has **{count}**.",
    overLimitFullMeta: "CSV · {count} products",
    overLimitFullTitle: "Catalog is too large (max {max})",
    overLimitFullBody: "Optimize the whole catalog? Our team can help.",
    overLimitTalk: "Talk to us!",
    overLimitTryMeta: "CSV · first {max}",
    overLimitTryTitle: "Just want to try it?",
    overLimitTryBody: "Run the free tool on the first {max} products.",
    overLimitTry: "Optimize {max} →",
    divider: "WHAT IT FIXES",
    featuresTitle: "Everything Your Products Need, Fixed Automatically in One Free Run",
    featuresIntro:
      "Upload your catalog and see a side-by-side comparison of every rewritten title, description, and SEO field. We automatically optimize your first {sample} products for free and hand back a CSV that's ready to re-import.",
    features: [
      {
        title: "See Every Change Side by Side",
        description:
          "Each optimized product comes with a clear comparison of the original and the new version. You always know exactly what changed.",
        image: "compare",
      },
      {
        title: "Turn Cluttered Supplier Text Into Copy That Ranks",
        description:
          "Automatically rewrite messy vendor store listings, including titles, descriptions, and SEO fields, into clear copy that reads well for shoppers and search engines.",
        image: "seo",
      },
      {
        title: "From Messy Export to Clean Catalog, Automatically",
        description:
          "Every variant price rounded to .99 psychology pricing, junk 'Ships From' options removed, and invalid product categories cleared, so your file imports cleanly.",
        image: "flow",
      },
      {
        title: "Duplicate Variants Removed, Messy Labels Flagged",
        description:
          "Duplicate variants that would make Shopify reject your import are removed automatically. Messy labels and cryptic option codes are flagged in your summary, so you know exactly which options to rename.",
        image: "variants",
      },
    ],
    sampleTextUnlock:
      "We optimized {sample} of your {count} products. Submit your email to get the full optimized list.",
    sampleTextUnlockB:
      "We optimized {sample} of your {count} products. Submit your email to get the first {max} optimized and sent to you.",
    agencyText:
      "Your catalog has {count} products. The free tool optimizes the first {max}. To get the full catalog done, talk to our team.",
    sentTo: "Your full optimized list has been sent to {email}.",
    unlockCta: "Email me the remaining {remaining} →",
    talk: "Talk to our team →",
    foundLead: "We found ",
    issues: "issues",
    foundTail: " across {total} products.",
    resultIntro: "Every product, checked. Here's what's wrong and what we'd fix.",
    stats: [
      "Messy variant labels",
      "'Ships From' options",
      "Missing SEO descriptions",
      "Unidentified option codes",
      "Unrounded prices",
      "Duplicate variants",
    ],
    fixes: "WHAT WE'D FIX",
    showing: "Showing {shown} of {total} products · worst first",
    before: "BEFORE",
    after: "AFTER",
    fields: ["Product title", "Description", "SEO title", "SEO description"],
    noChanges: "no changes",
    oneFix: "1 fix",
    manyFixes: "fixes",
    notes: {
      prices_rounded: "Variant prices rounded to .99",
      ships_from_removed: "Ships From option removed",
      category_cleared: "Invalid product category cleared",
      duplicates_removed: "Duplicate variants removed",
      gift_card_skipped: "Gift card skipped",
      ai_failed: "AI rewrite failed, original copy kept",
    },
    rowError: "We couldn't rewrite this product's copy, so your CSV keeps the original text.",
    download: "Download cleaned CSV",
    downloadSample: "Download sample ({count} products)",
    modalTitle: "Where should we send your cleaned CSV?",
    modalIntroLead: "Free.",
    modalIntroBody: "One email with your file attached,",
    modalIntroTail: "that's it.",
    modalUnlocks: "Also unlocks your remaining {remaining} products (up to {cap} total).",
    email: "Work email",
    emailPlaceholder: "you@yourstore.com",
    required: "REQUIRED",
    optional: "OPTIONAL",
    deliveryConsent: "Send me the cleaned CSV for this run.",
    marketingConsent:
      "Send me occasional tips on Shopify catalog maintenance. No spam, unsubscribe anytime.",
    send: "Send my clean CSV",
    privacy: "We delete your uploaded file after this run.",
    privacyLink: "Privacy policy",
    close: "Close",
    resumeTitle: "Your last run is still here",
    resumeBody: "{file} · results stay available for 24 hours on this device.",
    resumeOpen: "Open results",
    resumeForget: "Dismiss",
    importTitle: "Next: import the cleaned CSV into Shopify",
    importBackup: "Export your current products first (Products › Export), so you can roll back.",
    importSteps: [
      "In Shopify admin, open Products and click Import.",
      "Choose the cleaned CSV you just downloaded.",
      "Tick “Overwrite products with matching handles”, then Upload and preview.",
      "Check a few products in the preview, then click Import products.",
    ],
    importDone: "Downloaded. One step left:",
  },
  de: {
    eyebrow: "SHOPIFY-PRODUKT-OPTIMIERER",
    title: "Der Shopify-Produkt-Optimierer, der Lieferantendaten aufräumt",
    subtitle:
      "Lade deine Shopify-Produkt-CSV hoch und erkenne sofort, was nicht stimmt – unsaubere Variantenbezeichnungen, fehlende SEO-Beschreibungen, unnötige Optionen – Texte, SEO und Preise automatisch bereinigt,",
    browserHighlight: "direkt in deinem Browser.",
    subtitleLanding:
      "Lade deine Shopify-Produkt-CSV hoch und sieh genau, was bei jedem Produkt nicht stimmt: unsaubere Varianten, unnötige Optionen, fehlendes SEO. Deine ersten {sample} bereinigen wir kostenlos.",
    browserHighlightLanding: "Direkt in deinem Browser.",
    appStoreLead: "Lieber direkt in Shopify arbeiten? Unser Produkt-Optimierer ist im Shopify App Store erhältlich.",
    appStoreCta: "Kostenlos auf Shopify installieren",
    upload: "Datei hochladen",
    drop: "Ziehe deine Dateien hierher oder",
    select: "klicke zum Auswählen",
    support: "Unterstützt Shopify-Produktexporte (.csv)",
    quotaFree: "Erste {sample} Produkte kostenlos",
    quotaEmail: "Bis zu {cap} mit deiner E-Mail",
    quotaRuns: "Noch {left} von {total} kostenlosen Durchläufen heute",
    quotaRunsOut: "Heute keine kostenlosen Durchläufe mehr · neu in {time}",
    tierFree: "Kostenlos",
    tierEmail: "Mit E-Mail",
    tierTeam: "Unser Team",
    meterDone: "**{done}** von **{count}** Produkten optimiert",
    meterLeft: "noch {left}",
    meterClear: "Fertig",
    allFree: "Dein ganzer Katalog wurde kostenlos optimiert. Keine E-Mail nötig – lade einfach deine CSV herunter.",
    dailyLimitTitle: "Du hast heute alle 3 kostenlosen Durchläufe genutzt",
    dailyLimitReached:
      "Das kostenlose Limit gilt pro Besucher, nicht pro Datei – eine andere CSV fügt keine Durchläufe hinzu. Es setzt sich jeden Tag um Mitternacht UTC zurück, und morgen startest du mit 3 neuen Durchläufen.",
    dailyLimitHint: "Deine fertigen Durchläufe bleiben 24 Stunden herunterladbar.",
    burstTitle: "Mach eine kurze Pause",
    burstLimitReached:
      "Du hast das kostenlose Tool zweimal in den letzten 15 Minuten genutzt. In ein paar Minuten ist es wieder da – deine Durchläufe sind nicht verbraucht.",
    burstLimitHint: "Diese Pause hält das kostenlose Tool für alle schnell und missbrauchsfrei.",
    gotIt: "Verstanden",
    unlockDailyLimitTitle: "Diese E-Mail hat das heutige Freischalt-Limit erreicht",
    unlockDailyLimit:
      "Freischaltungen sind auf 3 pro E-Mail und Tag begrenzt; der Zähler setzt sich um Mitternacht UTC zurück – genau wie die kostenlosen Durchläufe.",
    unlockDailyLimitHint:
      "Du brauchst deinen ganzen Katalog noch heute? Kontaktiere unser Team – wir übernehmen den Durchlauf für dich.",
    processing: "Dein Katalog wird bereinigt",
    processed: "Produkte geprüft",
    retry: "Erneut versuchen",
    error: "Etwas ist schiefgelaufen. Bitte versuche es erneut.",
    phaseUploading: "CSV wird hochgeladen",
    phaseParsing: "Katalog wird gelesen",
    phaseOptimizing: "Produkte werden optimiert",
    phaseBuilding: "Bereinigte CSV wird erstellt",
    phaseDone: "Fertig",
    lastOptimized: "Zuletzt optimiert",
    elapsed: "Vergangen",
    remaining: "Verbleibend",
    tryAnother: "Andere CSV hochladen",
    errorTitle: "Es ist ein Fehler aufgetreten",
    errorHint: "Versuche eine andere Datei oder führe dieselbe erneut aus – abgebrochene Batches werden fortgesetzt.",
    invalidFileTitle: "Diese Datei können wir nicht optimieren",
    invalidFile: "Wähle einen Shopify-Produktexport im .csv-Format.",
    emptyFile: "Diese Datei ist leer: Sie enthält keine Produkte, die wir optimieren können.",
    invalidFileHint: "Öffne im Shopify-Admin Produkte › Exportieren und lade die CSV hoch, die du erhältst.",
    fileTooLargeTitle: "Diese Datei ist zu groß",
    fileTooLarge: "Das kostenlose Tool akzeptiert CSV-Dateien bis {mb} MB, diese Datei hat {size} MB.",
    fileTooLargeHint:
      "Entferne nicht benötigte Spalten (Bild-URLs, Metafelder, Variantenbilder) oder exportiere weniger Produkte und lade die Datei erneut hoch.",
    overLimitTitle: "Dieser Katalog überschreitet das kostenlose Limit",
    overLimitBody:
      "Leider verarbeitet das kostenlose Tool bis zu **{max} Produkte** pro Durchlauf. Deine Datei hat **{count}**.",
    overLimitFullMeta: "CSV · {count} Produkte",
    overLimitFullTitle: "Katalog ist zu groß (max. {max})",
    overLimitFullBody: "Den ganzen Katalog optimieren? Unser Team hilft dir.",
    overLimitTalk: "Sprich mit uns!",
    overLimitTryMeta: "CSV · erste {max}",
    overLimitTryTitle: "Willst du es nur testen?",
    overLimitTryBody: "Starte das kostenlose Tool mit den ersten {max} Produkten.",
    overLimitTry: "{max} optimieren →",
    divider: "DAS WIRD BEHOBEN",
    featuresTitle: "Alles, was deine Produkte brauchen, automatisch in einem kostenlosen Durchlauf",
    featuresIntro:
      "Lade deinen Katalog hoch und sieh jeden neu geschriebenen Titel, jede Beschreibung und jedes SEO-Feld im direkten Vergleich. Deine ersten {sample} Produkte optimieren wir kostenlos und geben dir eine CSV zurück, die bereit für den Re-Import ist.",
    features: [
      {
        title: "Jede Änderung im direkten Vergleich",
        description:
          "Zu jedem optimierten Produkt gibt es einen klaren Vergleich von Original und neuer Version. Du weißt immer genau, was sich geändert hat.",
        image: "compare",
      },
      {
        title: "Aus unübersichtlichen Lieferantentexten wird Text, der rankt",
        description:
          "Unsaubere Listings von Lieferanten – Titel, Beschreibungen und SEO-Felder – werden automatisch zu klaren Texten, die Kunden und Suchmaschinen gleichermaßen überzeugen.",
        image: "seo",
      },
      {
        title: "Vom chaotischen Export zum sauberen Katalog, automatisch",
        description:
          "Jeder Variantenpreis wird psychologisch auf .99 gerundet, unnötige 'Ships From'-Optionen werden entfernt und ungültige Produktkategorien geleert – damit dein Import sauber durchläuft.",
        image: "flow",
      },
      {
        title: "Doppelte Varianten entfernt, unsaubere Bezeichnungen markiert",
        description:
          "Doppelte Varianten, an denen dein Shopify-Import scheitern würde, werden automatisch entfernt. Unsaubere Bezeichnungen und kryptische Optionscodes markieren wir in deiner Zusammenfassung, damit du genau weißt, welche Optionen du umbenennen solltest.",
        image: "variants",
      },
    ],
    sampleTextUnlock:
      "Wir haben {sample} deiner {count} Produkte optimiert. Gib deine E-Mail ein, um die vollständig optimierte Liste zu erhalten.",
    sampleTextUnlockB:
      "Wir haben {sample} deiner {count} Produkte optimiert. Gib deine E-Mail ein, um die ersten {max} optimiert zugeschickt zu bekommen.",
    agencyText:
      "Dein Katalog hat {count} Produkte. Das kostenlose Tool optimiert die ersten {max}. Für den kompletten Katalog sprich mit unserem Team.",
    sentTo: "Deine vollständig optimierte Liste wurde an {email} gesendet.",
    unlockCta: "Restliche {remaining} per E-Mail erhalten →",
    talk: "Mit unserem Team sprechen →",
    foundLead: "Wir haben ",
    issues: "Probleme",
    foundTail: " in {total} Produkten gefunden.",
    resultIntro: "Jedes Produkt geprüft. Das stimmt nicht und so würden wir es verbessern.",
    stats: [
      "Unklare Variantenbezeichnungen",
      "'Ships From'-Optionen",
      "Fehlende SEO-Beschreibungen",
      "Unbekannte Optionscodes",
      "Nicht gerundete Preise",
      "Doppelte Varianten",
    ],
    fixes: "UNSERE VERBESSERUNGEN",
    showing: "Zeige {shown} von {total} Produkten · schlechteste zuerst",
    before: "VORHER",
    after: "NACHHER",
    fields: ["Produkttitel", "Beschreibung", "SEO-Titel", "SEO-Beschreibung"],
    noChanges: "keine Änderungen",
    oneFix: "1 Änderung",
    manyFixes: "Änderungen",
    notes: {
      prices_rounded: "Variantenpreise auf .99 gerundet",
      ships_from_removed: "'Ships From'-Option entfernt",
      category_cleared: "Ungültige Produktkategorie geleert",
      duplicates_removed: "Doppelte Varianten entfernt",
      gift_card_skipped: "Geschenkgutschein übersprungen",
      ai_failed: "KI-Überarbeitung fehlgeschlagen, Originaltext beibehalten",
    },
    rowError: "Die Texte dieses Produkts konnten wir nicht überarbeiten, deshalb behält deine CSV den Originaltext.",
    download: "Bereinigte CSV herunterladen",
    downloadSample: "Stichprobe herunterladen ({count} Produkte)",
    modalTitle: "Wohin sollen wir deine bereinigte CSV senden?",
    modalIntroLead: "Kostenlos.",
    modalIntroBody: "Eine E-Mail mit deiner Datei im Anhang,",
    modalIntroTail: "das war's.",
    modalUnlocks: "Schaltet außerdem deine restlichen {remaining} Produkte frei (bis zu {cap} insgesamt).",
    email: "Geschäftliche E-Mail",
    emailPlaceholder: "du@deinshop.de",
    required: "ERFORDERLICH",
    optional: "OPTIONAL",
    deliveryConsent: "Sendet mir die bereinigte CSV dieses Durchlaufs.",
    marketingConsent:
      "Sendet mir gelegentlich Tipps zur Shopify-Katalogpflege. Kein Spam, jederzeit abbestellbar.",
    send: "Meine bereinigte CSV senden",
    privacy: "Wir löschen deine hochgeladene Datei nach diesem Durchlauf.",
    privacyLink: "Datenschutzerklärung",
    close: "Schließen",
    resumeTitle: "Dein letzter Durchlauf ist noch da",
    resumeBody: "{file} · Ergebnisse bleiben 24 Stunden auf diesem Gerät verfügbar.",
    resumeOpen: "Ergebnisse öffnen",
    resumeForget: "Ausblenden",
    importTitle: "Nächster Schritt: bereinigte CSV in Shopify importieren",
    importBackup: "Exportiere zuerst deine aktuellen Produkte (Produkte › Exportieren), damit du zurück kannst.",
    importSteps: [
      "Öffne im Shopify-Admin Produkte und klicke auf Importieren.",
      "Wähle die bereinigte CSV aus, die du gerade heruntergeladen hast.",
      "Aktiviere „Produkte mit übereinstimmenden Handles überschreiben“ und klicke auf Hochladen und Vorschau.",
      "Prüfe einige Produkte in der Vorschau und klicke dann auf Produkte importieren.",
    ],
    importDone: "Heruntergeladen. Ein Schritt fehlt noch:",
  },
};
