"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "@/i18n/routing";
import { useLocale, useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { CheckCircle2, AlertCircle, Loader2, Calendar } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Price } from "@/components/currency/Price";
import { formatEuro } from "@/lib/currency/convert";
import { ArrowBox, Eyebrow, btnInk, btnPaper, splitStep, stepLabel } from "./ui";
import { submitPricingLead } from "@/lib/actions/submitPricingLead";
import type { PricingFormData } from "@/lib/schemas/pricingForm";
import { lazyZodResolver } from "@/lib/utils/lazyZodResolver";
import type { PlatformId } from "@/lib/data/pricing-wizard";
import { useRecaptcha } from "@/components/providers/RecaptchaProvider";
import { useFormErrorText } from "@/lib/hooks/useFormErrorText";
import { leadOrigin } from "@/lib/utils/leadOrigin";

const resolver = lazyZodResolver<PricingFormData>(() =>
  import("@/lib/schemas/pricingForm").then((m) => m.pricingFormSchema),
);

interface AiEstimateForLead {
  lowEstimate: number;
  highEstimate: number;
  timeRangeLow: number;
  timeRangeHigh: number;
  confidence: number;
  assumptions: string[];
}

interface LeadFormProps {
  platformId: PlatformId;
  estimatedPrice: number;
  wizardSummary: string;
  prefillDescription?: string;
  bookingHref?: string;
  /** Custom-flow only: structured AI estimate */
  aiEstimate?: AiEstimateForLead;
  /** Custom-flow only: full chat transcript */
  chatTranscript?: string;
  /** Light variant: white card on a light section instead of the dark panel. */
  light?: boolean;
}

interface MessageState {
  text: string;
  type: "success" | "error";
}

export function LeadForm({
  platformId,
  estimatedPrice,
  wizardSummary,
  prefillDescription,
  bookingHref,
  aiEstimate,
  chatTranscript,
  light = false,
}: LeadFormProps) {
  const t = useTranslations("PricingLeadForm");
  const tErrors = useTranslations("FormErrors");
  const locale = useLocale();
  const errorText = useFormErrorText();
  const router = useRouter();
  const { execute: executeRecaptcha } = useRecaptcha();
  const containerRef = useRef<HTMLDivElement>(null);
  const [honeypot, setHoneypot] = useState("");
  const [message, setMessage] = useState<MessageState | null>(null);
  const [submitted, setSubmitted] = useState<{
    name: string;
    email: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PricingFormData>({
    resolver,
    defaultValues: {
      name: "",
      email: "",
      company: "",
      projectDescription: "",
    },
    mode: "onChange",
  });

  // Prefill description from ProjectChat; clear when platform switch wipes it
  useEffect(() => {
    setValue("projectDescription", prefillDescription ?? "");
  }, [prefillDescription, setValue]);

  useGSAP(
    () => {
      if (!containerRef.current) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(containerRef.current, { opacity: 1, y: 0 });
        return;
      }
      gsap.fromTo(
        containerRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" },
      );
    },
    { scope: containerRef },
  );

  const stepNumber =
    platformId === "wix" || platformId === "custom" ? "3" : "4";

  const onSubmit = async (data: PricingFormData) => {
    if (honeypot) return;

    setMessage(null);

    const recaptchaToken = await executeRecaptcha("pricing_lead");
    const result = await submitPricingLead(
      {
        ...data,
        platform: platformId,
        estimatedPrice,
        wizardSummary,
        ...(aiEstimate && { aiEstimate }),
        ...(chatTranscript && { chatTranscript }),
      },
      honeypot,
      recaptchaToken ?? undefined,
      leadOrigin(),
    );

    if (result.success) {
      setSubmitted({ name: data.name, email: data.email });
      const source =
        new URLSearchParams(window.location.search).get("from") === "chatbot"
          ? "pricing-leadform-chatbot"
          : "pricing-leadform";
      router.push(`/booking?source=${source}&type=form`);
    } else {
      setMessage({
        text: errorText(
          "errorCode" in result ? result.errorCode : undefined,
          "retryAfter" in result ? result.retryAfter : undefined,
        ),
        type: "error",
      });
    }
  };

  const title = t("title", { step: stepNumber });
  const c = light
    ? {
        root: "text-[#171719]",
        muted: "text-black/55",
        rule: "border-black/10",
        link: "text-[#171719] decoration-black/25 hover:decoration-black",
        form: "rounded-xs border border-black/[0.06] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.05),0_24px_50px_-28px_rgba(0,0,0,0.3)] sm:p-10",
        input: "text-[#171719] placeholder:text-black/30",
        inputRule: "border-black/15 focus:border-[var(--pf-accent,#116DFF)]",
        error: "text-red-600",
        button: btnInk,
        alert: "border-red-300 bg-red-50 text-red-700",
      }
    : {
        root: "text-[#FAFAFA]",
        muted: "text-[#8C8E99]",
        rule: "border-white/10",
        link: "text-[#FAFAFA] decoration-white/30 hover:decoration-white",
        form: "border border-white/10 p-6 sm:p-10",
        input: "text-[#FAFAFA] placeholder:text-white/30",
        inputRule: "border-white/20 focus:border-[#FAFAFA]",
        error: "text-red-300",
        button: btnPaper,
        alert: "border-red-400/40 bg-red-500/10 text-red-200",
      };
  const field = (hasError?: boolean) =>
    cn(
      "w-full border-0 border-b bg-transparent px-0 py-3 font-geist text-base focus:outline-hidden focus:ring-0 transition-colors",
      c.input,
      hasError ? "border-red-400 focus:border-red-300" : c.inputRule,
    );
  const label = cn("block font-geist text-[11px] uppercase tracking-[0.12em]", c.muted);

  return (
    <div ref={containerRef} id="lead-form" className={cn("mx-auto max-w-[1440px]", c.root)}>
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Left: heading + estimate */}
        <div className="lg:col-span-5">
          <Eyebrow dark={!light} section className="mb-5">
            {stepLabel(locale, title) ?? t("estimatedPrice")}
          </Eyebrow>
          <h2 className={cn("section-title tracking-[-0.03em] text-balance", light && "text-titleInk")}>
            {splitStep(title).text}
          </h2>
          <p className={cn("section-desc mt-6 max-w-md font-geist", c.muted)}>{t("subtitle")}</p>

          {/* Estimated price — desktop only (mobile uses sticky bar breakdown) */}
          {estimatedPrice > 0 && (
            <div className={cn("mt-12 hidden border-t pt-6 md:block", c.rule)}>
              <p className={cn("font-geist text-[11px] uppercase tracking-[0.12em]", c.muted)}>{t("estimatedPrice")}</p>
              <p className="mt-2 font-outfit text-[72px] font-light leading-none tracking-[-0.04em] tabular-nums">
                <Price>{formatEuro(estimatedPrice, locale)}</Price>
              </p>
            </div>
          )}

          {bookingHref && !submitted && (
            <div className={cn("mt-12 border-t pt-6", c.rule)}>
              <p className={cn("font-geist text-sm", c.muted)}>{t("talkFirst")}</p>
              <Link
                href={bookingHref}
                className={cn("group mt-3 inline-flex items-center gap-2 font-geist text-sm underline underline-offset-4 transition-colors", c.link)}
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                {t("bookInstead")}
              </Link>
            </div>
          )}
        </div>

        {/* Right: form */}
        <div className="lg:col-span-7">
          {message?.type === "error" && (
            <div
              role="alert"
              className={cn("mb-6 flex items-start gap-3 border p-4", c.alert)}
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="font-geist text-sm">{message.text}</p>
            </div>
          )}

          {submitted ? (
            <ThankYouCard name={submitted.name} email={submitted.email} bookingHref={bookingHref} light={light} />
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className={c.form}>
              {/* Honeypot */}
              <div className="hidden" aria-hidden="true">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <fieldset disabled={isSubmitting} className="grid gap-8 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className={label}>
                    {t("name")} *
                  </label>
                  <input
                    {...register("name")}
                    id="name"
                    type="text"
                    maxLength={100}
                    placeholder={t("namePlaceholder")}
                    className={field(!!errors.name)}
                  />
                  {errors.name && <p className={cn("mt-2 font-geist text-xs", c.error)}>{tErrors("name")}</p>}
                </div>

                <div>
                  <label htmlFor="email" className={label}>
                    {t("email")} *
                  </label>
                  <input
                    {...register("email")}
                    id="email"
                    type="email"
                    placeholder={t("emailPlaceholder")}
                    className={field(!!errors.email)}
                  />
                  {errors.email && <p className={cn("mt-2 font-geist text-xs", c.error)}>{tErrors("email")}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="company" className={label}>
                    {t("company")}
                  </label>
                  <input
                    {...register("company")}
                    id="company"
                    type="text"
                    maxLength={200}
                    placeholder={t("companyPlaceholder")}
                    className={field()}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="projectDescription" className={label}>
                    {t("description")}
                  </label>
                  <textarea
                    {...register("projectDescription")}
                    id="projectDescription"
                    rows={4}
                    maxLength={2000}
                    placeholder={t("descriptionPlaceholder")}
                    className={cn(field(), "resize-none")}
                  />
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={isSubmitting}
                className={cn(c.button, "mt-10 w-full justify-between sm:w-auto sm:min-w-[260px]")}
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("submitting")}
                  </span>
                ) : (
                  <>
                    {t("submit")}
                    <ArrowBox dark={light} />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function ThankYouCard({
  name,
  email,
  bookingHref,
  light = false,
}: {
  name: string;
  email: string;
  bookingHref?: string;
  light?: boolean;
}) {
  const t = useTranslations("PricingLeadForm.thankYou");
  const locale = useLocale();

  return (
    <div
      className={cn(
        "p-8 sm:p-12",
        light
          ? "rounded-xs bg-white text-[#171719] shadow-[0_1px_2px_rgba(0,0,0,0.05),0_24px_50px_-28px_rgba(0,0,0,0.3)]"
          : "border border-white/10",
      )}
    >
      <CheckCircle2 className="mb-8 h-10 w-10 text-[var(--pf-accent,#10b981)]" strokeWidth={1.25} aria-hidden="true" />
      <h3 className="font-outfit text-[32px] font-light leading-tight tracking-[-0.02em] sm:text-[40px]">
        {t("title", { name })}
      </h3>
      <p className={cn("mt-4 max-w-md font-geist", light ? "text-black/55" : "text-[#8C8E99]")}>
        {t.rich("body", {
          email,
          strong: (chunks) => <strong className={cn("font-normal", light ? "text-[#171719]" : "text-[#FAFAFA]")}>{chunks}</strong>,
        })}
      </p>
      <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
        {bookingHref && (
          <Link href={bookingHref} className={light ? btnInk : btnPaper}>
            <Calendar className="h-4 w-4" aria-hidden="true" />
            {t("bookCall")}
          </Link>
        )}
        <Link
          href={`/${locale}`}
          className={cn(
            "font-geist text-sm underline underline-offset-4 transition-colors",
            light ? "text-black/55 decoration-black/20 hover:text-[#171719]" : "text-[#8C8E99] decoration-white/20 hover:text-[#FAFAFA]",
          )}
        >
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
