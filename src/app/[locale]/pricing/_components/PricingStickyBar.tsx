"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCurrency } from "@/components/currency/useCurrency";
import { formatEuro } from "@/lib/currency/convert";
import type { PlatformId } from "@/lib/data/pricing-wizard";
import { ADDON_OPTIONS, CALCULATOR_CONFIG, WIX_TIERS } from "@/lib/data/pricing-wizard";

interface PricingStickyBarProps {
  isVisible: boolean;
  atLeadForm: boolean;
  selectedPlatform: PlatformId | null;
  hasCalculator: boolean;
  estimatedPrice: number;
  additionalPages: string[];
  productImportCount: number;
  pluginSetupCount: number;
  selectedAddons: string[];
  wixTier: string;
  onContinue: () => void;
  /** Custom-flow AI estimate range; overrides the total display when present */
  estimateRange?: { low: number; high: number };
}

function formatTotal(
  money: (amount: number) => string,
  estimatedPrice: number,
  estimateRange?: { low: number; high: number },
): string {
  if (estimateRange && estimateRange.low > 0) {
    return `${money(estimateRange.low)} – ${money(estimateRange.high)}`;
  }
  return estimatedPrice > 0 ? money(estimatedPrice) : "—";
}

export function PricingStickyBar({
  isVisible,
  atLeadForm,
  selectedPlatform,
  hasCalculator,
  estimatedPrice,
  additionalPages,
  productImportCount,
  pluginSetupCount,
  selectedAddons,
  wixTier,
  onContinue,
  estimateRange,
}: PricingStickyBarProps) {
  const t = useTranslations("PricingWizard");
  const locale = useLocale();
  const { convert } = useCurrency();
  const money = (amount: number) => convert(formatEuro(amount, locale));
  const totalText = formatTotal(money, estimatedPrice, estimateRange);
  return (
    // data-no-cascade: CascadeLinks would rewrite this button before it hydrates.
    <div
      data-no-cascade
      className={`fixed bottom-0 left-0 right-0 z-40 md:hidden transition-transform duration-300 ${
        isVisible ? "translate-y-0" : "translate-y-full pointer-events-none"
      }`}
    >
      <div className="bg-[var(--pf-ink,#0D1F1F)] border-t border-white/10 px-4">
        {atLeadForm ? (
          <div className="py-3 space-y-1.5">
            {hasCalculator &&
              (() => {
                const cfg = CALCULATOR_CONFIG[selectedPlatform as "shopify" | "wordpress"];
                const productTier =
                  productImportCount > 0
                    ? cfg.productImportTiers.find((tier) => productImportCount <= tier.maxProducts)
                    : null;
                const addonTotal = selectedAddons.reduce((sum, id) => {
                  const a = ADDON_OPTIONS.find((o) => o.id === id);
                  return sum + (a?.price ?? 0);
                }, 0);
                return (
                  <>
                    <div className="flex justify-between font-geist text-xs">
                      <span className="text-gray-400">{t("summary.basePackage")}</span>
                      <span className="text-white">{money(cfg.basePrice)}</span>
                    </div>
                    {additionalPages.length > 0 && (
                      <div className="flex justify-between font-geist text-xs">
                        <span className="text-gray-400">
                          {t("summary.pages", { count: additionalPages.length })}
                        </span>
                        <span className="text-white">
                          +{money(additionalPages.length * cfg.additionalPagePrice)}
                        </span>
                      </div>
                    )}
                    {productTier && (
                      <div className="flex justify-between font-geist text-xs">
                        <span className="text-gray-400">{t("summary.productImport")}</span>
                        <span className="text-white">+{money(productTier.price)}</span>
                      </div>
                    )}
                    {pluginSetupCount > 0 && (
                      <div className="flex justify-between font-geist text-xs">
                        <span className="text-gray-400">{t("summary.plugins", { count: pluginSetupCount })}</span>
                        <span className="text-white">+{money(pluginSetupCount * cfg.pluginPrice)}</span>
                      </div>
                    )}
                    {addonTotal > 0 && (
                      <div className="flex justify-between font-geist text-xs">
                        <span className="text-gray-400">{t("summary.addons")}</span>
                        <span className="text-white">+{money(addonTotal)}</span>
                      </div>
                    )}
                  </>
                );
              })()}
            {selectedPlatform === "wix" &&
              (() => {
                const tier = WIX_TIERS.find((option) => option.id === wixTier);
                return tier ? (
                  <div className="flex justify-between font-geist text-xs">
                    <span className="text-gray-400">{t("summary.wixPackage", { tier: tier.name })}</span>
                    <span className="text-white">{money(tier.price)}</span>
                  </div>
                ) : null;
              })()}
            <div className="border-t border-white/10 pt-1.5 flex items-center justify-between">
              <span className="font-geist text-[10px] uppercase tracking-widest text-gray-400">
                {t("summary.total")}
              </span>
              <span className="font-outfit font-light text-lg text-white">
                {totalText}
              </span>
            </div>
          </div>
        ) : (
          <div className="py-3 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide font-geist">
                {t("summary.total")}
              </p>
              <p className="font-outfit text-2xl font-light tracking-[-0.02em] text-white tabular-nums">
                {totalText}
              </p>
            </div>
            <button
              onClick={onContinue}
              className="h-11 bg-[#FAFAFA] px-5 font-geist text-sm text-[#171719] transition-colors hover:bg-white"
            >
              {selectedPlatform ? t("stickyBar.getQuote") : t("stickyBar.getEstimate")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
