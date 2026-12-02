import Image from "next/image";
import { useTranslations } from "next-intl";
import PillCta from "@/components/ui/PillCta";
import { SectionDotField, CardCornerSquares } from "@/components/ui/SectionDecor";

const POINTS = ["design", "noCode", "responsive", "conversion"] as const;

/** Home page banner for the theme catalog, above How It Works. */
export default function ThemesBanner() {
  const t = useTranslations("ThemesBanner");

  return (
    <section data-screen="auto" className="relative overflow-hidden bg-white py-16 md:py-20 lg:py-[84px]">
      <SectionDotField />

      <div className="relative z-10 px-page-9">
        <div className="relative">
        <CardCornerSquares />
        <div className="relative overflow-hidden bg-[#0d1f1f] p-6 sm:p-10 lg:p-[60px]">
          {/* Pixel glow along the top; clipped by the card on narrow screens */}
          <Image
            src="/home/themes-banner/dot-pattern.svg"
            alt=""
            aria-hidden
            width={1321}
            height={340}
            className="pointer-events-none absolute left-0 top-0 h-[340px] w-[1321px] max-w-none"
          />

          <div className="relative flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between lg:gap-16">
            <div className="flex flex-col gap-3">
              <p className="section-eyebrow font-geist font-medium uppercase text-white/60">{t("eyebrow")}</p>
              <div className="flex flex-col gap-1 text-white lg:w-[640px]">
                <h2 className="section-title tracking-[0.48px]">
                  {t("titleLine1")}
                  <br />
                  {t("titleLine2")}
                </h2>
                <p className="section-desc max-w-[530px] font-geist tracking-[0.16px]">{t("subtitle")}</p>
              </div>
            </div>

            <div className="flex flex-col items-start gap-9">
              <ul className="flex flex-col gap-3">
                {POINTS.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <Image src="/home/themes-banner/wavy-check.svg" alt="" aria-hidden width={24} height={24} className="shrink-0" />
                    <span className="font-geist text-base font-medium leading-7 tracking-[0.16px] text-[#68ffbe]">{t(`points.${point}`)}</span>
                  </li>
                ))}
              </ul>
              <PillCta href="/our-shopify-themes/fluid-beauty" size="sm">
                {t("cta")}
              </PillCta>
            </div>
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
