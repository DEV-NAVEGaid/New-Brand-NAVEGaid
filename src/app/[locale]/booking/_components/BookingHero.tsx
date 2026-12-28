"use client";

import { useSearchParams } from "next/navigation";
import { CheckCircle2, Home, Calendar } from "lucide-react";
import { useTranslations } from "next-intl";
import { enter } from "@/lib/utils/enter";
import DitherGlyph from "@/components/ui/DitherGlyph";
import { ArrowButton, CornerTicks, Label } from "./grafit";

export default function BookingHero() {
  const t = useTranslations("BookingPage.hero");
  const searchParams = useSearchParams();
  const source = searchParams.get("source") || "contact-form";

  // Form leads reach Google Ads as GA4's generate_lead (GTM tag on /booking?…type=form). A direct gtag
  // conversion here never fired: GA4 loads through GTM only, so window.gtag doesn't exist.

  // Each source with its own copy has a key in BookingPage.hero; any other source gets "default".
  // The chatbot variant of the pricing form and the bottom form on each page (cta-<page>) only differ for attribution.
  const copyKey =
    source === "pricing-leadform-chatbot" ? "pricing-leadform" : source.startsWith("cta-") ? "homepage-cta" : source;
  const translationKey = t.has(`${copyKey}.title`) ? copyKey : "default";

  const handleScrollToCalendar = () => {
    const calendarSection = document.getElementById("calendar-section");
    if (!calendarSection) return;
    const lenis = window.lenisInstance;
    if (lenis) {
      lenis.scrollTo(calendarSection, {
        offset: -80,
        duration: 1.2,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });
    } else {
      calendarSection.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section className="relative overflow-hidden bg-graphite text-paper">
      <div className="px-page-6 pt-28 pb-16 md:px-page-10 md:pt-36 md:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            <div className="enter-up" style={enter(0)}>
              <Label index="00" className="text-steel">NAVEGaid</Label>
            </div>
            <h1
              className="enter-up mt-6 max-w-[16ch] font-outfit text-[44px] font-normal leading-[0.98] tracking-[-0.045em] sm:text-[60px] lg:text-[84px]"
              style={enter(150)}
            >
              {t(`${translationKey}.title`)}
            </h1>
            {t.has(`${translationKey}.subtitle`) && (
              <p className="enter-up mt-6 max-w-xl font-geist text-[17px] leading-relaxed text-steel" style={enter(300)}>
                {t(`${translationKey}.subtitle`)}
              </p>
            )}
            <div className="enter-up mt-10 flex flex-col gap-3 sm:flex-row" style={enter(450)}>
              <ArrowButton onClick={handleScrollToCalendar} icon={Calendar} className="sm:min-w-[240px]">
                {t("buttons.bookCall")}
              </ArrowButton>
              <ArrowButton href="/" variant="outline" icon={Home} className="sm:min-w-[240px]">
                {t("buttons.returnHome")}
              </ArrowButton>
            </div>
          </div>
          <div
            className="enter-up relative mx-auto aspect-square w-full max-w-[280px] lg:col-span-4 lg:mr-0 lg:max-w-[360px]"
            style={enter(250)}
          >
            <DitherGlyph icon={CheckCircle2} cells={44} strokeWidth={1.5} className="absolute inset-6" />
            <CornerTicks />
          </div>
        </div>
      </div>
    </section>
  );
}
