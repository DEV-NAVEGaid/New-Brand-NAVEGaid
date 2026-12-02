import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { draftMode } from "next/headers";
import { getTranslations } from "next-intl/server";
import { CircleCheck, ShoppingBag, Sparkles } from "lucide-react";
import { Link } from "@/i18n/routing";
import { DEFAULT_OG_IMAGE } from "@/lib/constants";
import { formatThemePrice } from "@/lib/themes/format";
import type { ShopifyTheme } from "@/lib/schemas/shopifyTheme";
import { getPublishedThemes, getThemeCategories, getThemeForPreview, resolvePublishedTheme } from "@/lib/themes/store";
import { canEmbedPreview } from "@/lib/themes/embed";
import ThemeViewTracker from "./ThemeViewTracker";
import StorePreview from "./StorePreview";
import { ThemeFeatureList, ThemeHighlights } from "./ThemeHighlights";

/**
 * The theme for this URL. In preview mode (admins only) drafts count too; otherwise an old
 * slug resolves to the theme that used to have it, flagged as renamed.
 */
async function loadTheme(slug: string): Promise<{ theme?: ShopifyTheme; renamed: boolean; preview: boolean }> {
  const { isEnabled } = await draftMode();
  if (isEnabled) {
    const draft = await getThemeForPreview(slug);
    if (draft) return { theme: draft, renamed: false, preview: true };
  }
  return { ...(await resolvePublishedTheme(slug)), preview: false };
}
import ThemeCard from "../_components/ThemeCard";

const label = "font-geist uppercase";

// Themes published after the build render on first visit, then stay cached until the next admin save.
export async function generateStaticParams() {
  return (await getPublishedThemes()).map((theme) => ({ slug: theme.slug }));
}

/** Links can be left empty in the CMS until they exist; show the button disabled instead of linking to nowhere. */
function OptionalLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  if (!href) {
    return (
      <span aria-disabled className={`${className} cursor-not-allowed opacity-40`}>
        {children}
      </span>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const { theme } = await loadTheme(slug);
  if (!theme) return {};
  const description = theme.description[locale === "de" ? "de" : "en"];

  const t = await getTranslations({ locale, namespace: "OurShopifyThemes.detail" });
  const title = t("metaTitle", { name: `${theme.name} ${theme.variant}` });
  const path = `/our-shopify-themes/${theme.slug}`;

  return {
    title,
    description,
    openGraph: {
      url: `/${locale}${path}`,
      locale: locale === "de" ? "de_DE" : "en_US",
      siteName: "NAVEGaid",
      title: `${title} - NAVEGaid`,
      description,
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    alternates: {
      canonical: `/${locale}${path}`,
      languages: { en: `/en${path}`, de: `/de${path}`, "x-default": `/en${path}` },
    },
  };
}

export default async function ShopifyThemeDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const { theme, renamed, preview } = await loadTheme(slug);
  if (!theme) notFound();
  // TEMP-TEST: local testing only, remove before committing.
  if (process.env.NODE_ENV === "development" && theme.slug === "fluid-beauty") {
    if (!theme.tagline.en) theme.tagline = { en: "Refined design. A shopping experience your customers love.", de: "Raffiniertes Design. Ein Einkaufserlebnis, das Ihre Kunden lieben." };
    if (!theme.highlights.length)
      theme.highlights = [
        { image: theme.homeImage, title: { en: "Designed to impress & perform", de: "Gestaltet, um zu beeindrucken" }, body: { en: "Exceptional UX built into every detail, engineered for conversion and growth.", de: "Durchdachte UX in jedem Detail, gebaut für Conversion und Wachstum." } },
        { image: theme.productImage, title: { en: "Buy once. Lifetime updates", de: "Einmal kaufen. Updates für immer" }, body: { en: "New sections, presets and improvements, shaped by merchant feedback and shipped regularly.", de: "Neue Sections, Presets und Verbesserungen, regelmäßig ausgeliefert." } },
        { image: theme.gallery[0] ?? theme.homeImage, title: { en: "The team that does both", de: "Das Team, das beides kann" }, body: { en: "Support and custom development in one place, from the people who built your theme.", de: "Support und individuelle Entwicklung aus einer Hand." } },
      ];
    if (!theme.featureGroups.length)
      theme.featureGroups = [
        { name: "Cart and checkout", items: ["Cart notes", "Gift wrapping", "In-store pickups", "Pre-order", "Quick buy", "Slide-out cart", "Sticky cart"], premium: ["Gift wrapping", "Pre-order"] },
        { name: "Marketing and conversion", items: ["Back-in-stock alert", "Blogs", "Countdown timer", "Cross-selling", "FAQ page", "Product badges", "Promo popups", "Quick view", "Trust badges"], premium: ["Countdown timer", "Promo popups"] },
        { name: "Merchandising", items: ["Size chart", "Product videos", "Product tabs", "Lookbooks", "Image zoom", "Image hotspot", "Color swatches", "Before/after image slider"], premium: ["Lookbooks", "Image hotspot", "Before/after image slider"] },
        { name: "Product discovery", items: ["Back-to-top button", "Breadcrumbs", "Enhanced search", "Mega menu", "Product filtering and sorting", "Recently viewed", "Sticky header"], premium: ["Mega menu"] },
      ];
  }
  // Old links move permanently to the new slug, so search engines follow along.
  if (renamed) permanentRedirect(`/${locale}/our-shopify-themes/${theme.slug}`);

  const t = await getTranslations({ locale, namespace: "OurShopifyThemes.detail" });
  const lang = locale === "de" ? "de" : "en";
  const category = (await getThemeCategories()).find((c) => c.slug === theme.category);
  const fullName = `${theme.name} ${theme.variant}`;
  const categoryLabel = category?.name[lang] ?? theme.category;
  const price = formatThemePrice(theme.price, locale);
  const buyLabel = t("buy", { price });
  // The live store replaces the screenshots when it can be framed; otherwise the screenshots stay.
  const showLivePreview = await canEmbedPreview(theme.previewUrl);
  // Same category first, then fill up with the rest of the catalog.
  const relatedThemes = (await getPublishedThemes())
    .filter((other) => other.id !== theme.id)
    .sort((a, b) => Number(b.category === theme.category) - Number(a.category === theme.category))
    .slice(0, 2);

  // Theme colours drive the page, so every theme gets its own look.
  const themeStyle = {
    "--theme-dark": theme.colors.dark,
    "--theme-accent": theme.colors.accent,
    "--theme-accent-text": theme.colors.accentText,
    "--theme-surface": theme.colors.surface,
  } as CSSProperties;

  const specs = [
    { label: t("specs.template"), value: theme.name },
    { label: t("specs.category"), value: categoryLabel },
    { label: t("specs.style"), value: theme.variant },
    { label: t("specs.price"), value: price },
    { label: t("specs.release"), value: theme.publishedAt.slice(0, 4) },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: locale === "de" ? "Startseite" : "Home", item: `https://www.navegaid.com/${locale}` },
          { "@type": "ListItem", position: 2, name: t("breadcrumbAll"), item: `https://www.navegaid.com/${locale}/our-shopify-themes` },
          { "@type": "ListItem", position: 3, name: fullName, item: `https://www.navegaid.com/${locale}/our-shopify-themes/${theme.slug}` },
        ],
      },
    ],
  };

  // Shared by the live preview and the screenshot layout.
  const sidebar = (
    <aside className={`${label} order-first flex flex-col gap-5 rounded-xs bg-white p-4 text-xs text-[#1f1f1f] lg:sticky lg:top-28 lg:order-none lg:p-5 lg:text-[13px]`}>
      <dl className="flex flex-col gap-1.5">
        {specs.map((spec) => (
          <div key={spec.label} className="flex justify-between gap-4">
            <dt>{spec.label}</dt>
            <dd className="text-right font-geist">{spec.value}</dd>
          </div>
        ))}
      </dl>

      <hr className="border-black/10" />

      <ul className="flex flex-col gap-3">
        {theme.features.map((feature) => {
          return (
            <li key={feature} className="flex items-center gap-3">
              <CircleCheck aria-hidden className="size-4 shrink-0 stroke-[1.5]" />
              <span className="flex-1">{feature}</span>
              <span className="rounded-xs bg-[var(--theme-dark)] px-1.5 py-0.5 text-[10px] text-white">
                {t("yes")}
              </span>
            </li>
          );
        })}
      </ul>

      <hr className="border-black/10" />

      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {theme.keywords.map((keyword) => (
          <li key={keyword}>{keyword}</li>
        ))}
      </ul>

      <div className="flex flex-col gap-3 normal-case">
        <Link
          href={{ pathname: "/booking", query: { source: "theme-premium", theme: theme.slug } }}
          className="relative flex h-14 flex-col items-center justify-center rounded-xs border border-[var(--theme-dark)] font-geist text-[var(--theme-dark)] transition-colors hover:bg-black/[0.03]"
        >
          <span className="text-base leading-tight">{t("premium.cta").toUpperCase()}</span>
          <span className="text-[11px] leading-tight opacity-70">{t("premium.note")}</span>
          <Sparkles aria-hidden className="absolute right-6 size-5 stroke-[1.5]" />
        </Link>
        <OptionalLink
          href={theme.buyUrl}
          className="relative flex h-14 flex-col items-center justify-center rounded-xs bg-[var(--theme-dark)] font-geist text-white transition-opacity hover:opacity-90"
        >
          <span className="text-base font-semibold leading-tight">{t("getTheme.cta").toUpperCase()}</span>
          <span className="text-[11px] leading-tight text-white/70">{t("getTheme.note")}</span>
          <ShoppingBag aria-hidden className="absolute right-6 size-5 stroke-[1.5]" />
        </OptionalLink>
      </div>
    </aside>
  );

  return (
    <main className="overflow-x-clip bg-white" style={themeStyle}>
      {preview ? (
        <div className="fixed inset-x-0 bottom-0 z-50 flex flex-wrap items-center justify-center gap-3 bg-[#111] px-4 py-2.5 text-center font-geist text-sm text-white">
          <span>
            Preview mode{theme.status === "draft" ? " · this theme is a draft and hidden from visitors" : ""}
          </span>
          <a
            href={`/api/admin/themes/preview?exit=1&slug=${theme.slug}&locale=${locale}`}
            className="rounded-xs bg-white px-3 py-1 text-xs font-semibold text-[#111] hover:opacity-90"
          >
            Exit preview
          </a>
        </div>
      ) : (
        <ThemeViewTracker slug={theme.slug} />
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Theme header */}
      <section className="bg-[var(--theme-dark)] pb-10 pt-28 text-white lg:pb-12 lg:pt-[120px]">
        <nav aria-label={t("breadcrumbLabel")} className={`${label} flex justify-center gap-3 px-5 text-xs text-white/70`}>
          <Link href="/our-shopify-themes" className="underline underline-offset-4 hover:text-white">
            {t("breadcrumbAll")}
          </Link>
          <span aria-hidden>›</span>
          <Link
            href={{ pathname: "/our-shopify-themes", query: { category: theme.category } }}
            className="underline underline-offset-4 hover:text-white"
          >
            {categoryLabel}
          </Link>
        </nav>

        <div className="mx-auto mt-8 flex max-w-[1440px] flex-col gap-6 px-3 sm:px-5 lg:mt-10 lg:flex-row lg:items-center lg:gap-10 lg:px-16">
          <h1 className="font-geist text-[28px] font-medium leading-tight lg:w-[420px] lg:shrink-0 lg:text-[32px]">
            {fullName}
          </h1>
          <span aria-hidden className="hidden h-[72px] w-px shrink-0 bg-white/15 lg:block" />
          <p className="section-desc font-geist text-white/80 lg:max-w-[580px] lg:flex-1">
            {theme.description[locale === "de" ? "de" : "en"]}
          </p>
          <div className="flex gap-2 rounded-xs border border-white/15 p-1.5 lg:ml-auto lg:shrink-0">
            {/* Upsell next to Buy. */}
            <Link
              href={{ pathname: "/booking", query: { source: "theme-premium", theme: theme.slug } }}
              className="flex h-12 flex-1 flex-col items-center justify-center px-4 text-center transition-colors hover:bg-white/5 lg:flex-none lg:px-8"
            >
              <span className={`${label} text-sm leading-tight tracking-wider`}>{t("premium.cta")}</span>
              <span className="font-geist text-[11px] leading-tight text-white/60">{t("premium.note")}</span>
            </Link>
            <OptionalLink
              href={theme.buyUrl}
              className="flex h-12 flex-1 items-center justify-center rounded-xs bg-[var(--theme-accent)] px-6 font-geist text-sm font-medium text-[var(--theme-accent-text)] transition-opacity hover:opacity-90 lg:flex-none lg:px-12"
            >
              {buyLabel}
            </OptionalLink>
          </div>
        </div>
      </section>

      {/* Live store (or screenshots) + sticky sidebar */}
      {showLivePreview ? (
        <StorePreview
          url={theme.previewUrl}
          thumbnail={theme.homeImage}
          sidebar={sidebar}
          labels={{
            viewDemo: t("storePreview.viewDemo"),
            back: t("storePreview.back"),
            desktop: t("storePreview.desktop"),
            mobile: t("storePreview.mobile"),
            fullscreen: t("storePreview.fullscreen"),
            exitFullscreen: t("storePreview.exitFullscreen"),
            open: t("storePreview.open"),
            loading: t("storePreview.loading"),
            frameTitle: t("storePreview.frameTitle", { name: fullName }),
            thumbnailAlt: t("homeAlt", { name: fullName }),
          }}
        />
      ) : (
        <div className="bg-[var(--theme-surface)]">
          <div className="mx-auto grid max-w-[1440px] items-start gap-6 px-3 sm:px-4 py-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14 lg:px-6 lg:py-12">
            <div className="flex flex-col gap-6 lg:gap-10">
              {[
                { ...theme.homeImage, alt: t("homeAlt", { name: fullName }) },
                { ...theme.productImage, alt: t("productAlt", { name: fullName }) },
                ...theme.gallery.map((image, n) => ({ ...image, alt: t("galleryAlt", { name: fullName, number: n + 1 }) })),
              ].map((image, i) => (
                <Image
                  key={image.src}
                  src={image.src}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  priority={i === 0}
                  // The column is at most ~1000px wide (1440 page − sidebar − gaps); full width below lg.
                  // Without `sizes` the optimizer picks from the intrinsic width and the screenshots go soft.
                  sizes="(min-width: 1024px) min(1000px, calc(100vw - 444px)), 100vw"
                  className="h-auto w-full rounded-xs shadow-[0_8px_30px_rgba(0,0,0,0.08)]"
                />
              ))}
            </div>

            {sidebar}
          </div>
        </div>
      )}

      {/* Main selling points, then the full feature list */}
      {theme.highlights.length > 0 && (
        <ThemeHighlights
          name={fullName}
          tagline={theme.tagline[lang]}
          price={price}
          by={t("byline")}
          highlights={theme.highlights}
          lang={lang}
        />
      )}
      {theme.featureGroups.length > 0 && <ThemeFeatureList title={t("featuresTitle")} premiumLabel={t("premiumBadge")} groups={theme.featureGroups} />}

      {/* Explore more */}
      {relatedThemes.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-3 sm:px-5 py-14 lg:px-16 lg:py-24">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-2">
              <h2 className="section-title tracking-[-0.6px] text-titleInk lg:capitalize lg:tracking-[0.48px]">
                {t("exploreTitle")}
              </h2>
              <p className="section-desc font-geist text-[#636262]">{t("exploreSubtitle")}</p>
            </div>
            <Link
              href="/our-shopify-themes"
              className={`${label} self-start rounded-xs bg-[#153232] px-5 py-3 text-xs text-white transition-opacity hover:opacity-90 lg:self-auto`}
            >
              {t("exploreAll")}
            </Link>
          </div>
          <div className="mt-8 grid gap-6 lg:mt-10 lg:grid-cols-2 lg:gap-3">
            {relatedThemes.map((related, index) => (
              <ThemeCard key={related.id} theme={related} index={index} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
