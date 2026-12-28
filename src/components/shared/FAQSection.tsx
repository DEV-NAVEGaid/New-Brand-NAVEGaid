import type { FAQEntry } from "@/components/shared/FAQAccordion";

/** FAQPage JSON-LD for the same items; `[text](url)` links in answers become plain text. */
export function faqPageJsonLd(items: FAQEntry[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer.replace(/\[(.+?)\]\(.+?\)/g, "$1") },
    })),
  };
}
