"use client";

import { useTranslations } from "next-intl";
import { CURRENCIES } from "@/lib/currency/convert";
import { cn } from "@/lib/utils/cn";
import { useCurrency } from "./useCurrency";

/** EUR / USD / GBP / CHF, next to our prices and in the footer. Separate from the language. */
export default function CurrencySwitcher({ className }: { className?: string }) {
  const t = useTranslations("Currency");
  const { choice, choose, failed } = useCurrency();

  return (
    // data-no-cascade: CascadeLinks would otherwise rewrite the buttons before hydration.
    <div data-no-cascade className={cn("font-geist", className)}>
      <div role="group" aria-label={t("label")} className="inline-flex border border-black/15 bg-white p-0.5">
        {CURRENCIES.map((currency) => (
          <button
            key={currency}
            type="button"
            aria-pressed={choice === currency}
            onClick={() => choose(currency)}
            className={cn(
              "h-11 lg:h-9 min-w-12 cursor-pointer px-2.5 text-[13px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentBlue",
              choice === currency ? "bg-bgDark text-white" : "text-black/65 hover:bg-black/5",
            )}
          >
            {currency}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-2 max-w-[44ch] text-xs leading-relaxed text-black/60">
        {choice !== "EUR" && failed ? t("unavailable") : t("note")}
      </p>
    </div>
  );
}
