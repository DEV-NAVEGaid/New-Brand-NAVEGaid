"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import { Price } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";
import { ArrowBox, btnPaper } from "./ui";
import type { EstimateData } from "@/lib/actions/estimatorChat";

interface Props {
  estimate: EstimateData | null;
  onContinue: () => void;
  isGenerating?: boolean;
}

export function EstimatePanel({ estimate, onContinue, isGenerating }: Props) {
  const t = useTranslations("Estimator");
  const locale = useLocale();

  const [animKey, setAnimKey] = useState(0);
  const prevLow = useRef<number | null>(null);

  useEffect(() => {
    if (estimate && estimate.lowEstimate !== prevLow.current) {
      prevLow.current = estimate.lowEstimate;
      setAnimKey((k) => k + 1);
    }
  }, [estimate]);

  const hasEstimate = !!estimate && estimate.lowEstimate > 0;
  const filledDots = hasEstimate ? estimate.confidence : 0;

  return (
    <div className="flex flex-col bg-[var(--pf-ink,#0D1F1F)] text-[#FAFAFA]">
      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="px-6 pt-5 pb-4 border-b border-white/10">
        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-2 font-geist text-[11px] uppercase tracking-[0.12em] text-[#8C8E99] leading-none"><span aria-hidden="true" className="h-1.5 w-1.5 bg-[var(--pf-accent,#10b981)]" />
            {t("panel.liveEstimateLabel")}
          </span>

          {/* ⓘ tooltip */}
          <span className="relative group cursor-help" tabIndex={0}>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              className="text-[#8C8E99]"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
              <path
                d="M12 8v4M12 16h.01"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            <span
              role="tooltip"
              className="pointer-events-none absolute bottom-full left-0 mb-2 w-56 border border-white/10 bg-[var(--pf-ink,#0D1F1F)] px-3 py-2 text-xs leading-relaxed text-white shadow-lg opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus:opacity-100 z-50"
            >
              {t("panel.tooltip")}
              <span className="absolute top-full left-3 border-4 border-transparent border-t-black" />
            </span>
          </span>
        </div>
      </div>

      {/* ── Body ────────────────────────────────────────────────────── */}
      <div className="flex-1 px-6 py-6">
        {hasEstimate ? (
          <div
            key={animKey}
            className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-5"
          >
            {/* Price + time */}
            <div>
              <p className="font-outfit text-[40px] font-light leading-none tracking-[-0.03em] tabular-nums">
                <Price>{formatEuro(estimate.lowEstimate, locale)}</Price>{" "}
                <span className="text-white/30">–</span>{" "}
                <Price>{formatEuro(estimate.highEstimate, locale)}</Price>
              </p>
              <p className="font-geist text-sm text-[#8C8E99] mt-3">
                {estimate.timeRangeLow}–{estimate.timeRangeHigh}{" "}
                {t("panel.weeks")}
              </p>
            </div>

            {/* Confidence dots */}
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((dot) => (
                <span
                  key={dot}
                  className={`h-[3px] w-6 transition-colors duration-500 ${
                    dot <= filledDots ? "bg-[var(--pf-accent,#10b981)]" : "bg-white/15"
                  }`}
                />
              ))}
              <span className="font-geist text-xs text-[#8C8E99] ml-2">
                {t(`panel.confidence.dot${filledDots}`)}
              </span>
            </div>

            {/* Assumptions */}
            {estimate.assumptions.length > 0 && (
              <div>
                <p className="font-geist text-[11px] uppercase tracking-[0.12em] text-[#8C8E99] mb-2">
                  {t("panel.basedOn")}
                </p>
                <ul className="border-t border-white/10">
                  {estimate.assumptions.map((a, i) => (
                    <li key={i} className="flex items-start gap-3 border-b border-white/10 py-2.5 font-geist text-sm text-white/80">
                      <span aria-hidden="true" className="mt-[7px] h-1 w-1 shrink-0 bg-[var(--pf-accent,#10b981)]" />
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          /* Placeholder */
          <div className="flex flex-col items-center justify-center text-center py-8 gap-4">
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((dot) => (
                <span key={dot} className="h-[3px] w-6 bg-white/15" />
              ))}
            </div>
            <p className="font-geist text-sm text-[#8C8E99] leading-relaxed max-w-[220px]">
              {t("panel.placeholder")}
            </p>
          </div>
        )}
      </div>

      {/* ── Footer ──────────────────────────────────────────────────── */}
      <div className="px-6 pb-6 pt-5 border-t border-white/10 space-y-4">
        {hasEstimate && (
          <p className="font-geist text-xs text-[#8C8E99] leading-snug">
            {t("panel.disclaimer")}
          </p>
        )}
        <button
          type="button"
          className={cn(btnPaper, "w-full justify-between")}
          onClick={onContinue}
          disabled={isGenerating}
        >
          {isGenerating ? (
            <span className="inline-flex items-center justify-center gap-2">
              <svg
                className="w-4 h-4 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              {t("chat.preparingSummary")}
            </span>
          ) : (
            <>
              {t("chat.continueToQuote")}
              <ArrowBox />
            </>
          )}
        </button>
      </div>
    </div>
  );
}
