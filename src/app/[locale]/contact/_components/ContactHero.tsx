"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { enter } from "@/lib/utils/enter";
import { testimonials } from "@/lib/data/testimonials";
import TrustedBrands from "./TrustedBrands";

const ROTATE_MS = 7000;

// Each tab pairs a client quote with one of the contact-page stats.
const SLIDES = [
  { testimonial: testimonials[0], stat: "projects" },
  { testimonial: testimonials[1], stat: "growth" },
  { testimonial: testimonials[2], stat: "satisfaction" },
] as const;

/** Left, dark half of the contact split: headline, rotating proof, platforms strip. */
export default function ContactHero() {
  const t = useTranslations("ContactPage.hero");
  const tStats = useTranslations("ContactPage.stats");
  const tQuotes = useTranslations("TestimonialsPage.quotes");
  const locale = useLocale();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setTimeout(() => setActive((i) => (i + 1) % SLIDES.length), ROTATE_MS);
    return () => clearTimeout(id);
  }, [active, paused]);

  const slide = SLIDES[active];

  return (
    <div className="relative isolate flex flex-col overflow-hidden bg-bgDark text-white">
      {/* Backdrop: soft glow + dot grid that fades toward the bottom */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-[#1f4a46]/50 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-[380px] w-[380px] rounded-full bg-[#1f4a46]/40 blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage: "radial-gradient(rgba(255,255,255,0.55) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage: "linear-gradient(to bottom, black 0%, transparent 75%)",
            WebkitMaskImage: "linear-gradient(to bottom, black 0%, transparent 75%)",
          }}
        />
      </div>

      <div className="flex flex-1 flex-col px-6 pt-28 pb-10 sm:px-10 lg:px-12 lg:pt-36 xl:px-16">
        <p
          className="enter-up mb-6 inline-flex items-center gap-2 font-geist text-xs uppercase tracking-[0.18em] text-white/50"
          style={enter(100)}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {t("subtitle")}
        </p>

        <h1
          className={`enter-up font-outfit font-light leading-[1.05] tracking-tight ${
            locale === "de"
              ? "text-[36px] sm:text-[48px] xl:text-[56px]"
              : "text-[40px] sm:text-[56px] xl:text-[68px]"
          }`}
          style={enter(200)}
        >
          {t("title")}
        </h1>

        <p
          className="enter-up section-desc mt-6 max-w-[520px] font-geist text-white/65"
          style={enter(350)}
        >
          {t("description")}
        </p>

        {/* Rotating proof: quote + matching stat */}
        <div
          className="enter-up mt-12 lg:mt-auto lg:pt-16"
          style={enter(500)}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="grid gap-4 sm:grid-cols-[1fr_190px]">
            <figure key={`q-${active}`} className="contact-fade flex flex-col justify-between">
              <blockquote className="font-geist text-[15px] leading-relaxed text-white/85 line-clamp-5">
                &ldquo;{tQuotes(String(slide.testimonial.id))}&rdquo;
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                {slide.testimonial.avatarImage ? (
                  <Image
                    src={slide.testimonial.avatarImage}
                    alt=""
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-xs object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-xs bg-white/10 text-sm">
                    {slide.testimonial.authorInitials}
                  </span>
                )}
                <span>
                  <span className="block font-geist text-sm font-medium">
                    {slide.testimonial.authorName}
                  </span>
                  <span className="block font-geist text-xs text-white/50">
                    {slide.testimonial.authorRole}
                  </span>
                </span>
              </figcaption>
            </figure>

            <div
              key={`s-${active}`}
              className="contact-fade flex min-h-[150px] flex-col justify-between rounded-xs border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm"
            >
              <span className="font-outfit text-4xl font-light">
                {tStats(`${slide.stat}.value`)}
              </span>
              <span className="font-geist text-xs leading-snug text-white/50">
                {tStats(`${slide.stat}.label`)}
              </span>
            </div>
          </div>

          {/* Tabs with progress bars */}
          <div className="mt-8 grid grid-cols-3 gap-3" role="tablist">
            {SLIDES.map((s, i) => (
              <button
                key={s.testimonial.id}
                type="button"
                role="tab"
                aria-selected={i === active}
                onClick={() => setActive(i)}
                className="group cursor-pointer text-left"
              >
                <span className="relative block h-px w-full overflow-hidden bg-white/15">
                  <span
                    key={i === active ? `bar-${active}` : undefined}
                    className={`absolute inset-y-0 left-0 bg-white ${
                      i === active ? "contact-progress" : i < active ? "w-full" : "w-0"
                    }`}
                    style={
                      i === active
                        ? { animationDuration: `${ROTATE_MS}ms`, animationPlayState: paused ? "paused" : "running" }
                        : undefined
                    }
                  />
                </span>
                <span
                  className={`mt-3 block truncate font-geist text-xs transition-colors ${
                    i === active ? "text-white" : "text-white/40 group-hover:text-white/70"
                  }`}
                >
                  {s.testimonial.authorRole}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <TrustedBrands />
    </div>
  );
}
