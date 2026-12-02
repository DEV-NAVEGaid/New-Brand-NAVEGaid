"use client";

import { useTranslations } from "next-intl";
import StoriesFaq from "../../testimonials/_components/stories/StoriesFaq";

/** The SEO questions in the testimonials page's FAQ style. */
export function SeoFAQ() {
  const t = useTranslations("SeoPackagePage.faq");
  // Guard: a question with no answer would render an empty accordion body.
  const items = (t.raw("items") as Array<{ question: string; answer: string }>)
    .filter((i) => i.answer.trim())
    .map((i) => ({ q: i.question, a: i.answer }));

  return (
    <StoriesFaq
      title={t("title")}
      items={items}
      idPrefix="seo-faq"
      className="bg-white py-20 sm:py-24"
    />
  );
}
