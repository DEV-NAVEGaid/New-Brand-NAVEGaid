import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Globe, ShieldCheck } from "lucide-react";
import { landingCopy } from "@/app/[locale]/apps/shopify-qa-scanner/landing-copy";

/**
 * The QA Scanner form inside a blog post. A plain GET form, so it works before
 * any JavaScript loads: the scanner page reads ?store= and starts the audit.
 */
export default function ScannerEmbed() {
  const t = useTranslations("BlogPage.scanner");
  const locale = useLocale() === "de" ? "de" : "en";
  const landing = landingCopy[locale];

  return (
    <aside
      aria-label={t("title")}
      className="my-12 rounded-xs bg-bgDark px-6 py-8 text-white sm:px-10 sm:py-10"
    >
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-white/60">
        Shopify QA Scanner
      </p>
      <p className="mt-3 font-geist text-2xl font-normal tracking-[-0.02em] sm:text-3xl">
        {t("title")}
      </p>
      <p className="mt-2 max-w-xl font-geist text-base leading-relaxed text-white/75">
        {t("text")}
      </p>

      <form
        action={`/${locale}/apps/shopify-qa-scanner`}
        method="get"
        className="mt-6 flex flex-wrap items-center gap-2 rounded-xs bg-white p-1.5 pl-4 text-bgDark focus-within:ring-2 focus-within:ring-white/40"
      >
        <label className="flex min-w-0 flex-[999_1_140px] items-center gap-2.5">
          <Globe aria-hidden="true" className="size-[18px] shrink-0 text-bgDark/50" />
          <span className="sr-only">{landing.domainLabel}</span>
          <input
            name="store"
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            required
            minLength={3}
            maxLength={253}
            placeholder={landing.domainPlaceholder}
            className="min-h-12 w-full min-w-0 bg-transparent font-geist text-[15px] outline-none placeholder:text-bgDark/55"
          />
        </label>
        <button
          type="submit"
          className="inline-flex min-h-12 flex-[1_0_auto] items-center justify-center gap-2 rounded-xs bg-bgDark px-5 font-geist font-medium text-white transition-colors hover:bg-[#081414] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bgDark"
        >
          {landing.run}
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </form>

      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 font-geist text-sm text-white/70">
        {landing.heroNotes.map((note) => (
          <li key={note} className="inline-flex items-center gap-1.5">
            <ShieldCheck aria-hidden="true" className="size-4 text-white/80" />
            {note}
          </li>
        ))}
      </ul>
    </aside>
  );
}
