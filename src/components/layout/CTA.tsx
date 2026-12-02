"use client";

import { useRef, useState, useEffect, FormEvent } from "react";
import Image from "next/image";
import { useRouter } from "@/i18n/routing";
import { CheckCircle2, AlertCircle, Loader2, Clock, Info } from "lucide-react";
import { gsap } from "@/lib/utils/animation";
import { useGSAP } from "@gsap/react";
import { useInView } from "react-intersection-observer";
import { submitRequest } from "@/lib/actions/submitRequest";
import { useRecaptcha } from "@/components/providers/RecaptchaProvider";
import { useTranslations, useLocale } from "next-intl";
import { SectionDotField, CardCornerSquares } from "@/components/ui/SectionDecor";


export default function CTA() {
  const t = useTranslations("CTA");
  const locale = useLocale();
  const { execute: executeRecaptcha } = useRecaptcha();

  // Email form state
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEmailValid, setIsEmailValid] = useState<boolean | null>(null);
  const [loadingStep, setLoadingStep] = useState<string>("");
  const [retryAfter, setRetryAfter] = useState<number>(0);
  const [message, setMessage] = useState<{
    text: string;
    type: "success" | "error" | "info" | "warning";
    errorCode?: string;
    isRetryable?: boolean;
  } | null>(null);

  const router = useRouter();

  // Animation refs
  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { ref: sectionInViewRef, inView } = useInView({
    threshold: 0.1,
    triggerOnce: true,
  });

  // Real-time email validation
  useEffect(() => {
    if (email.trim() === "") {
      setIsEmailValid(null);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    setIsEmailValid(emailRegex.test(email));
  }, [email]);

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

  // Handle form submission
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (isSubmitting) return;

    if (!email.trim()) {
      setMessage({ text: "Please enter your email address", type: "error" });
      setTimeout(() => setMessage(null), 4000);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setMessage({ text: "Please enter a valid email address", type: "error" });
      setTimeout(() => setMessage(null), 4000);
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    setLoadingStep("Validating...");

    try {
      // Same server action as the Hero form, so the same reCAPTCHA action name.
      const recaptchaToken = await executeRecaptcha("hero_form");
      setLoadingStep("Processing...");

      const result = await submitRequest(
        email,
        honeypot,
        recaptchaToken ?? undefined,
        locale,
      );

      if (result.success) {
        setLoadingStep("Success!");

        const successMessage = result.queued
          ? "Success! Your request is being processed. Check your email in a few minutes."
          : `Success! Check your email at ${email}`;

        setMessage({
          text: successMessage,
          type: "success",
        });
        setEmail("");

        router.push("/booking?source=homepage-cta&type=form");
      } else {
        setLoadingStep("");

        const errorCode =
          "errorCode" in result
            ? result.errorCode || "UNKNOWN_ERROR"
            : "UNKNOWN_ERROR";
        const retryAfterVal =
          "retryAfter" in result ? result.retryAfter : undefined;
        const errorMessage =
          "error" in result
            ? result.error || "Something went wrong. Please try again."
            : "Something went wrong. Please try again.";
        const isRetryable =
          "isRetryable" in result ? (result.isRetryable ?? false) : false;

        let errorType: "error" | "warning" | "info" = "error";

        if (retryAfterVal) {
          setRetryAfter(retryAfterVal);
          errorType = "warning";
        }

        let errorText: string;

        switch (errorCode) {
          case "DUPLICATE_SUBMISSION":
            errorText = "You've already submitted! Check your email inbox.";
            errorType = "info";
            break;
          case "RATE_LIMIT_ERROR": {
            const minutes = Math.ceil((retryAfterVal || 3600) / 60);
            errorText = `Too many requests. Please try again in ${minutes} minute${minutes !== 1 ? "s" : ""}.`;
            break;
          }
          case "SERVICE_ERROR":
            errorText = errorMessage;
            break;
          case "VALIDATION_ERROR":
            errorText = errorMessage;
            break;
          case "BOT_DETECTED":
            errorText = "Request blocked by spam protection. Please refresh the page and try again.";
            break;
          default:
            errorText = `${errorMessage} [${errorCode}]`;
        }

        console.error("CTA form error:", { errorCode, errorMessage, isRetryable });

        setMessage({
          text: errorText,
          type: errorType,
          errorCode,
          isRetryable,
        });

        setIsSubmitting(false);

        if (!retryAfterVal) {
          setTimeout(() => setMessage(null), 10000);
        }
      }
    } catch (error) {
      console.error("CTA submission error:", error);
      setLoadingStep("");
      const errorMsg = error instanceof Error ? error.message : String(error);

      let friendlyMsg = "Network error. Please check your connection and try again.";
      if (errorMsg.includes("Failed to fetch") || errorMsg.includes("NetworkError")) {
        friendlyMsg = "Could not reach the server. Check your internet connection.";
      } else if (errorMsg.includes("timeout") || errorMsg.includes("Timeout")) {
        friendlyMsg = "Request timed out. Please try again.";
      } else if (errorMsg.includes("500") || errorMsg.includes("Internal Server")) {
        friendlyMsg = "Server error. The team has been notified. Please try again later.";
      }

      setMessage({
        text: friendlyMsg,
        type: "error",
        isRetryable: true,
      });
      setIsSubmitting(false);
      setTimeout(() => setMessage(null), 10000);
    }
  };

  // GSAP Animations
  useGSAP(
    () => {
      if (!sectionRef.current || !inView) return;

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      // Heading animation
      if (headingRef.current) {
        tl.fromTo(
          headingRef.current,
          { y: 40, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.8 },
        );
      }

      // Subtitle animation
      if (subtitleRef.current) {
        tl.fromTo(
          subtitleRef.current,
          { y: 30, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7 },
          "-=0.5",
        );
      }

      // Form animation
      if (formRef.current) {
        tl.fromTo(
          formRef.current,
          { y: 40, opacity: 0, scale: 0.95 },
          { y: 0, opacity: 1, scale: 1, duration: 0.7 },
          "-=0.4",
        );
      }

      return () => {
        tl.kill();
      };
    },
    { scope: sectionRef, dependencies: [inView] },
  );

  return (
    <section
      ref={(node) => {
        sectionRef.current = node;
        sectionInViewRef(node);
      }}
      className="relative overflow-hidden bg-white py-16 sm:py-20 md:py-24 lg:py-28"
    >
      <SectionDotField />

      <div className="relative z-10 px-page-9">
        {/* Main content container with rounded corners and background image */}
        <div className="relative max-w-5xl mx-auto">
          <CardCornerSquares />
        <div
          ref={contentRef}
          className="relative p-6 xs:p-8 sm:p-10 md:p-12 lg:p-14 overflow-hidden"
        >
          {/* Background Image */}
          <div className="absolute inset-0 z-0">
            <Image
              src="/Pictures/navegaid-ecommerce-experts-team.webp"
              alt="NAVEGaid Shopify development experts ready to help your business grow"
              fill
              className="object-cover"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 90vw, 1400px"
              loading="lazy"
            />
          </div>

          {/* Dark overlay for text contrast */}
          <div className="absolute inset-0 bg-bgDark opacity-70 z-1" />

          {/* Center-focused content */}
          <div className="relative z-10 max-w-4xl mx-auto text-center space-y-5 sm:space-y-6">
            {/* Heading */}
            <h2
              ref={headingRef}
              className="section-title text-white tracking-tight"
            >
              {t("title")}
            </h2>

            {/* Subtitle */}
            <p
              ref={subtitleRef}
              className="section-desc font-geist text-white max-w-2xl mx-auto"
            >
              {t("subtitle")}
            </p>

            {/* Email Form */}
            <form
              ref={formRef}
              onSubmit={handleSubmit}
              className="max-w-md mx-auto"
            >
              <div className="relative bg-white rounded-xs p-1 shadow-lg z-20">
                <div className="flex flex-row items-center w-full">
                  {/* Email Input */}
                  <div className="flex-1 min-w-0 flex items-center pl-3 sm:pl-4 pr-2">
                    <input
                      id="email-input-cta"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t("placeholder")}
                      className="w-full bg-transparent text-sm sm:text-base text-left text-bgDark placeholder:text-bgDark/80 focus:outline-hidden p-0 border-none outline-hidden ring-0 font-geist"
                      aria-label="Email address"
                      disabled={isSubmitting}
                    />

                    {/* Validation icon */}
                    {email && !isSubmitting && (
                      <div className="ml-2 shrink-0 animate-in fade-in zoom-in duration-200">
                        {isEmailValid ? (
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                        ) : (
                          <AlertCircle className="w-5 h-5 text-red-500" />
                        )}
                      </div>
                    )}
                  </div>

                  {/* Honeypot field */}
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
                    aria-label={isSubmitting ? loadingStep || t("submitting") : undefined}
                    className="shrink-0 min-w-11 h-11 px-4 sm:px-5 rounded-xs bg-bgDark text-white hover:bg-bgDark/85 disabled:opacity-70 transition-colors duration-200 flex items-center justify-center gap-1.5 text-sm sm:text-base font-geist font-medium whitespace-nowrap"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : retryAfter > 0 ? (
                      <>
                        <Clock className="w-4 h-4" />
                        <span>{Math.ceil(retryAfter / 60)}m</span>
                      </>
                    ) : (
                      t("submitButton")
                    )}
                  </button>
                </div>
              </div>
            </form>

            {/* Feedback Message - Inline (affects layout) */}
            {message && (
              <div className="mt-6 flex justify-center animate-in fade-in slide-in-from-top-2 duration-300">
                <div
                  className={`flex items-center gap-3 px-6 py-4 rounded-xs shadow-xl max-w-md w-full ${
                    message.type === "success"
                      ? "bg-green-50 text-green-800 border-2 border-green-300"
                      : message.type === "error"
                        ? "bg-red-50 text-red-800 border-2 border-red-300"
                        : message.type === "warning"
                          ? "bg-yellow-50 text-yellow-800 border-2 border-yellow-300"
                          : "bg-blue-50 text-blue-800 border-2 border-blue-300"
                  }`}
                >
                  {message.type === "success" && (
                    <CheckCircle2 className="w-6 h-6 shrink-0" />
                  )}
                  {message.type === "error" && (
                    <AlertCircle className="w-6 h-6 shrink-0" />
                  )}
                  {message.type === "warning" && (
                    <Clock className="w-6 h-6 shrink-0" />
                  )}
                  {message.type === "info" && (
                    <Info className="w-6 h-6 shrink-0" />
                  )}
                  <div className="flex flex-col items-start gap-1">
                    <p className="text-base font-geist font-semibold">
                      {message.text}
                    </p>
                    {retryAfter > 0 && (
                      <p className="text-sm font-geist opacity-75">
                        Retry in {Math.floor(retryAfter / 60)}:
                        {String(retryAfter % 60).padStart(2, "0")}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
