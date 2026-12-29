"use client";

import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/routing";
import { submitRequest } from "@/lib/actions/submitRequest";
import { useRecaptcha } from "@/components/providers/RecaptchaProvider";
import { cn } from "@/lib/utils/cn";
import { leadOrigin } from "@/lib/utils/leadOrigin";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Email field with the submit button inside it. Uses the same server action and reCAPTCHA
 * action as the homepage CTA form, then sends the visitor on to booking.
 */
export default function HeroEmailForm({ className }: { className?: string }) {
  const t = useTranslations("CTA");
  const locale = useLocale();
  const router = useRouter();
  const { execute: executeRecaptcha } = useRecaptcha();

  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const value = email.trim();
    if (!value) return setError(t("errors.emailRequired"));
    if (!EMAIL_RE.test(value)) return setError(t("errors.emailInvalid"));

    setSubmitting(true);
    setError(null);
    try {
      const token = await executeRecaptcha("hero_form");
      const result = await submitRequest(value, honeypot, token ?? undefined, locale, leadOrigin());
      if (result.success) {
        router.push("/booking?source=hero-form&type=form");
        return;
      }
      const code = "errorCode" in result ? result.errorCode : undefined;
      setError(
        code === "DUPLICATE_SUBMISSION"
          ? t("errors.duplicateSubmission")
          : code === "RATE_LIMIT_ERROR"
            ? t("errors.serviceUnavailable")
            : ("error" in result && result.error) || t("errors.serviceUnavailable"),
      );
    } catch {
      setError(t("errors.networkError"));
    }
    setSubmitting(false);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={cn("w-full max-w-[34rem]", className)}>
      {/* Stacked on phones: side by side, the German placeholder does not fit next to the button. */}
      <div className="flex flex-col rounded-xs sm:flex-row sm:items-center border border-[#18171b]/10 bg-white p-1.5 shadow-[0_10px_30px_-12px_rgba(24,23,27,0.25)] transition-colors focus-within:border-[#18171b]/30">
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "hero-email-error" : undefined}
          disabled={submitting}
          className="min-w-0 bg-transparent px-3 py-3 font-geist text-[15px] text-[#18171b] outline-none placeholder:text-[#18171b]/65 sm:flex-1 sm:px-4 sm:py-2"
        />
        {/* Honeypot: bots fill it, people never see it. */}
        <input
          type="text"
          name="website"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px] size-px opacity-0"
        />
        <button
          type="submit"
          disabled={submitting}
          data-no-cascade
          className="grid h-12 shrink-0 place-items-center rounded-xs bg-bgDark px-4 font-geist text-base font-medium text-white transition-colors duration-200 hover:bg-[#081414] disabled:opacity-70 sm:h-14 sm:px-6 sm:text-lg"
        >
          {submitting ? <Loader2 className="size-5 animate-spin" aria-label={t("submitting")} /> : t("submitButton")}
        </button>
      </div>
      <p className="mt-3 font-geist text-sm text-[#35333a]/75">
        {t("heroReplyNote")}
      </p>
      {error && (
        <p id="hero-email-error" role="alert" className="mt-3 font-geist text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}
