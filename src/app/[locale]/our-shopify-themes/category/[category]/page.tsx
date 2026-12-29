import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { ogImage } from "@/lib/constants";
import type { ThemeCategory } from "@/lib/schemas/shopifyTheme";
import { getPublishedThemes, getThemeCategories } from "@/lib/themes/store";
import ThemeCard from "../../_components/ThemeCard";

// Rendered per request: a build-time render would keep an empty catalog if Firestore failed.
export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; category: string }>;

/** The category for a slug, also following a renamed category's old slugs. */
async function resolveCategory(slug: string): Promise<{ category?: ThemeCategory; renamed: boolean }> {
  const categories = (await getThemeCategories()).filter((c) => c.visible);
  const current = categories.find((c) => c.slug === slug);
  if (current) return { category: current, renamed: false };
  return { category: categories.find((c) => c.previousSlugs.includes(slug)), renamed: true };
}

// New categories render on first visit, then stay cached until the next admin save.
export async function generateStaticParams() {
  return (await getThemeCategories()).filter((c) => c.visible).map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const { category } = await resolveCategory(slug);
  if (!category) notFound();

  const lang = locale === "de" ? "de" : "en";
  const t = await getTranslations({ locale, namespace: "OurShopifyThemes.category" });
  const title = category.seoTitle[lang] || category.name[lang];
  const description = category.description[lang] || t("metaDescription", { name: category.name[lang] });
  const path = `/our-shopify-themes/category/${category.slug}`;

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
      images: [ogImage(locale)],
    },
    alternates: {
      canonical: `/${locale}${path}`,
      languages: { en: `/en${path}`, de: `/de${path}`, "x-default": `/en${path}` },
    },
  };
}

export default async function ThemeCategoryPage({ params }: { params: Params }) {
  const { locale, category: slug } = await params;
  const { category, renamed } = await resolveCategory(slug);
  if (!category) notFound();
  // Old links keep their search ranking by moving permanently to the new slug.
  if (renamed) permanentRedirect(`/${locale}/our-shopify-themes/category/${category.slug}`);

  const lang = locale === "de" ? "de" : "en";
  const t = await getTranslations({ locale, namespace: "OurShopifyThemes.category" });
  const name = category.name[lang];
  const themes = (await getPublishedThemes())
    // Already in Featured order.
    .filter((theme) => theme.category === category.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: locale === "de" ? "Startseite" : "Home", item: `https://www.navegaid.com/${locale}` },
          { "@type": "ListItem", position: 2, name: t("allThemes"), item: `https://www.navegaid.com/${locale}/our-shopify-themes` },
          { "@type": "ListItem", position: 3, name, item: `https://www.navegaid.com/${locale}/our-shopify-themes/category/${category.slug}` },
        ],
      },
    ],
  };

  return (
    <main className="overflow-x-clip bg-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="mx-auto max-w-[1440px] px-3 sm:px-5 pb-10 pt-28 lg:px-16 lg:pb-14 lg:pt-36">
        <nav aria-label={t("breadcrumb")} className="flex gap-2 font-geist text-xs uppercase text-[#636262]">
          <Link href="/our-shopify-themes" className="underline underline-offset-4 hover:text-[#111]">
            {t("allThemes")}
          </Link>
          <span aria-hidden>›</span>
          <span>{name}</span>
        </nav>
        <h1 className="mt-6 font-outfit text-[34px] font-bold leading-[1.2] tracking-[-0.68px] text-[#111] lg:text-[48px] lg:leading-[1.26]">
          {name}
        </h1>
        {category.description[lang] && (
          <p className="section-desc mt-3 max-w-[640px] font-geist text-[#636262]">
            {category.description[lang]}
          </p>
        )}
        <p className="mt-4 font-geist text-sm text-[#636262]">{t("count", { count: themes.length })}</p>
      </section>

      <section className="mx-auto max-w-[1440px] px-3 sm:px-5 pb-20 lg:px-16 lg:pb-28">
        {themes.length > 0 ? (
          <div className="grid gap-6 lg:grid-cols-2 lg:gap-x-3 lg:gap-y-10">
            {themes.map((theme, index) => (
              <ThemeCard key={theme.id} theme={theme} index={index} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-xs bg-[#f7f7f7] px-6 py-20 text-center">
            <span className="rounded-xs bg-white px-3 py-1 font-geist text-xs font-semibold uppercase tracking-wide text-[#153232]">
              {t("comingSoonTitle")}
            </span>
            <p className="max-w-md font-geist text-sm text-[#636262]">{t("comingSoonBody", { name })}</p>
            <Link
              href="/our-shopify-themes"
              className="rounded-xs bg-[#153232] px-5 py-2.5 font-geist text-sm font-semibold text-white transition-colors hover:bg-[#1d4343]"
            >
              {t("browseAll")}
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
