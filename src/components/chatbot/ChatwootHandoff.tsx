"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { chatwootStatus, LIVE_CHAT_EVENT, loadChatwoot } from "./chatwoot";

export interface AiTranscriptMessage {
  role: "user" | "assistant";
  content: string;
}

interface ChatwootHandoffProps {
  onClose: () => void;
  // Transcript from the AI chats (estimator/info) forwarded to the agent as
  // contact attributes so they pick up where the AI left off.
  aiTranscript?: AiTranscriptMessage[];
  // Which AI chat the visitor came from, for filtering in the agent inbox.
  aiSource?: "estimate" | "info" | null;
}

export default function ChatwootHandoff({
  onClose,
  aiTranscript,
  aiSource,
}: ChatwootHandoffProps) {
  const t = useTranslations("ChatbotBubble.handoff");
  const locale = useLocale();
  const pathname = usePathname();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let fallbackId: ReturnType<typeof setTimeout> | undefined;

    const closeOurBubbleOnce = (() => {
      let fired = false;
      return () => {
        if (fired || cancelled) return;
        fired = true;
        setState("ready");
        onClose();
      };
    })();

    const open = () => {
      const chatwoot = window.$chatwoot;
      if (!chatwoot || cancelled) return;
      try {
        chatwoot.setLocale(locale);
        const attributes: Record<string, string> = {
          handoff_page: pathname || "/",
          ai_source: aiSource ?? "none",
        };
        if (aiTranscript && aiTranscript.length > 0) {
          // Keep the last 6 turns, 400 chars each, so the agent sees the gist.
          attributes.ai_transcript = aiTranscript
            .slice(-6)
            .map((m) => `${m.role === "user" ? "Visitor" : "AI"}: ${m.content.slice(0, 400)}`)
            .join("\n\n")
            .slice(0, 3500);
        }
        chatwoot.setCustomAttributes(attributes);
      } catch (error) {
        // Context is best-effort; never block the handoff on it.
        console.warn("Chatwoot context push failed", error);
      }
      chatwoot.toggle("open");
      // chatwoot:opened normally closes our bubble; this covers a slow iframe.
      fallbackId = setTimeout(closeOurBubbleOnce, 1500);
    };

    const onLiveChat = (event: Event) => {
      if ((event as CustomEvent<string>).detail === "failed" && !cancelled) setState("error");
    };

    window.addEventListener("chatwoot:opened", closeOurBubbleOnce);
    window.addEventListener(LIVE_CHAT_EVENT, onLiveChat);
    loadChatwoot(locale);

    const status = chatwootStatus();
    if (status === "ready") {
      open();
    } else if (status === "failed") {
      setState("error");
    } else {
      window.addEventListener("chatwoot:ready", open, { once: true });
      timeoutId = setTimeout(() => {
        if (chatwootStatus() !== "ready" && !cancelled) setState("error");
      }, 10_000);
    }

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      clearTimeout(fallbackId);
      window.removeEventListener("chatwoot:ready", open);
      window.removeEventListener("chatwoot:opened", closeOurBubbleOnce);
      window.removeEventListener(LIVE_CHAT_EVENT, onLiveChat);
    };
    // Effect runs once on mount; props are captured intentionally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);

  return (
    <div className="flex flex-col flex-1 items-center justify-center px-6 py-10 text-center gap-4">
      {state === "loading" && (
        <>
          <svg className="w-8 h-8 animate-spin text-gray-500" fill="none" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          <p className="text-sm text-gray-600">{t("connecting")}</p>
        </>
      )}

      {state === "ready" && (
        <p className="text-sm text-gray-600">{t("connected")}</p>
      )}

      {state === "error" && (
        <>
          <p className="text-sm text-gray-600">{t("error")}</p>
          <Link
            href={`/${locale}/contact`}
            className="text-sm font-semibold text-bgDark underline underline-offset-2"
          >
            {t("contactUs")}
          </Link>
        </>
      )}
    </div>
  );
}
