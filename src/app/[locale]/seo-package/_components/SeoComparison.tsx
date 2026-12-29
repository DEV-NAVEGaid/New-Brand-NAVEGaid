"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, Info, X } from "lucide-react";
import { useGSAP } from "@gsap/react";
import { useInView } from "@/lib/hooks/useInView";
import { gsap, offscreen } from "@/lib/utils/animation";
import { useAccordion } from "@/lib/hooks/useAccordion";
import {
  SEO_COMPARISON,
  SEO_PLANS,
  SEO_TIERS,
  type ComparisonCell,
  type ComparisonGroup,
  type SeoTier,
} from "@/lib/data/seoPackages";
import { Price } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";

type ValueT = ReturnType<typeof useTranslations>;

/** A cell is a check, a cross, or a translated literal like "15 pages/mo". */
function Cell({ cell, t }: { cell: ComparisonCell; t: ValueT }) {
  if (cell === true) {
    return (
      <>
        <Check className="mx-auto h-5 w-5" strokeWidth={2.5} color="#10B981" aria-hidden />
        <span className="sr-only">{t("included")}</span>
      </>
    );
  }
  if (cell === false) {
    return (
      <>
        <X className="mx-auto h-5 w-5" strokeWidth={2} color="#9CA3AF" aria-hidden />
        <span className="sr-only">{t("notIncluded")}</span>
      </>
    );
  }
  return (
    <span className="font-geist text-[13px] font-semibold">{t(`values.${cell}`)}</span>
  );
}

/* -------------------------------------------------------------------------- */
/* Mobile: one collapsible group per category                                  */
/* -------------------------------------------------------------------------- */

function MobileGroup({
  group,
  tier,
  first,
  t,
}: {
  group: ComparisonGroup;
  tier: SeoTier;
  first: boolean;
  t: ValueT;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const accordion = useAccordion({ isOpen, onToggle: () => setIsOpen(!isOpen) });

  return (
    <div>
      <button
        type="button"
        {...accordion.buttonProps}
        className={`flex w-full items-center justify-between px-4 py-2 ${
          first ? "" : "bg-[#F9FAFB]"
        }`}
      >
        <span className="font-geist text-[10px] font-bold uppercase tracking-wider text-textLight">
          {t(`groups.${group.id}`)}
        </span>
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
          color="#9CA3AF"
          aria-hidden
        />
      </button>

      <div ref={accordion.contentRef} {...accordion.contentProps}>
        <ul className="list-none">
          {group.rows.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between gap-4 border-t border-[#F3F4F6] px-4 py-[11px]"
            >
              <span className="font-geist text-[13px] text-[#374151]">
                {t(`rows.${row.id}`)}
              </span>
              <span className="shrink-0 text-[#171717]">
                <Cell cell={row[tier]} t={t} />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function SeoComparison() {
  const t = useTranslations("SeoPackagePage.compare");
  const tPlans = useTranslations("SeoPackagePage.plans");
  const locale = useLocale();
  const [tier, setTier] = useState<SeoTier>("professional");
  const sectionRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // While the mobile tier card is pinned under the header, a solid white strip fills the space
  // above it: the header is fading glass, so rows scrolling past would show through there.
  const stickyRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = stickyRef.current;
      if (!el || !el.offsetParent) return setStuck(false);
      const top = parseFloat(getComputedStyle(el).top) || 0;
      setStuck(Math.abs(el.getBoundingClientRect().top - top) < 1);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const onTabKeyDown = (e: React.KeyboardEvent, i: number) => {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (i + delta + SEO_TIERS.length) % SEO_TIERS.length;
    setTier(SEO_TIERS[next]);
    tabRefs.current[next]?.focus();
  };

  const { ref: inViewRef, inView } = useInView({ threshold: 0.05, triggerOnce: true });

  useGSAP(
    () => {
      if (!inView || !sectionRef.current) return;
      const targets = gsap.utils.toArray<HTMLElement>("[data-compare-reveal]");

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(targets, { opacity: 1, y: 0 });
        return;
      }

      gsap.from(offscreen(targets), {
        opacity: 0,
        y: 30,
        duration: 0.6,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform",
      });
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  const activePlan = SEO_PLANS.find((p) => p.id === tier)!;
  const contractGroup = SEO_COMPARISON.find((g) => g.id === "contract")!;
  const minimum = contractGroup.rows.find((r) => r.id === "minimumContract")![tier];

  return (
    <section
      id="compare"
      data-no-cascade
      className="scroll-mt-24 bg-[#FAFAFA] py-20 md:py-28"
      ref={(el) => {
        sectionRef.current = el;
        inViewRef(el);
      }}
    >
      <div className="px-page-9">
        {/* Heading */}
        <div data-compare-reveal className="flex flex-col gap-3">
          <p className="section-eyebrow flex items-center gap-2 font-geist-mono font-medium uppercase tracking-[1.2px] text-eyebrow">
            {t("eyebrow")}
          </p>
          <div className="flex max-w-[900px] flex-col gap-4">
            <h2 className="section-title tracking-[-1.2px] text-titleInk md:tracking-[-2px]">
              {t("title")}
            </h2>
            <p className="section-desc max-w-[560px] font-geist text-black/60">
              {t("subtitle")}
            </p>
          </div>
        </div>

        {/* ---------------- Mobile: tier tabs + accordion ---------------- */}
        <div data-compare-reveal className="mt-10 md:hidden">
          {/* Floating Sticky Control Card */}
          <div
            ref={stickyRef}
            className={`sticky top-[74px] z-20 mx-auto w-full border border-black/10 bg-white p-3 ${
              stuck
                ? "before:pointer-events-none before:absolute before:bottom-full before:left-1/2 before:h-[75px] before:w-screen before:-translate-x-1/2 before:bg-white"
                : ""
            }`}
          >
            {/* Segmented Tabs */}
            <div
              role="tablist"
              aria-label={t("tierTabsLabel")}
              className="flex gap-1 bg-[#F3F4F6] p-1"
            >
              {SEO_TIERS.map((id, i) => {
                const selected = id === tier;
                return (
                  <button
                    key={id}
                    id={`compare-tab-${id}`}
                    ref={(el) => {
                      tabRefs.current[i] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls="compare-mobile-panel"
                    // Roving tabindex + arrow keys: the ARIA tabs pattern expects
                    // one tab stop for the group, arrows to move between tabs.
                    tabIndex={selected ? 0 : -1}
                    onKeyDown={(e) => onTabKeyDown(e, i)}
                    onClick={() => setTier(id)}
                    className={`flex-1 py-2 px-1 text-center font-geist text-[12px] sm:text-[13px] font-semibold transition-all duration-150 ${
                      selected
                        ? "bg-[#0D1F1F] font-bold text-white"
                        : "text-mfGray hover:text-[#171717]"
                    }`}
                  >
                    {t(`tiers.${id}`)}
                  </button>
                );
              })}
            </div>

            {/* Active Tier Terms & Price Info */}
            <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-[#F3F4F6] px-1 pt-2.5">
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <p className="font-geist text-[11.5px] font-semibold leading-tight text-[#171717]">
                  {t(`contractSummaries.${minimum}`)}
                </p>
                <p className="font-geist text-[10.5px] font-medium text-mfGray">
                  {t("perMonth", { hours: tPlans(`${activePlan.id}.hours`) })}
                </p>
              </div>

              <div className="flex shrink-0 items-baseline gap-1">
                <span className="font-geist text-xl font-bold tracking-tight text-[#171717]">
                  <Price>{formatEuro(activePlan.price, locale)}</Price>
                </span>
                <span className="font-geist text-xs font-semibold text-mfGray">
                  {t("perMonthShort")}
                </span>
              </div>
            </div>
          </div>

          <div
            id="compare-mobile-panel"
            role="tabpanel"
            aria-labelledby={`compare-tab-${tier}`}
            className="mt-4 overflow-hidden border border-black/10 bg-white py-2"
          >
            {SEO_COMPARISON.filter((g) => !g.desktopOnly).map((group, i) => (
              <MobileGroup
                key={group.id}
                group={group}
                tier={tier}
                first={i === 0}
                t={t}
              />
            ))}
          </div>
        </div>

        {/* ---------------- Desktop: full table ---------------- */}
        <div
          data-compare-reveal
          className="mt-16 hidden overflow-hidden border border-black/10 md:block"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse bg-white text-left">
              <caption className="sr-only">{t("title")}</caption>
              <colgroup>
                <col className="w-[380px]" />
                <col className="w-[220px]" />
                <col className="w-[220px]" />
                <col className="w-[220px]" />
              </colgroup>

              <thead>
                <tr className="bg-white">
                  <th
                    scope="col"
                    className="px-6 py-5 align-bottom font-geist text-[13px] font-bold uppercase tracking-[0.8px] text-mfGray"
                  >
                    {t("featuresHeader")}
                  </th>
                  {SEO_PLANS.map((plan) => (
                    <th
                      key={plan.id}
                      scope="col"
                      className={`px-4 py-5 text-center align-bottom ${
                        plan.featured ? "bg-[#0D1F1F]" : ""
                      }`}
                    >
                      <span className="flex flex-col items-center gap-1">
                        {plan.featured && (
                          <span className="mb-1 bg-accentBlue px-2 py-[3px] font-geist text-[9px] font-bold uppercase tracking-[0.5px] text-white">
                            {t("recommendedBadge")}
                          </span>
                        )}
                        <span
                          className={`font-geist text-lg font-medium tracking-[-0.4px] ${
                            plan.featured ? "text-white" : "text-[#171717]"
                          }`}
                        >
                          {t(`tiers.${plan.id}`)}
                        </span>
                        <span
                          className={`font-geist text-base font-semibold ${
                            plan.featured ? "text-[#E0E7FF]" : "text-[#374151]"
                          }`}
                        >
                          <Price>{formatEuro(plan.price, locale)}</Price>
                          {t("perMonthShort")}
                        </span>
                        <span
                          className={`font-geist text-xs font-normal ${
                            plan.featured ? "text-[#C7D2FE]" : "text-textLight"
                          }`}
                        >
                          {t("perMonth", { hours: tPlans(`${plan.id}.hours`) })}
                        </span>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>

              {SEO_COMPARISON.map((group) => (
                <tbody key={group.id}>
                  <tr className="bg-[#F4F4F5]">
                    <th
                      scope="colgroup"
                      colSpan={4}
                      className="border-y border-black/10 px-6 py-3 font-geist text-[11px] font-medium uppercase tracking-[1.2px] text-black/50"
                    >
                      {t(`groups.${group.id}`)}
                    </th>
                  </tr>
                  {group.rows.map((row) => (
                    <tr key={row.id} className="border-b border-black/10 last:border-b-0">
                      <th
                        scope="row"
                        className="px-6 py-4 font-geist text-sm font-normal text-[#374151]"
                      >
                        {t(`rows.${row.id}`)}
                      </th>
                      {SEO_TIERS.map((id) => (
                        <td
                          key={id}
                          className={`px-4 py-3.5 text-center ${
                            id === "professional"
                              ? "bg-black/[0.03] text-[#171719]"
                              : "text-[#374151]"
                          }`}
                        >
                          <Cell cell={row[id]} t={t} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}

              <tfoot>
                <tr className="bg-white">
                  <td colSpan={4} className="border-t border-black/10 px-6 py-4">
                    <span className="flex items-center justify-center gap-2 font-geist text-xs italic text-mfGray">
                      <Info className="h-4 w-4 shrink-0" aria-hidden />
                      {t("footnote")}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
