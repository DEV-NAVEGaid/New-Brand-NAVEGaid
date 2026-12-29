"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircleMore } from "lucide-react";
import type { EstimateData, ChatMessage } from "@/lib/actions/estimatorChat";
import type { ChatMessage as GeneralChatMessage } from "@/lib/data/generalChatLimits";
import { hasChatwootSession, LIVE_CHAT_EVENT, loadChatwoot } from "./chatwoot";
import { NavebotMark } from "./NavebotMark";

const EstimateChat = dynamic(
  () =>
    import("@/app/[locale]/pricing/_components/EstimateChat").then(
      (m) => m.default,
    ),
  { loading: () => <ChatSkeleton /> },
);

const GeneralInfoChat = dynamic(() => import("./GeneralInfoChat"), {
  loading: () => <ChatSkeleton />,
});

const ChatwootHandoff = dynamic(() => import("./ChatwootHandoff"), {
  loading: () => <ChatSkeleton />,
});

function ChatSkeleton() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <svg className="w-6 h-6 animate-spin text-gray-400" fill="none" viewBox="0 0 24 24">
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
    </div>
  );
}

type View = "menu" | "estimate" | "info" | "handoff";

// Pages where the bubble should NOT render. Checked against the locale-stripped
// pathname, since URLs include /en or /de prefixes.
const SUPPRESSED_SEGMENTS = ["pricing", "admin"];

function shouldSuppress(pathname: string | null): boolean {
  if (!pathname) return false;
  const parts = pathname.split("/").filter(Boolean);
  // parts[0] is typically the locale; the page segment is parts[1]
  const segment = parts[1];
  return !!segment && SUPPRESSED_SEGMENTS.includes(segment);
}

export function ChatbotBubble() {
  const t = useTranslations("ChatbotBubble");
  const locale = useLocale();
  const pathname = usePathname();

  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<View>("menu");
  const [estimate, setEstimate] = useState<EstimateData | null>(null);

  // Persisted conversation state — lifted here so closing/reopening the bubble
  // or clicking back-to-menu does NOT wipe the chat and force the visitor to
  // re-ask (which would burn their 10/12 turn cap and waste API tokens).
  const [estimateMessages, setEstimateMessages] = useState<
    ChatMessage[] | undefined
  >(undefined);
  const [infoMessages, setInfoMessages] = useState<
    GeneralChatMessage[] | undefined
  >(undefined);

  // Tracks which AI chat the visitor used most recently so the Chatwoot handoff
  // forwards the right transcript to the live agent.
  const [lastAiSource, setLastAiSource] = useState<
    "estimate" | "info" | null
  >(null);

  // True while Chatwoot's panel is the active chat surface. Used to fade out
  // our bubble button so the corner has only one chat entry point at a
  // time. Driven by a custom event dispatched from ChatwootHandoff's
  // chatwoot:opened / chatwoot:closed listeners.
  const [isLiveChatOpen, setIsLiveChatOpen] = useState(false);
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail === "opened") setIsLiveChatOpen(true);
      else if (detail === "closed") setIsLiveChatOpen(false);
    };
    window.addEventListener(LIVE_CHAT_EVENT, handler);
    return () => window.removeEventListener(LIVE_CHAT_EVENT, handler);
  }, []);

  // On phones the bubble stays away from the first screen, where it covered the hero's own
  // button at some screen heights. It appears once the visitor scrolls.
  const [hasScrolled, setHasScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setHasScrolled(window.scrollY > window.innerHeight * 0.4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // A visitor who already talked to the team gets Chatwoot loaded (hidden) on
  // every page, so an agent's reply still surfaces after a reload instead of
  // waiting until they click "Connect with team" again.
  useEffect(() => {
    if (hasChatwootSession()) loadChatwoot(locale);
  }, [locale]);

  // Close the panel on route change. The bubble is mounted in the layout so
  // it survives client navigation; without this the (full-screen on mobile)
  // panel would hide the destination page after an in-chat link tap. Also
  // close any open Chatwoot panel; its launcher is hidden, so the widget
  // disappears entirely. No-op if Chatwoot never loaded this session.
  useEffect(() => {
    setIsOpen(false);
    window.$chatwoot?.toggle("close");
  }, [pathname]);

  // Handoff is a one-shot transition (visitor → Chatwoot), not an ongoing chat.
  // Whenever the bubble closes from handoff state — whether from the
  // chatwoot:opened event, the fallback timer, the mobile close button, or the
  // bubble toggle — reset the view so re-opening lands on the menu and
  // doesn't immediately re-trigger Chatwoot. Estimate/info chats are NOT reset
  // since their messages are persisted and the visitor likely wants to
  // resume them on re-open.
  useEffect(() => {
    if (!isOpen && view === "handoff") {
      setView("menu");
    }
  }, [isOpen, view]);

  if (shouldSuppress(pathname)) return null;

  const handleMenuSelect = (next: View) => {
    if (next === "estimate" || next === "info") setLastAiSource(next);
    setView(next);
  };

  const handleBack = () => {
    setView("menu");
  };

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label={isOpen ? t("close") : t("openBubble")}
        aria-expanded={isOpen}
        aria-hidden={isLiveChatOpen}
        tabIndex={isLiveChatOpen ? -1 : 0}
        className={`fixed bottom-6 max-md:bottom-20 right-6 z-overlay w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-200 ${
          isLiveChatOpen
            ? "opacity-0 pointer-events-none scale-90"
            : hasScrolled || isOpen
              ? "opacity-100 scale-100"
              : "opacity-100 scale-100 max-md:invisible max-md:opacity-0 max-md:scale-90"
        } ${
          isOpen
            ? "bg-gray-800 hover:bg-gray-700"
            : "bg-bgDark ring-1 ring-white/20 hover:scale-105"
        }`}
      >
        {isOpen ? (
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            className="text-white"
          >
            <path
              d="M18 6L6 18M6 6l12 12"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <MessageCircleMore aria-hidden className="size-7 text-white" strokeWidth={1.75} />
        )}
      </button>

      {/* Panel. Below xl the site header sits at z-9999 and covered the panel's own
          header (back and close) once the panel fills the screen, so it goes above it there. */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={t("panelLabel")}
          className="fixed z-overlay max-xl:z-10000 bg-white shadow-2xl border border-borderGray flex flex-col overflow-hidden
            bottom-24 right-6 w-[380px] h-[580px] rounded-xs
            max-md:inset-0 max-md:w-full max-md:h-full max-md:bottom-0 max-md:right-0 max-md:rounded-none"
        >
          {/* Header */}
          <div className="flex items-center gap-3 px-5 py-3 border-b border-borderGray bg-gray-50 shrink-0">
            {view !== "menu" && (
              <button
                type="button"
                onClick={handleBack}
                aria-label={t("back")}
                className="shrink-0 w-8 h-8 rounded-full hover:bg-gray-200 flex items-center justify-center text-gray-600 transition-colors"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M19 12H5M12 19l-7-7 7-7"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}
            {/* Chat views already show NAVEbot beside each reply. */}
            {view === "menu" && <NavebotMark className="shrink-0 w-9 h-9" />}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">
                {view === "menu" && t("header.menu")}
                {view === "estimate" && t("header.estimate")}
                {view === "info" && t("header.info")}
                {view === "handoff" && t("header.handoff")}
              </p>
              <p className="text-xs text-textGray">
                {view === "menu" ? t("subheader.menu") : t("subheader.chat")}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label={t("close")}
              className="shrink-0 w-11 h-11 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center text-gray-800 transition-colors md:hidden"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path
                  d="M18 6L6 18M6 6l12 12"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          {/* Body */}
          {view === "menu" && (
            <MenuView onSelect={handleMenuSelect} t={t} />
          )}

          {view === "estimate" && (
            <div className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 min-h-0 flex flex-col">
                <EstimateChat
                  onEstimateUpdate={setEstimate}
                  initialMessages={estimateMessages}
                  onMessagesChange={setEstimateMessages}
                  limitReachedMessage={
                    estimate && estimate.lowEstimate > 0
                      ? t("estimateChat.limitReachedWithEstimate")
                      : t("estimateChat.limitReachedNoEstimate")
                  }
                />
              </div>
              {estimate && estimate.lowEstimate > 0 && (
                <div className="border-t border-borderGray px-4 py-3 shrink-0 bg-gray-50">
                  <Link
                    href={`/${locale}/pricing?from=chatbot#custom`}
                    onClick={handleClose}
                    className="block w-full text-center rounded-xs bg-linear-to-br from-orange-500 to-orange-600 text-white font-semibold py-2.5 hover:from-orange-600 hover:to-orange-700 transition-all text-sm"
                  >
                    {t("continueToFullQuote")}
                  </Link>
                </div>
              )}
            </div>
          )}

          {view === "info" && (
            <GeneralInfoChat
              initialMessages={infoMessages}
              onMessagesChange={setInfoMessages}
            />
          )}

          {view === "handoff" && (
            <ChatwootHandoff
              onClose={handleClose}
              aiSource={lastAiSource}
              aiTranscript={
                lastAiSource === "estimate"
                  ? estimateMessages
                  : lastAiSource === "info"
                    ? infoMessages
                    : undefined
              }
            />
          )}
        </div>
      )}
    </>
  );
}

interface MenuViewProps {
  onSelect: (view: View) => void;
  t: ReturnType<typeof useTranslations<"ChatbotBubble">>;
}

function MenuView({ onSelect, t }: MenuViewProps) {
  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto px-5 py-6 bg-white">
      <h2 className="font-outfit font-light text-2xl text-bgDark mb-1">
        {t("intro")}
      </h2>
      <p className="text-sm text-textGray mb-6">{t("introSubtitle")}</p>

      <div className="flex flex-col gap-3">
        <MenuOption
          onClick={() => onSelect("estimate")}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <rect
                x="4"
                y="3"
                width="16"
                height="18"
                rx="2"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M8 7h8M8 11h8M8 15h5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          }
          iconBg="from-orange-500/20 to-orange-600/20"
          title={t("options.estimate.title")}
          description={t("options.estimate.description")}
        />
        <MenuOption
          onClick={() => onSelect("info")}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
              <path
                d="M12 8v4M12 16h.01"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          }
          iconBg="from-blue-500/20 to-indigo-600/20"
          title={t("options.info.title")}
          description={t("options.info.description")}
        />
        <MenuOption
          onClick={() => onSelect("handoff")}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H2v-2a4 4 0 013-3.87M16 3.13a4 4 0 010 7.75M8 11a4 4 0 110-8 4 4 0 010 8z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          }
          iconBg="from-emerald-500/20 to-green-600/20"
          title={t("options.connect.title")}
          description={t("options.connect.description")}
        />
      </div>
    </div>
  );
}

interface MenuOptionProps {
  onClick: () => void;
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  description: string;
}

function MenuOption({
  onClick,
  icon,
  iconBg,
  title,
  description,
}: MenuOptionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left flex items-start gap-3 rounded-xs border border-borderGray hover:border-gray-400 p-3 transition-colors bg-white hover:bg-gray-50"
    >
      <div
        className={`w-10 h-10 shrink-0 rounded-full bg-linear-to-br ${iconBg} flex items-center justify-center text-bgDark`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-bgDark">{title}</p>
        <p className="text-xs text-textGray leading-snug mt-0.5">
          {description}
        </p>
      </div>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        className="shrink-0 mt-3 text-gray-400 group-hover:text-gray-600 transition-colors"
      >
        <path
          d="M9 18l6-6-6-6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
