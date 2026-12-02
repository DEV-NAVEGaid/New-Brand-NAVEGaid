"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, ArrowUpRight, Check, CheckCircle2, Coins, KeyRound, Loader2 } from "lucide-react";
import { Link } from "@/i18n/routing";
import { enter } from "@/lib/utils/enter";
import { chatwootStatus, LIVE_CHAT_EVENT, loadChatwoot } from "@/components/chatbot/chatwoot";
import { submitPluginFeedback, type PluginFeedbackResult } from "@/lib/actions/submitPluginFeedback";
import { PLUGINS, REASONS, type PluginKey, type Reason } from "@/lib/schemas/pluginFeedback";

type FeedbackError = Extract<PluginFeedbackResult, { ok: false }>["error"];
type SendStatus = "idle" | "sending" | FeedbackError;
type ChatStatus = "idle" | "opening" | "failed";

const isError = (status: string): status is FeedbackError =>
  status === "invalid" || status === "rate_limited" || status === "unavailable";

interface PluginFeedbackProps {
  plugin: PluginKey;
  merchant: string | null;
  sig: string;
  initialReason: Reason | null;
  openChatOnLoad: boolean;
}

export default function PluginFeedback({ plugin, merchant, sig, initialReason, openChatOnLoad }: PluginFeedbackProps) {
  const t = useTranslations("PluginFeedbackPage");
  const locale = useLocale();
  const { name: pluginName, listingUrl } = PLUGINS[plugin];
  const store = merchant ?? t("yourStore");
  // Without a known store, admin.shopify.com asks the merchant to pick one.
  const adminUrl = merchant
    ? `https://admin.shopify.com/store/${merchant.replace(".myshopify.com", "")}`
    : "https://admin.shopify.com";

  const [reason, setReason] = useState<Reason | null>(initialReason);
  const [savedReason, setSavedReason] = useState<Reason | null>(null);
  const [status, setStatus] = useState<SendStatus>("idle");
  const [chat, setChat] = useState<ChatStatus>(openChatOnLoad ? "opening" : "idle");

  // The email's pill only preselects the reason; nothing is stored until Send.
  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reason) return;
    setStatus("sending");
    try {
      const result = await submitPluginFeedback({ plugin, merchant, sig, reason, details: "" });
      if (result.ok) setSavedReason(reason);
      setStatus(result.ok ? "idle" : result.error);
    } catch {
      setStatus("unavailable");
    }
  };

  const pickReason = (next: Reason) => {
    setReason(next);
    setStatus("idle");
  };

  // Opens the site's live chat with the store attached, so the agent knows who
  // to credit the tokens to.
  useEffect(() => {
    if (chat !== "opening") return;
    const open = () => {
      const chatwoot = window.$chatwoot;
      if (!chatwoot) return setChat("failed");
      try {
        chatwoot.setLocale(locale);
        chatwoot.setCustomAttributes({
          plugin,
          merchant: merchant ?? "unknown",
          uninstall_reason: reason ?? "none",
          offer: "winback_free_tokens",
        });
      } catch (error) {
        // Context is best-effort; never block the chat on it.
        console.warn("Chatwoot context push failed", error);
      }
      chatwoot.toggle("open");
      setChat("idle");
    };
    const onLiveChat = (event: Event) => {
      if ((event as CustomEvent<string>).detail === "failed") setChat("failed");
    };

    window.addEventListener("chatwoot:ready", open);
    window.addEventListener(LIVE_CHAT_EVENT, onLiveChat);
    loadChatwoot(locale);
    const status = chatwootStatus();
    if (status === "ready") open();
    else if (status === "failed") setChat("failed");
    const timeout = setTimeout(() => setChat((current) => (current === "opening" ? "failed" : current)), 10_000);

    return () => {
      clearTimeout(timeout);
      window.removeEventListener("chatwoot:ready", open);
      window.removeEventListener(LIVE_CHAT_EVENT, onLiveChat);
    };
  }, [chat, locale, plugin, merchant, reason]);

  const saved = savedReason !== null && savedReason === reason && status === "idle";

  return (
    <main className="screen-sections bg-white">
      <section className="bg-bgDark text-white px-3 sm:px-page-9 pt-28 pb-14 md:pt-36 md:pb-20">
        <div className="max-w-[1120px] mx-auto">
          <p className="enter-up font-geist-mono text-sm text-white/60" style={enter(0)}>
            {t("eyebrow", { plugin: pluginName })}
          </p>
          <h1
            className="enter-up mt-3 font-outfit font-light text-h3 sm:text-[52px] lg:text-[64px] leading-[1.05] tracking-tight max-w-[16ch] text-balance"
            style={enter(90)}
          >
            {savedReason ? t("titleSaved") : t("title")}
          </h1>
          <p
            className="enter-up section-desc mt-5 font-geist text-white/75 max-w-[58ch]"
            style={enter(180)}
          >
            {savedReason ? t("ledeSaved", { store }) : t("lede", { plugin: pluginName })}
          </p>
        </div>
      </section>

      <section className="px-3 sm:px-page-9 py-12 md:py-16 lg:py-20">
        <div className="max-w-[1120px] mx-auto grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
          <form onSubmit={send} className="enter-up min-w-0" style={enter(240)} noValidate>
            <fieldset disabled={status === "sending"}>
              <legend className="font-outfit text-xl sm:text-2xl font-light text-gray-900">{t("reasonsLabel")}</legend>
              <div className="mt-5 flex flex-wrap gap-2.5">
                {REASONS.map((option) => (
                  <label key={option} className="relative cursor-pointer">
                    <input
                      type="radio"
                      name="reason"
                      value={option}
                      checked={reason === option}
                      onChange={() => pickReason(option)}
                      className="peer sr-only"
                    />
                    <span className="inline-flex items-center gap-2 rounded-xs border border-borderGray px-4 py-2.5 font-geist text-[15px] text-gray-800 transition-colors duration-150 hover:border-gray-400 peer-checked:border-bgDark peer-checked:bg-bgDark peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-accentBlue/40 peer-focus-visible:ring-offset-2">
                      {reason === option && <Check className="w-4 h-4" aria-hidden="true" />}
                      {t(`reasons.${option}`)}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <button
                type="submit"
                disabled={!reason || status === "sending" || saved}
                className="inline-flex items-center justify-center gap-2 rounded-xs bg-bgDark px-6 py-3 font-geist text-white transition-colors duration-150 hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
              >
                {status === "sending" && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {status === "sending" ? t("sending") : t("submit")}
              </button>
              <p className="font-geist text-sm" aria-live="polite">
                {saved && (
                  <span className="inline-flex items-center gap-1.5 text-emeraldDark">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    {t("saved")}
                  </span>
                )}
                {isError(status) && (
                  <span className="inline-flex items-center gap-1.5 text-red-600">
                    <AlertCircle className="w-4 h-4" aria-hidden="true" />
                    {t(`errors.${status}`)}
                  </span>
                )}
              </p>
            </div>
          </form>

          <aside
            className="enter-up h-fit rounded-xs bg-bgDark p-7 text-white sm:p-8 lg:sticky lg:top-28"
            style={enter(320)}
            aria-labelledby="token-offer-title"
          >
            <span className="inline-flex items-center gap-1.5 rounded-xs bg-accentYellow px-3 py-1 font-geist text-xs font-semibold uppercase tracking-[0.08em] text-bgDark">
              <Coins className="w-3.5 h-3.5" aria-hidden="true" />
              {t("offer.badge")}
            </span>
            <h2 id="token-offer-title" className="mt-5 font-outfit text-2xl sm:text-h4 font-light leading-tight">
              {t("offer.title")}
            </h2>
            <p className="mt-3 font-geist text-[15px] text-white/75 leading-relaxed">{t("offer.body", { store })}</p>
            <a
              href={adminUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xs border-2 border-white bg-blue-500 py-3.5 font-geist text-white transition-all duration-200 hover:border-blue-500 hover:bg-white hover:text-blue-500"
            >
              <KeyRound className="w-5 h-5" aria-hidden="true" />
              {t("offer.access")}
            </a>
            {chat === "failed" ? (
              <p className="mt-3 font-geist text-sm text-white/70" role="alert">
                {t("offer.chatFailed")}{" "}
                <Link href="/contact" className="font-semibold text-white underline underline-offset-2">
                  {t("offer.contact")}
                </Link>
              </p>
            ) : (
              <p className="mt-3 font-geist text-xs text-white/50">{t("offer.note")}</p>
            )}
            <div className="mt-7 border-t border-white/10 pt-6">
              <a
                href={listingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-geist text-sm text-white underline-offset-4 hover:underline"
              >
                {t("offer.reinstall", { plugin: pluginName })}
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
