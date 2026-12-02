"use client";

import DitherIllustration, { type DitherName } from "./DitherIllustration";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import PillCta from "@/components/ui/PillCta";
import { cn } from "@/lib/utils/cn";

interface ServiceItem {
  id: string;
  titleKey: string;
  descriptionKey: string;
  image: DitherName;
}

const servicesData: ServiceItem[] = [
  {
    id: "1",
    titleKey: "item1.title",
    descriptionKey: "item1.description",
    image: "ecommerce-projects-delivered-icon",
  },
  {
    id: "2",
    titleKey: "item2.title",
    descriptionKey: "item2.description",
    image: "ecommerce-conversion-rate-uplift-icon",
  },
  {
    id: "3",
    titleKey: "item3.title",
    descriptionKey: "item3.description",
    image: "client-satisfaction-guarantee-icon",
  },
  {
    id: "4",
    titleKey: "item4.title",
    descriptionKey: "item4.description",
    image: "pixel-perfect-web-design-icon",
  },
  {
    id: "5",
    titleKey: "item5.title",
    descriptionKey: "item5.description",
    image: "mobile-experience-optimization-icon",
  },
  {
    id: "6",
    titleKey: "item6.title",
    descriptionKey: "item6.description",
    image: "lightning-fast-load-time-icon",
  },
  {
    id: "7",
    titleKey: "item7.title",
    descriptionKey: "item7.description",
    image: "ongoing-ecommerce-growth-partnership-icon",
  },
];

/* Timings mirror the Institute of Health course rail. */
const COUNT = servicesData.length;
// A full copy on each side keeps the viewport filled even on very wide screens.
const BUFFER = COUNT;
// How many slides one drag may travel; must stay below BUFFER.
const MAX_DRAG_STEPS = 3;
const DELAY = 3500;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const TRACK_TRANSITION = `transform 1.1s ${EASE}`;
const TOTAL = COUNT + BUFFER * 2;

/** The track's on-screen x, which differs from the target while it animates. */
function readTranslateX(el: HTMLElement) {
  const value = getComputedStyle(el).transform;
  if (!value || value === "none") return 0;
  return new DOMMatrixReadOnly(value).m41;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

// Clones on both ends let the rail loop forever without a visible jump.
const slides = [
  ...servicesData.slice(-BUFFER).map((item) => ({ item, key: `head-${item.id}` })),
  ...servicesData.map((item) => ({ item, key: item.id })),
  ...servicesData.slice(0, BUFFER).map((item) => ({ item, key: `tail-${item.id}` })),
];

const pad = (n: number) => String(n).padStart(2, "0");

/** The number in the header card rolls up and out, then in from below. */
function RollingCount({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const [phase, setPhase] = useState<"idle" | "out" | "below">("idle");

  useEffect(() => {
    if (value === shown) return;
    setPhase("out");
    const swap = setTimeout(() => {
      setShown(value);
      setPhase("below");
      requestAnimationFrame(() => requestAnimationFrame(() => setPhase("idle")));
    }, 250);
    return () => clearTimeout(swap);
  }, [value, shown]);

  return (
    <span className="inline-flex h-[1.15em] overflow-hidden">
      <span
        className={cn(
          "inline-block tabular-nums leading-[1.15]",
          phase === "out" && "-translate-y-full opacity-0 transition-[transform,opacity] duration-250 ease-in",
          phase === "below" && "translate-y-full opacity-0",
          phase === "idle" && "translate-y-0 opacity-100 transition-[transform,opacity] duration-350 ease-out",
        )}
      >
        {pad(shown)}
      </span>
    </span>
  );
}

function ServiceCard({
  item,
  active,
  onSelect,
}: {
  item: ServiceItem;
  active: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("Services");

  return (
    <article
      aria-hidden={!active}
      onClick={active ? undefined : onSelect}
      className={cn(
        "relative w-[300px] shrink-0 transition-opacity duration-[550ms] ease-out sm:w-[340px] lg:w-[380px]",
        active ? "opacity-100" : "cursor-pointer opacity-45",
      )}
    >
      <div className="relative transition-transform duration-[450ms] hover:translate-y-1.5">
        <div className="rounded-xs bg-[#eeedea] p-4">
          <div className="relative aspect-[11/10] overflow-hidden rounded-xs bg-white">
            <DitherIllustration name={item.image} active={active} />
          </div>
          <h3 className="mt-3 truncate font-outfit text-lg font-medium leading-snug text-gray-900">
            {t(item.titleKey)}
          </h3>
        </div>

        <div
          className={cn(
            "mt-2 rounded-xs bg-[#eeedea] p-4 pb-5 transition-[opacity,transform] duration-[550ms]",
            active ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
          )}
          style={{ transitionTimingFunction: `ease, ${EASE}` }}
        >
          <p className="font-geist text-sm font-medium text-gray-900/65">{t("overview")}</p>
          <p className="mt-2 font-geist text-sm font-medium leading-[1.4] text-gray-900">
            {t(item.descriptionKey)}
          </p>
          <Link
            href="/booking?source=services&type=cta"
            tabIndex={active ? 0 : -1}
            className="mt-3 inline-block font-geist text-sm font-medium text-gray-900 underline-offset-4 transition-opacity duration-400 hover:opacity-75 focus-visible:underline focus-visible:outline-none"
          >
            {t("explore")}
          </Link>
        </div>
      </div>
    </article>
  );
}

function ServicesRail() {
  const t = useTranslations("Services");
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef(BUFFER);
  const translateRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inViewRef = useRef(false);
  const reducedRef = useRef(false);

  const [current, setCurrent] = useState(BUFFER);
  const [ready, setReady] = useState(false);
  const [grabbing, setGrabbing] = useState(false);
  const [instant, setInstant] = useState(false);

  const targetFor = useCallback((index: number) => {
    const track = trackRef.current;
    const viewport = viewportRef.current;
    const slide = track?.children[index] as HTMLElement | undefined;
    if (!track || !viewport || !slide) return null;
    return viewport.clientWidth / 2 - (slide.offsetLeft + slide.offsetWidth / 2);
  }, []);

  const translateTo = useCallback((index: number, opts: { instant?: boolean } = {}) => {
    const track = trackRef.current;
    const target = targetFor(index);
    if (!track || target === null) return;

    translateRef.current = target;
    const snap = opts.instant || reducedRef.current;
    if (snap) track.style.transition = "none";
    track.style.transform = `translate3d(${translateRef.current}px,0,0)`;
    if (snap) {
      void track.offsetHeight;
      requestAnimationFrame(() => {
        track.style.transition = reducedRef.current ? "none" : TRACK_TRANSITION;
      });
    }
  }, [targetFor]);

  /**
   * Jump from a clone back to its original copy without any visible movement,
   * even mid-animation: the on-screen offset from the target is carried over.
   * Runs before every move, so the index can never walk off the cloned buffer.
   */
  const rebase = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const offset = readTranslateX(track) - translateRef.current;

    let next = currentRef.current;
    if (next >= BUFFER + COUNT) next -= COUNT;
    else if (next < BUFFER) next += COUNT;
    if (next !== currentRef.current) {
      setInstant(true);
      currentRef.current = next;
      setCurrent(next);
      requestAnimationFrame(() => requestAnimationFrame(() => setInstant(false)));
    }

    const target = targetFor(next);
    if (target !== null) translateRef.current = target;
    track.style.transition = "none";
    track.style.transform = `translate3d(${translateRef.current + offset}px,0,0)`;
    void track.offsetHeight;
    track.style.transition = reducedRef.current ? "none" : TRACK_TRANSITION;
  }, [targetFor]);

  const scheduleNext = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (reducedRef.current || !inViewRef.current || document.hidden) return;
    timerRef.current = setTimeout(() => goToRef.current(currentRef.current + 1), DELAY);
  }, []);

  const goTo = useCallback(
    (index: number) => {
      // Moves are relative, so they survive the rebase shifting the index.
      const step = index - currentRef.current;
      rebase();
      const next = clamp(currentRef.current + step, 0, TOTAL - 1);
      currentRef.current = next;
      setCurrent(next);
      translateTo(next);
      scheduleNext();
    },
    [rebase, translateTo, scheduleNext],
  );
  const goToRef = useRef(goTo);
  useEffect(() => {
    goToRef.current = goTo;
  }, [goTo]);

  // Jump from a clone back to its original once the slide settles.
  const normalize = rebase;

  useEffect(() => {
    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!track || !viewport) return;

    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.style.willChange = "transform";
    translateTo(currentRef.current, { instant: true });
    requestAnimationFrame(() => setReady(true));

    // Autoplay only runs while the rail is on screen.
    const io = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
        if (entry.isIntersecting) scheduleNext();
        else if (timerRef.current) clearTimeout(timerRef.current);
      },
      { rootMargin: "120px", threshold: 0.01 },
    );
    io.observe(viewport);

    let dragging = false;
    let startX = 0;
    let delta = 0;
    let base = 0;
    let stride = 1;

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a")) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      // Pick the track up where it is on screen, even mid-slide.
      rebase();
      track.style.transition = "none";
      base = readTranslateX(track);
      const a = track.children[0] as HTMLElement | undefined;
      const b = track.children[1] as HTMLElement | undefined;
      stride = a && b ? b.offsetLeft - a.offsetLeft : 1;
      dragging = true;
      startX = e.clientX;
      delta = 0;
      setGrabbing(true);
      track.setPointerCapture?.(e.pointerId);
    };

    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      delta = e.clientX - startX;
      const limit = stride * MAX_DRAG_STEPS;
      const x = clamp(base + delta, translateRef.current - limit, translateRef.current + limit);
      track.style.transform = `translate3d(${x}px,0,0)`;
      e.preventDefault();
    };

    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      setGrabbing(false);
      track.style.transition = reducedRef.current ? "none" : TRACK_TRANSITION;
      track.releasePointerCapture?.(e.pointerId);

      // Settle on the nearest card; a short flick still moves one card.
      const moved = readTranslateX(track) - translateRef.current;
      let steps = Math.round(-moved / stride);
      const threshold = stride * 0.15;
      if (steps === 0) steps = delta < -threshold ? 1 : delta > threshold ? -1 : 0;
      steps = clamp(steps, -MAX_DRAG_STEPS, MAX_DRAG_STEPS);

      // A drag swallows the click that follows, so a swipe never selects a card.
      if (Math.abs(delta) > 5) {
        const block = (ev: MouseEvent) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        track.addEventListener("click", block, { capture: true, once: true });
        setTimeout(() => track.removeEventListener("click", block, { capture: true }), 0);
      }
      delta = 0;
      goToRef.current(currentRef.current + steps);
      if (reducedRef.current) normalize();
    };

    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.target === track && e.propertyName === "transform") normalize();
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (timerRef.current) clearTimeout(timerRef.current);
      } else {
        translateTo(currentRef.current, { instant: true });
        scheduleNext();
      }
    };

    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => translateTo(currentRef.current, { instant: true }));
    };

    track.addEventListener("pointerdown", onDown);
    track.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    track.addEventListener("pointercancel", onUp);
    track.addEventListener("transitionend", onTransitionEnd);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);

    return () => {
      io.disconnect();
      if (timerRef.current) clearTimeout(timerRef.current);
      cancelAnimationFrame(raf);
      track.removeEventListener("pointerdown", onDown);
      track.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      track.removeEventListener("pointercancel", onUp);
      track.removeEventListener("transitionend", onTransitionEnd);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
    };
  }, [translateTo, scheduleNext, normalize, rebase]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") goTo(currentRef.current + 1);
    else if (e.key === "ArrowLeft") goTo(currentRef.current - 1);
    else return;
    e.preventDefault();
    if (reducedRef.current) normalize();
  };

  const realIndex = (((current - BUFFER) % COUNT) + COUNT) % COUNT;

  return (
    <div
      ref={viewportRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={t("sectionTitle")}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="w-full overflow-hidden pb-12 pt-6 focus-visible:outline-none md:pb-[72px] md:pt-8"
    >
      {/* Header card sits over the centred card and counts through the rail. */}
      <div className="mx-auto mb-2 flex w-[300px] items-center justify-between rounded-xs bg-[#eeedea] p-4 font-geist text-sm font-medium text-gray-900 sm:w-[340px] lg:w-[380px]">
        <span>{t("railLabel")}</span>
        <span className="inline-flex items-center gap-1">
          <RollingCount value={realIndex + 1} />
          <span className="text-gray-900/45">/ {pad(COUNT)}</span>
        </span>
      </div>

      <div
        ref={trackRef}
        data-instant={instant || undefined}
        className={cn(
          "relative flex touch-pan-y select-none items-start gap-[clamp(1.25rem,3vw,2.5rem)] [&[data-instant]_*]:!transition-none",
          grabbing ? "cursor-grabbing" : "cursor-grab",
          ready ? "visible opacity-100 transition-opacity duration-250" : "invisible opacity-0",
        )}
        style={{ transition: TRACK_TRANSITION }}
      >
        {slides.map(({ item, key }, index) => (
          <ServiceCard
            key={key}
            item={item}
            active={index === current}
            onSelect={() => goTo(index)}
          />
        ))}
      </div>

      <p className="sr-only" aria-live="polite">
        {`${realIndex + 1} / ${COUNT}: ${t(servicesData[realIndex].titleKey)}`}
      </p>
    </div>
  );
}

/**
 * Institute of Health pattern: an auto-advancing looped rail where the centred
 * card lights up, its overview panel rises in below, and a header card counts.
 */
export default function Services() {
  const t = useTranslations("Services");

  return (
    <section className="bg-white pt-14 md:pt-20 lg:pt-24">
      <div className="px-page-9">
        <div className="max-w-full lg:w-2/3">
          <p className="section-eyebrow mb-3 font-geist-mono font-medium uppercase text-eyebrow">{t("eyebrow")}</p>
          <h2 className="section-title text-titleInk text-balance">
            {t("sectionTitle")}
          </h2>
          <p className="section-desc mt-4 max-w-xl font-geist text-textGray">
            {t("sectionSubtitle")}
          </p>
          <PillCta href="/booking?source=services-header&type=cta" size="sm" className="mt-8">
            {t("explore")}
          </PillCta>
        </div>
      </div>

      <ServicesRail />
    </section>
  );
}
