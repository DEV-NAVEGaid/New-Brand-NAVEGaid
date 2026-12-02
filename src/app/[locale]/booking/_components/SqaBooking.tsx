"use client";

import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { getCalendlyUrl } from "@/lib/constants/calendly";
import { enter } from "@/lib/utils/enter";
import DitherGlyph from "@/components/ui/DitherGlyph";
import { ArrowButton, CornerTicks, Label } from "./grafit";

const STORE = /^(?=.{3,253}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const SCAN = /^SQA-\d{4}-\d{4}-[A-Z0-9]{4}$/;

/**
 * Booking for a visitor from a QA scanner report or its email (?source=sqa-report / sqa-email). Their store runs on Shopify, so the
 * platform choice is skipped. The report links carry the store and scan in the fragment (#store=…&scan=…), so
 * analytics never sees them. Google's booking page can't be prefilled and never reports a booking back, so the
 * reference is copied for the visitor to paste, and opening the calendar is the last step measured.
 */
export default function SqaBooking({ source }: { source: string }) {
  const t = useTranslations("BookingPage.sqaBooking");
  const locale = useLocale();
  const [reference, setReference] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [hot, setHot] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const store = params.get("store") ?? "";
    const scan = params.get("scan") ?? "";
    // The fragment only exists in the browser, so it is read after mount; anything that isn't a host or scan label is ignored.
    if (STORE.test(store) && SCAN.test(scan)) setReference(`${store} · ${scan}`);
  }, []);

  const copy = () => {
    if (!reference) return;
    // ponytail: clipboard access can be refused; the reference stays on screen to type instead.
    navigator.clipboard?.writeText(reference).then(() => setCopied(true), () => setCopied(false));
  };

  const openCalendar = () => {
    copy();
    window.dataLayer = window.dataLayer ?? [];
    // sqa_calendar_open only: the platform-card calendly_routing event belongs to the regular booking flow.
    window.dataLayer.push({ event: "sqa_calendar_open", has_reference: reference !== null, source });
    window.open(getCalendlyUrl(locale, "shopify"), "_blank", "noopener,noreferrer");
  };

  return (
    <section className="relative bg-graphite text-paper">
      <div className="px-page-6 pt-28 pb-16 md:px-page-10 md:pt-36 md:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <div className="enter-up" style={enter(0)}>
              <Label index="01" className="text-steel">{t("badge")}</Label>
            </div>
            <h1
              className="enter-up mt-6 max-w-[14ch] font-outfit text-[44px] font-normal leading-[0.98] tracking-[-0.045em] sm:text-[60px] lg:text-[84px]"
              style={enter(120)}
            >
              {t("title")}
            </h1>
            <p className="enter-up mt-6 max-w-md font-geist text-[17px] leading-relaxed text-steel" style={enter(240)}>
              {t("description")}
            </p>
          </div>

          <div
            className="enter-up border border-white/10 bg-graphite-2 p-6 sm:p-8 lg:col-span-5"
            style={enter(200)}
            onMouseEnter={() => setHot(true)}
            onMouseLeave={() => setHot(false)}
          >
            <div className="relative mb-8 h-28 w-28">
              <DitherGlyph src="/logos/shopify-partner-web-development-logo.svg" cells={30} active={hot} className="absolute inset-3" />
              <CornerTicks />
            </div>
            {reference && (
              <div className="mb-6 flex flex-col gap-3 border border-white/10 px-4 py-3 font-geist text-sm text-steel sm:flex-row sm:items-center sm:justify-between">
                <span>
                  <span className="text-paper">{t("reference")}</span> <span className="whitespace-nowrap">{reference}</span>
                </span>
                <button
                  type="button"
                  onClick={copy}
                  className="inline-flex items-center gap-1.5 self-start border border-white/20 px-3 py-1 font-geist-mono text-[11px] uppercase tracking-[0.08em] text-paper transition-colors hover:border-white/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentBlue"
                >
                  <DitherGlyph key={copied ? "check" : "copy"} icon={copied ? Check : Copy} cells={11} strokeWidth={2.6} className="h-3.5 w-3.5" />
                  <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
                </button>
              </div>
            )}
            <ArrowButton onClick={openCalendar} icon={ExternalLink} className="w-full">
              {t("cta")}
            </ArrowButton>
            <p className="mt-4 font-geist text-sm leading-relaxed text-steel">{reference ? t("hint") : t("hintNoReference")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
