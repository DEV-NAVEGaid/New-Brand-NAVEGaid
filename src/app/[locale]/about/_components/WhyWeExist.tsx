import { getTranslations } from "next-intl/server";

type Item = { label: string; value: string; text: string };

export default async function WhyWeExist() {
  const t = await getTranslations("AboutPage.whyExist");
  const items = t.raw("items") as Item[];

  return (
    <section className="px-page-9 pb-20 md:pb-28">
      <div className="mx-auto grid max-w-[1440px] gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="section-title tracking-[-0.02em] text-titleInk">
            {t("title")}
          </h2>
        </div>

        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li
              key={item.label}
              className="flex min-h-[260px] flex-col rounded-xs bg-[#f2f2f1] p-5 md:min-h-[300px] md:p-6"
            >
              <div className="flex items-center justify-between font-geist text-xs text-[#242424]">
                {item.label}
                <span aria-hidden="true" className="size-1.5 bg-[#242424]" />
              </div>
              <p className="mt-6 font-outfit text-[40px] font-normal leading-none tracking-[-0.02em] text-[#242424] md:text-[52px]">
                {item.value}
              </p>
              <p className="mt-auto max-w-[420px] pt-10 font-geist text-sm leading-relaxed text-[#242424]/80">
                {item.text}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
