"use client";

import { useRef, useState, useEffect } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import CurrencySwitcher from "@/components/currency/CurrencySwitcher";
import { useCurrency } from "@/components/currency/useCurrency";
import { formatEuro } from "@/lib/currency/convert";
import { Grid3x3, ShoppingBag, Zap, TrendingUp } from "lucide-react";
import { ArrowBox, CheckMark, SectionHead, btnPaper, splitStep, stepLabel } from "./ui";
import { PlatformLogo } from "./platformTheme";
import {
  CALCULATOR_CONFIG,
  ADDITIONAL_PAGE_OPTIONS,
  ADDON_OPTIONS,
} from "@/lib/data/pricing-wizard";

interface PricingCalculatorWizardProps {
  platformId: "shopify" | "wordpress";
  additionalPages: string[];
  productImportCount: number;
  pluginSetupCount: number;
  selectedAddons: string[];
  estimatedPrice: number;
  summaryRef?: React.RefObject<HTMLDivElement | null>;
  onTogglePage: (pageId: string) => void;
  onProductImportChange: (count: number) => void;
  onPluginSetupChange: (count: number) => void;
  onToggleAddon: (addonId: string) => void;
  onContinue: () => void;
}

export function PricingCalculatorWizard({
  platformId,
  additionalPages,
  productImportCount,
  pluginSetupCount,
  selectedAddons,
  estimatedPrice,
  summaryRef,
  onTogglePage,
  onProductImportChange,
  onPluginSetupChange,
  onToggleAddon,
  onContinue,
}: PricingCalculatorWizardProps) {
  const locale = useLocale();
  const t = useTranslations("PricingWizard");
  const containerRef = useRef<HTMLDivElement>(null);
  const totalRef = useRef<HTMLSpanElement>(null);

  const { convert } = useCurrency();
  // Every figure is a euro price, shown in the currency the visitor picked.
  const money = (amount: number) => convert(formatEuro(amount, locale));

  const config = CALCULATOR_CONFIG[platformId];
  // Labels in the same order as config.productImportTiers.
  const importTierLabels = t.raw("calculator.products.tiers") as string[];

  // Local state for sliders — updates instantly while debouncing parent callbacks
  const [localProductCount, setLocalProductCount] = useState(productImportCount);
  const [localPluginCount, setLocalPluginCount] = useState(pluginSetupCount);

  useEffect(() => {
    const timer = setTimeout(() => onProductImportChange(localProductCount), 150);
    return () => clearTimeout(timer);
  }, [localProductCount, onProductImportChange]);

  useEffect(() => {
    const timer = setTimeout(() => onPluginSetupChange(localPluginCount), 150);
    return () => clearTimeout(timer);
  }, [localPluginCount, onPluginSetupChange]);

  useGSAP(
    () => {
      if (!containerRef.current) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(containerRef.current, { opacity: 1, y: 0 });
        return;
      }
      gsap.fromTo(
        containerRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" },
      );
    },
    { scope: containerRef, dependencies: [platformId] },
  );

  // Animate total cost changes
  useGSAP(
    () => {
      if (!totalRef.current) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap.killTweensOf(totalRef.current);
      gsap.fromTo(
        totalRef.current,
        { scale: 1.08 },
        { scale: 1, duration: 0.3, ease: "power2.out" },
      );
    },
    { dependencies: [estimatedPrice] },
  );

  // Get current product import tier label
  const getProductImportLabel = () => {
    if (localProductCount === 0) return null;
    const index = config.productImportTiers.findIndex(
      (tier) => localProductCount <= tier.maxProducts,
    );
    return index >= 0
      ? `${importTierLabels[index]}: ${money(config.productImportTiers[index].price)}`
      : null;
  };

  const title = t("calculator.title");
  const productTierPrice =
    productImportCount > 0
      ? (config.productImportTiers.find((tier) => productImportCount <= tier.maxProducts)?.price ?? 0)
      : 0;

  const addonsTotal = selectedAddons.reduce(
    (sum, id) => sum + (ADDON_OPTIONS.find((a) => a.id === id)?.price ?? 0),
    0,
  );
  const importPrices = config.productImportTiers.map((tier) => tier.price);
  const addonPrices = ADDON_OPTIONS.map((a) => a.price);

  const STEPS = [
    {
      id: "pages",
      letter: "A",
      Icon: Grid3x3,
      title: t("calculator.pages.title"),
      value: t("calculator.map.values.pages", { count: additionalPages.length }),
      done: additionalPages.length > 0,
      subtotal: additionalPages.length * config.additionalPagePrice,
      rule: t("calculator.map.rules.per", { price: money(config.additionalPagePrice) }),
    },
    {
      id: "products",
      letter: "B",
      Icon: ShoppingBag,
      title: t("calculator.products.title"),
      value: t("calculator.map.values.products", { count: productImportCount }),
      done: productImportCount > 0,
      subtotal: productTierPrice,
      rule: t("calculator.map.rules.range", {
        min: money(Math.min(...importPrices)),
        max: money(Math.max(...importPrices)),
      }),
    },
    {
      id: "plugins",
      letter: "C",
      Icon: Zap,
      title: t("calculator.plugins.title"),
      value: t("calculator.map.values.plugins", { count: pluginSetupCount }),
      done: pluginSetupCount > 0,
      subtotal: pluginSetupCount * config.pluginPrice,
      rule: t("calculator.map.rules.per", { price: money(config.pluginPrice) }),
    },
    {
      id: "addons",
      letter: "D",
      Icon: TrendingUp,
      title: t("calculator.addons.title"),
      value: t("calculator.map.values.addons", { count: selectedAddons.length }),
      done: selectedAddons.length > 0,
      subtotal: addonsTotal,
      rule: t("calculator.map.rules.each", {
        min: money(Math.min(...addonPrices)),
        max: money(Math.max(...addonPrices)),
      }),
    },
  ] as const;

  // Highlight the step-map entry for the block currently in the middle of the viewport.
  const blockRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [activeStep, setActiveStep] = useState(0);
  useEffect(() => {
    const els = blockRefs.current.filter(Boolean) as HTMLDivElement[];
    if (els.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActiveStep(Number((e.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: "-40% 0px -55% 0px", threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [platformId]);

  const goToStep = (i: number) => {
    setActiveStep(i);
    blockRefs.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const doneCount = STEPS.filter((s) => s.done).length;

  const optionRow = (
    key: string,
    label: string,
    price: number,
    isSelected: boolean,
    onClick: () => void,
  ) => (
    <button
      key={key}
      type="button"
      role="checkbox"
      aria-checked={isSelected}
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center justify-between gap-4 rounded-xs border px-4 py-3.5 text-left font-geist text-sm transition-all duration-200",
        isSelected
          ? "border-[var(--pf-ink,#0D1F1F)] bg-[var(--pf-ink,#0D1F1F)] text-[#FAFAFA] shadow-[0_8px_20px_-10px_rgba(0,0,0,0.45)]"
          : "border-black/10 bg-[#FAFAFA] text-black/70 hover:border-black/25 hover:bg-white hover:text-[#171719]",
      )}
    >
      <span className="flex items-center gap-3">
        <CheckMark on={isSelected} />
        {label}
      </span>
      <span className={cn("tabular-nums", isSelected ? "text-white/60" : "text-black/40")}>+{money(price)}</span>
    </button>
  );

  const block = (i: number, description: string, body: React.ReactNode) => {
    const step = STEPS[i];
    const { Icon } = step;
    return (
      <div
        key={step.id}
        ref={(el) => {
          blockRefs.current[i] = el;
        }}
        data-step={i}
        className={cn(
          "scroll-mt-28 overflow-hidden rounded-xs border bg-white transition-[border-color,box-shadow] duration-300",
          activeStep === i
            ? "border-[color-mix(in_srgb,var(--pf-accent,#10b981)_45%,transparent)] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.35)]"
            : "border-black/[0.07] shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
        )}
      >
        <div className="grid gap-6 p-6 md:grid-cols-12 md:gap-8 md:p-8">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-xs transition-colors duration-300",
                  step.done
                    ? "bg-[var(--pf-ink,#0D1F1F)] text-white"
                    : "bg-[var(--pf-soft,#EAF6EF)] text-[var(--pf-ink,#0D1F1F)]",
                )}
              >
                <Icon className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <span className="font-geist text-[11px] uppercase tracking-[0.12em] text-black/45">
                {t("calculator.map.stepOf", { n: i + 1, total: STEPS.length })}
              </span>
            </div>
            <h3 className="mt-5 font-outfit text-[26px] font-light leading-tight tracking-[-0.02em] text-[#171719]">
              {step.title}
            </h3>
            <p className="mt-2 font-geist text-sm leading-relaxed text-black/55">{description}</p>
          </div>
          <div className="md:col-span-7">{body}</div>
        </div>
        {/* Step detail strip */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-black/[0.06] bg-[#FAFAF8] px-6 py-3.5 font-geist text-xs md:px-8">
          <span className="text-black/45">
            {t("calculator.map.rule")}: <span className="text-black/70">{step.rule}</span>
          </span>
          <span className="flex items-center gap-2 text-black/45">
            {t("calculator.map.subtotal")}
            <span
              className={cn(
                "rounded-xs px-2.5 py-1 tabular-nums",
                step.subtotal > 0 ? "bg-[var(--pf-ink,#0D1F1F)] text-white" : "bg-black/[0.05] text-black/50",
              )}
            >
              +{money(step.subtotal)}
            </span>
          </span>
        </div>
      </div>
    );
  };

  const slider = (
    value: number,
    max: number,
    step: number,
    countLabel: string,
    ariaLabel: string,
    onChange: (n: number) => void,
    maxLabel: string,
    note?: string | null,
  ) => (
    <div className="rounded-xs border border-black/10 bg-[#FAFAFA] p-5 sm:p-6">
      <div className="flex items-end justify-between">
        <span className="font-geist text-xs uppercase tracking-[0.12em] text-black/45">{countLabel}</span>
        <span className="font-outfit text-[44px] font-light leading-none tracking-[-0.03em] text-[#171719] tabular-nums">
          {value}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="mt-6 h-[3px] w-full cursor-pointer appearance-none rounded-full accent-[var(--pf-ink,#0D1F1F)]"
        style={{
          background: `linear-gradient(to right, var(--pf-accent,#10b981) ${(value / max) * 100}%, rgba(0,0,0,.12) ${(value / max) * 100}%)`,
        }}
      />
      <div className="mt-2 flex justify-between font-geist text-[11px] tabular-nums text-black/35">
        <span>0</span>
        <span>{maxLabel}</span>
      </div>
      {note && (
        <div className="mt-4 flex items-center gap-2 border-t border-black/10 pt-4 font-geist text-sm text-black/65">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--pf-accent,#10b981)]" />
          {note}
        </div>
      )}
    </div>
  );

  return (
    <div ref={containerRef} className="mx-auto max-w-[1440px]">
      <SectionHead
        label={stepLabel(locale, title) ?? t("summary.total")}
        title={splitStep(title).text}
        aside={
          <>
            <p className="section-desc">{t("calculator.subtitle")}</p>
            <CurrencySwitcher className="mt-5" />
          </>
        }
      />

      <div className="mt-10 grid gap-10 md:mt-14 lg:grid-cols-12 lg:gap-12">
        {/* Configuration */}
        <div className="lg:col-span-8">
          {/* Step map */}
          <nav
            aria-label={t("calculator.map.label")}
            className="rounded-xs border border-black/[0.07] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-4 px-1">
              <p className="font-geist text-[11px] uppercase tracking-[0.12em] text-black/45">
                {t("calculator.map.label")}
              </p>
              <p className="font-geist text-[11px] tabular-nums text-black/45">
                {t("calculator.map.progress", { done: doneCount, total: STEPS.length })}
              </p>
            </div>
            <ol className="relative grid grid-cols-2 gap-2 md:grid-cols-4">
              {/* Connector line behind the step dots (md+) */}
              <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-[28px] hidden h-px bg-black/10 md:block" />
              <span
                aria-hidden="true"
                className="absolute left-[12.5%] top-[28px] hidden h-px bg-[var(--pf-accent,#10b981)] transition-[width] duration-500 md:block"
                style={{ width: `${(activeStep / (STEPS.length - 1)) * 75}%` }}
              />
              {STEPS.map((s, i) => {
                const active = activeStep === i;
                return (
                  <li key={s.id} className="relative">
                    <button
                      type="button"
                      onClick={() => goToStep(i)}
                      aria-current={active ? "step" : undefined}
                      className={cn(
                        "flex w-full cursor-pointer flex-col items-start gap-3 rounded-xs p-3 text-left transition-colors duration-300 md:items-center md:text-center",
                        active ? "bg-[var(--pf-soft,#EAF6EF)]" : "hover:bg-black/[0.03]",
                      )}
                    >
                      <span
                        className={cn(
                          "relative z-10 grid size-8 place-items-center rounded-full border font-geist text-xs tabular-nums transition-colors duration-300",
                          s.done
                            ? "border-[var(--pf-ink,#0D1F1F)] bg-[var(--pf-ink,#0D1F1F)] text-white"
                            : active
                              ? "border-[var(--pf-accent,#10b981)] bg-white text-[var(--pf-ink,#0D1F1F)]"
                              : "border-black/15 bg-white text-black/50",
                        )}
                      >
                        {s.done ? (
                          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                            <path d="M2 6.5 5 9.5 10 3" stroke="currentColor" strokeWidth="1.8" />
                          </svg>
                        ) : (
                          s.letter
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-outfit text-[15px] leading-tight text-[#171719]">{s.title}</span>
                        <span className="mt-1 block font-geist text-xs text-black/45">
                          {s.done ? s.value : t("calculator.map.optional")}
                          {s.subtotal > 0 && <span className="text-black/70"> · {money(s.subtotal)}</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="mt-6 space-y-6">
            {block(
              0,
              t("calculator.pages.description", { price: money(config.additionalPagePrice) }),
              <div className="grid gap-2 sm:grid-cols-2">
                {ADDITIONAL_PAGE_OPTIONS.map((page) =>
                  optionRow(
                    page.id,
                    t(`calculator.pageOptions.${page.id}`),
                    config.additionalPagePrice,
                    additionalPages.includes(page.id),
                    () => onTogglePage(page.id),
                  ),
                )}
              </div>,
            )}

            {block(
              1,
              t("calculator.products.description"),
              slider(
                localProductCount,
                1500,
                10,
                t("calculator.products.count"),
                t("calculator.products.ariaLabel", { count: localProductCount }),
                setLocalProductCount,
                "1500+",
                getProductImportLabel(),
              ),
            )}

            {block(
              2,
              t("calculator.plugins.description", { price: money(config.pluginPrice) }),
              slider(
                localPluginCount,
                20,
                1,
                t("calculator.plugins.count"),
                t("calculator.plugins.ariaLabel", { count: localPluginCount }),
                setLocalPluginCount,
                "20+",
              ),
            )}

            {block(
              3,
              t("calculator.addons.description"),
              <div className="grid gap-2">
                {ADDON_OPTIONS.map((addon) =>
                  optionRow(
                    addon.id,
                    t(`calculator.addonOptions.${addon.id}`),
                    addon.price,
                    selectedAddons.includes(addon.id),
                    () => onToggleAddon(addon.id),
                  ),
                )}
              </div>,
            )}
          </div>
        </div>

        {/* Summary */}
        <div ref={summaryRef} className="scroll-mt-20 md:scroll-mt-0 lg:col-span-4">
          <div className="sticky top-24 overflow-hidden rounded-xs bg-[var(--pf-ink,#0D1F1F)] text-[#FAFAFA] shadow-[0_24px_60px_-30px_rgba(0,0,0,0.6)]">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 font-geist text-[11px] uppercase tracking-[0.12em] text-[#8C8E99] sm:px-8">
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--pf-accent,#10b981)]" />
                {t("summary.total")}
              </span>
              <span className="flex items-center gap-2">
                <PlatformLogo id={platformId} size="sm" className="size-6 rounded-xs" />
                {platformId === "shopify" ? "Shopify" : "WordPress"}
              </span>
            </div>

            <div className="px-6 py-6 sm:px-8">
              <dl className="font-geist text-sm">
                <div className="flex justify-between border-b border-white/10 pb-3">
                  <dt className="text-[#8C8E99]">{t("summary.basePackage")}</dt>
                  <dd className="tabular-nums">{money(config.basePrice)}</dd>
                </div>
                {STEPS.map((s, i) => (
                  <div key={s.id} className="flex items-center justify-between gap-4 border-b border-white/10 py-3">
                    <dt className="flex items-center gap-2.5 text-[#8C8E99]">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded-full font-geist text-[10px]",
                          s.done ? "bg-[var(--pf-accent,#10b981)] text-white" : "border border-white/15 text-white/40",
                        )}
                      >
                        {s.letter}
                      </span>
                      <button
                        type="button"
                        onClick={() => goToStep(i)}
                        className="cursor-pointer text-left transition-colors hover:text-[#FAFAFA]"
                      >
                        {s.done ? s.value : s.title}
                      </button>
                    </dt>
                    <dd className={cn("tabular-nums", s.subtotal > 0 ? "" : "text-white/30")}>
                      {s.subtotal > 0 ? `+${money(s.subtotal)}` : "—"}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="pt-8" aria-live="polite" aria-atomic="true">
                <span
                  ref={totalRef}
                  className="block origin-left font-outfit text-[64px] font-light leading-none tracking-[-0.04em] tabular-nums"
                >
                  {money(estimatedPrice)}
                </span>
              </div>

              <button type="button" onClick={onContinue} className={cn(btnPaper, "mt-8 w-full justify-between")}>
                {t("calculator.cta")}
                <ArrowBox />
              </button>

              <details className="group mt-6 border-t border-white/10 pt-4 text-[#8C8E99]">
                <summary className="flex cursor-pointer list-none items-center justify-between font-geist text-xs transition-colors hover:text-[#FAFAFA]">
                  {t("calculator.how.title")}
                  <span aria-hidden="true" className="text-base leading-none transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <div className="mt-3 space-y-2 font-geist text-xs leading-relaxed">
                  <p>{t("calculator.how.base")}</p>
                  <p>{t("calculator.how.extras")}</p>
                  <p>{t("calculator.how.binding")}</p>
                </div>
              </details>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
