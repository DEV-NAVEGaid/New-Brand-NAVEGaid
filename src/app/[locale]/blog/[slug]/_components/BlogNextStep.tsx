import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { NEXT_STEP } from "@/lib/data/services";

/** The one thing we offer that fits the article, right where the reader finishes it. */
export default function BlogNextStep({ step, href }: (typeof NEXT_STEP)[string]) {
  const t = useTranslations(`BlogPost.next.${step}`);

  return (
    <aside className="bg-white pb-14">
      <div className="mx-auto max-w-176 px-3 sm:px-0">
        <div className="rounded-xs bg-[#f5f5f6] px-6 py-7 md:px-9 md:py-9">
          <p className="m-0 font-outfit text-2xl font-normal leading-snug tracking-[-0.03em] text-titleInk">{t("title")}</p>
          <p className="mt-2 mb-0 font-geist text-base leading-relaxed text-[#35333a]">{t("text")}</p>
          <Link
            href={href}
            className="mt-5 inline-flex min-h-11 items-center rounded-xs bg-bgDark px-5 font-geist text-base text-white transition-colors duration-200 hover:bg-[#134e4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentBlue"
          >
            {t("link")}
          </Link>
        </div>
      </div>
    </aside>
  );
}
