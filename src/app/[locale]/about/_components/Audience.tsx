import { CornerDownRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import ScrollRevealText from "./ScrollRevealText";

export default async function Audience() {
  const t = await getTranslations("AboutPage.audience");
  const list = t.raw("list") as string[];

  return (
    <section className="bg-white px-page-9 py-20 md:py-28">
      <div className="mx-auto max-w-[1440px]">
        <ScrollRevealText
          as="h2"
          text={t("statement")}
          leadWords={8}
          className="section-title max-w-[1100px] tracking-[-0.02em] text-titleInk"
        />

        <div className="mt-20 grid gap-12 md:mt-28 md:grid-cols-2 md:gap-16">
          <p className="section-desc max-w-[340px] font-geist text-[#242424]/80">{t("text")}</p>

          <div>
            <ul className="border-t border-[#242424]/15">
              {list.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-3 border-b border-[#242424]/15 py-3.5 font-geist text-sm text-[#242424]"
                >
                  <span aria-hidden="true" className="size-1 rounded-full bg-[#242424]" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-10 max-w-[420px] font-geist text-sm leading-relaxed text-[#242424]/80">{t("closing")}</p>
            <Link
              href="/contact"
              data-no-cascade
              className="group mt-8 flex h-20 w-full max-w-[420px] flex-col justify-between rounded-xs bg-[#242424] p-4 text-white transition-colors hover:bg-black"
            >
              <span className="font-geist text-sm">{t("cta")}</span>
              <CornerDownRight className="size-4 self-end transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
