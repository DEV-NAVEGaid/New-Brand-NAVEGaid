"use client";

import { useTranslations } from "next-intl";

function Callout({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-l-4 border-black bg-white text-black rounded-xs p-4 sm:p-6 my-6">
      <p className="font-geist text-sm sm:text-base leading-relaxed sm:leading-6">
        {title && <span className="font-extrabold mr-1">{title}</span>}
        {children}
      </p>
    </div>
  );
}

export default function AdBridgePolicyContent() {
  const t = useTranslations("AdBridgePolicy.content");

  const richTextOptions = {
    strong: (chunks: React.ReactNode) => <strong>{chunks}</strong>,
  };

  return (
    <section className="bg-white text-black px-page-9 py-8 sm:py-10 md:py-12">
      <div className="max-w-[1440px] mx-auto">
        <div className="max-w-[900px] space-y-8 sm:space-y-12">

          {/* Section 1 — Introduction */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section1.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section1.text.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section1.text.1")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section1.text.2")}
            </p>
          </div>

          {/* Section 2 — Information We Collect */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section2.title")}
            </h2>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.subtitle.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.text.0")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section2.items.0")}</li>
              <li>{t("section2.items.1")}</li>
              <li>{t("section2.items.2")}</li>
              <li>{t("section2.items.3")}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.text.3")}
            </p>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.subtitle.1")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.text.1")}
            </p>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.subtitle.2")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.text.2")}
            </p>
          </div>

          {/* Section 3 — How We Use Your Information */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section3.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section3.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section3.items.0", richTextOptions)}</li>
              <li>{t.rich("section3.items.1", richTextOptions)}</li>
              <li>{t.rich("section3.items.2", richTextOptions)}</li>
              <li>{t.rich("section3.items.3", richTextOptions)}</li>
              <li>{t.rich("section3.items.4", richTextOptions)}</li>
              <li>{t.rich("section3.items.5", richTextOptions)}</li>
            </ul>
            <Callout>{t("section3.callout")}</Callout>
          </div>

          {/* Section 4 — AI Processing */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section4.title")}
            </h2>
            <Callout title="Important:">{t("section4.callout")}</Callout>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section4.text.0")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section4.items.0")}</li>
              <li>{t("section4.items.1")}</li>
              <li>{t("section4.items.2")}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section4.text.1")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section4.text.2")}
            </p>
          </div>

          {/* Section 5 — Data Sharing */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section5.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.intro")}
            </p>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.subtitle.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.text.0")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section5.items.0")}</li>
              <li>{t("section5.items.1")}</li>
              <li>{t("section5.items.2")}</li>
            </ul>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.subtitle.1")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.text.1")}
            </p>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.subtitle.2")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.text.2")}
            </p>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.subtitle.3")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.text.3")}
            </p>
          </div>

          {/* Section 6 — Advertising Platform Integrations */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section6.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section6.text.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section6.text.1")}
            </p>
          </div>

          {/* Section 7 — Data Retention */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section7.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section7.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section7.items.0")}</li>
              <li>{t("section7.items.1")}</li>
              <li>{t("section7.items.2")}</li>
              <li>{t("section7.items.3")}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section7.text")}
            </p>
          </div>

          {/* Section 8 — Data Security */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section8.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section8.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section8.items.0")}</li>
              <li>{t("section8.items.1")}</li>
              <li>{t("section8.items.2")}</li>
              <li>{t("section8.items.3")}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section8.text")}
            </p>
          </div>

          {/* Section 9 — Your Rights */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section9.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section9.items.0", richTextOptions)}</li>
              <li>{t.rich("section9.items.1", richTextOptions)}</li>
              <li>{t.rich("section9.items.2", richTextOptions)}</li>
              <li>{t.rich("section9.items.3", richTextOptions)}</li>
              <li>{t.rich("section9.items.4", richTextOptions)}</li>
              <li>{t.rich("section9.items.5", richTextOptions)}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.text")}
            </p>
          </div>

          {/* Section 10 — GDPR */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section10.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section10.text.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section10.text.1")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section10.text.2")}
            </p>
          </div>

          {/* Section 11 — California Privacy Rights */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section11.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section11.text")}
            </p>
          </div>

          {/* Section 12 — International Data Transfers */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section12.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section12.text.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section12.text.1")}
            </p>
          </div>

          {/* Section 13 — Children's Privacy */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section13.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section13.text")}
            </p>
          </div>

          {/* Section 14 — Cookies and Tracking */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section14.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section14.text")}
            </p>
          </div>

          {/* Section 15 — Changes to This Policy */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section15.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section15.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section15.items.0")}</li>
              <li>{t("section15.items.1")}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section15.text")}
            </p>
          </div>

          {/* Section 16 — Contact Us */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section16.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section16.text")}
            </p>
            <div className="font-geist text-base md:text-lg leading-relaxed text-gray-800 space-y-2 mb-4 sm:mb-6 md:leading-7">
              <p>Email: dev@navegaid.com</p>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
