"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { cn } from "@/lib/utils/cn";
import { useTranslations } from "next-intl";
import type { LensGalleryItem } from "@/components/backgrounds/LensGallery";

// --- Types ---
export interface ProjectItem {
  id: string;
  image?: string;
  title?: string;
  category?: string;
  url?: string;
}

interface PortfolioShowcaseProps {
  projects: ProjectItem[];
  className?: string;
}

// WebGL gallery, client-only and split out of the page bundle. The fixed-height box below
// is the first paint, so nothing shifts when it arrives.
const LensGallery = dynamic(() => import("@/components/backgrounds/LensGallery"), { ssr: false });

// Geometry, all in CSS so every box has its final size before the canvas loads.
// LensGallery sizes cards at clamp(220px, 19.6vw, 420px) wide and 0.66 tall: five fill the width.
const CARD_H = "0.66 * clamp(220px, 19.6vw, 420px)";
// The card row plus the lens rim, which drags the cards out to about half a card + 21% of the
// width above and below the row (measured against the shader maths from 375px to 2560px wide).
const GALLERY_HEIGHT = `calc(${CARD_H} + 43vw + 56px)`;
// The row sits in the middle of the gallery; its top edge, from the bottom of the gallery:
const ROW_TOP_FROM_BOTTOM = `(${CARD_H} + 21.5vw + 28px)`;
// Placement taken from the reference (2000px wide): the counter ends 5.25% of the width above
// the row, starting 77% from the left; the statement starts 6.75% of the width below the row,
// which pulls it up over the lower half of the gallery (and over the lower-left swoosh).
const COUNTER_BOTTOM = `calc(${ROW_TOP_FROM_BOTTOM} + 5.25vw)`;
const STATEMENT_PULL_UP = "calc(-14.75vw - 28px)";

/**
 * "Designed for SMBs": a drifting row of project screenshots under a tilted glass lens,
 * then the title and subtitle as one large two-tone statement.
 */
export default function PortfolioShowcase({ projects = [], className }: PortfolioShowcaseProps) {
  const t = useTranslations("Portfolio");

  const items = useMemo<LensGalleryItem[]>(
    () =>
      projects
        .filter((p): p is ProjectItem & { image: string } => Boolean(p.image))
        .map((p) => ({ image: p.image, title: p.title, url: p.url })),
    [projects],
  );

  if (items.length === 0) return null;

  const counter = (
    <>
      <Image
        src="/Pictures/team-photos/navegaid-ceo-founder-henry-profile.webp"
        alt={t("counter.avatarAlt")}
        width={40}
        height={40}
        className="h-10 w-10 rounded-full object-cover"
      />
      <p className="font-geist text-white text-base sm:text-lg leading-snug">
        {t("counter.line1")}
        <br />
        {t("counter.line2")}
      </p>
    </>
  );

  return (
    <section id="work" className={cn("relative overflow-hidden bg-bgDark scroll-mt-24 py-16 md:py-24", className)}>
      {/* Phones: the counter sits above the gallery. */}
      <div className="lg:hidden flex flex-col gap-3 px-page-8 mb-4">{counter}</div>

      <div className="relative" style={{ height: GALLERY_HEIGHT }}>
        <LensGallery items={items} background="#0d1f1f" label={t("title")} className="h-full" />
        {/* Desktop: the counter floats top-right, just above the card row. */}
        <div
          className="hidden lg:flex flex-col gap-3 absolute z-10 pointer-events-none"
          style={{ left: "77vw", bottom: COUNTER_BOTTOM }}
        >
          {counter}
        </div>
      </div>

      {/* Title + subtitle read as one statement: the title in white, the rest dimmed. Pulled up
          to sit just under the card row; it doesn't take pointer events, so dragging still works. */}
      <div className="relative z-10 px-page-8 pointer-events-none" style={{ marginTop: STATEMENT_PULL_UP }}>
        <div
          className="section-title tracking-tight"
          style={{ maxWidth: "min(100%, 62vw + 280px)" }}
        >
          <h2 className="inline text-white">{t("title")}</h2>{" "}
          <p className="inline text-white/45">{t("subtitle")}</p>
        </div>

        {/* The cards are drawn on a canvas; these links keep every project reachable and indexable. */}
        <ul className="sr-only">
          {projects
            .filter((p) => p.url)
            .map((p) => (
              <li key={p.id}>
                <a href={p.url} target="_blank" rel="noopener noreferrer">
                  {p.title ?? p.url}
                  {p.category ? ` — ${p.category}` : ""}
                </a>
              </li>
            ))}
        </ul>
      </div>
    </section>
  );
}
