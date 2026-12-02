"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";

type Item = { label: string; title: string; text: string };

const IMAGES = [
  "/Pictures/navegaid-ecommerce-consultation-team.webp",
  "/Pictures/navegaid-shopify-partner-team-photo.webp",
  "/Pictures/navegaid-ecommerce-experts-team.webp",
  "/Pictures/navegaid-ecommerce-web-development-team.webp",
  "/Pictures/navegaid-web-development-team-photo.webp",
];

// How long each milestone stays selected before the carousel moves on.
const AUTOPLAY_MS = 7000;

/**
 * "Our Story": a large photo panel beside a list of milestones. The selected milestone carries a
 * progress rule that fills, then hands over to the next one; clicking picks one. Autoplay pauses on
 * hover, while the section is off screen, and entirely for reduced motion.
 */
export default function StoryTimeline() {
  const t = useTranslations("AboutPage.timeline");
  const items = t.raw("items") as Item[];
  const n = items.length;

  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const paused = hovered || !inView;
  const next = () => setActive((i) => (i + 1) % n);

  return (
    <section ref={sectionRef} aria-labelledby="our-story-title" className="bg-white px-page-9 py-20 text-[#242424] md:py-28">
      <style>{`@keyframes story-progress { from { transform: scaleX(0) } to { transform: scaleX(1) } }`}</style>

      <div className="mx-auto max-w-[1440px]">
        {/* Header */}
        <div className="mb-12 md:mb-16">
          <h2
            id="our-story-title"
            className="font-outfit text-[clamp(44px,6vw,84px)] font-normal leading-[1] tracking-[-0.04em] text-titleInk"
          >
            {t("title")}
          </h2>
        </div>

        <div className="grid border border-[#e6e6e6] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          {/* Visual panel: the selected milestone's photo */}
          <div className="relative min-h-[320px] overflow-hidden bg-[#f2f2f1] p-5 sm:min-h-[440px] md:p-10 lg:min-h-0">
            <div className="relative size-full min-h-[280px] overflow-hidden rounded-xs sm:min-h-[400px]">
              {items.map((item, i) => (
                <Image
                  key={item.label}
                  src={IMAGES[i % IMAGES.length]}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  className={cn(
                    "object-cover transition-[opacity,transform] duration-700 ease-out",
                    i === active ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
                  )}
                />
              ))}

              {/* Caption card */}
              <div className="absolute bottom-4 left-4 right-4 max-w-sm rounded-xs bg-white/90 p-4 shadow-[0_10px_40px_-12px_rgba(0,0,0,0.25)] backdrop-blur md:bottom-6 md:left-6">
                <p className="flex items-center justify-between font-geist-mono text-[11px] uppercase tracking-[0.08em] text-[#242424]/70">
                  <span>{items[active].label}</span>
                  <span>
                    {String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
                  </span>
                </p>
                <p aria-hidden="true" className="mt-2 font-outfit text-xl leading-[1.15] tracking-[-0.01em]">
                  {items[active].title}
                </p>
              </div>
            </div>
          </div>

          {/* Milestone list */}
          <ol
            className="flex flex-col border-t border-[#e6e6e6] lg:border-l lg:border-t-0"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
          >
            {items.map((item, i) => {
              const selected = i === active;
              return (
                <li key={item.label} className={cn("relative flex-1", i > 0 && "border-t border-[#e6e6e6]")}>
                  <button
                    type="button"
                    aria-current={selected}
                    onClick={() => setActive(i)}
                    className={cn(
                      "flex h-full w-full gap-4 p-6 text-left transition-[opacity,background-color] duration-300 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accentBlue lg:gap-5",
                      selected ? "bg-black/[0.03] opacity-100" : "opacity-60 hover:opacity-80",
                    )}
                  >
                    <span aria-hidden="true" className="flex h-[1.3em] shrink-0 items-center text-lg">
                      <span className="block size-2 bg-accentBlue" />
                    </span>
                    <span className="flex flex-col">
                      <span className="font-geist-mono text-[11px] uppercase tracking-[0.08em] text-[#242424]/60">
                        {item.label}
                      </span>
                      <span className="mt-1.5 font-outfit text-lg font-normal leading-[1.3] tracking-[-0.01em]">{item.title}</span>
                      <p className="mt-2 font-geist text-sm leading-relaxed text-[#242424]/80">{item.text}</p>
                    </span>
                  </button>

                  {/* Autoplay progress: when it fills, the next milestone takes over. */}
                  {selected && (
                    <span
                      key={active}
                      aria-hidden="true"
                      onAnimationEnd={next}
                      className="absolute left-0 top-0 h-0.5 w-full origin-left bg-accentBlue motion-reduce:hidden"
                      style={{
                        animation: `story-progress ${AUTOPLAY_MS}ms linear forwards`,
                        animationPlayState: paused ? "paused" : "running",
                      }}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
