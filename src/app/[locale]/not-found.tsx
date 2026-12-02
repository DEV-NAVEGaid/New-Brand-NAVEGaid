import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { enter } from "@/lib/utils/enter";

export default function NotFound() {
  const t = useTranslations("NotFoundPage");

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-b from-bgDark via-[#0A1515] to-bgDark px-4">
      <div className="text-center max-w-md">
        {/* 404 Number */}
        <div className="mb-8">
          <h1 className="enter-up text-8xl md:text-9xl font-bold text-white" style={enter(0)}>404</h1>
        </div>

        {/* Heading */}
        <h2 className="enter-up section-title text-white mb-4" style={enter(90)}>
          {t("title")}
        </h2>

        {/* Description */}
        <p className="enter-up section-desc text-textGray mb-8" style={enter(180)}>
          {t("description")}
        </p>

        {/* Action Buttons - Go Home (Primary), Contact (Secondary) */}
        <div className="enter-up flex flex-col sm:flex-row gap-4 justify-center" style={enter(270)}>
          <Link
            href="/"
            className="inline-flex items-center justify-center bg-white text-bgDark px-8 py-3 rounded-xs font-semibold hover:bg-bgDark hover:text-white transition-colors"
          >
            {t("home")}
          </Link>
          <Link
            href="/contact"
            className="inline-flex items-center justify-center border-2 border-gray-600 text-white px-8 py-3 rounded-xs font-semibold hover:bg-gray-700 hover:border-gray-700 transition-colors"
          >
            {t("contact")}
          </Link>
        </div>
      </div>
    </div>
  );
}
