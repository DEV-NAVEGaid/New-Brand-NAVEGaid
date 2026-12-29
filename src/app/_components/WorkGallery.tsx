"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import PillCta from "@/components/ui/PillCta";
import { cn } from "@/lib/utils/cn";
import type { ProjectCategory } from "@/lib/data/projectCases";

// --- Types ---
/** One project card, already resolved to the page language on the server. */
export interface WorkCase {
  slug: string;
  client: string;
  category: ProjectCategory;
  image: string;
  /** The headline line under the name ("What we built", first item). */
  lead?: string;
  /** Up to three further points, shown as bullets. */
  points: string[];
}

interface WorkGalleryProps {
  featured: WorkCase[];
  /** Every case per industry tab, in tab order. */
  byCategory: { category: ProjectCategory; cases: WorkCase[] }[];
  className?: string;
}

type Tab = ProjectCategory | "featured";

// --- Project card: portrait shot, name, the headline and its points ---
function WorkCard({ work, priority }: { work: WorkCase; priority: boolean }) {
  const t = useTranslations("WorkGallery");
  const tA = useTranslations("A11y");

  return (
    <article className="flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col sm:w-[300px] lg:w-[calc((100%-3*1.5rem)/4)] lg:max-w-none">
      <Link
        href={{ pathname: "/projects", query: { project: work.slug } }}
        aria-label={t("seeHowOf", { client: work.client })}
        className="group block overflow-hidden rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accentBlue"
      >
        <div className="relative aspect-[4/5] overflow-hidden rounded-[4px] bg-neutral-100">
          <Image
            src={work.image}
            alt={tA("shopifyStoreOf", { name: work.client })}
            fill
            sizes="(min-width: 1024px) 25vw, 300px"
            priority={priority}
            className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        </div>
      </Link>

      <h3 className="mt-5 font-outfit text-2xl font-medium tracking-tight text-titleInk md:text-[28px]">
        {work.client}
      </h3>
      {work.points.length > 0 && (
        <ul className="mt-3 space-y-1 font-geist text-sm leading-snug text-textGray">
          {work.points.map((point) => (
            <li key={point} className="line-clamp-2">
              {point}
            </li>
          ))}
        </ul>
      )}

      <Link
        href={{ pathname: "/projects", query: { project: work.slug } }}
        tabIndex={-1}
        aria-hidden="true"
        className="group/link mt-auto inline-flex items-center gap-2 pt-5 font-geist text-sm font-medium text-titleInk"
      >
        {t("seeHow")}
        <ArrowRight
          aria-hidden="true"
          className="size-4 transition-transform duration-300 group-hover/link:translate-x-1"
        />
      </Link>
    </article>
  );
}

// --- Main Component ---
export default function WorkGallery({ featured, byCategory, className }: WorkGalleryProps) {
  const t = useTranslations("WorkGallery");
  const tCat = useTranslations("ProjectsPage.categories");
  const [tab, setTab] = useState<Tab>("featured");
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const cases = tab === "featured" ? featured : (byCategory.find((c) => c.category === tab)?.cases ?? []);

  // The thumb follows the scroll straight from the DOM (no state per frame); only
  // reaching an edge re-renders, to disable the arrow on that side.
  const sync = () => {
    const el = trackRef.current;
    const thumb = thumbRef.current;
    if (!el || !thumb) return;
    const max = el.scrollWidth - el.clientWidth;
    const ratio = el.scrollWidth > 0 ? el.clientWidth / el.scrollWidth : 1;
    const progress = max > 0 ? el.scrollLeft / max : 0;
    thumb.style.width = `${Math.min(ratio, 1) * 100}%`;
    thumb.style.transform = `translateX(${progress * (1 / Math.min(ratio, 1) - 1) * 100}%)`;
    thumb.parentElement!.dataset.scrollable = String(max > 1);
    const start = el.scrollLeft <= 1;
    const end = el.scrollLeft >= max - 1;
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  };

  // A new tab starts at its first card.
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
    sync();
  }, [tab]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scrollByPage = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" });
  };

  if (featured.length === 0) return null;

  const tabs: Tab[] = ["featured", ...byCategory.map((c) => c.category)];

  return (
    <section className={cn("relative overflow-hidden bg-white py-12 md:py-16 lg:py-20", className)}>
      <div className="relative z-10 px-page-9">
        <div className="mb-8 max-w-2xl md:mb-10">
          <p className="section-eyebrow mb-3 font-geist-mono font-medium uppercase text-eyebrow">{t("eyebrow")}</p>
          <h2 className="section-title mb-3 text-titleInk">{t("title")}</h2>
          <p className="section-desc font-geist text-textGray">{t("subtitle")}</p>
        </div>

        {/* Industry tabs */}
        <div
          role="tablist"
          aria-label={t("tabsLabel")}
          className="-mx-6 mb-8 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((key) => {
            const active = key === tab;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="work-gallery-panel"
                onClick={() => setTab(key)}
                className={cn(
                  "shrink-0 rounded-xs px-4 py-2 max-lg:min-h-11 font-geist text-sm font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentBlue",
                  active ? "bg-bgDark text-white" : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200",
                )}
              >
                {key === "featured" ? t("featured") : tCat(key)}
              </button>
            );
          })}
        </div>

        {/* Cards */}
        <div
          ref={trackRef}
          id="work-gallery-panel"
          role="tabpanel"
          onScroll={sync}
          className="-mx-6 flex snap-x snap-mandatory scroll-px-6 gap-6 overflow-x-auto px-6 pb-2 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {cases.map((work, i) => (
            <WorkCard key={`${tab}-${work.slug}`} work={work} priority={tab === "featured" && i < 2} />
          ))}
        </div>

        {/* Scroll bar with arrows */}
        <div className="mt-8 flex items-center gap-3">
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            disabled={edges.start}
            aria-label={t("prev")}
            className="grid size-11 lg:size-8 shrink-0 place-items-center rounded-full text-titleInk transition-opacity hover:bg-neutral-100 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <div
            aria-hidden="true"
            data-scrollable="false"
            className="relative h-1 flex-1 overflow-hidden rounded-full bg-neutral-100 data-[scrollable=false]:opacity-0"
          >
            <div ref={thumbRef} className="absolute inset-y-0 left-0 rounded-full bg-neutral-400" />
          </div>
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            disabled={edges.end}
            aria-label={t("next")}
            className="grid size-11 lg:size-8 shrink-0 place-items-center rounded-full text-titleInk transition-opacity hover:bg-neutral-100 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>

        <PillCta href="/projects" size="sm" className="mt-6">
          {t("viewMore")}
        </PillCta>
      </div>
    </section>
  );
}
