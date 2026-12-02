import { getTranslations } from "next-intl/server";
import ScrollRevealText from "./ScrollRevealText";
import Team from "./Team";

export default async function AboutIntro() {
  const t = await getTranslations("AboutPage.intro");

  return (
    <section>
      <div className="px-page-9 pt-32 pb-14 text-center md:pt-40 md:pb-20 lg:pt-48">
        <span className="inline-block rounded-xs bg-[#f2f2f1] px-3 py-1.5 font-geist text-xs text-[#242424] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
          {t("founded")}
        </span>
        <h1 className="mx-auto mt-16 max-w-[1100px] font-outfit text-[40px] font-normal leading-[0.95] tracking-[-0.03em] text-[#242424] sm:text-[56px] md:mt-24 lg:text-[76px]">
          {t("title")}
        </h1>
      </div>

      {/* Team photo with hover hotspots (a member carousel below lg) */}
      <Team variant="hero" />

      <div className="px-page-9 py-20 md:py-28 lg:py-36">
        <div className="mx-auto max-w-[1440px]">
          <ScrollRevealText
            text={t("reveal")}
            leadWords={1}
            className="max-w-[1100px] font-outfit text-[26px] font-normal leading-[1.15] tracking-[-0.02em] sm:text-[34px] lg:text-[44px]"
          />
        </div>
      </div>
    </section>
  );
}
