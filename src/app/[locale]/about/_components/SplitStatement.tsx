import Image from "next/image";
import { getTranslations } from "next-intl/server";

export default async function SplitStatement() {
  const t = await getTranslations("AboutPage.split");

  return (
    <section className="grid bg-[#f2f2f1] md:grid-cols-2">
      <div className="relative aspect-square md:aspect-auto md:min-h-[560px]">
        <Image
          src="/Pictures/navegaid-shopify-plus-experts.webp"
          alt={t("photoAlt")}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-col items-center justify-between gap-12 px-6 py-12 text-center md:px-12 md:py-14">
        <span aria-hidden="true" className="size-1.5 bg-[#242424]" />
        <h2 className="section-title max-w-[520px] tracking-[-0.02em] text-titleInk">
          {t("title")}
        </h2>
        <p className="section-desc max-w-[400px] font-geist text-[#242424]/80">{t("text")}</p>
      </div>
    </section>
  );
}
