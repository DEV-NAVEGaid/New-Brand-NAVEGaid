import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";

/** Plain company facts in the server HTML, so search engines and AI tools can quote them. */
export default async function CompanyFacts() {
  const t = await getTranslations("AboutPage.facts");
  const rows = t.raw("rows") as Array<{ term: string; value: string }>;

  return (
    <section className="bg-white text-gray-900 px-page-9 py-14 md:py-20">
      <div className="max-w-[1280px] mx-auto grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
        <div>
          <h2 className="section-title text-titleInk">{t("title")}</h2>
          <p className="section-desc font-geist text-gray-600 mt-4">{t("intro")}</p>
          <Link href="/legal" className="inline-block mt-5 font-geist text-sm text-gray-900 underline underline-offset-4 hover:text-gray-600 transition-colors">
            {t("legalLink")}
          </Link>
        </div>
        <dl className="border-b border-gray-200">
          {rows.map(({ term, value }) => (
            <div key={term} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)] gap-4 border-t border-gray-200 py-3.5">
              <dt className="font-geist text-sm text-gray-500 leading-6">{term}</dt>
              <dd className="font-geist text-sm sm:text-base text-gray-900 leading-6">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
