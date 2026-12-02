"use client";

import { useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import PillCta from "@/components/ui/PillCta";
import { cn } from "@/lib/utils/cn";
import { SectionDotField } from "@/components/ui/SectionDecor";

// --- Types ---
export interface WorkItem {
  id: string;
  image?: string;
  /** Optional screen recording; the image is the poster and the fallback. */
  video?: string;
  title?: string;
  category?: string;
  url?: string;
}

interface WorkGalleryProps {
  works?: WorkItem[];
  className?: string;
}

const domainOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

// --- Project card: tag on top, name at the bottom; the facts slide up on hover ---
function WorkCard({ work, onHover }: { work: WorkItem; onHover: (work: WorkItem | null) => void }) {
  const t = useTranslations("WorkGallery");

  const card = (
    <div className="relative aspect-square overflow-hidden rounded-xs bg-mfDark">
      {work.image && (
        <Image
          src={work.image}
          alt={work.title ? `${work.title} website` : ""}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      )}
      {/* Keeps the white text readable over any screenshot */}
      <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/80 via-black/10 to-black/20" />

      {work.category && (
        <span className="absolute left-4 top-4 md:left-5 md:top-5 rounded-xs bg-white/15 px-2.5 py-1 font-outfit text-[11px] font-light uppercase tracking-wider text-white backdrop-blur-md">
          {work.category}
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 p-4 md:p-6">
        <h3 className="font-outfit text-xl md:text-2xl font-light text-white">{work.title}</h3>

        {/* Always shown on touch screens; revealed on hover where there is one */}
        <div className="grid grid-rows-[1fr] md:grid-rows-[0fr] md:group-hover:grid-rows-[1fr] md:group-focus-visible:grid-rows-[1fr] transition-[grid-template-rows] duration-500 ease-out">
          <div className="overflow-hidden">
            <div className="grid grid-cols-2 gap-2 md:gap-3 pt-3 md:pt-4">
              <div className="rounded-xs border border-white/15 bg-white/10 p-3 md:p-4 backdrop-blur-md">
                <p className="font-geist text-[10px] md:text-[11px] uppercase tracking-wider text-white/60">
                  {t("industry")}
                </p>
                <p className="mt-1 font-geist text-sm md:text-lg text-white leading-snug">
                  {work.category}
                </p>
              </div>
              {work.url && (
                <div className="rounded-xs border border-white/15 bg-white/10 p-3 md:p-4 backdrop-blur-md">
                  <p className="font-geist text-[10px] md:text-[11px] uppercase tracking-wider text-white/60">
                    {t("liveSite")}
                  </p>
                  <p className="mt-1 flex items-center gap-1 font-geist text-sm md:text-lg text-white leading-snug">
                    <span className="truncate">{domainOf(work.url)}</span>
                    <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return work.url ? (
    <a
      href={work.url}
      target="_blank"
      rel="noopener noreferrer"
      onPointerEnter={() => onHover(work)}
      onPointerLeave={() => onHover(null)}
      className="group block rounded-xs [@media(hover:hover)_and_(pointer:fine)]:cursor-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accentBlue"
    >
      {card}
    </a>
  ) : (
    <div className="group" onPointerEnter={() => onHover(work)} onPointerLeave={() => onHover(null)}>
      {card}
    </div>
  );
}

// --- Main Component ---
export default function WorkGallery({ works = [], className }: WorkGalleryProps) {
  const t = useTranslations("WorkGallery");
  const cursorRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<WorkItem | null>(null);

  // The hovered project's preview follows the mouse in place of the pointer.
  // Positioned straight from the event (no state), so moving the mouse never re-renders.
  const moveCursor = (e: PointerEvent) => {
    const el = cursorRef.current;
    if (!el || e.pointerType !== "mouse") return;
    el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
    el.dataset.visible = "true";
  };
  const hideCursor = () => {
    if (cursorRef.current) cursorRef.current.dataset.visible = "false";
  };

  if (works.length === 0) return null;

  return (
    <section className={cn("relative overflow-hidden bg-white py-12 md:py-16 lg:py-20", className)}>
      <SectionDotField />

      <div className="relative z-10 px-page-9">
        {/* Header: title left, link to the full portfolio right */}
        <div className="mb-8 md:mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="section-eyebrow mb-3 font-geist-mono font-medium uppercase text-eyebrow">{t("eyebrow")}</p>
            <h2 className="section-title mb-3 text-titleInk">
              {t("title")}
            </h2>
            <p className="section-desc font-geist text-textGray">
              {t("subtitle")}
            </p>
          </div>
          <PillCta href="/about" size="sm" className="shrink-0">
            {t("viewAll")}
          </PillCta>
        </div>

        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 [@media(hover:hover)_and_(pointer:fine)]:cursor-none"
          onPointerMove={moveCursor}
          onPointerLeave={hideCursor}
        >
          {works.map((work) => (
            <WorkCard key={work.id} work={work} onHover={setHovered} />
          ))}
        </div>
      </div>

      <div
        ref={cursorRef}
        aria-hidden="true"
        data-visible="false"
        className="group/cursor pointer-events-none fixed left-0 top-0 z-50 hidden [@media(hover:hover)_and_(pointer:fine)]:block"
      >
        <div className="relative aspect-[4/3] w-[300px] scale-90 overflow-hidden rounded-xs border border-white/15 bg-mfDark opacity-0 shadow-xs transition-[opacity,scale] duration-200 group-data-[visible=true]/cursor:scale-100 group-data-[visible=true]/cursor:opacity-100">
          {hovered?.video ? (
            <video
              key={hovered.id}
              src={hovered.video}
              poster={hovered.image}
              autoPlay
              muted
              loop
              playsInline
              className="h-full w-full object-cover object-top"
            />
          ) : hovered?.image ? (
            <Image
              key={hovered.id}
              src={hovered.image}
              alt=""
              fill
              sizes="300px"
              className="object-cover object-top"
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
