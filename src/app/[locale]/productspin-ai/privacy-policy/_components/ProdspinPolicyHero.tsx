import { useTranslations } from "next-intl";
import { enter } from "@/lib/utils/enter";

export default function ProdspinPolicyHero() {
  const t = useTranslations("ProdspinPolicy.hero");

  return (
    <section className="bg-bgDark text-white px-page-9 pt-24 pb-16 sm:pt-28 md:pt-32 md:pb-20 lg:pt-36 lg:pb-24">
      <div className="max-w-[1440px] mx-auto">
        <h1 className="enter-up font-outfit font-light text-h4 xs:text-[32px] sm:text-h2 md:text-[64px] lg:text-hero leading-tight tracking-tight uppercase wrap-break-word" style={enter(0)}>
          {t("title")}
        </h1>
        <h2 className="enter-up font-outfit font-normal text-[16px] xs:text-[18px] sm:text-[20px] md:text-[24px] lg:text-h4 leading-relaxed tracking-normal normal-case wrap-break-word" style={enter(90)}>
          {t("showcase")}
        </h2>
        <p className="enter-up font-geist text-xs sm:text-sm md:text-base text-white/70 mt-3 sm:mt-4 md:mt-6" style={enter(180)}>
          {t("effectiveDate")}
        </p>
      </div>
    </section>
  );
}
