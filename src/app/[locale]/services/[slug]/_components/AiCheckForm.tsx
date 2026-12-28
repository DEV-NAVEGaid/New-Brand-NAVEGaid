"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRecaptcha } from "@/components/providers/RecaptchaProvider";
import { useRouter } from "@/i18n/routing";
import { submitContactForm } from "@/lib/actions/submitContactForm";
import { useFormErrorText } from "@/lib/hooks/useFormErrorText";
import { leadOrigin } from "@/lib/utils/leadOrigin";

/** ServicePages.aiReadiness.form, passed in by the page: the browser doesn't get that namespace. */
type Labels = Record<
  "store" | "storePlaceholder" | "name" | "email" | "submit" | "sending" | "success" | "note" | "storeError",
  string
>;
type FieldName = "store" | "name" | "email";

/** Asks for an AI readiness report. Lands in the admin's Contact form tab, where the check is run by hand. */
export default function AiCheckForm({ labels }: { labels: Labels }) {
  const id = useId();
  const locale = useLocale();
  const router = useRouter();
  const tErrors = useTranslations("FormErrors");
  const tRecaptcha = useTranslations("RecaptchaNotice");
  const errorText = useFormErrorText();
  const { execute } = useRecaptcha();
  const honeypot = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [errors, setErrors] = useState<Partial<Record<FieldName | "form", string>>>({});

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const value = (name: FieldName) => String(new FormData(form).get(name) ?? "").trim();

    // Loaded on submit: zod would otherwise come with every page that links here.
    const [{ contactFormSchema }, { websiteUrlSchema }] = await Promise.all([
      import("@/lib/schemas/contactForm"),
      import("@/lib/schemas/seoAuditForm"),
    ]);
    const store = websiteUrlSchema.safeParse(value("store"));
    const invalid: typeof errors = {};
    if (!store.success) invalid.store = labels.storeError;
    if (!contactFormSchema.shape.name.safeParse(value("name")).success) invalid.name = tErrors("name");
    if (!contactFormSchema.shape.email.safeParse(value("email")).success) invalid.email = tErrors("email");
    setErrors(invalid);
    if (!store.success || Object.keys(invalid).length > 0) {
      form.querySelector<HTMLInputElement>(`[name="${Object.keys(invalid)[0]}"]`)?.focus();
      return;
    }

    setState("sending");
    try {
      const result = await submitContactForm(
        {
          name: value("name"),
          email: value("email"),
          project: "AI readiness check",
          message: `AI readiness check for ${store.data}`,
        },
        honeypot.current?.value,
        (await execute("contact_form")) ?? undefined,
        locale,
        leadOrigin(),
      );
      if (result.success) {
        setState("sent");
        router.push("/booking?source=ai-readiness-check&type=form");
        return;
      }
      setErrors({
        form: errorText(
          "errorCode" in result ? result.errorCode : undefined,
          "retryAfter" in result ? result.retryAfter : undefined,
        ),
      });
    } catch {
      setErrors({ form: tErrors("network") });
    }
    setState("idle");
  };

  const field = (name: FieldName, props: React.ComponentProps<"input">) => (
    <div>
      <label htmlFor={`${id}-${name}`} className="mb-1.5 block font-geist text-sm font-medium text-titleInk">
        {labels[name]}
      </label>
      <input
        id={`${id}-${name}`}
        name={name}
        required
        disabled={state !== "idle"}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${id}-${name}-error` : undefined}
        className="w-full rounded-xs border border-black/45 px-4 py-3 font-geist text-base text-titleInk outline-hidden transition-[border-color,box-shadow] placeholder:text-black/55 focus:border-bgDark focus:ring-2 focus:ring-bgDark/20 aria-invalid:border-red-600"
        {...props}
      />
      {errors[name] && (
        <p id={`${id}-${name}-error`} className="mt-1.5 font-geist text-sm text-red-700">
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-5">
      {field("store", { type: "text", inputMode: "url", autoComplete: "url", autoCapitalize: "none", placeholder: labels.storePlaceholder })}
      {field("name", { type: "text", autoComplete: "name", maxLength: 100 })}
      {field("email", { type: "email", autoComplete: "email" })}
      {/* Bots fill it, people never see it. */}
      <input ref={honeypot} type="text" name="company_website" tabIndex={-1} autoComplete="off" aria-hidden className="sr-only" />

      <button
        type="submit"
        disabled={state !== "idle"}
        className="min-h-12 rounded-xs bg-bgDark px-6 font-geist text-base font-medium text-white transition-colors duration-200 hover:bg-[#134e4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bgDark disabled:opacity-60"
      >
        {state === "sending" ? labels.sending : labels.submit}
      </button>

      <p role="status" className="m-0 font-geist text-sm leading-relaxed text-black/60 empty:hidden">
        {state === "sent" ? labels.success : ""}
      </p>
      {errors.form && (
        <p role="alert" className="m-0 font-geist text-sm leading-relaxed text-red-700">
          {errors.form}
        </p>
      )}
      <p className="m-0 font-geist text-sm leading-relaxed text-black/60">{labels.note}</p>
      <p className="m-0 font-geist text-xs leading-relaxed text-black/55">
        {tRecaptcha("prefix")}{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">
          {tRecaptcha("privacy")}
        </a>{" "}
        {tRecaptcha("and")}{" "}
        <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline">
          {tRecaptcha("terms")}
        </a>{" "}
        {tRecaptcha("suffix")}
      </p>
    </form>
  );
}
