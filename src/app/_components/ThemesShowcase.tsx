"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { ShopifyTheme, ThemeCategory } from "@/lib/schemas/shopifyTheme";

const MAX_TABS = 5;

// --- Main ThemesShowcase Section ---
// One tab per category that has a published theme; each tab shows that category's top Featured theme.
export default function ThemesShowcase({
  themes,
  categories,
}: {
  themes: ShopifyTheme[];
  categories: ThemeCategory[];
}) {
  const t = useTranslations("ThemesShowcase");
  const lang = useLocale() === "de" ? "de" : "en";

  // Hidden categories stay off the homepage too.
  const entries = categories.filter((category) => category.visible).flatMap((category) => {
    const featured = themes
      .filter((theme) => theme.category === category.slug)
      // Themes arrive in Featured order, so the first one is the category's pick.
      [0];
    return featured ? [{ category, theme: featured }] : [];
  });

  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  if (entries.length === 0) return null;

  const active = entries.find((entry) => entry.category.slug === activeSlug) ?? entries[0];
  const { theme } = active;
  const description = theme.description[lang];
  // Tabs only make sense with a choice; a single theme is shown on its own.
  const hasTabs = entries.length > 1;
  // At most MAX_TABS chips; the rest are summed up in a chip that opens the catalog.
  const tabs = entries.slice(0, MAX_TABS);
  const moreCount = entries.length - tabs.length;

  return (
    <section className="relative overflow-hidden bg-bgDark pt-10 lg:h-[900px] lg:pt-0">
      {/* Decorative background — mobile */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-[210px] -top-[170px] h-[420px] w-[650px] bg-[radial-gradient(50%_50%_at_50%_50%,rgba(104,255,190,0.133)_0%,rgba(104,255,190,0)_100%)] lg:hidden"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[240px] bg-[url('/themes-showcase/pixel-texture.png')] bg-[length:289.68px_289.68px] bg-left-top opacity-25 lg:hidden"
      />

      {/* Decorative background — desktop */}
      <Image
        src="/themes-showcase/folded-waves.png"
        alt=""
        aria-hidden
        width={1440}
        height={616}
        sizes="1440px"
        className="pointer-events-none absolute -bottom-[22px] left-5 hidden h-[616px] w-[1440px] max-w-none object-cover lg:block"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/themes-showcase/pixels-top.svg"
        alt=""
        aria-hidden
        width={638}
        height={256}
        className="pointer-events-none absolute -left-10 -top-[62px] hidden lg:block"
      />

      <div className="relative flex flex-col gap-8 pb-12 lg:block lg:h-full lg:pb-0">
        {/* Intro */}
        <div className="flex flex-col items-start gap-5 px-5 lg:absolute lg:left-16 lg:top-1/2 lg:h-[728px] lg:w-[calc(50%-72px)] lg:max-w-[640px] lg:-translate-y-[calc(50%+13px)] lg:justify-between lg:gap-0 lg:px-0">
          <div className="flex flex-col items-start gap-3">
            <p className="section-eyebrow font-geist-mono font-bold text-white lg:tracking-[0.12px]">
              {t("eyebrow")}
            </p>
            <div className="flex flex-col gap-5 lg:gap-8">
              <div className="flex flex-col gap-3.5 text-white lg:gap-1">
                <h2 className="section-title tracking-[-0.68px] lg:tracking-[0.48px]">
                  {t("title")}
                </h2>
                <p className="section-desc font-geist lg:max-w-[530px] lg:tracking-[0.16px]">
                  {t("subtitle")}
                </p>
              </div>

              {hasTabs && (
              <div className="flex flex-wrap gap-2 lg:max-w-[462px]">
              <div role="tablist" aria-label={t("categoriesLabel")} className="contents">
                {tabs.map(({ category }) => {
                  const selected = category.slug === active.category.slug;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveSlug(category.slug)}
                      className={`flex min-h-[44px] items-center rounded-xs border px-[13px] py-2.5 font-geist text-xs transition-colors duration-200 lg:min-h-0 lg:px-4 lg:py-2 lg:text-sm lg:tracking-[0.14px] ${
                        selected
                          ? "border-white bg-white text-bgDark"
                          : "border-[#1d4343] bg-[#153232] text-white hover:border-[#2a5c5c]"
                      }`}
                    >
                      {category.name[lang]}
                    </button>
                  );
                })}
              </div>
              {moreCount > 0 && (
                <Link
                  href="/our-shopify-themes"
                  className="flex min-h-[44px] items-center rounded-xs border border-dashed border-[#2a5c5c] px-[13px] py-2.5 font-geist text-xs text-white/80 transition-colors duration-200 hover:border-white hover:text-white lg:min-h-0 lg:px-4 lg:py-2 lg:text-sm lg:tracking-[0.14px]"
                >
                  {t("moreStyles", { count: moreCount })}
                </Link>
              )}
              </div>
              )}
            </div>
          </div>

          <Link
            href="/our-shopify-themes"
            className="flex h-[46px] items-center gap-2 rounded-xs bg-white px-4 font-geist text-sm font-medium text-black transition-opacity hover:opacity-90 lg:h-auto lg:py-2 lg:text-base lg:tracking-[0.16px]"
          >
            {t("cta")}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/themes-showcase/arrow.svg"
              alt=""
              aria-hidden
              width={20}
              height={20}
              className="rotate-180"
            />
          </Link>
        </div>

        {/* Theme showcase */}
        <div role={hasTabs ? "tabpanel" : undefined} className="px-4 lg:absolute lg:inset-y-0 lg:right-0 lg:w-[49.6%] lg:px-0">
          {/* Responsive website preview */}
          <div className="relative h-[470px] overflow-hidden rounded-t-xs bg-[linear-gradient(141deg,#0d1f1f_7.99%,#ffffff_100%)] lg:h-full lg:rounded-t-none lg:rounded-bl-xs">
            <Image
              key={`${theme.id}-desktop`}
              src={theme.homeImage.src}
              alt={t("previewAlt", { theme: `${theme.name} ${theme.variant}`.trim() })}
              width={theme.homeImage.width}
              height={theme.homeImage.height}
              sizes="(min-width: 1024px) 46vw, 92vw"
              className="absolute left-[7%] right-0 top-6 h-auto w-[93%] lg:left-[8.7%] lg:top-[53px] lg:w-[91.3%]"
            />
            {theme.mobileImage && (
            <Image
              key={`${theme.id}-mobile`}
              src={theme.mobileImage.src}
              alt=""
              width={theme.mobileImage.width}
              height={theme.mobileImage.height}
              sizes="(min-width: 1024px) 12vw, 25vw"
              className="absolute left-[68%] top-[214px] h-auto w-[25%] shadow-[-8px_4px_4px_-2px_rgba(88,88,88,0.16)] lg:left-[67.6%] lg:top-[429px] lg:w-[22.7%] lg:shadow-[-12px_4px_4px_-8px_rgba(88,88,88,0.16)]"
            />
            )}

            {/* Theme information — overlays the preview on desktop */}
            <div className="hidden lg:block lg:absolute lg:inset-x-4 lg:bottom-4">
              <ThemeInfo
                description={description}
                tags={theme.tags}
                previewUrl={theme.previewUrl}
                detailsSlug={theme.slug}
                livePreviewLabel={t("livePreview")}
              />
            </div>
          </div>

          {/* Theme information — stacked below the preview on mobile */}
          <div className="lg:hidden">
            <ThemeInfo
              description={description}
              tags={theme.tags}
              previewUrl={theme.previewUrl}
              detailsSlug={theme.slug}
              livePreviewLabel={t("livePreview")}
            />
          </div>
        </div>

      </div>
    </section>
  );
}

// --- Theme Info Card ---
function ThemeInfo({
  description,
  tags,
  previewUrl,
  detailsSlug,
  livePreviewLabel,
}: {
  description: string;
  tags: string[];
  /** The theme's demo store; empty until it exists. */
  previewUrl: string;
  /** Where the button goes without a demo: the theme's own page with every screenshot. */
  detailsSlug: string;
  livePreviewLabel: string;
}) {
  const linkClass =
    "relative flex min-h-[28px] items-center gap-[5px] font-geist text-xs font-medium text-black hover:underline lg:min-h-0 lg:gap-1 lg:tracking-[0.12px]";
  const label = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/themes-showcase/live-dot.svg" alt="" aria-hidden width={5} height={5} />
      {livePreviewLabel}
    </>
  );

  return (
    <div className="relative flex flex-col items-start gap-[18px] overflow-hidden rounded-b-xs bg-white p-5 lg:gap-4 lg:rounded-xs lg:bg-transparent lg:bg-[linear-gradient(to_bottom,rgba(255,255,255,0.8)_12.44%,#ffffff_60.98%)] lg:p-6 lg:backdrop-blur-[16px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/themes-showcase/pixels-card.svg"
        alt=""
        aria-hidden
        width={638}
        height={256}
        className="pointer-events-none absolute -right-[480px] -top-[55px] hidden lg:block"
      />
      <p className="relative font-geist text-sm font-semibold leading-[1.55] text-bgDark lg:leading-[18px] lg:tracking-[0.14px]">
        {description}
      </p>
      <ul className="relative flex flex-wrap gap-[5px] lg:max-w-[387px] lg:gap-1">
        {tags.map((tag) => (
          <li
            key={tag}
            className="rounded-xs border border-[rgba(29,67,67,0.12)] bg-white px-2 py-1.5 font-geist text-[10px] text-[#153232] lg:tracking-[0.1px]"
          >
            {tag}
          </li>
        ))}
      </ul>
      {previewUrl ? (
        <a href={previewUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {label}
        </a>
      ) : (
        <Link href={`/our-shopify-themes/${detailsSlug}`} className={linkClass}>
          {label}
        </Link>
      )}
    </div>
  );
}
