"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import ThemeCard from "./ThemeCard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ShopifyTheme, ThemeCategory } from "@/lib/schemas/shopifyTheme";

const PAGE_SIZE = 4;

const sortOptions = ["featured", "mostViewed", "newest", "priceLowHigh", "priceHighLow"] as const;
const periodOptions = ["allTime", "thisYear", "thisMonth"] as const;

type SortOption = (typeof sortOptions)[number];
type PeriodOption = (typeof periodOptions)[number];

function isInPeriod(theme: ShopifyTheme, period: PeriodOption, now: Date) {
  if (period === "allTime") return true;
  const published = new Date(theme.publishedAt);
  if (published.getFullYear() !== now.getFullYear()) return false;
  return period === "thisYear" || published.getMonth() === now.getMonth();
}

const sorters: Record<SortOption, (a: ShopifyTheme, b: ShopifyTheme) => number> = {
  // The order the admin dragged themes into; most viewed first among ties.
  featured: (a, b) => a.order - b.order || b.views - a.views,
  mostViewed: (a, b) => b.views - a.views,
  newest: (a, b) => b.publishedAt.localeCompare(a.publishedAt),
  priceLowHigh: (a, b) => a.price - b.price,
  priceHighLow: (a, b) => b.price - a.price,
};

// --- Filters, mirrored in the URL (?category=&sort=&period=&page=) ---
interface Filters {
  /** A category slug, or "all" */
  category: string;
  sort: SortOption;
  period: PeriodOption;
  page: number;
}

const DEFAULT_FILTERS: Filters = { category: "all", sort: "featured", period: "allTime", page: 1 };

const pick = <T extends string>(value: string | null, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

function readFilters(search: string, categories: ThemeCategory[]): Filters {
  const params = new URLSearchParams(search);
  const requested = params.get("category");
  // A renamed category still answers to its old slugs.
  const category =
    categories.find((c) => c.slug === requested) ?? categories.find((c) => requested && c.previousSlugs.includes(requested));
  return {
    category: category?.slug ?? "all",
    sort: pick(params.get("sort"), sortOptions, DEFAULT_FILTERS.sort),
    period: pick(params.get("period"), periodOptions, DEFAULT_FILTERS.period),
    page: Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1),
  };
}

// Only non-default values go in the URL, so the plain page keeps a clean address.
function writeFilters(filters: Filters) {
  const params = new URLSearchParams(window.location.search);
  (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).forEach((key) => {
    if (filters[key] === DEFAULT_FILTERS[key]) params.delete(key);
    else params.set(key, String(filters[key]));
  });
  const query = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`);
}

// --- Main ThemeDirectory Section ---
export default function ThemeDirectory({
  themes: allThemes,
  categories,
}: {
  themes: ShopifyTheme[];
  categories: ThemeCategory[];
}) {
  const t = useTranslations("OurShopifyThemes.directory");
  const lang = useLocale() === "de" ? "de" : "en";
  const sectionRef = useRef<HTMLElement>(null);
  // Hidden categories drop out of the filter (their themes still show under View All).
  const shownCategories = useMemo(() => categories.filter((c) => c.visible), [categories]);
  const themeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    allThemes.forEach((theme) => counts.set(theme.category, (counts.get(theme.category) ?? 0) + 1));
    return counts;
  }, [allThemes]);

  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const { category, sort, period } = filters;

  // Apply filters from the URL after hydration (a shared link, or Back from a theme page).
  // Server and first client render both use the defaults, so the markup always matches.
  useEffect(() => {
    const restored = readFilters(window.location.search, shownCategories);
    setFilters(restored);
    // An old slug in the link becomes the current one in the address bar.
    if (restored.category !== "all" && new URLSearchParams(window.location.search).get("category") !== restored.category) {
      writeFilters(restored);
    }
  }, [shownCategories]);

  // Called from event handlers only. The URL write stays outside the state updater:
  // React may run updaters during render, and replaceState updates Next's router.
  const updateFilters = (next: Partial<Filters>) => {
    // Any filter change starts over from the first page.
    const updated = { ...filters, page: 1, ...next };
    setFilters(updated);
    writeFilters(updated);
  };

  const themes = useMemo(() => {
    const now = new Date();
    return allThemes
      .filter((theme) => category === "all" || theme.category === category)
      .filter((theme) => isInPeriod(theme, period, now))
      .sort(sorters[sort]);
  }, [allThemes, category, sort, period]);

  const pageCount = Math.max(1, Math.ceil(themes.length / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const visibleThemes = themes.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isFiltered = category !== "all" || period !== "allTime";

  const goToPage = (next: number) => {
    updateFilters({ page: next });
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const resetFilters = () => updateFilters({ category: "all", period: "allTime" });

  const categoryChips: { id: string; label: string; comingSoon: boolean }[] = [
    { id: "all", label: t("viewAll"), comingSoon: false },
    ...shownCategories.map((c) => ({ id: c.slug, label: c.name[lang], comingSoon: !themeCounts.get(c.slug) })),
  ];

  return (
    <section
      ref={sectionRef}
      className="mx-auto flex max-w-[1440px] scroll-mt-24 flex-col gap-7 bg-white px-3 sm:px-5 pb-14 lg:gap-0 lg:px-16 lg:pb-[152px] lg:pt-[79px]"
    >
      {/* Section introduction */}
      <div className="flex flex-col gap-3 lg:max-w-[541px] lg:gap-2">
        <h2 className="section-title tracking-[-0.6px] text-titleInk lg:capitalize lg:tracking-[0.48px]">
          {t("title")}
        </h2>
        <p className="section-desc font-geist text-[#636262] lg:tracking-[0.16px]">
          {t("subtitle")}
        </p>
      </div>

      {/* Filters and sorting — side by side only from xl, where chips and dropdowns both fit on one line */}
      <div className="flex flex-col gap-4 lg:mt-[34px] lg:p-1 xl:flex-row xl:items-center xl:justify-between xl:gap-6">
        <div role="group" aria-label={t("categoriesLabel")} className="flex flex-wrap gap-2">
          {categoryChips.map((chip) => {
            const selected = chip.id === category;
            // No themes yet: shown as a teaser, not a filter that leads to an empty list.
            if (chip.comingSoon) {
              return (
                <span
                  key={chip.id}
                  aria-disabled
                  className="flex min-h-[44px] cursor-default items-center gap-1.5 rounded-xs border border-dashed border-[#d6d6d6] px-[13px] py-2.5 font-geist text-xs text-[#9a9a9a] lg:min-h-0 lg:px-4 lg:py-2 lg:text-sm lg:tracking-[0.14px]"
                >
                  {chip.label}
                  <span className="rounded-xs bg-[#f2f2f2] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#636262] lg:text-[10px]">
                    {t("comingSoon")}
                  </span>
                </span>
              );
            }
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={selected}
                onClick={() => updateFilters({ category: chip.id })}
                className={`flex min-h-[44px] items-center rounded-xs border px-[13px] py-2.5 font-geist text-xs transition-colors duration-200 lg:min-h-0 lg:px-4 lg:py-2 lg:text-sm lg:tracking-[0.14px] ${
                  selected
                    ? "border-[#1d4343] bg-[#153232] text-white lg:font-semibold"
                    : "border-transparent bg-[#f2f2f2] text-[#153232] hover:bg-[#e6e6e6]"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <Dropdown
            label={t("sortLabel")}
            value={sort}
            options={sortOptions.map((value) => ({ value, label: t(`sort.${value}`) }))}
            onChange={(value) => updateFilters({ sort: value })}
          />
          <Dropdown
            label={t("periodLabel")}
            value={period}
            options={periodOptions.map((value) => ({ value, label: t(`period.${value}`) }))}
            onChange={(value) => updateFilters({ period: value })}
          />
        </div>
      </div>

      {/* Result count */}
      <div className="flex items-center gap-3 font-geist text-sm text-[#636262] lg:mt-6">
        <p aria-live="polite">{t("resultCount", { count: themes.length })}</p>
        {isFiltered && themes.length > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-[#153232] underline underline-offset-4 hover:opacity-70"
          >
            {t("resetFilters")}
          </button>
        )}
      </div>

      {/* Theme cards */}
      {visibleThemes.length > 0 ? (
        <div className="grid gap-6 lg:mt-4 lg:grid-cols-2 lg:gap-x-3 lg:gap-y-10">
          {visibleThemes.map((theme, index) => (
            <ThemeCard key={theme.id} theme={theme} index={index} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-xs bg-[#f7f7f7] px-6 py-16 text-center lg:mt-4">
          <p className="font-geist text-sm text-[#636262]">{t("empty")}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-xs bg-[#153232] px-5 py-2.5 font-geist text-sm font-semibold text-white transition-colors hover:bg-[#1d4343]"
          >
            {t("resetFilters")}
          </button>
        </div>
      )}

      {/* Pagination — only when there is more than one page */}
      {pageCount > 1 && (
        <nav aria-label={t("paginationLabel")} className="flex justify-center gap-2.5 lg:mt-11 lg:gap-3">
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => {
            const current = n === page;
            return (
              <button
                key={n}
                type="button"
                aria-label={t("pageLabel", { page: n })}
                aria-current={current ? "page" : undefined}
                onClick={() => !current && goToPage(n)}
                className={`relative flex size-11 items-center justify-center rounded-xs font-geist text-xs lg:size-8 ${
                  current
                    ? "border-[0.6px] border-[#153232] bg-white text-[#153232] lg:border-0 lg:bg-transparent"
                    : "bg-[#153232] text-white hover:bg-[#1d4343]"
                }`}
              >
                {n}
                {current && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/our-shopify-themes/corner-bl.svg" alt="" aria-hidden width={8} height={8.6} className="absolute bottom-0 left-0 hidden lg:block" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/our-shopify-themes/corner-bl.svg" alt="" aria-hidden width={8} height={8.6} className="absolute right-0 top-0 hidden rotate-180 lg:block" />
                  </>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </section>
  );
}

// --- Dropdown (shadcn Select styled as the design's pill) ---
function Dropdown<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <Select value={value} onValueChange={(next) => onChange(next as T)}>
      <SelectTrigger
        aria-label={label}
        className="h-11 flex-1 gap-3 rounded-xs border-transparent bg-[#f2f2f2] px-3 font-geist text-xs text-[#153232] transition-colors hover:bg-[#e9e9e9] focus:border-transparent focus:ring-2 focus:ring-[#153232]/20 data-[state=open]:bg-[#e9e9e9] lg:h-10 lg:w-auto lg:flex-none lg:px-4 lg:text-sm lg:tracking-[0.14px] [&>svg]:opacity-70 [&>svg]:transition-transform [&>svg]:duration-200 data-[state=open]:[&>svg]:rotate-180"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        align="end"
        className="rounded-xs border-black/5 p-0 font-geist text-[#153232] shadow-[0_12px_32px_-12px_rgba(13,31,31,0.25)]"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="cursor-pointer rounded-xs py-2 text-xs focus:bg-[#f2f2f2] focus:text-[#153232] data-[state=checked]:font-semibold lg:text-sm"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
