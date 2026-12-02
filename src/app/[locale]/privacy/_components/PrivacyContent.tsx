"use client";

import { useTranslations } from "next-intl";

export default function PrivacyContent() {
  const t = useTranslations("PrivacyPage.content");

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
              {t("section1.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section1.items.0", richTextOptions)}</li>
              <li>{t.rich("section1.items.1", richTextOptions)}</li>
              <li>{t.rich("section1.items.2", richTextOptions)}</li>
              <li>{t.rich("section1.items.3", richTextOptions)}</li>
            </ul>
          </div>

          {/* Section 2 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section2.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section2.items.0")}</li>
              <li>{t("section2.items.1")}</li>
              <li>{t("section2.items.2")}</li>
              <li>{t("section2.items.3")}</li>
              <li>{t("section2.items.4")}</li>
            </ul>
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
              <li>{t("section3.items.0")}</li>
              <li>{t("section3.items.1")}</li>
              <li>{t("section3.items.2")}</li>
            </ul>
          </div>

          {/* Section 4 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section4.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section4.text")}
            </p>
          </div>

          {/* Section 5 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section5.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section5.text")}
            </p>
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
            </ul>
          </div>

          {/* Section 7 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section7.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section7.text")}
            </p>
          </div>

          {/* Section 8 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section8.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section8.text")}
            </p>
          </div>

          {/* Section 9 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section9.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.intro")}
            </p>
            <div className="font-geist text-base md:text-lg leading-relaxed text-gray-800 space-y-2 md:leading-7">
              <p>
                <strong>Email:</strong> privacy@navegaid.com
              </p>
              <p>
                <strong>Website:</strong> www.navegaid.com
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
