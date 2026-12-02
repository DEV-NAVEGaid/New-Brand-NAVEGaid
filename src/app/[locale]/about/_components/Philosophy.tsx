import { getTranslations } from "next-intl/server";

type Item = { title: string; text: string };

export default async function Philosophy() {
  const t = await getTranslations("AboutPage.philosophy");
  const items = t.raw("items") as Item[];

  return (
    <section className="px-page-9 py-20 md:py-28">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col items-center text-center">
          <h2 className="section-title tracking-[-0.02em] text-titleInk">
            {t("title")}
          </h2>
        </div>

        <ul className="mt-14 grid gap-3 md:mt-20 md:grid-cols-3">
          {items.map((item, i) => (
            <li key={item.title} className="flex min-h-[240px] flex-col rounded-xs bg-[#f2f2f1] p-5 md:p-6">
              <div className="flex items-center justify-between font-geist text-xs text-[#242424]/60">
                {String(i + 1).padStart(2, "0")}
                <span aria-hidden="true" className="size-1.5 bg-[#242424]" />
              </div>
              <h3 className="mt-6 font-outfit text-[24px] font-normal leading-[1.1] tracking-[-0.01em] text-[#242424] md:text-[28px]">
                {item.title}
              </h3>
              <p className="mt-auto pt-8 font-geist text-sm leading-relaxed text-[#242424]/80">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
