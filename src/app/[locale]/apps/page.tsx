import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Link2Off, ScanSearch, Search, Sparkles, TriangleAlert } from "lucide-react";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { enter } from "@/lib/utils/enter";
import styles from "./apps.module.css";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const title = locale === "de" ? "Shopify-Tools & Apps" : "Shopify Tools & Apps";
  const description = locale === "de"
    ? "Praktische Tools von NAVEGaid für Shopify-Produktdaten und die Qualität deines Shops."
    : "Practical NAVEGaid tools for Shopify product data and storefront quality.";
  return {
    title,
    description,
    openGraph: { title, description, url: `/${locale}/apps`, images: [DEFAULT_OG_IMAGE] },
    alternates: {
      canonical: `/${locale}/apps`,
      languages: { en: "/en/apps", de: "/de/apps", "x-default": "/en/apps" },
    },
  };
}

export default async function AppsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const de = locale === "de";
  const scanChecks = [
    { icon: Link2Off, label: de ? "Defekte Links" : "Broken links", pos: styles.scanTl, tone: "red" },
    { icon: Search, label: de ? "SEO-Lücken" : "SEO gaps", pos: styles.scanTr, tone: "amber" },
    { icon: TriangleAlert, label: de ? "Technische Fehler" : "Technical errors", pos: styles.scanBl, tone: "red" },
    { icon: Sparkles, label: de ? "KI-Hinweise" : "AI suggestions", pos: styles.scanBr, tone: "ai" },
  ];
  const apps = [
    {
      name: "Product Optimizer",
      path: "product-optimizer",
      status: de ? "Verfügbar" : "Available",
      tag: de ? "Shopify-CSV" : "Shopify CSV",
      imageAlt: de
        ? "Vorher-nachher-Vergleich eines Shopify-Produktexports im Product Optimizer"
        : "Before and after comparison of a Shopify product export in the Product Optimizer",
      description: de
        ? "Bereinige Shopify-Produktexporte, prüfe Textänderungen und lade die bearbeitete CSV herunter."
        : "Clean up Shopify product exports, review copy changes, and download the updated CSV.",
      action: de ? "Tool öffnen" : "Open tool",
    },
    {
      name: "Shopify QA Scanner",
      path: "shopify-qa-scanner",
      status: de ? "Verfügbar" : "Available",
      tag: de ? "Kostenlose Prüfung" : "Free audit",
      imageAlt: de
        ? "Illustration des Shopify QA Scanners, der Links, SEO und technische Fehler prüft"
        : "Illustration of the Shopify QA Scanner checking links, SEO and technical errors",
      description: de
        ? "Kostenlose Shop-Prüfung für defekte Links, SEO-Lücken und technische Fehler, mit klar getrennten KI-Hinweisen."
        : "A free storefront audit for broken links, SEO gaps, and technical errors, with AI suggestions kept separate.",
      action: de ? "Scanner öffnen" : "Open scanner",
    },
  ];

  return (
    <main className={`screen-sections ${styles.page}`} lang={locale}>
      <section className={styles.hero}>
        <div className={styles.container}>
          <p className={`enter-up ${styles.eyebrow}`} style={enter(0)}>NAVEGaid / Apps</p>
          <h1 className={`enter-up ${styles.title}`} style={enter(90)}>{de ? "Praktische Tools für deinen Shopify-Shop." : "Practical tools for your Shopify store."}</h1>
          <p className={`enter-up ${styles.intro}`} style={enter(180)}>
            {de ? "Zwei Shopify-Tools von NAVEGaid: Der Product Optimizer bereinigt Produkt-CSV-Exporte, der Shopify QA Scanner prüft deinen Shop kostenlos und rein lesend. Entdecke beide und sieh, was als Nächstes kommt." : "Two Shopify tools from NAVEGaid: the Product Optimizer cleans up product CSV exports, and the Shopify QA Scanner runs a free, read-only store audit. Explore both and see what is coming next."}
          </p>
        </div>
      </section>
      <section className={styles.content} aria-label={de ? "Unsere Apps" : "Our apps"}>
        <div className={`${styles.container} ${styles.cardGrid}`}>
          {apps.map((app) => (
            <article key={app.path} className={styles.card}>
              <div className={styles.stage}>
                {app.path === "product-optimizer" ? (
                  <>
                    <Image
                      className={styles.optCompare}
                      src="/product-optimizer/feature-compare-v2.webp"
                      alt={app.imageAlt}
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
                ) : (
                  <div role="img" aria-label={app.imageAlt} className={styles.scan}>
                    <svg className={styles.scanLines} viewBox="0 0 100 74" preserveAspectRatio="none" aria-hidden="true">
                      <path d="M24 17 C 24 27, 36 28, 43 33" />
                      <path d="M76 17 C 76 27, 64 28, 57 33" />
                      <path d="M24 57 C 24 47, 36 46, 43 41" />
                      <path d="M76 57 C 76 47, 64 46, 57 41" />
                    </svg>
                    <span className={`${styles.scanRing} ${styles.scanRingA}`} aria-hidden="true" />
                    <span className={`${styles.scanRing} ${styles.scanRingB}`} aria-hidden="true" />
                    <span className={styles.scanOrb} aria-hidden="true"><ScanSearch strokeWidth={1.75} /></span>
                    {scanChecks.map(({ icon: Icon, label, pos, tone }) => (
                      <span key={label} className={`${styles.scanCard} ${pos}`} data-tone={tone} aria-hidden="true">
                        <span className={styles.scanIcon}><Icon strokeWidth={2} /></span>
                        {label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className={styles.cardText}>
                <div className={styles.cardMeta}>
                  <span className={styles.status}>{app.status}</span>
                  <span className={styles.tag}>{app.tag}</span>
                </div>
                <div className={styles.cardHead}>
                  <h2 className={styles.cardTitle}>
                    <Link className={styles.cardLink} href={`/${locale}/apps/${app.path}`}>
                      {app.name}
                    </Link>
                  </h2>
                  <span className={styles.cardArrow} aria-hidden="true">
                    <ArrowUpRight size={20} />
                  </span>
                </div>
                <p className={styles.body}>{app.description}</p>
                <span className={styles.cardAction} aria-hidden="true">{app.action}</span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
