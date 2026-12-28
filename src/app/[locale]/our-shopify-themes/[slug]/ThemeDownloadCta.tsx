"use client";

import { useEffect, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, MailCheck } from "lucide-react";
import { Link } from "@/i18n/routing";

type Status =
  | { type: "idle" }
  | { type: "sending" }
  | { type: "sent"; email: string }
  | { type: "error"; message: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The section's anchor; the Free Download buttons and expired email links point here. */
const THEME_DOWNLOAD_ANCHOR = "free-download";
const EMAIL_INPUT_ID = "theme-download-email";

function goToForm() {
  const section = document.getElementById(THEME_DOWNLOAD_ANCHOR);
  if (!section) return;
  // Desktop scrolls through Lenis; a native scroll would be undone by it.
  if (window.lenisInstance) {
    window.lenisInstance.scrollTo(section, { offset: -(window.innerHeight - section.offsetHeight) / 2 });
  } else {
    section.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  document.getElementById(EMAIL_INPUT_ID)?.focus({ preventScroll: true });
}

/** On page load Lenis starts late and resets the scroll position, so wait for it (or give up and scroll natively). */
function goToFormOnLoad() {
  let tries = 0;
  const attempt = () => {
    if (window.lenisInstance || ++tries > 20) goToForm();
    else window.setTimeout(attempt, 100);
  };
  attempt();
}

// Same card as the QA scanner's "Upgrade to Starter" CTA (app.module.css .upgrade).
// The dots sit in their own layer so they can fade out towards the bottom.
const cardSurface =
  "relative isolate grid justify-items-center gap-3.5 overflow-hidden rounded-[28px] bg-[#12251e] " +
  "px-[clamp(20px,4vw,48px)] py-[clamp(28px,5vw,56px)] text-center font-geist text-white " +
  "shadow-[0_24px_64px_rgba(18,37,30,0.28)]";

function CardDots() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgba(208,213,221,0.14)_1px,transparent_1.2px)] bg-[length:10px_10px] [mask-image:linear-gradient(to_bottom,black,transparent_65%)]"
    />
  );
}
const heading = "m-0 max-w-[18ch] font-outfit text-[clamp(26px,3.6vw,44px)] font-semibold capitalize leading-[1.1] tracking-[-0.02em] text-white";
const body = "m-0 max-w-[46ch] text-[15px] leading-normal text-white/85";
const pill =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#2563eb] px-4 font-geist text-[13px] font-semibold leading-none text-white transition-colors hover:bg-[#1d4ed8] disabled:cursor-progress disabled:opacity-70 sm:px-[26px] sm:text-[15px]";

type Props = { slug: string; themeName: string };

/**
 * The free download CTA under the feature list: an email gets a 7-day download link.
 * Arriving from an expired email link (?download=expired) scrolls here and says so.
 */
export function ThemeDownloadSection({ slug, themeName }: Props) {
  const t = useTranslations("OurShopifyThemes.detail.download.modal");
  const locale = useLocale();
  const [expired, setExpired] = useState(false);
  const [status, setStatus] = useState<Status>({ type: "idle" });
  const noteId = "theme-download-privacy";

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("download") !== "expired") return;
    setExpired(true);
    url.searchParams.delete("download");
    window.history.replaceState(null, "", url);
    goToFormOnLoad();
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (!EMAIL_PATTERN.test(email)) return setStatus({ type: "error", message: t("invalidEmail") });

    setStatus({ type: "sending" });
    try {
      const response = await fetch("/api/themes/download-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Submitting is the request for the link; the note under the field says so.
        body: JSON.stringify({ slug, email, locale, deliveryConsent: true, marketingConsent: false }),
      });
      if (response.ok) return setStatus({ type: "sent", email });
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      setStatus({
        type: "error",
        message: error === "invalid" ? t("invalidEmail") : error === "rate_limited" ? t("rateLimited") : t("error"),
      });
    } catch {
      setStatus({ type: "error", message: t("error") });
    }
  };

  let content: ReactNode;
  if (status.type === "sent") {
    content = (
      <>
        <MailCheck aria-hidden className="size-11 stroke-[1.25] text-white" />
        <h2 className={heading}>{t("sentTitle")}</h2>
        <p className={body}>{t("sentBody", { email: status.email })}</p>
        <p className="m-0 text-[13px] text-white/60">{t("sentHint")}</p>
      </>
    );
  } else {
    content = (
      <>
        <h2 className={heading}>{t("title", { name: themeName })}</h2>
        <p className={body}>{expired ? t("expired") : t("subtitle")}</p>

        <form onSubmit={handleSubmit} noValidate className="mt-2 flex w-full max-w-[460px] flex-col gap-2.5">
          {/* The button sits inside the field, a few pixels from its edge. */}
          <div className="flex h-[52px] items-stretch gap-1 rounded-full border border-white/20 bg-white p-1 focus-within:ring-2 focus-within:ring-[#2563eb]/50">
            <label className="flex min-w-0 flex-1">
              <span className="sr-only">{t("emailLabel")}</span>
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                id={EMAIL_INPUT_ID}
                placeholder={t("placeholder")}
                aria-describedby={noteId}
                className="w-full min-w-0 rounded-full bg-transparent pl-4 pr-2 text-[15px] text-[#111] outline-none placeholder:text-[#666662] sm:pl-5"
              />
            </label>
            <button type="submit" disabled={status.type === "sending"} className={pill}>
              {status.type === "sending" && <Loader2 aria-hidden className="size-4 animate-spin" />}
              {status.type === "sending" ? (
                t("submitting")
              ) : (
                <>
                  <span className="sm:hidden">{t("submitShort")}</span>
                  <span className="hidden sm:inline">{t("submit")}</span>
                </>
              )}
            </button>
          </div>

          <p id={noteId} className="m-0 text-[12px] leading-relaxed text-white/60">
            {t("privacyNote")}{" "}
            <Link href="/privacy" className="text-white/85 underline underline-offset-2 hover:text-white">
              {t("privacy")}
            </Link>
            .
          </p>

          <p aria-live="polite" className="m-0 min-h-[1em] text-[13px] text-[#fca5a5]">
            {status.type === "error" ? status.message : ""}
          </p>
        </form>
      </>
    );
  }

  return (
    <section id={THEME_DOWNLOAD_ANCHOR} className="mx-auto max-w-[1440px] scroll-mt-28 px-5 pt-14 lg:px-16 lg:pt-24">
      <div className={cardSurface}>
        <CardDots />
        {content}
      </div>
    </section>
  );
}

/** The Free Download buttons: jump to the CTA and put the cursor in its email field. */
export function ThemeDownloadLink({ className, children }: { className: string; children: ReactNode }) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    goToForm();
  };
  return (
    <a href={`#${THEME_DOWNLOAD_ANCHOR}`} onClick={onClick} className={className}>
      {children}
    </a>
  );
}
