"use client";

import { useTranslations } from "next-intl";
import Callout from "./CalloutMetaflowPolicy";
import TablePrivacyPolicy from "./TableMetaflowPolicy";

export default function MetaflowPolicyContent() {
  const t = useTranslations("MetaflowPolicy.content");

  // Helper to render bold text
  const richTextOptions = {
    strong: (chunks: React.ReactNode) => <strong>{chunks}</strong>,
  };

  return (
    <section className="bg-white text-black px-page-9 py-8 sm:py-10 md:py-12">
      <div className="max-w-[1440px] mx-auto">
        <div className="max-w-[900px] space-y-8 sm:space-y-12">
          {/* Introduction */}
          <div>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("intro")}
            </p>
          </div>

          {/* Section 1 */}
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
          </div>

          {/* Section 2 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section2.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.intro")}
            </p>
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
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.subtitle.1")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.text.1")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section2.items.4")}</li>
              <li>{t("section2.items.5")}</li>
              <li>{t("section2.items.6")}</li>
              <li>{t("section2.items.7")}</li>
            </ul>
            <Callout title="Important:">{t("section2.callout")}</Callout>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.subtitle.2")}
            </p>
            <div>
              <TablePrivacyPolicy />
            </div>
          </div>

          {/* Section 3 */}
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
            </ul>
            <Callout title="We do not:">{t("section3.callout")}</Callout>
          </div>

          {/* Section 4 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section4.title")}
            </h2>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section4.subtitle.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 whitespace-pre-line sm:leading-6 md:leading-7">
              {t("section4.text.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 whitespace-pre-line sm:leading-6 md:leading-7">
              {t("section4.text.1")}
            </p>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section4.subtitle.1")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section4.items.0", richTextOptions)}</li>
              <li>{t.rich("section4.items.1", richTextOptions)}</li>
              <li>{t.rich("section4.items.2", richTextOptions)}</li>
              <li>{t.rich("section4.items.3", richTextOptions)}</li>
            </ul>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section4.subtitle.2")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 whitespace-pre-line sm:leading-6 md:leading-7">
              {t("section4.text.2")}
            </p>
          </div>

          {/* Section 5 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section5.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section5.items.0", richTextOptions)}</li>
              <li>{t.rich("section5.items.1", richTextOptions)}</li>
              <li>{t.rich("section5.items.2", richTextOptions)}</li>
            </ul>
          </div>

          {/* Section 6 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section6.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section6.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section6.items.0")}</li>
              <li>{t("section6.items.1")}</li>
              <li>{t("section6.items.2")}</li>
              <li>{t("section6.items.3")}</li>
              <li>{t("section6.items.4")}</li>
              <li>{t("section6.items.5")}</li>
            </ul>
          </div>

          {/* Section 7 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section7.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section7.text.0")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section7.items.0", richTextOptions)}</li>
              <li>{t.rich("section7.items.1", richTextOptions)}</li>
              <li>{t.rich("section7.items.2", richTextOptions)}</li>
              <li>{t.rich("section7.items.3", richTextOptions)}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section7.text.1")}
            </p>
          </div>

          {/* Section 8 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section8.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section8.text.0")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section8.items.0", richTextOptions)}</li>
              <li>{t.rich("section8.items.1", richTextOptions)}</li>
              <li>{t.rich("section8.items.2", richTextOptions)}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section8.text.1")}
            </p>
          </div>

          {/* Section 9 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section9.title")}
            </h2>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.subtitle.0")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.text.0")}
            </p>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.subtitle.1")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.text.1")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section9.items.0", richTextOptions)}</li>
              <li>{t.rich("section9.items.1", richTextOptions)}</li>
              <li>{t.rich("section9.items.2", richTextOptions)}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.text.2")}
            </p>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.subtitle.2")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.text.3")}
            </p>
          </div>

          {/* Section 10 */}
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
          </div>

          {/* Section 11 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section11.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section11.text.0")}
            </p>
            <div className="font-geist text-base md:text-lg leading-relaxed text-gray-800 space-y-2 md:leading-7">
              <p>
                <strong>Email:</strong> dev@navegaid.com
              </p>
              <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
                {t("section11.text.1")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
