"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import { CALENDLY_URLS } from "@/lib/constants/calendly";
import {
  EMPTY_SEO_AUDIT_ANSWERS,
  SEO_AUDIT_STEPS,
  SEO_AUDIT_TOTAL_STEPS,
  type SeoAuditAnswers,
  type SeoAuditStep,
} from "@/lib/data/seoAuditForm";
// Loaded when the visitor continues, so zod stays out of the page (and of pages linking to it).
const loadSchemas = () => import("@/lib/schemas/seoAuditForm");
import { submitSeoAudit } from "@/lib/actions/submitSeoAudit";
import { useRecaptcha } from "@/components/providers/RecaptchaProvider";
import { useFormErrorText } from "@/lib/hooks/useFormErrorText";
import { leadOrigin } from "@/lib/utils/leadOrigin";

/**
 * Radix primitives are used directly rather than `@/components/ui/dialog`:
 * that wrapper hard-codes a brutalist panel and renders its own close button,
 * and this modal needs the SEO design's blurred overlay plus a close control
 * inside its own header row.
 */

/* ---------------------------------------------------------------- progress */

/** Chevron geometry and overlap, straight from the prototype. */
const PROGRESS_SEGMENTS = [
  "M186 8.05594L175.551 0H0V16H175.551L186 8.05594Z",
  "M366 8.05594L356.106 0H180L189.894 8L180 16H356.106L366 8.05594Z",
  "M546 8.05594L536.106 0H360L369.894 8L360 16H536.106L546 8.05594Z",
  "M726 8.05594L716.106 0H540L549.894 8L540 16H716.106L726 8.05594Z",
  "M906 8.05594L896.106 0H720L729.894 8L720 16H896.106L906 8.05594Z",
  "M1086 8.05594L1076.11 0H900L909.894 8L900 16H1076.11L1086 8.05594Z",
  "M1272 8.05594V0H1080L1090.21 8L1080 16H1272V8.05594Z",
] as const;

function StepProgress({ current }: { current: number }) {
  return (
    <div className="h-4 w-full shrink-0" aria-hidden>
      <svg
        className="block h-full w-full"
        viewBox="0 0 1272 16"
        preserveAspectRatio="none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {PROGRESS_SEGMENTS.map((d, index) => (
          <path
            key={d}
            d={d}
            fill={index <= current ? "#3B82F6" : "#E5E7EB"}
            style={{ transition: "fill 400ms" }}
          />
        ))}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ fields */

const UNDERLINE_FIELD =
  "w-full border-0 border-b-[2.5px] border-black bg-transparent pb-3 font-geist text-xl leading-[30px] text-[#0F1F20] outline-hidden transition-colors placeholder:text-textLight focus:border-accentBlue";

function QuestionHeading({
  number,
  children,
  required,
}: {
  number: number;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 md:gap-4">
      <span className="flex w-8 shrink-0 items-center justify-center rounded-tl-xs rounded-tr-xs rounded-br-xs rounded-bl-xs bg-[#0D1F1F] px-4 py-2 font-geist text-xl leading-[30px] text-white">
        {number}
      </span>
      <span className="font-outfit text-xl font-light leading-7 text-black md:text-2xl md:leading-9">
        {children}
        {required && <span className="sr-only">required</span>}
      </span>
    </div>
  );
}

function RadioList({
  name,
  options,
  value,
  onChange,
  labelFor,
}: {
  name: string;
  options: readonly string[];
  value: string;
  onChange: (next: string) => void;
  labelFor: (option: string) => string;
}) {
  return (
    <div className="flex w-full flex-col gap-2.5">
      {options.map((option) => {
        const selected = value === option;
        return (
          <label
            key={option}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-xs p-4 transition-colors",
              selected ? "bg-accentBlue/12" : "bg-[#4B5563]/12",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={selected}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border bg-[#E5E7EB]/45 peer-focus-visible:ring-2 peer-focus-visible:ring-[#3B82F6] peer-focus-visible:ring-offset-2",
                selected ? "border-accentBlue" : "border-[#5D5E61]",
              )}
            >
              {selected && (
                <span className="h-2 w-2 rounded-full bg-accentBlue" />
              )}
            </span>
            <span
              className={cn(
                "font-geist text-base md:text-lg",
                selected ? "text-accentBlue" : "text-[#5D5E61]",
              )}
            >
              {labelFor(option)}
            </span>
          </label>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------- modal */

type Status = "idle" | "submitting" | "done";
type StepDirection = "forward" | "backward";
type StepTransitionPhase = "idle" | "exiting" | "entering";

const STEP_FADE_DURATION = 140;

interface SeoAuditModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Id of the pricing card that opened the modal, sent with the lead. */
  plan?: string;
}

export function SeoAuditModal({ open, onOpenChange, plan }: SeoAuditModalProps) {
  const t = useTranslations("SeoAuditModal");
  const formErrorText = useFormErrorText();
  const { execute: executeRecaptcha } = useRecaptcha();

  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<SeoAuditAnswers>(
    EMPTY_SEO_AUDIT_ANSWERS,
  );
  const [status, setStatus] = useState<Status>("idle");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [stepDirection, setStepDirection] = useState<StepDirection>("forward");
  const [stepTransitionPhase, setStepTransitionPhase] =
    useState<StepTransitionPhase>("idle");

  const honeypotRef = useRef<HTMLInputElement>(null);
  const focusRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const stepAnimationFrameRef = useRef<number | null>(null);
  const stepTransitionTimeoutRef = useRef<number | null>(null);

  const step: SeoAuditStep = SEO_AUDIT_STEPS[stepIndex];
  const isContact = step.kind === "contact";
  const isFirst = stepIndex === 0;
  useEffect(() => {
    return () => {
      if (stepTransitionTimeoutRef.current !== null) {
        window.clearTimeout(stepTransitionTimeoutRef.current);
      }
      if (stepAnimationFrameRef.current !== null) {
        window.cancelAnimationFrame(stepAnimationFrameRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (open) {
      setStepTransitionPhase("idle");
      return;
    }

    if (stepTransitionTimeoutRef.current !== null) {
      window.clearTimeout(stepTransitionTimeoutRef.current);
      stepTransitionTimeoutRef.current = null;
    }
    if (stepAnimationFrameRef.current !== null) {
      window.cancelAnimationFrame(stepAnimationFrameRef.current);
      stepAnimationFrameRef.current = null;
    }
    setStepTransitionPhase("idle");
  }, [open]);

  const set = useCallback(
    <K extends keyof SeoAuditAnswers>(key: K, value: SeoAuditAnswers[K]) => {
      setAnswers((prev) => ({ ...prev, [key]: value }));
      setFieldError(null);
    },
    [],
  );

  // Lenis owns the scroll on desktop and does not observe Radix's scroll lock,
  // so the page keeps gliding behind the modal unless it is paused explicitly.
  useEffect(() => {
    const lenis = window.lenisInstance;
    if (!lenis) return;
    if (open) lenis.stop();
    else lenis.start();
    return () => lenis.start();
  }, [open]);

  // Fresh start after a completed submission; an accidental close mid-flow
  // keeps its answers.
  useEffect(() => {
    if (open) return;
    if (status !== "done") return;
    const reset = window.setTimeout(() => {
      setStepIndex(0);
      setAnswers(EMPTY_SEO_AUDIT_ANSWERS);
      setStatus("idle");
      setSubmitError(null);
      setFieldError(null);
    }, 200);
    return () => window.clearTimeout(reset);
  }, [open, status]);

  useEffect(() => {
    if (!open || status === "done") return;
    focusRef.current?.focus();
  }, [open, stepIndex, status]);

  const changeStep = useCallback(
    (nextIndex: number, direction: StepDirection) => {
      if (stepTransitionPhase !== "idle") return;

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setStepDirection(direction);
        setStepIndex(nextIndex);
        return;
      }

      if (stepTransitionTimeoutRef.current !== null) {
        window.clearTimeout(stepTransitionTimeoutRef.current);
      }
      if (stepAnimationFrameRef.current !== null) {
        window.cancelAnimationFrame(stepAnimationFrameRef.current);
      }

      setStepDirection(direction);
      setStepTransitionPhase("exiting");
      stepTransitionTimeoutRef.current = window.setTimeout(() => {
        stepTransitionTimeoutRef.current = null;
        setStepIndex(nextIndex);
        setStepTransitionPhase("entering");
        stepAnimationFrameRef.current = window.requestAnimationFrame(() => {
          stepAnimationFrameRef.current = window.requestAnimationFrame(() => {
            stepAnimationFrameRef.current = null;
            setStepTransitionPhase("idle");
          });
        });
      }, STEP_FADE_DURATION);
    },
    [stepTransitionPhase],
  );

  const goNext = async () => {
    if (isFirst) {
      const { websiteUrlSchema } = await loadSchemas();
      const parsed = websiteUrlSchema.safeParse(answers.websiteUrl);
      if (!parsed.success) {
        setFieldError(t("errors.websiteUrl"));
        return;
      }
      setAnswers((prev) => ({ ...prev, websiteUrl: parsed.data }));
    }
    setFieldError(null);
    changeStep(Math.min(stepIndex + 1, SEO_AUDIT_TOTAL_STEPS - 1), "forward");
  };

  const goBack = () => {
    setFieldError(null);
    setSubmitError(null);
    changeStep(Math.max(stepIndex - 1, 0), "backward");
  };

  const handleSubmit = async () => {
    if (status === "submitting") return;

    const { seoAuditFormSchema } = await loadSchemas();
    const contact = seoAuditFormSchema
      .pick({ name: true, email: true })
      .safeParse({ name: answers.name, email: answers.email });

    if (!contact.success) {
      const failed = contact.error.issues[0]?.path[0];
      setFieldError(
        failed === "email" ? t("errors.email") : t("errors.name"),
      );
      return;
    }

    setStatus("submitting");
    setSubmitError(null);

    try {
      const recaptchaToken = await executeRecaptcha("seo_audit");
      const result = await submitSeoAudit(
        { ...answers, plan },
        honeypotRef.current?.value,
        recaptchaToken ?? undefined,
        leadOrigin(),
      );

      if (result.success) {
        // The only lead path on /seo-package; GA4/Ads count it once a GTM tag listens for this event.
        window.dataLayer = window.dataLayer ?? [];
        window.dataLayer.push({ event: "seo_audit_submitted", plan });
        setStatus("done");
      } else {
        setStatus("idle");
        setSubmitError(formErrorText(result.errorCode, result.retryAfter));
      }
    } catch {
      setStatus("idle");
      setSubmitError(formErrorText());
    }
  };

  const stepNumber = stepIndex + 1;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-10000 bg-mfWhite/40 backdrop-blur-[6px] data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-10001 flex h-dvh w-screen max-w-none flex-col overflow-hidden bg-mfWhite data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-borderGray px-6 pt-3 pb-2">
            <div className="flex flex-col items-start gap-1">
              <DialogPrimitive.Title className="font-outfit text-base font-light text-[#1F2937]">
                {t("title")}
              </DialogPrimitive.Title>
              <p
                className="font-geist text-xs leading-[18px] text-[#5D5E61]"
              >
                {t("subtitle")}
              </p>
              <p className="sr-only" aria-live="polite">
                {status === "done"
                  ? t("thankYou.stepLabel")
                  : t("stepLabel", {
                      current: stepNumber,
                      total: SEO_AUDIT_TOTAL_STEPS,
                    })}
              </p>
            </div>
            <DialogPrimitive.Close
              className="flex h-11 w-11 items-center justify-center rounded-xs text-[#1F2937] transition-opacity hover:opacity-70 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#3B82F6] md:h-6 md:w-6"
              aria-label={t("close")}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden
              >
                <path
                  d="M12 4L4 12M4 4L12 12"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </DialogPrimitive.Close>
          </div>

          {status !== "done" && <StepProgress current={stepIndex} />}

          {/* Body */}
          <div
            className={cn(
              "flex flex-1 justify-center overflow-y-auto px-4 sm:px-8",
              isContact
                ? "items-start py-8 md:items-center md:py-0"
                : "items-center",
            )}
          >
            {status === "done" ? (
              <div className="mx-auto flex h-full max-w-[692px] flex-col items-center justify-center gap-10 text-center md:gap-16">
                <div className="flex flex-col items-center gap-4">
                  <h2 className="font-outfit text-4xl font-light leading-[49px] text-black md:text-[60px] md:leading-[73px]">
                    {t("thankYou.titleLine1")}
                    <br />
                    {t("thankYou.titleLine2")}
                  </h2>
                  <p className="max-w-[583px] font-geist text-lg text-black">
                    {t("thankYou.body")}
                  </p>
                </div>
                <a
                  href={CALENDLY_URLS.HENRY}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xs bg-[#0D1F1F] px-6 py-3 font-geist text-xl text-white transition-colors hover:bg-[#163030] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2"
                >
                  {t("thankYou.cta")}
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 13 13"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden
                  >
                    <path
                      d="M2.25 0.75H12V10.5M12 0.75L0.75 12"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </div>
            ) : (
              <div
                className={cn(
                  "mx-auto w-full max-w-[862px] transition-all ease-in-out motion-reduce:transition-none motion-reduce:translate-y-0 motion-reduce:opacity-100",
                  stepTransitionPhase === "idle"
                    ? "translate-y-0 opacity-100"
                    : stepDirection === "forward"
                      ? "-translate-y-10 opacity-0"
                      : "translate-y-10 opacity-0",
                )}
                style={{ transitionDuration: `${STEP_FADE_DURATION}ms` }}
              >
                <div className="flex w-full max-w-[862px] flex-col gap-8">
                  <QuestionHeading
                    number={stepNumber}
                    required={step.required && !isContact}
                  >
                    {t(`steps.${step.id}.label`)}
                  </QuestionHeading>

                  <div className="flex flex-col gap-8">
                  {step.kind === "text" && (
                    <div className="flex flex-col gap-2">
                      <label className="sr-only" htmlFor={`seo-${step.id}`}>
                        {t(`steps.${step.id}.label`)}
                      </label>
                      <input
                        id={`seo-${step.id}`}
                        ref={focusRef as React.RefObject<HTMLInputElement>}
                        type={step.id === "websiteUrl" ? "url" : "text"}
                        inputMode={step.id === "websiteUrl" ? "url" : "text"}
                        value={
                          answers[step.id as "websiteUrl" | "sells" | "mainGoal"]
                        }
                        onChange={(e) =>
                          set(
                            step.id as "websiteUrl" | "sells" | "mainGoal",
                            e.target.value,
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            goNext();
                          }
                        }}
                        placeholder={t(`steps.${step.id}.placeholder`)}
                        aria-invalid={fieldError ? true : undefined}
                        className={cn(
                          UNDERLINE_FIELD,
                          fieldError && "border-[#EE1F1F]",
                        )}
                      />
                    </div>
                  )}

                  {step.kind === "textarea" && (
                    <div className="flex flex-col gap-2">
                      <label className="sr-only" htmlFor={`seo-${step.id}`}>
                        {t(`steps.${step.id}.label`)}
                      </label>
                      <textarea
                        id={`seo-${step.id}`}
                        ref={focusRef as React.RefObject<HTMLTextAreaElement>}
                        rows={2}
                        value={answers.markets}
                        onChange={(e) => set("markets", e.target.value)}
                        placeholder={t(`steps.${step.id}.placeholder`)}
                        className={cn(UNDERLINE_FIELD, "resize-none")}
                      />
                      <p className="font-geist text-sm font-medium text-[#0F1F20]">
                        {t("enterHint")}
                      </p>
                    </div>
                  )}

                  {step.kind === "radio" && step.options && (
                    <>
                      <RadioList
                        name={step.id}
                        options={step.options}
                        value={
                          answers[
                            step.id as "revenueBand" | "seoProvider" | "platform"
                          ]
                        }
                        onChange={(next) =>
                          set(
                            step.id as
                              | "revenueBand"
                              | "seoProvider"
                              | "platform",
                            next,
                          )
                        }
                        labelFor={(option) =>
                          t(`options.${step.id}.${option}`)
                        }
                      />
                      {step.id === "platform" &&
                        answers.platform === "other" && (
                          <input
                            type="text"
                            value={answers.platformOther}
                            onChange={(e) =>
                              set("platformOther", e.target.value)
                            }
                            placeholder={t("steps.platform.otherPlaceholder")}
                            aria-label={t("steps.platform.otherPlaceholder")}
                            className={UNDERLINE_FIELD}
                          />
                        )}
                    </>
                  )}

                  {isContact && (
                    <div className="flex flex-col gap-10">
                      <ContactField
                        id="seo-name"
                        inputRef={focusRef as React.RefObject<HTMLInputElement>}
                        label={t("steps.contact.name")}
                        placeholder={t("steps.contact.namePlaceholder")}
                        value={answers.name}
                        onChange={(v) => set("name", v)}
                        required
                      />
                      <ContactField
                        id="seo-email"
                        type="email"
                        label={t("steps.contact.email")}
                        placeholder={t("steps.contact.emailPlaceholder")}
                        value={answers.email}
                        onChange={(v) => set("email", v)}
                        required
                      />
                      <ContactField
                        id="seo-phone"
                        type="tel"
                        label={t("steps.contact.phone")}
                        optionalLabel={t("steps.contact.optional")}
                        placeholder={t("steps.contact.phonePlaceholder")}
                        value={answers.phone}
                        onChange={(v) => set("phone", v)}
                      />
                    </div>
                  )}

                  {fieldError && (
                    <p className="font-geist text-sm text-[#EE1F1F]">
                      {fieldError}
                    </p>
                  )}

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-xs border border-red-200 bg-red-50 p-4 font-geist text-sm text-red-800"
                    >
                      {submitError}
                    </div>
                  )}
                  </div>

                  {/* Honeypot — invisible to people, irresistible to bots. */}
                  <input
                    ref={honeypotRef}
                    type="text"
                    name="company_website"
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden
                    className="pointer-events-none absolute h-0 w-0 opacity-0"
                  />

                  {/* Nav */}
                  <div className="mt-auto flex flex-col gap-3 pt-8 md:mt-0 md:pt-0">
                  <div
                    className={cn(
                      "-mx-4 flex items-center gap-2.5 px-4 py-3 sm:-mx-6 sm:px-6",
                      "md:mx-0 md:rounded-none md:bg-transparent md:px-0 md:py-0 md:shadow-none",
                      "justify-start",
                    )}
                  >
                    {!isFirst && (
                      <button
                        type="button"
                        onClick={goBack}
                        className="flex h-[54px] items-center justify-center rounded-xs bg-[#0D1F1F] px-6 py-3 font-geist text-xl leading-[30px] text-white transition-colors hover:bg-[#163030] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
                        aria-label={t("nav.previous")}
                      >
                        <ArrowLeft className="h-6 w-6 md:hidden" aria-hidden />
                        <span className="hidden md:inline">
                          {t("nav.previous")}
                        </span>
                      </button>
                    )}

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={isContact ? handleSubmit : goNext}
                        disabled={status === "submitting"}
                        className={cn(
                          "flex h-[54px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xs bg-[#0D1F1F] py-3 font-geist leading-[30px] text-white transition-colors hover:bg-[#163030] focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 disabled:opacity-60",
                          isContact
                            ? "min-w-[100px] px-4 text-base md:px-6 md:text-xl"
                            : "w-[100px] px-6 text-xl",
                        )}
                      >
                        {status === "submitting" && (
                          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                        )}
                        {isContact
                          ? status === "submitting"
                            ? t("nav.submitting")
                            : t("nav.submit")
                          : t("nav.next")}
                      </button>
                    </div>
                  </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ---------------------------------------------------------- contact fields */

function ContactField({
  id,
  label,
  optionalLabel,
  placeholder,
  value,
  onChange,
  type = "text",
  required,
  inputRef,
}: {
  id: string;
  label: string;
  optionalLabel?: string;
  placeholder: string;
  value: string;
  onChange: (next: string) => void;
  type?: string;
  required?: boolean;
  inputRef?: React.RefObject<HTMLInputElement>;
}) {
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <label
        htmlFor={id}
        className="font-outfit text-2xl font-light text-black"
      >
        {label}
        {required && <span className="text-[#EE1F1F]">*</span>}
        {optionalLabel && (
          <span className="ml-1 font-outfit text-xs font-normal text-textLight">
            {optionalLabel}
          </span>
        )}
      </label>
      <input
        id={id}
        ref={inputRef}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className={UNDERLINE_FIELD}
      />
    </div>
  );
}
