"use client";

import { usePathname, useRouter } from "@/i18n/routing";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { rememberLocale } from "@/lib/utils/localePreference";

type Locale = "en" | "de";

interface LocaleOption {
  code: Locale;
  flag: string;
  label: string;
}

const locales: LocaleOption[] = [
  { code: "en", flag: "🇬🇧", label: "EN" },
  { code: "de", flag: "🇩🇪", label: "DE" },
];

interface LanguageSwitcherProps {
  variant?: "desktop" | "mobile" | "mobile-header";
  iconColor?: string;
}

export default function LanguageSwitcher({
  variant = "desktop",
  iconColor,
}: LanguageSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const [isPending, startTransition] = useTransition();
  const tA = useTranslations("A11y");
  const currentLocale = (params.locale as Locale) || "en";

  const handleLocaleChange = (newLocale: Locale) => {
    if (isPending) return;
    rememberLocale(newLocale);
    if (newLocale === currentLocale) return;

    startTransition(() => {
      router.replace(`${pathname}${window.location.search}`, { locale: newLocale });
    });
  };

  const getLanguageName = (code: Locale) => {
    return code === "en" ? tA("english") : tA("german");
  };

  // Desktop + mobile header: a two-option pill switch (EN | DE) with a sliding thumb.
  if (variant === "desktop" || variant === "mobile-header") {
    const ink = iconColor || "#ffffff";
    const inkIsLight = ink.toLowerCase() === "#ffffff" || ink.toLowerCase() === "#fff";
    const onThumb = inkIsLight ? "#0d1f1f" : "#ffffff";
    const activeIndex = Math.max(
      0,
      locales.findIndex((l) => l.code === currentLocale),
    );
    const isDesktop = variant === "desktop";

    return (
      <div
        role="radiogroup"
        aria-label={tA("changeLanguage")}
        className={`relative grid grid-cols-2 items-center ${
          isDesktop ? "h-7 w-[68px] p-[3px]" : "h-11 w-[88px]"
        } ${isPending ? "opacity-60" : ""}`}
      >
        {/* Frame, drawn apart from the buttons: on phones they are 44px tall, the frame stays slim. */}
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 rounded-xs border transition-colors duration-300 ${
            isDesktop ? "inset-y-0" : "inset-y-1.5"
          }`}
          style={{ borderColor: ink }}
        />
        {/* Sliding thumb */}
        <span
          aria-hidden="true"
          className={`absolute left-[3px] w-[calc(50%-3px)] rounded-xs transition-[transform,background-color] duration-300 ease-out motion-reduce:transition-none ${
            isDesktop ? "inset-y-[3px]" : "inset-y-[9px]"
          }`}
          style={{
            backgroundColor: ink,
            transform: `translateX(${activeIndex * 100}%)`,
          }}
        />
        {locales.map((locale) => {
          const isActive = currentLocale === locale.code;
          return (
            <button
              key={locale.code}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={getLanguageName(locale.code)}
              onClick={() => handleLocaleChange(locale.code)}
              disabled={isPending}
              className={`relative z-10 flex h-full items-center justify-center rounded-xs font-geist font-semibold transition-colors duration-300 ${
                isDesktop ? "text-[10px]" : "text-xs"
              } ${isActive ? "cursor-default" : "cursor-pointer hover:opacity-70"}`}
              style={{ color: isActive ? onThumb : ink }}
            >
              {locale.label}
            </button>
          );
        })}
      </div>
    );
  }

  // Mobile variant (Full width buttons)
  return (
    <div className="flex gap-2 mt-4">
      {locales.map((locale) => (
        <button
          key={locale.code}
          onClick={() => handleLocaleChange(locale.code)}
          disabled={isPending}
          className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-base font-geist rounded-xs border-2 transition-all duration-200 ${
            currentLocale === locale.code
              ? "bg-blue-500 text-white border-blue-500 font-semibold"
              : "bg-white text-gray-900 border-gray-300 hover:border-gray-400"
          } ${isPending ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
          aria-label={tA("switchTo", { language: getLanguageName(locale.code) })}
        >
          <span className="text-xl leading-none">{locale.flag}</span>
          <span>{getLanguageName(locale.code)}</span>
        </button>
      ))}
    </div>
  );
}
