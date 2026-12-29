"use client";

import { useTranslations } from "next-intl";

export default function LegalContent() {
  const t = useTranslations("LegalPage.content");

  return (
    <section className="bg-white text-black px-page-9 py-8 sm:py-10 md:py-12">
      <div className="max-w-[1440px] mx-auto">
        <div className="max-w-[900px] space-y-8 sm:space-y-12">
          {/* Company Name */}
          <div>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-1 sm:leading-6 md:leading-7">
              <strong>{t("companyName")}:</strong> NAVEGAID LTD
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-1 sm:leading-6 md:leading-7">
              <strong>{t("legalForm")}:</strong> {t("legalFormValue")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-1 sm:leading-6 md:leading-7">
              <strong>{t("registrationNumber")}:</strong> {t("registrationNumberValue")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-1 sm:leading-6 md:leading-7">
              <strong>{t("register")}:</strong> {t("registerValue")}
            </p>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              <strong>{t("vatId")}:</strong> CY60310073S
            </p>
            <div className="font-geist text-base md:text-lg leading-relaxed text-gray-800 mb-6 md:leading-7">
              <p className="font-semibold mb-2">{t("address.title")}:</p>
              <p>3 Polyviou Dimitrakopoulou,</p>
              <p>ANELLI COURT,</p>
              <p>2nd floor, Flat/Office 201</p>
              <p>1090 Nicosia</p>
              <p>{t("address.country")}</p>
            </div>
            <div className="font-geist text-base md:text-lg leading-relaxed text-gray-800 mb-6 md:leading-7">
              <p className="font-semibold mb-2">{t("contact.title")}:</p>
              <p>
                <strong>Email:</strong> hello@navegaid.com
              </p>
              <p>
                <strong>{t("contact.phone")}:</strong> {t("contact.phoneValue")}
              </p>
              <p>
                <strong>Website:</strong> www.navegaid.com
              </p>
            </div>
          </div>

          {/* Responsible for Content */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("responsible.title")}
            </h2>
            <div className="font-geist text-base md:text-lg leading-relaxed text-gray-800 space-y-2 mb-6 md:leading-7">
              <p>NAVEGAID LTD</p>
              <p>3 Polyviou Dimitrakopoulou,</p>
              <p>ANELLI COURT,</p>
              <p>2nd floor, Flat/Office 201</p>
              <p>1090 Nicosia</p>
              <p>{t("address.country")}</p>
            </div>
          </div>

          {/* Disclaimer */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("disclaimer.title")}
            </h2>

            <h3 className="font-outfit font-light text-xl md:text-2xl mb-4 text-black">
              {t("disclaimer.contentLiabilityTitle")}:
            </h3>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("disclaimer.contentLiabilityText")}
            </p>

            <h3 className="font-outfit font-light text-xl md:text-2xl mb-4 text-black">
              {t("disclaimer.linksLiabilityTitle")}:
            </h3>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("disclaimer.linksLiabilityText")}
            </p>
          </div>

          {/* Copyright */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("copyright.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("copyright.text")}
            </p>
          </div>

          {/* Dispute Resolution */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("dispute.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("dispute.text")}
            </p>
          </div>

          {/* Contact */}
          <div>
            <h2 className="font-outfit font-light text-2xl md:text-3xl mb-6 text-black">
              {t("contactSection.title")}
            </h2>
            <p className="font-geist text-sm sm:text-base md:text-lg leading-relaxed text-gray-800 mb-4 sm:mb-6 sm:leading-6 md:leading-7">
              {t("contactSection.text")}
            </p>
            <div className="font-geist text-base md:text-lg leading-relaxed text-gray-800 space-y-2 md:leading-7">
              <p>
                <strong>Email:</strong> hello@navegaid.com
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
