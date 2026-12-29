import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, BellRing, Link2Off, RefreshCw, ScanSearch, Search, Sparkles, TriangleAlert, type LucideIcon } from "lucide-react";
import { ogImage } from "@/lib/constants";
import { enter } from "@/lib/utils/enter";
import { appsBreadcrumb } from "./breadcrumb";
import { MONITORLY_APP_STORE_URL, PRODUCTSPIN_APP_STORE_URL } from "./links";
import styles from "./apps.module.css";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const title = locale === "de" ? "Shopify-Tools & Apps" : "Shopify tools & apps";
  const description = locale === "de"
    ? "Shopify-Tools und Apps von NAVEGaid: Produkt-CSVs bereinigen, Shop auf Fehler prüfen, 360°-Produktansichten erstellen und neue Probleme früh erkennen."
    : "Shopify tools and apps from NAVEGaid: clean up product CSVs, check your store for errors, add 360° product spins and catch new issues early.";
  return {
    title,
    description,
    openGraph: { title, description, url: `/${locale}/apps`, images: [ogImage(locale)] },
    alternates: {
      canonical: `/${locale}/apps`,
      languages: { en: "/en/apps", de: "/de/apps", "x-default": "/en/apps" },
    },
  };
}

interface AppCard {
  name: string;
  href: string;
  /** Language of the linked page when it differs from this one, with the note shown for it. */
  english?: string;
  status: string;
  tag: string;
  description: string;
  art: ReactNode;
  /** App Store listing, for cards whose main link goes to our own page. */
  store?: { href: string; label: string };
}

interface ScanCheck {
  icon: LucideIcon;
  label: string;
  tone?: "red" | "amber" | "ai";
}

const SCAN_CORNERS = [styles.scanTl, styles.scanTr, styles.scanBl, styles.scanBr];

/** A scan orb with the four checks it runs around it. */
function ScanArt({ icon: Orb, alt, checks }: { icon: LucideIcon; alt: string; checks: ScanCheck[] }) {
  return (
    <div role="img" aria-label={alt} className={styles.scan}>
      <svg className={styles.scanLines} viewBox="0 0 100 74" preserveAspectRatio="none" aria-hidden="true">
        <path d="M24 17 C 24 27, 36 28, 43 33" />
        <path d="M76 17 C 76 27, 64 28, 57 33" />
        <path d="M24 57 C 24 47, 36 46, 43 41" />
        <path d="M76 57 C 76 47, 64 46, 57 41" />
      </svg>
      <span className={`${styles.scanRing} ${styles.scanRingA}`} aria-hidden="true" />
      <span className={`${styles.scanRing} ${styles.scanRingB}`} aria-hidden="true" />
      <span className={styles.scanOrb} aria-hidden="true"><Orb strokeWidth={1.75} /></span>
      {checks.map(({ icon: Icon, label, tone }, index) => (
        <span key={label} className={`${styles.scanCard} ${SCAN_CORNERS[index]}`} data-tone={tone} aria-hidden="true">
          <span className={styles.scanIcon}><Icon strokeWidth={2} /></span>
          {label}
        </span>
      ))}
    </div>
  );
}

export default async function AppsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const de = locale === "de";
  const free = de ? "Gratis-Plan" : "Free plan";
  const apps: AppCard[] = [
    {
      name: "Product Optimizer",
      href: `/${locale}/apps/product-optimizer`,
      status: de ? "Verfügbar" : "Available",
      tag: de ? "Shopify-CSV" : "Shopify CSV",
      description: de
        ? "Bereinigt unübersichtliche Lieferanten-CSVs, ergänzt fehlende SEO-Titel und Meta-Beschreibungen und gibt eine importfertige Datei direkt im Browser aus."
        : "Cleans messy supplier CSV exports, fills in missing SEO titles and meta descriptions, and hands back an import-ready file right in your browser.",
      art: (
        <>
          <Image
            className={styles.optCompare}
            src="/product-optimizer/feature-compare-v2.webp"
            alt={de
              ? "Vorher-nachher-Vergleich eines Shopify-Produktexports im Product Optimizer"
              : "Before and after comparison of a Shopify product export in the Product Optimizer"}
            width={416}
            height={238}
            sizes="(min-width: 768px) 440px, 90vw"
            loading="eager"
          />
          <Image
            className={styles.optVariants}
            src="/product-optimizer/feature-variants-v2.webp"
            alt=""
            width={648}
            height={484}
            sizes="(min-width: 768px) 260px, 50vw"
            loading="eager"
          />
        </>
      ),
    },
    {
      name: "Shopify QA Scanner",
      href: `/${locale}/apps/shopify-qa-scanner`,
      status: de ? "Verfügbar" : "Available",
      tag: de ? "Kostenlose Prüfung" : "Free audit",
      description: de
        ? "Prüft bis zu 40 öffentliche Seiten auf defekte Links, SEO-Lücken und Konsolenfehler – rein lesend, mit klar getrennten KI-Hinweisen."
        : "Audits up to 40 public pages for broken links, SEO gaps and console errors — read-only, with AI suggestions kept strictly separate.",
      art: (
        <ScanArt
          icon={ScanSearch}
          alt={de
            ? "Illustration des Shopify QA Scanners, der Links, SEO und technische Fehler prüft"
            : "Illustration of the Shopify QA Scanner checking links, SEO and technical errors"}
          checks={[
            { icon: Link2Off, label: de ? "Defekte Links" : "Broken links", tone: "red" },
            { icon: Search, label: de ? "SEO-Lücken" : "SEO gaps", tone: "amber" },
            { icon: TriangleAlert, label: de ? "Technische Fehler" : "Technical errors", tone: "red" },
            { icon: Sparkles, label: de ? "KI-Hinweise" : "AI suggestions", tone: "ai" },
          ]}
        />
      ),
    },
    {
      name: "ProductSpin AI",
      href: "/plugins/productspin-ai",
      english: de ? "Produktseite auf Englisch" : undefined,
      status: "Shopify App Store",
      tag: free,
      description: de
        ? "Macht aus Produktfotos KI-Produktbilder und eine interaktive 360°-Ansicht, die Ihre Kunden auf der Produktseite selbst drehen. Ohne Fotoshooting und ohne Code."
        : "Turns product photos into AI product images and an interactive 360° view that shoppers spin right on the product page. No photoshoot, no code.",
      art: (
        <Image
          className={styles.spinPhoto}
          src="/prodspin-pictures/ProdSpin-Static.webp"
          alt={de ? "Weiße Sneaker, Beispielprodukt für eine 360°-Ansicht mit ProductSpin AI" : "White sneakers, a sample product for a ProductSpin AI 360° view"}
          fill
          sizes="(min-width: 768px) 560px, 90vw"
        />
      ),
      store: { href: PRODUCTSPIN_APP_STORE_URL, label: de ? "Im Shopify App Store ansehen" : "View on the Shopify App Store" },
    },
    {
      name: "Monitorly",
      href: MONITORLY_APP_STORE_URL,
      status: "Shopify App Store",
      tag: free,
      description: de
        ? "Prüft Ihren Shop automatisch auf defekte Links, fehlende Inhalte, SEO-Lücken und Theme-Fehler und erklärt zu jedem Problem die Lösung in einfachen Worten."
        : "Scans your store automatically for broken links, missing content, SEO gaps and theme errors, and explains the fix for each issue in plain language.",
      art: (
        <ScanArt
          icon={BellRing}
          alt={de
            ? "Illustration von Monitorly, das einen Shop regelmäßig auf Links, SEO und Theme-Fehler prüft"
            : "Illustration of Monitorly checking a store for links, SEO and theme errors on a schedule"}
          checks={[
            { icon: Link2Off, label: de ? "Defekte Links" : "Broken links", tone: "red" },
            { icon: Search, label: de ? "SEO-Lücken" : "SEO gaps", tone: "amber" },
            { icon: TriangleAlert, label: de ? "Theme-Fehler" : "Theme errors", tone: "red" },
            { icon: RefreshCw, label: de ? "Automatische Scans" : "Automatic scans" },
          ]}
        />
      ),
    },
  ];

  return (
    <main className={`screen-sections ${styles.page}`} lang={locale}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...appsBreadcrumb(locale) }) }}
      />
      <section className={styles.hero}>
        <div className={styles.container}>
          <p className={`enter-up ${styles.eyebrow}`} style={enter(0)}>NAVEGaid / Apps</p>
          <h1 className={`enter-up ${styles.title}`} style={enter(90)}>{de ? "Kostenlose Shopify-Tools und App-Store-Apps aus unserem eigenen Engineering." : "Free Shopify tools and App Store apps, built by our engineers."}</h1>
          <p className={`enter-up ${styles.intro}`} style={enter(180)}>
            {de ? "Kostenlose Tools und Shopify-Apps von NAVEGaid. Produktdaten bereinigen, Ihren Shop prüfen und unsere Apps aus dem Shopify App Store installieren." : "Free tools and Shopify apps from NAVEGaid. Clean up product data, audit your store, and install our apps from the Shopify App Store."}
          </p>
        </div>
      </section>
      <section className={styles.content} aria-label={de ? "Unsere Apps" : "Our apps"}>
        <div className={`${styles.container} ${styles.cardGrid}`}>
          {apps.map((app) => {
            const external = app.href.startsWith("https://");
            return (
              <article key={app.name} className={styles.card}>
                <div className={styles.stage}>{app.art}</div>
                <div className={styles.cardText}>
                  <div className={styles.cardMeta}>
                    <span className={styles.status}>{app.status}</span>
                    <span className={styles.tag}>{app.tag}</span>
                  </div>
                  <div className={styles.cardHead}>
                    <h2 className={styles.cardTitle}>
                      <Link
                        className={styles.cardLink}
                        href={app.href}
                        hrefLang={app.english ? "en" : undefined}
                        {...(external && { target: "_blank", rel: "noopener noreferrer" })}
                      >
                        {app.name}
                      </Link>
                    </h2>
                    <span className={styles.cardArrow} aria-hidden="true">
                      <ArrowUpRight size={20} />
                    </span>
                  </div>
                  <p className={styles.body}>{app.description}</p>
                  {(app.english || app.store) && (
                    <p className={styles.cardFoot}>
                      {app.store && (
                        <a className={styles.storeLink} href={app.store.href} target="_blank" rel="noopener noreferrer">
                          {app.store.label}
                        </a>
                      )}
                      {app.english && <span className={styles.tag}>{app.english}</span>}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
