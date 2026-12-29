import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";

// Page heading: title left, intro right (stacks on mobile).
export default function BlogHero() {
  const tHero = useTranslations("BlogPage.hero");

  return (
    <section data-screen="auto" className="bg-white pt-32 sm:pt-40">
      <div className="px-page-9">
        <div className="flex flex-col gap-4 pb-4 sm:pb-6 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
          <h1 className="enter-up font-outfit text-4xl font-normal leading-[1.05] tracking-[-0.04em] text-bgDark text-balance sm:text-5xl lg:text-6xl">
            {tHero("title")}
          </h1>

          <p
            className="enter-up section-desc max-w-md font-geist text-textGray lg:text-right"
            style={{ "--d": "90ms" } as CSSProperties}
          >
            {tHero("subtitle")}
          </p>
        </div>
      </div>
    </section>
  );
}
