"use client";

import { useState, useEffect } from "react";
import { useRouter } from "@/i18n/routing";
import { useForm } from "react-hook-form";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Info,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import { submitContactForm } from "@/lib/actions/submitContactForm";
import { useTranslations, useLocale } from "next-intl";
import type { ContactFormData } from "@/lib/schemas/contactForm";
import { lazyZodResolver } from "@/lib/utils/lazyZodResolver";
import { useRecaptcha } from "@/components/providers/RecaptchaProvider";
import { useFormErrorText } from "@/lib/hooks/useFormErrorText";
import { leadOrigin } from "@/lib/utils/leadOrigin";

interface MessageState {
  text: string;
  type: "success" | "error" | "info" | "warning";
  errorCode?: string;
  isRetryable?: boolean;
}

const resolver = lazyZodResolver<ContactFormData>(() =>
  import("@/lib/schemas/contactForm").then((m) => m.contactFormSchema),
);

export default function ContactFormSection() {
  const router = useRouter();
  const locale = useLocale();
  const { execute: executeRecaptcha } = useRecaptcha();

  const tForm = useTranslations("ContactPage.form");
  const tErrors = useTranslations("FormErrors");
  const formErrorText = useFormErrorText();
  const tRecaptcha = useTranslations("RecaptchaNotice");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<ContactFormData>({
    resolver,
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      businessName: "",
      industry: "",
      project: "",
      message: "",
    },
    mode: "onChange",
  });

  const [honeypot, setHoneypot] = useState("");
  const [message, setMessage] = useState<MessageState | null>(null);
  const [retryAfter, setRetryAfter] = useState(0);
  const [projectChoice, setProjectChoice] = useState("");
  const [projectOther, setProjectOther] = useState("");

  const watchMessage = watch("message");

  // Countdown timer for rate limiting
  useEffect(() => {
    if (retryAfter <= 0) return;

    const interval = setInterval(() => {
      setRetryAfter((prev) => {
        if (prev <= 1) {
          setMessage(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [retryAfter]);

  const onSubmit = async (data: ContactFormData) => {
    setMessage(null);

    try {
      const recaptchaToken = await executeRecaptcha("contact_form");
      const result = await submitContactForm(
        data,
        honeypot,
        recaptchaToken ?? undefined,
        locale,
        leadOrigin(),
      );

      if (result.success) {
        setMessage({
          text: tForm("success"),
          type: "success",
        });

        reset();
        setProjectChoice("");
        setProjectOther("");
        router.push("/booking?source=contact-form&type=form");
      } else {
        const errorCode =
          "errorCode" in result
            ? result.errorCode || "UNKNOWN_ERROR"
            : "UNKNOWN_ERROR";
        const retryAfterVal =
          "retryAfter" in result ? result.retryAfter : undefined;
        // The server's message is English, so it only goes to the log; the visitor gets FormErrors.
        const errorMessage = "error" in result ? result.error : undefined;
        const isRetryable =
          "isRetryable" in result ? (result.isRetryable ?? false) : false;

        let errorType: "error" | "warning" | "info" = "error";

        if (retryAfterVal) {
          setRetryAfter(retryAfterVal);
          errorType = "warning";
        }
        if (errorCode === "DUPLICATE_SUBMISSION") errorType = "info";

        const errorText = formErrorText(errorCode, retryAfterVal);

        console.error("Contact form error:", {
          errorCode,
          errorMessage,
          isRetryable,
        });

        setMessage({
          text: errorText,
          type: errorType,
          errorCode,
          isRetryable,
        });

        if (!retryAfterVal) {
          setTimeout(() => setMessage(null), 10000);
        }
      }
    } catch (error) {
      console.error("Contact form submission error:", error);
      const errorMsg = error instanceof Error ? error.message : String(error);
      const serverError =
        errorMsg.includes("500") || errorMsg.includes("Internal Server");

      setMessage({
        text: tErrors(serverError ? "service" : "network"),
        type: "error",
        isRetryable: true,
      });
      setTimeout(() => setMessage(null), 10000);
    }
  };

  const inputClassName =
    "w-full h-12 px-4 bg-white border border-black/10 rounded-xs font-geist text-[15px] text-gray-900 placeholder:text-gray-400 outline-hidden transition-[border-color,box-shadow] hover:border-black/20 focus:border-bgDark focus:ring-4 focus:ring-bgDark/5";
  const errorInputClassName =
    "w-full h-12 px-4 bg-white border border-red-400 rounded-xs font-geist text-[15px] text-gray-900 placeholder:text-gray-400 outline-hidden transition-[border-color,box-shadow] focus:border-red-500 focus:ring-4 focus:ring-red-100";
  const labelClassName = "block mb-2 font-geist text-[13px] font-medium text-gray-800";

  const projectOptions = tForm.raw("projectOptions") as string[];
  // The last option is "Other": picking it reveals a free-text field, sent as "Other: <text>".
  const otherOption = projectOptions[projectOptions.length - 1];
  const isOther = projectChoice === otherOption;
  const syncProject = (choice: string, other: string) => {
    const value =
      choice === otherOption ? (other.trim() ? `${choice}: ${other.trim()}` : choice) : choice;
    setValue("project", value, { shouldDirty: true, shouldValidate: true });
  };

  const statusIcon = (field: keyof ContactFormData, top = false) =>
    dirtyFields[field] && !isSubmitting ? (
      <div className={`absolute right-3 ${top ? "top-3" : "top-1/2 -translate-y-1/2"}`}>
        {errors[field] ? (
          <AlertCircle className="w-4 h-4 text-red-500" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
        )}
      </div>
    ) : null;

  return (
    <div className="bg-white px-6 pt-12 pb-16 sm:px-10 lg:px-12 lg:pt-36 xl:px-16">
      <div className="mx-auto w-full max-w-[560px]">
        <h2 className="section-title tracking-tight text-titleInk">
          {tForm("title")}
        </h2>
        <p className="section-desc mt-3 mb-10 font-geist text-gray-500">
          {tForm("subtitle")}
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <div className="grid gap-6 sm:grid-cols-2">
            {/* Name */}
            <div>
              <label htmlFor="contact-name" className={labelClassName}>
                {tForm("name")}*
              </label>
              <div className="relative">
                <input
                  id="contact-name"
                  type="text"
                  {...register("name")}
                  maxLength={100}
                  autoComplete="name"
                  className={errors.name ? errorInputClassName : inputClassName}
                  placeholder={tForm("namePlaceholder")}
                  disabled={isSubmitting}
                />
                {statusIcon("name")}
              </div>
              {errors.name && <p className="text-xs text-red-500 mt-1.5">{tErrors("name")}</p>}
            </div>

            {/* Email */}
            <div>
              <label htmlFor="contact-email" className={labelClassName}>
                {tForm("email")}*
              </label>
              <div className="relative">
                <input
                  id="contact-email"
                  type="email"
                  {...register("email")}
                  autoComplete="email"
                  className={errors.email ? errorInputClassName : inputClassName}
                  placeholder={tForm("emailPlaceholder")}
                  disabled={isSubmitting}
                />
                {statusIcon("email")}
              </div>
              {errors.email && <p className="text-xs text-red-500 mt-1.5">{tErrors("email")}</p>}
            </div>
          </div>

          {/* Project type: dropdown; "Other" reveals a free-text field */}
          <div>
            <label htmlFor="contact-project" className={labelClassName}>
              {tForm("project")} <span className="font-normal text-gray-400">{tForm("optional")}</span>
            </label>
            <div className="relative">
              <select
                id="contact-project"
                value={projectChoice}
                onChange={(e) => {
                  setProjectChoice(e.target.value);
                  syncProject(e.target.value, projectOther);
                }}
                disabled={isSubmitting}
                className={`${inputClassName} cursor-pointer appearance-none pr-10 ${projectChoice ? "" : "text-gray-400"}`}
              >
                <option value="">{tForm("projectPlaceholder")}</option>
                {projectOptions.map((option) => (
                  <option key={option} value={option} className="text-gray-900">
                    {option}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            </div>
            {isOther && (
              <input
                id="contact-project-other"
                type="text"
                aria-label={tForm("projectOtherPlaceholder")}
                value={projectOther}
                onChange={(e) => {
                  setProjectOther(e.target.value);
                  syncProject(projectChoice, e.target.value);
                }}
                maxLength={180}
                autoFocus
                className={`${errors.project ? errorInputClassName : inputClassName} mt-3`}
                placeholder={tForm("projectOtherPlaceholder")}
                disabled={isSubmitting}
              />
            )}
          </div>

          {/* Message */}
          <div>
            <label htmlFor="contact-message" className={labelClassName}>
              {tForm("message")}*
            </label>
            <div className="relative">
              <textarea
                id="contact-message"
                {...register("message")}
                maxLength={1000}
                rows={5}
                className={`${errors.message ? errorInputClassName : inputClassName} h-auto py-3 resize-y`}
                placeholder={tForm("messagePlaceholder")}
                disabled={isSubmitting}
              />
              {statusIcon("message", true)}
            </div>
            <div className="flex justify-between mt-1.5">
              {errors.message ? (
                <p className="text-xs text-red-500">{tErrors("message")}</p>
              ) : (
                <span />
              )}
              <p className="text-xs text-gray-400">
                {tForm("characterCount", { count: watchMessage?.length || 0 })}
              </p>
            </div>
          </div>

              {/* Honeypot field (hidden) */}
              <input
                type="text"
                name="website"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                style={{
                  position: "absolute",
                  left: "-9999px",
                  width: "1px",
                  height: "1px",
                  opacity: 0,
                }}
                aria-hidden="true"
              />

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting || retryAfter > 0}
                className="group flex h-14 w-full cursor-pointer items-center justify-between rounded-xs bg-bgDark pl-5 pr-2 font-geist text-[15px] text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex items-center gap-2">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {tForm("submitting")}
                    </>
                  ) : retryAfter > 0 ? (
                    <>
                      <Clock className="w-4 h-4" />
                      {tForm("retry")} {Math.ceil(retryAfter / 60)}m
                    </>
                  ) : (
                    tForm("submit")
                  )}
                </span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xs bg-white/10 transition-colors group-hover:bg-white group-hover:text-bgDark">
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>

              {/* reCAPTCHA attribution (required when badge is hidden) */}
              <p className="font-geist text-[11px] text-gray-400 leading-snug">
                {tRecaptcha("prefix")}{" "}
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-gray-600"
                >
                  {tRecaptcha("privacy")}
                </a>{" "}
                {tRecaptcha("and")}{" "}
                <a
                  href="https://policies.google.com/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-gray-600"
                >
                  {tRecaptcha("terms")}
                </a>{" "}
                {tRecaptcha("suffix")}
              </p>

              {/* Success/Error Message */}
              {message && (
                <div
                  className={`p-4 rounded-xs border ${
                    message.type === "success"
                      ? "bg-green-50 text-green-700 border-green-200"
                      : message.type === "error"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : message.type === "warning"
                          ? "bg-yellow-50 text-yellow-800 border-yellow-200"
                          : "bg-blue-50 text-blue-700 border-blue-200"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {message.type === "success" && (
                      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    {message.type === "error" && (
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    {message.type === "warning" && (
                      <Clock className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    {message.type === "info" && (
                      <Info className="w-5 h-5 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-geist font-medium">
                        {message.text}
                      </p>
                      {retryAfter > 0 && (
                        <p className="text-xs mt-1 opacity-75">
                          {tForm("retry")} {Math.floor(retryAfter / 60)}:
                          {String(retryAfter % 60).padStart(2, "0")}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </form>
      </div>
    </div>
  );
}
