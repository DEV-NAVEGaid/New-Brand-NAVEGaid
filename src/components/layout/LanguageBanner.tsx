"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/routing";
import { hasRememberedLocale, rememberLocale } from "@/lib/utils/localePreference";

/**
 * Offers the German version of an English page to visitors from Germany, Austria, Switzerland and
 * Liechtenstein. Links to /en are never redirected, so the visitor decides; either answer is remembered.
 */
export default function LanguageBanner() {
  const locale = useLocale();
  const t = useTranslations("LanguageBanner");
  const pathname = usePathname();
  const router = useRouter();
  const [offered, setOffered] = useState(false);

  useEffect(() => {
    if (locale !== "en" || hasRememberedLocale()) return;
    let current = true;
    fetch("/api/region")
      .then((response) => response.json())
      .then(({ german }: { german: boolean }) => {
        if (current && !hasRememberedLocale()) setOffered(german);
      })
      .catch(() => {}); // Only an offer: without an answer the page stays as it is.
    return () => {
      current = false;
    };
  }, [locale]);

  if (locale !== "en" || !offered) return null;

  const answer = (choice: "en" | "de") => {
    rememberLocale(choice);
    setOffered(false);
    if (choice === "de") router.replace(`${pathname}${window.location.search}${window.location.hash}`, { locale: "de" });
  };

  return (
    // The text is German, for readers of German, on an English page.
    <aside
      lang="de"
      aria-label={t("label")}
      data-no-cascade
      className="fixed inset-x-4 top-20 z-40 mx-auto flex max-w-xl items-center gap-3 border border-black/10 bg-white py-3 pr-2 pl-4 font-geist text-sm text-titleInk shadow-[0_24px_48px_-24px_rgba(13,31,31,0.35)] lg:top-28"
    >
      <p className="m-0 min-w-0 flex-1 leading-snug">{t("text")}</p>
      <button
        type="button"
        onClick={() => answer("de")}
        className="min-h-11 shrink-0 cursor-pointer bg-bgDark px-4 font-medium text-white transition-colors duration-200 hover:bg-accentBlue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accentBlue"
      >
        {t("switch")}
      </button>
      <button
        type="button"
        onClick={() => answer("en")}
        aria-label={t("dismiss")}
        className="grid size-11 shrink-0 cursor-pointer place-items-center text-black/60 hover:text-black focus-visible:outline-2 focus-visible:outline-accentBlue"
      >
        <X aria-hidden className="size-4" />
      </button>
    </aside>
  );
}
