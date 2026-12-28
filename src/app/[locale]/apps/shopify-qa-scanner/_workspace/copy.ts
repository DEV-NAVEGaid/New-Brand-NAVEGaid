import type { Category, Severity } from "@/lib/audit/types";
import type { AuditLocale } from "../copy";
import type { Lifecycle, ScoreTone } from "./model";

export interface WorkspaceCopy {
  title: string;
  subtitle: string;
  compareScans: string;
  exportReport: string;
  statusTitle: string;
  statusGapsTitle: string;
  statusDetails: string;
  statusEmptyTitle: string;
  statusEmptyDetails: string;
  remaining: string;
  runNewScan: string;
  scoreScale: string;
  tones: Record<ScoreTone, string>;
  noScoreTone: string;
  scoreHeading: string;
  scorePriority: string;
  scoreClean: string;
  noScore: string;
  scorePartial: string;
  brokenLinks: string;
  brokenLinksDetail: string;
  missingMeta: string;
  missingMetaDetail: string;
  consoleErrors: string;
  consoleDetail: string;
  notChecked: string;
  compareTitle: string;
  compareDate: string;
  healthBadge: string;
  healthScore: string;
  openFindings: string;
  newFindings: string;
  resolved: string;
  historyTitle: string;
  historySummary: string;
  historyCoverageUp: string;
  historyCoverageDown: string;
  viewAllScans: string;
  findingsTitle: string;
  findingsIntro: string;
  openVerified: string;
  searchPlaceholder: string;
  searchLabel: string;
  categoryLabel: string;
  severityLabel: string;
  lifecycleLabel: string;
  all: string;
  lifecycleFilter: { all: string; open: string; passed: string; new: string; recurring: string; unknown: string };
  passedChecks: string;
  deterministicTitle: string;
  deterministicIntro: string;
  openShort: string;
  columns: { check: string; lifecycle: string; result: string; coverage: string };
  found: string;
  passed: string;
  checkedAgainst: string;
  lifecycles: Record<Lifecycle | "dismissed" | "open", string>;
  noResults: string;
  clearFilters: string;
  /** Toggle under a problems-first list; {count} = passed and not-checked checks left out. */
  showOtherChecks: string;
  latestScan: string;
  aiTitle: string;
  aiIntro: string;
  aiIntroIdle: string;
  aiHumanReview: string;
  aiReview: string;
  aiRun: string;
  aiRunning: string;
  aiEmpty: string;
  focusedEyebrow: string;
  focusedSubtitle: string;
  collapse: string;
  expand: string;
  deterministicBadge: string;
  stableId: string;
  stableIdShort: string;
  firstSeen: string;
  lastSeen: string;
  latestScanMeta: string;
  occurrences: string;
  occurrencesValue: string;
  occurrencesOne: string;
  lifecycleMeta: string;
  howToFix: string;
  howToFixIntro: string;
  resolvedNote: string;
  noFix: string;
  affected: string;
  affectedIntro: string;
  affectedIntroOne: string;
  showMore: string;
  showLess: string;
  openLocation: string;
  evidence: string;
  evidenceIntro: string;
  detectedMarkup: string;
  reproducible: string;
  lifecycleTitle: string;
  lifecycleIntro: string;
  lifecycleStates: string;
  firstDetected: string;
  currentScan: string;
  nextStepsTitle: string;
  nextStepsIntro: string;
  priority: string;
  impact: Record<Category, string>;
  nextStepDetail: string;
  noNextSteps: string;
  exportTitle: string;
  exportBody: string;
  exportCta: string;
  footerNote: string;
  support: string;
  privacy: string;
  methodology: string;
  severities: Record<Severity, string>;
  selectFinding: string;
  passedFocus: string;
  unknownFocus: string;
  previewAffected: string;
  previewLocked: string;
  previewUnlock: string;
}

export const workspaceCopy: Record<AuditLocale, WorkspaceCopy> = {
  en: {
    title: "Store health",
    subtitle: "{store} · Latest report completed {date}",
    compareScans: "Compare scans",
    exportReport: "Export report",
    statusTitle: "Latest scan completed successfully",
    statusGapsTitle: "Scan completed with gaps",
    statusDetails: "{pages} pages · {target} · {duration}Scan #{label}",
    statusEmptyTitle: "No pages could be read",
    statusEmptyDetails: "{target} · Scan #{label} · The store may be password protected, blocking bots, or redirecting to another domain. Enter the live public domain and run again.",
    remaining: "{count} scans remaining this cycle",
    runNewScan: "Run new scan",
    scoreScale: "/ 100",
    tones: { good: "Healthy", attention: "Needs attention", risk: "At risk" },
    noScoreTone: "Incomplete",
    scoreHeading: "Store health",
    scorePriority: "Prioritize {first} and {second} first.",
    scoreClean: "No failing checks in the inspected pages.",
    noScore: "Some required checks could not run, so no score is shown.",
    scorePartial: "Partial score: it covers what we could check. Checks marked “Not checked” below are left out.",
    brokenLinks: "Broken links",
    brokenLinksDetail: "{checked} of {total} links checked",
    missingMeta: "Missing meta descriptions",
    missingMetaDetail: "Pages checked: {count}",
    consoleErrors: "Console errors",
    consoleDetail: "Pages with errors, of {inspected} tested · {distinct} distinct",
    notChecked: "Not checked",
    compareTitle: "Compared with last scan",
    compareDate: "{date} · {pages} pages",
    healthBadge: "Health {delta}",
    healthScore: "Health score",
    openFindings: "Open findings",
    newFindings: "New findings",
    resolved: "Resolved",
    historyTitle: "Scan history",
    historySummary: "{count} completed scans since {date}.",
    historyCoverageUp: "Coverage increased by {count} pages in the latest run.",
    historyCoverageDown: "Coverage decreased by {count} pages in the latest run.",
    viewAllScans: "View all scans",
    findingsTitle: "Findings",
    findingsIntro: "Search verified results by category, severity and lifecycle. Passed checks remain visible for complete coverage.",
    openVerified: "{count} open verified findings",
    searchPlaceholder: "Search title, URL or finding ID",
    searchLabel: "Search findings",
    categoryLabel: "Category:",
    severityLabel: "Severity:",
    lifecycleLabel: "Lifecycle:",
    all: "All",
    lifecycleFilter: { all: "All", open: "Open", passed: "Passed", new: "New", recurring: "Recurring", unknown: "Not checked" },
    passedChecks: "Passed checks",
    deterministicTitle: "Deterministic findings",
    deterministicIntro: "Verified facts from repeatable automated checks. Failures and passes are both listed.",
    openShort: "{count} open",
    columns: { check: "Check", lifecycle: "Lifecycle", result: "Result", coverage: "Coverage" },
    found: "{count} found",
    passed: "0 · Passed",
    checkedAgainst: "checked against {count} {unit}",
    lifecycles: { new: "New", recurring: "Recurring", resolved: "Resolved", dismissed: "Dismissed", open: "Open" },
    noResults: "No checks match these filters.",
    clearFilters: "Clear filters",
    showOtherChecks: "Show the {count} checks that passed or could not run",
    latestScan: "Latest scan",
    aiTitle: "Possible issues — review these",
    aiIntro: "{count} AI-assisted observations. These are not confirmed findings and require human review.",
    aiIntroIdle: "AI-assisted observations from screenshots of key pages. Not confirmed findings; they require human review and never change your score.",
    aiHumanReview: "Human review",
    aiReview: "Review",
    aiRun: "Run AI review",
    aiRunning: "Reviewing screenshots…",
    aiEmpty: "The AI review found nothing worth flagging in the screenshots taken. That is not a guarantee.",
    focusedEyebrow: "Focused finding",
    focusedSubtitle: "Deterministic finding · Verified in the latest completed scan",
    collapse: "Collapse detail",
    expand: "Show detail",
    deterministicBadge: "Deterministic finding",
    stableId: "Stable finding ID · {id}",
    stableIdShort: "Stable ID · {id}",
    firstSeen: "First seen",
    lastSeen: "Last seen",
    latestScanMeta: "Latest scan",
    occurrences: "Occurrences",
    occurrencesValue: "{count} pages",
    occurrencesOne: "1 page",
    lifecycleMeta: "Lifecycle",
    howToFix: "How to fix it",
    howToFixIntro: "Plain-language instructions for a Shopify merchant or theme developer.",
    resolvedNote: "This finding becomes Resolved only after a later scan verifies it is gone.",
    noFix: "No fix template for this check yet. The evidence below shows exactly what failed.",
    affected: "Affected locations",
    affectedIntro: "{count} pages include this issue.",
    affectedIntroOne: "1 page includes this issue.",
    showMore: "Show {count} more locations",
    showLess: "Show fewer locations",
    openLocation: "Open {url} in a new tab",
    evidence: "Evidence",
    evidenceIntro: "Captured from the live storefront during the scan.",
    detectedMarkup: "Detected markup",
    reproducible: "Response code, source link and referring pages make this finding reproducible.",
    lifecycleTitle: "Lifecycle",
    lifecycleIntro: "Status across recent scans.",
    lifecycleStates: "Lifecycle states: New · Recurring · Resolved · Dismissed",
    firstDetected: "{state} · First detected",
    currentScan: "{date} · Current scan",
    nextStepsTitle: "Recommended next steps",
    nextStepsIntro: "Work from verified impact, then review optional observations. SQA provides evidence and does not change your store.",
    priority: "Priority {n}",
    impact: {
      links: "High shopper impact",
      performance: "Speed opportunity",
      seo: "SEO opportunity",
      "structured-data": "Search visibility",
      "storefront-js": "Theme stability",
      multilingual: "International reach",
      mobile: "Mobile experience",
      "trust-conversion": "Shopper trust",
    },
    nextStepDetail: "{failed} of {inspected} {unit} failed this check.",
    noNextSteps: "Nothing failed in the inspected pages. Re-scan after theme or catalog changes.",
    exportTitle: "Share the latest store-health report",
    exportBody: "Export all verified findings, passed checks, evidence and AI observations as separate sections.",
    exportCta: "Export complete report",
    footerNote: "SQA is read-only and never changes your store.",
    support: "Support",
    privacy: "Privacy",
    methodology: "Scan methodology",
    severities: { critical: "Critical", major: "Major", minor: "Warning", info: "Info" },
    selectFinding: "Select a check above to see its evidence and fix steps.",
    passedFocus: "This check passed: nothing to fix in the inspected pages.",
    unknownFocus: "This check could not run, so it is reported as not checked rather than passed.",
    previewAffected: "{failed} of {inspected} {unit} affected.",
    previewLocked: "The exact URLs and step-by-step fix for this check are in the full report.",
    previewUnlock: "Unlock with your email",
  },
  de: {
    title: "Shop-Zustand",
    subtitle: "{store} · Letzter Bericht abgeschlossen am {date}",
    compareScans: "Scans vergleichen",
    exportReport: "Bericht exportieren",
    statusTitle: "Letzter Scan erfolgreich abgeschlossen",
    statusGapsTitle: "Scan mit Lücken abgeschlossen",
    statusDetails: "{pages} Seiten · {target} · {duration}Scan #{label}",
    statusEmptyTitle: "Es konnten keine Seiten gelesen werden",
    statusEmptyDetails: "{target} · Scan #{label} · Der Shop ist möglicherweise passwortgeschützt, blockiert Bots oder leitet auf eine andere Domain weiter. Geben Sie die öffentliche Live-Domain ein und starten Sie erneut.",
    remaining: "Noch {count} Scans in diesem Zeitraum",
    runNewScan: "Neuen Scan starten",
    scoreScale: "/ 100",
    tones: { good: "Gesund", attention: "Handlungsbedarf", risk: "Kritisch" },
    noScoreTone: "Unvollständig",
    scoreHeading: "Shop-Zustand",
    scorePriority: "Zuerst {first} und {second} angehen.",
    scoreClean: "Keine fehlgeschlagenen Prüfungen auf den geprüften Seiten.",
    noScore: "Einige Pflichtprüfungen konnten nicht laufen, daher gibt es keinen Score.",
    scorePartial: "Teil-Score: Er bewertet, was wir prüfen konnten. Prüfungen mit „Nicht geprüft“ unten zählen nicht mit.",
    brokenLinks: "Defekte Links",
    brokenLinksDetail: "{checked} von {total} Links geprüft",
    missingMeta: "Fehlende Meta-Beschreibungen",
    missingMetaDetail: "Geprüfte Seiten: {count}",
    consoleErrors: "Konsolenfehler",
    consoleDetail: "Seiten mit Fehlern, von {inspected} getesteten · {distinct} verschiedene",
    notChecked: "Nicht geprüft",
    compareTitle: "Vergleich mit dem letzten Scan",
    compareDate: "{date} · {pages} Seiten",
    healthBadge: "Zustand {delta}",
    healthScore: "Health-Score",
    openFindings: "Offene Befunde",
    newFindings: "Neue Befunde",
    resolved: "Behoben",
    historyTitle: "Scan-Verlauf",
    historySummary: "{count} abgeschlossene Scans seit {date}.",
    historyCoverageUp: "Die Abdeckung ist im letzten Lauf um {count} Seiten gestiegen.",
    historyCoverageDown: "Die Abdeckung ist im letzten Lauf um {count} Seiten gesunken.",
    viewAllScans: "Alle Scans ansehen",
    findingsTitle: "Befunde",
    findingsIntro: "Durchsuchen Sie geprüfte Ergebnisse nach Kategorie, Schweregrad und Lebenszyklus. Bestandene Prüfungen bleiben für die vollständige Abdeckung sichtbar.",
    openVerified: "{count} offene geprüfte Befunde",
    searchPlaceholder: "Titel, URL oder Befund-ID suchen",
    searchLabel: "Befunde durchsuchen",
    categoryLabel: "Kategorie:",
    severityLabel: "Schweregrad:",
    lifecycleLabel: "Lebenszyklus:",
    all: "Alle",
    lifecycleFilter: { all: "Alle", open: "Offen", passed: "Bestanden", new: "Neu", recurring: "Wiederkehrend", unknown: "Nicht geprüft" },
    passedChecks: "Bestandene Prüfungen",
    deterministicTitle: "Deterministische Befunde",
    deterministicIntro: "Geprüfte Fakten aus wiederholbaren automatischen Prüfungen. Fehler und bestandene Prüfungen werden beide aufgeführt.",
    openShort: "{count} offen",
    columns: { check: "Prüfung", lifecycle: "Lebenszyklus", result: "Ergebnis", coverage: "Abdeckung" },
    found: "{count} gefunden",
    passed: "0 · Bestanden",
    checkedAgainst: "geprüft gegen {count} {unit}",
    lifecycles: { new: "Neu", recurring: "Wiederkehrend", resolved: "Behoben", dismissed: "Verworfen", open: "Offen" },
    noResults: "Keine Prüfungen entsprechen diesen Filtern.",
    clearFilters: "Filter zurücksetzen",
    showOtherChecks: "Die {count} bestandenen oder nicht ausführbaren Prüfungen anzeigen",
    latestScan: "Letzter Scan",
    aiTitle: "Mögliche Probleme – bitte prüfen",
    aiIntro: "{count} KI-gestützte Hinweise. Das sind keine bestätigten Befunde; sie brauchen eine menschliche Prüfung.",
    aiIntroIdle: "KI-gestützte Hinweise aus Screenshots wichtiger Seiten. Keine bestätigten Befunde; sie brauchen eine menschliche Prüfung und verändern Ihren Score nie.",
    aiHumanReview: "Menschliche Prüfung",
    aiReview: "Prüfen",
    aiRun: "KI-Prüfung starten",
    aiRunning: "Screenshots werden geprüft…",
    aiEmpty: "Die KI-Prüfung hat in den aufgenommenen Screenshots nichts Auffälliges gefunden. Das ist keine Garantie.",
    focusedEyebrow: "Befund im Fokus",
    focusedSubtitle: "Deterministischer Befund · Im letzten abgeschlossenen Scan geprüft",
    collapse: "Details einklappen",
    expand: "Details zeigen",
    deterministicBadge: "Deterministischer Befund",
    stableId: "Stabile Befund-ID · {id}",
    stableIdShort: "Stabile ID · {id}",
    firstSeen: "Zuerst gesehen",
    lastSeen: "Zuletzt gesehen",
    latestScanMeta: "Letzter Scan",
    occurrences: "Vorkommen",
    occurrencesValue: "{count} Seiten",
    occurrencesOne: "1 Seite",
    lifecycleMeta: "Lebenszyklus",
    howToFix: "So beheben Sie es",
    howToFixIntro: "Verständliche Anleitung für Shopify-Händler oder Theme-Entwickler.",
    resolvedNote: "Dieser Befund gilt erst als behoben, wenn ein späterer Scan bestätigt, dass er verschwunden ist.",
    noFix: "Für diese Prüfung gibt es noch keine Anleitung. Der Beleg unten zeigt genau, was fehlgeschlagen ist.",
    affected: "Betroffene Stellen",
    affectedIntro: "{count} Seiten enthalten dieses Problem.",
    affectedIntroOne: "1 Seite enthält dieses Problem.",
    showMore: "{count} weitere Stellen zeigen",
    showLess: "Weniger Stellen zeigen",
    openLocation: "{url} in neuem Tab öffnen",
    evidence: "Beleg",
    evidenceIntro: "Während des Scans aus dem Live-Shop erfasst.",
    detectedMarkup: "Erkanntes Markup",
    reproducible: "Statuscode, Quelllink und verweisende Seiten machen diesen Befund reproduzierbar.",
    lifecycleTitle: "Lebenszyklus",
    lifecycleIntro: "Status über die letzten Scans.",
    lifecycleStates: "Zustände: Neu · Wiederkehrend · Behoben · Verworfen",
    firstDetected: "{state} · Zuerst erkannt",
    currentScan: "{date} · Aktueller Scan",
    nextStepsTitle: "Empfohlene nächste Schritte",
    nextStepsIntro: "Beginnen Sie mit der geprüften Wirkung und sehen Sie sich dann die optionalen Hinweise an. SQA liefert Belege und ändert nichts an Ihrem Shop.",
    priority: "Priorität {n}",
    impact: {
      links: "Hohe Wirkung auf Kunden",
      performance: "Tempo-Potenzial",
      seo: "SEO-Potenzial",
      "structured-data": "Sichtbarkeit in der Suche",
      "storefront-js": "Theme-Stabilität",
      multilingual: "Internationale Reichweite",
      mobile: "Mobile Nutzung",
      "trust-conversion": "Vertrauen der Kunden",
    },
    nextStepDetail: "{failed} von {inspected} {unit} haben diese Prüfung nicht bestanden.",
    noNextSteps: "Auf den geprüften Seiten ist nichts fehlgeschlagen. Scannen Sie nach Theme- oder Katalogänderungen erneut.",
    exportTitle: "Den aktuellen Shop-Bericht teilen",
    exportBody: "Exportieren Sie alle geprüften Befunde, bestandenen Prüfungen, Belege und KI-Hinweise in getrennten Abschnitten.",
    exportCta: "Vollständigen Bericht exportieren",
    footerNote: "SQA hat nur Lesezugriff und verändert Ihren Shop nie.",
    support: "Support",
    privacy: "Datenschutz",
    methodology: "Scan-Methodik",
    severities: { critical: "Kritisch", major: "Hoch", minor: "Warnung", info: "Info" },
    selectFinding: "Wählen Sie oben eine Prüfung, um Beleg und Lösungsschritte zu sehen.",
    passedFocus: "Diese Prüfung ist bestanden: auf den geprüften Seiten gibt es nichts zu beheben.",
    unknownFocus: "Diese Prüfung konnte nicht laufen und wird daher als nicht geprüft statt als bestanden geführt.",
    previewAffected: "{failed} von {inspected} {unit} betroffen.",
    previewLocked: "Die genauen URLs und die Schritt-für-Schritt-Lösung für diese Prüfung stehen im vollständigen Bericht.",
    previewUnlock: "Mit Ihrer E-Mail-Adresse freischalten",
  },
};
