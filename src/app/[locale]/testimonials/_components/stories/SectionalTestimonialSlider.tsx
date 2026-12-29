"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { gsap, easeOut, prefersReducedMotion } from "./motion";

export interface SliderReview {
  id: number | string;
  name: string;
  role: string;
  services: string;
  quote: string;
  photo: string;
}

interface Layer {
  key: number;
  idx: number;
}

/** Quote size steps down with length so long reviews still fit the card. */
function quoteSize(text: string) {
  const n = text.length;
  if (n <= 200) return 46;
  if (n <= 320) return 38;
  if (n <= 480) return 31;
  return 25;
}

const ACCENT = "#2563EB";
const TEXT = "#04070A";
const BG = "#FFFFFF";
const BORDER = "rgba(4,7,10,0.12)";

/*
 * Layout and motion follow the reference "sectional testimonial" component:
 * - three columns (1fr / 1fr / 2fr), 530px min height, hairline borders;
 * - stacks into one column once the card is 900px wide or narrower (container query);
 * - portrait crossfades: in from opacity 0 / scale 1.045 / y 16, out to opacity 0 / scale .98 / y -10;
 * - name + role wait for the old pair to leave (y -8) before rising in from y 12;
 * - the quote rises word by word out of a mask (y 110% -> 0, stagger 23ms), the old one fades up 8px;
 * - every transition uses cubic-bezier(.22, 1, .36, 1), base duration .55s.
 */
const css = `
.st-root{container-type:inline-size;container-name:sectional}
.st-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,2fr);min-height:530px}
.st-grid>*{min-width:0;box-sizing:border-box}
.st-portrait{position:relative;overflow:hidden;min-height:530px;border-right:1px solid ${BORDER}}
.st-details{padding:42px;display:flex;flex-direction:column;border-right:1px solid ${BORDER};gap:24px;overflow-wrap:anywhere}
.st-services-label{margin-top:auto;font-size:14px;opacity:.5}
.st-services{font-size:16px;line-height:1.6;min-height:76px}
.st-quote{padding:42px;overflow:hidden}
.st-q{font-size:var(--q)}
.st-arrow{transition:background .25s,color .25s,border-color .25s}
.st-arrow:hover{background:${ACCENT};color:#fff;border-color:${ACCENT}}
.st-arrow:focus-visible{outline:2px solid ${ACCENT};outline-offset:4px}
@container sectional (max-width:900px){
  .st-grid{grid-template-columns:minmax(0,1fr);min-height:0}
  .st-portrait{height:360px;min-height:0;border-right:0;border-bottom:1px solid ${BORDER}}
  .st-details{border-right:0;border-bottom:1px solid ${BORDER};gap:16px;padding:32px}
  .st-services-label{margin-top:8px}
  .st-services{min-height:0}
  .st-quote{padding:32px}
  .st-q{font-size:min(var(--q),30px)}
}
@container sectional (max-width:480px){
  .st-q{font-size:min(var(--q),22px)}
  .st-portrait{height:300px}
  .st-details,.st-quote{padding:24px}
}
`;

export function SectionalTestimonialSlider({ reviews }: { reviews: SliderReview[] }) {
  const t = useTranslations("TestimonialsPage.stories");
  const count = reviews.length;

  const [index, setIndex] = useState(0);
  const [layers, setLayers] = useState<Layer[]>([{ key: 0, idx: 0 }]);
  const [detailsIdx, setDetailsIdx] = useState(0);

  const keyRef = useRef(0);
  const indexRef = useRef(0);
  const handled = useRef<Set<number>>(new Set([0]));
  const exiting = useRef<Set<number>>(new Set());
  const portraitRefs = useRef(new Map<number, HTMLDivElement>());
  const quoteRefs = useRef(new Map<number, HTMLQuoteElement>());
  const detailsRef = useRef<HTMLDivElement>(null);
  const detailsFirst = useRef(true);
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (dir: number) => {
      if (count < 2) return;
      const next = (((indexRef.current + dir) % count) + count) % count;
      indexRef.current = next;
      setIndex(next);
      keyRef.current += 1;
      const key = keyRef.current;
      setLayers((l) => [...l, { key, idx: next }]);

      // Name + role: "wait" mode — old pair leaves, then the new one comes in.
      const el = detailsRef.current;
      const reduce = prefersReducedMotion();
      if (!el || reduce) {
        setDetailsIdx(next);
        return;
      }
      gsap.killTweensOf(el);
      gsap.to(el, {
        opacity: 0,
        y: -8,
        duration: 0.55 * 0.65,
        ease: easeOut(),
        onComplete: () => setDetailsIdx(indexRef.current),
      });
    },
    [count],
  );

  // Enter the newest layer, send every older one out.
  useLayoutEffect(() => {
    const reduce = prefersReducedMotion();
    const d = reduce ? 0 : 0.55;
    const ease = easeOut();
    const newest = layers[layers.length - 1];

    for (const layer of layers) {
      const portrait = portraitRefs.current.get(layer.key);
      const quote = quoteRefs.current.get(layer.key);

      if (layer === newest) {
        if (handled.current.has(layer.key)) continue;
        handled.current.add(layer.key);
        if (portrait) {
          gsap.fromTo(
            portrait,
            { opacity: 0, scale: 1.045, y: 16 },
            { opacity: 1, scale: 1, y: 0, duration: reduce ? 0 : d + 0.15, ease },
          );
        }
        if (quote) {
          gsap.fromTo(
            quote.querySelectorAll("[data-word]"),
            { yPercent: 110, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: d, ease, stagger: reduce ? 0 : 0.023 },
          );
        }
        continue;
      }

      if (exiting.current.has(layer.key)) continue;
      exiting.current.add(layer.key);
      const remove = () => {
        exiting.current.delete(layer.key);
        setLayers((l) => l.filter((x) => x.key !== layer.key));
      };
      const tl = gsap.timeline({ onComplete: remove });
      if (portrait) {
        tl.to(
          portrait,
          { opacity: 0, scale: 0.98, y: -10, duration: reduce ? 0 : d + 0.15, ease },
          0,
        );
      }
      if (quote) {
        tl.to(quote, { opacity: 0, y: -8, duration: reduce ? 0 : 0.2, ease }, 0);
      }
    }
  }, [layers]);

  // Bring the new name + role in once the old pair has left.
  useLayoutEffect(() => {
    if (detailsFirst.current) {
      detailsFirst.current = false;
      return;
    }
    const el = detailsRef.current;
    if (!el) return;
    gsap.fromTo(
      el,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: prefersReducedMotion() ? 0 : 0.55 * 0.65, ease: easeOut() },
    );
  }, [detailsIdx]);

  const current = reviews[index];
  const details = reviews[detailsIdx];
  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div
      className="st-root font-geist relative w-full min-w-0"
      role="region"
      aria-roledescription="carousel"
      aria-label={t("carouselLabel")}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
      style={{ background: BG, color: TEXT, border: `1px solid ${BORDER}` }}
    >
      <style>{css}</style>
      <div className="st-grid">
        {/* Portrait */}
        <div className="st-portrait">
          {layers.map((layer) => (
            <div
              key={layer.key}
              ref={(el) => {
                if (el) portraitRefs.current.set(layer.key, el);
                else portraitRefs.current.delete(layer.key);
              }}
              className="absolute inset-0 will-change-transform"
            >
              <Image
                src={reviews[layer.idx].photo}
                alt={reviews[layer.idx].name}
                fill
                sizes="(max-width: 900px) 100vw, 25vw"
                className="object-cover object-center"
              />
            </div>
          ))}
        </div>

        {/* Details */}
        <div className="st-details">
          <div style={{ fontSize: 14, color: ACCENT }} aria-live="polite">
            ({pad(index + 1)} / {pad(count)})
          </div>
          <div ref={detailsRef}>
            <div style={{ fontSize: 26, lineHeight: 1.2, letterSpacing: "-.06em", marginBottom: 16 }}>
              {details.name}
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.5 }}>{details.role}</div>
          </div>
          <div className="st-services-label">{t("servicesLabel")}</div>
          <div className="st-services">{current.services}</div>
          <div className="flex gap-2">
            {[-1, 1].map((dir) => (
              <button
                key={dir}
                type="button"
                className="st-arrow flex size-[42px] shrink-0 cursor-pointer items-center justify-center p-0"
                aria-label={dir < 0 ? t("prev") : t("next")}
                onClick={() => go(dir)}
                style={{ background: "transparent", color: TEXT, border: `1px solid ${BORDER}` }}
              >
                <svg
                  aria-hidden
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="square"
                >
                  <path d={dir < 0 ? "M19 12H5M11 6L5 12L11 18" : "M5 12H19M13 6L19 12L13 18"} />
                </svg>
              </button>
            ))}
          </div>
        </div>

        {/* Quote */}
        <div className="st-quote">
          <div style={{ fontSize: 70, lineHeight: 0.75, color: ACCENT, marginBottom: 26 }} aria-hidden>
            &ldquo;
          </div>
          <div className="relative grid">
            {/* The quotes not on show stay in the same cell, invisible, to reserve the tallest
                height, so the card never jumps. Each quote is in the page once. */}
            {reviews.map((r, i) => layers.some((layer) => layer.idx === i) ? null : (
              <blockquote
                key={`sizer-${i}`}
                aria-hidden
                className="st-q invisible pointer-events-none m-0"
                style={quoteStyle(r.quote)}
              >
                {r.quote.split(/\s+/).map((w, j) => (
                  <span key={j} className="inline-block pb-[.09em] -mb-[.09em]">
                    {w}&nbsp;
                  </span>
                ))}
              </blockquote>
            ))}
            {layers.map((layer) => {
              const q = reviews[layer.idx].quote;
              return (
                <blockquote
                  key={layer.key}
                  ref={(el) => {
                    if (el) quoteRefs.current.set(layer.key, el);
                    else quoteRefs.current.delete(layer.key);
                  }}
                  className="st-q m-0"
                  style={quoteStyle(q)}
                  aria-hidden={layer.idx !== index}
                >
                  {q.split(/\s+/).map((w, j) => (
                    <span
                      key={j}
                      className="inline-block overflow-hidden align-top pb-[.09em] -mb-[.09em]"
                    >
                      <span data-word className="inline-block">
                        {w}&nbsp;
                      </span>
                    </span>
                  ))}
                </blockquote>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function quoteStyle(text: string): CSSProperties {
  return {
    gridArea: "1 / 1",
    fontWeight: 400,
    lineHeight: 1.2,
    letterSpacing: "-.06em",
    ["--q" as string]: `${quoteSize(text)}px`,
  } as CSSProperties;
}
