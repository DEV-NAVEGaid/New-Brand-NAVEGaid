"use client";

import { useTranslations } from "next-intl";

export default function ProdspinPolicyContent() {
  const t = useTranslations("ProdspinPolicy.content");

  const richTextOptions = {
    strong: (chunks: React.ReactNode) => <strong>{chunks}</strong>,
  };

  return (
    <section className="bg-white text-black px-page-9 py-8 sm:py-10 md:py-12">
      <div className="max-w-[1440px] mx-auto">
        <div className="max-w-[900px] space-y-8 sm:space-y-12">
          {/* Section 1 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section1.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section1.text")}
            </p>
          </div>

          {/* Section 2 */}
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
            </ul>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.subtitle.2")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.text.2")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t("section2.items.7")}</li>
              <li>{t("section2.items.8")}</li>
              <li>{t("section2.items.9")}</li>
            </ul>
            <p className="font-geist font-bold text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.subtitle.3")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section2.text.3")}
            </p>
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
              <li>{t.rich("section3.items.5", richTextOptions)}</li>
              <li>{t.rich("section3.items.6", richTextOptions)}</li>
            </ul>
          </div>

          {/* Section 4 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section4.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section4.intro")}
            </p>
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section4.items.0", richTextOptions)}</li>
              <li>{t.rich("section4.items.1", richTextOptions)}</li>
              <li>{t.rich("section4.items.2", richTextOptions)}</li>
              <li>{t.rich("section4.items.3", richTextOptions)}</li>
            </ul>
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
              {t("section6.text")}
            </p>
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
            <ul className="list-disc pl-4 sm:pl-6 space-y-2 sm:space-y-3 font-geist text-sm sm:text-base md:text-lg text-gray-800 mb-4 sm:mb-6">
              <li>{t.rich("section9.items.0", richTextOptions)}</li>
              <li>{t.rich("section9.items.1", richTextOptions)}</li>
              <li>{t.rich("section9.items.2", richTextOptions)}</li>
              <li>{t.rich("section9.items.3", richTextOptions)}</li>
            </ul>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section9.text")}
            </p>
          </div>

          {/* Section 10 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section10.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section10.text")}
            </p>
          </div>

          {/* Section 11 */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("section11.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("section11.intro")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t.rich("section11.text.0", richTextOptions)}
            </p>
            <div className="font-geist text-base md:text-lg leading-relaxed text-gray-800 space-y-2 mb-4 sm:mb-6 md:leading-7">
              <p>Email: dev@navegaid.com</p>
              <p>Website: navegaid.com</p>
            </div>
            <p className="font-geist text-base md:text-lg leading-relaxed mb-4 sm:mb-6 italic text-gray-500 md:leading-7">
              {t("section11.text.1")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
