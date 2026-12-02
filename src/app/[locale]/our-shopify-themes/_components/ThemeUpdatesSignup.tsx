"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { subscribeThemeUpdates } from "@/lib/actions/subscribeThemeUpdates";

type Status = { type: "idle" } | { type: "success" } | { type: "error"; message: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ThemeUpdatesSignup() {
  const t = useTranslations("OurShopifyThemes.signup");
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<Status>({ type: "idle" });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const consent = data.get("consent") === "on";

    if (!EMAIL_PATTERN.test(email)) {
      setStatus({ type: "error", message: t("invalidEmail") });
      return;
    }
    if (!consent) {
      setStatus({ type: "error", message: t("consentRequired") });
      return;
    }

    startTransition(async () => {
      const result = await subscribeThemeUpdates(
        { email, consent, locale },
        String(data.get("website") ?? ""),
      );
      if (result.success) {
        setStatus({ type: "success" });
        form.reset();
      } else {
        setStatus({
          type: "error",
          message: result.error === "invalid" ? t("invalidEmail") : t("error"),
        });
      }
    });
  };

  return (
    <section className="bg-white px-3 sm:px-5 pb-14 lg:px-16 lg:pb-[72px]">
      <div className="relative mx-auto flex max-w-[1308px] flex-col items-center overflow-hidden rounded-xs bg-[#16211d] px-[22px] py-9 lg:h-[321px] lg:justify-center lg:rounded-xs lg:p-0">
        {/* Decorative background — mobile */}
        <div
          aria-hidden
          className="pointer-events-none absolute -left-20 -top-[190px] h-[420px] w-[510px] bg-[radial-gradient(50%_50%_at_50%_50%,rgba(104,255,190,0.2)_0%,rgba(104,255,190,0)_100%)] lg:hidden"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[240px] bg-[url('/themes-showcase/pixel-texture.png')] bg-[length:289.68px_289.68px] bg-left-top opacity-25 lg:hidden"
        />

        {/* Decorative background — desktop */}
        <div aria-hidden className="pointer-events-none absolute inset-0 hidden lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/our-shopify-themes/glow-lg.svg" alt="" width={1153} height={1153} className="absolute -top-[367px] left-[-207px] max-w-none" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/our-shopify-themes/glow-sm.svg" alt="" width={1050} height={1050} className="absolute -top-[655px] left-[683px] max-w-none" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(208,213,221,0.32)_1px,transparent_1px),linear-gradient(90deg,rgba(208,213,221,0.32)_1px,transparent_1px)] bg-[length:100px_100px] bg-center opacity-[0.12] [mask-image:radial-gradient(ellipse_at_top,black,transparent_95%)]" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/our-shopify-themes/pixels.svg" alt="" width={1375} height={478} className="absolute -top-[157px] left-1/2 max-w-none -translate-x-[calc(50%-105.5px)]" />
        </div>

        <div className="relative flex w-full flex-col items-center gap-6 lg:w-[453px] lg:gap-8">
          <div className="flex flex-col gap-3 text-center text-white lg:gap-4">
            <h2 className="section-title lg:capitalize">
              {t("title")}
            </h2>
            <p className="font-geist text-xs lg:text-[13px] lg:leading-[1.5]">{t("subtitle")}</p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="flex w-full flex-col gap-3 lg:gap-2.5">
            {/* Honeypot: hidden from people, filled by bots */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

            <div className="flex flex-col gap-3 lg:relative">
              <label className="flex h-12 items-center gap-2 rounded-xs border border-[#3b82f6] bg-white px-4 lg:h-[39px] lg:gap-2.5 lg:rounded-xs lg:pr-[160px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/our-shopify-themes/mail.svg" alt="" aria-hidden width={16} height={16} />
                <span className="sr-only">{t("emailLabel")}</span>
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  placeholder={t("placeholder")}
                  className="min-w-0 flex-1 bg-transparent font-geist text-xs text-[#111] outline-none placeholder:text-[#666662]"
                />
              </label>
              <button
                type="submit"
                disabled={isPending}
                className="h-[46px] rounded-xs bg-[#3b82f6] font-geist text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 lg:absolute lg:right-1 lg:top-1/2 lg:h-[34px] lg:-translate-y-1/2 lg:rounded-xs lg:px-5 lg:text-sm lg:font-bold"
              >
                {isPending ? t("submitting") : t("submit")}
              </button>
            </div>

            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                name="consent"
                className="mt-px size-4 shrink-0 cursor-pointer appearance-none rounded-[2px] border border-[#3b82f6] bg-white checked:bg-[#3b82f6] checked:shadow-[inset_0_0_0_2px_white] lg:size-[13px]"
              />
              <span className="font-geist text-[10px] leading-[1.5] text-white lg:leading-[1.4]">
                {t("consent")}{" "}
                <Link href="/privacy" className="underline underline-offset-2 hover:opacity-80">
                  {t("privacy")}
                </Link>
              </span>
            </label>

            <p
              aria-live="polite"
              className={`min-h-[1em] font-geist text-xs ${status.type === "success" ? "text-[#68ffbe]" : "text-[#fca5a5]"}`}
            >
              {status.type === "success" ? t("success") : status.type === "error" ? status.message : ""}
            </p>
          </form>
        </div>
      </div>
    </section>
  );
}
