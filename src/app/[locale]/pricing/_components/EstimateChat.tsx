"use client";
import { MessageText } from "@/components/chatbot/MessageText";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import type {
  ChatMessage,
  EstimateData,
  EstimatorErrorCode,
} from "@/lib/actions/estimatorChat";
import { MAX_USER_TURNS } from "@/lib/data/estimatorLimits";
import { useRecaptcha } from "@/components/providers/RecaptchaProvider";
import { getEstimatorSessionId } from "@/lib/utils/estimatorSession";

interface EstimateChatProps {
  onEstimateUpdate?: (data: EstimateData) => void;
  /** Optional initial messages for hydration from persisted state */
  initialMessages?: ChatMessage[];
  /** Called whenever the message list changes (for persistence) */
  onMessagesChange?: (messages: ChatMessage[]) => void;
  /**
   * Override for the "turn cap reached" hint text. When unset the component
   * uses its default translation (which points at the LeadForm on /pricing).
   * The bubble passes a bubble-appropriate string so the hint matches the
   * surrounding CTAs in that context.
   */
  limitReachedMessage?: string;
}

type StreamEvent =
  | { type: "delta"; text: string }
  | { type: "done"; estimate: EstimateData }
  | { type: "error"; code: EstimatorErrorCode; message: string };

export default function EstimateChat({
  onEstimateUpdate,
  initialMessages,
  onMessagesChange,
  limitReachedMessage,
}: EstimateChatProps = {}) {
  const t = useTranslations("Estimator");
  const tRecaptcha = useTranslations("RecaptchaNotice");
  const locale = useLocale();
  const { execute: executeRecaptcha } = useRecaptcha();

  const initialMessage: ChatMessage = {
    role: "assistant",
    content: t("chat.startMessage"),
  };

  const [messages, setMessages] = useState<ChatMessage[]>(
    initialMessages && initialMessages.length > 0
      ? initialMessages
      : [initialMessage],
  );

  useEffect(() => {
    onMessagesChange?.(messages);
  }, [messages, onMessagesChange]);

  const [input, setInput] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<EstimatorErrorCode | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [messages, isPending, streamingText]);

  const userTurnCount = messages.filter((m) => m.role === "user").length;
  const limitReached = userTurnCount >= MAX_USER_TURNS;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isPending || limitReached) return;

    setError(null);
    setErrorCode(null);
    const userMessage: ChatMessage = { role: "user", content: trimmed };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");

    const controller = new AbortController();
    abortRef.current = controller;
    setIsPending(true);
    setStreamingText(null);

    // A message that never got an answer goes back into the input, so nothing has to be retyped.
    const rollbackUserMessage = () => {
      setMessages((prev) => prev.filter((m) => m !== userMessage));
      setInput((current) => current || trimmed);
    };

    try {
      const recaptchaToken = await executeRecaptcha("estimator_chat");

      const response = await fetch("/api/estimator/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages,
          locale,
          sessionId: getEstimatorSessionId(),
          recaptchaToken,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errData = await response
          .json()
          .catch(() => ({ code: "unknown", message: t("chat.errorMessage") }));
        setError(errData.message || t("chat.errorMessage"));
        setErrorCode(errData.code || "unknown");
        rollbackUserMessage();
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let finalEstimate: EstimateData | null = null;
      let streamErr: { code: EstimatorErrorCode; message: string } | null = null;

      outer: while (true) {
        const { value, done: streamDone } = await reader.read();
        if (streamDone) break;
        buffer += decoder.decode(value, { stream: true });

        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const line = part.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          let event: StreamEvent;
          try {
            event = JSON.parse(jsonStr) as StreamEvent;
          } catch {
            continue;
          }
          if (event.type === "delta") {
            accumulated += event.text;
            setStreamingText(accumulated);
          } else if (event.type === "done") {
            finalEstimate = event.estimate;
            break outer;
          } else if (event.type === "error") {
            streamErr = { code: event.code, message: event.message };
            break outer;
          }
        }
      }

      if (streamErr) {
        setError(streamErr.message || t("chat.errorMessage"));
        setErrorCode(streamErr.code);
        rollbackUserMessage();
        return;
      }

      if (accumulated.trim()) {
        const withReply: ChatMessage[] = [
          ...nextMessages,
          { role: "assistant", content: accumulated },
        ];
        setMessages(withReply);
        if (finalEstimate && finalEstimate.lowEstimate > 0) {
          onEstimateUpdate?.(finalEstimate);
        }
      } else {
        // No text arrived and no explicit error — treat as unknown error
        setError(t("chat.errorMessage"));
        setErrorCode("unknown");
        rollbackUserMessage();
      }
    } catch (err) {
      const name = (err as { name?: string })?.name;
      if (name === "AbortError" || controller.signal.aborted) {
        rollbackUserMessage();
      } else {
        setError(t("chat.errorMessage"));
        setErrorCode("unknown");
        rollbackUserMessage();
      }
    } finally {
      setStreamingText(null);
      setIsPending(false);
    }
  };

  const handleAbort = () => {
    abortRef.current?.abort();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as React.FormEvent);
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
  };

  // Sized from the value rather than on keystrokes, so a cleared input shrinks
  // and a message put back after a failed send shows in full.
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const scrollH = textarea.scrollHeight;
    textarea.style.height = `${Math.min(scrollH, 160)}px`;
    textarea.style.overflowY = scrollH > 160 ? "auto" : "hidden";
  }, [input]);

  const handleRestart = () => {
    setMessages([initialMessage]);
    setInput("");
    setError(null);
    setErrorCode(null);
  };

  const AssistantAvatar = (
    <div className="w-7 h-7 rounded-full shrink-0 overflow-hidden mr-3 mt-0.5">
      <Image
        src="/navebot.svg"
        alt="NAVEbot"
        width={28}
        height={28}
        className="w-full h-full object-cover"
        unoptimized
      />
    </div>
  );

  const showTypingDots = isPending && streamingText === null;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* ── Limit strip ──────────────────────────────────────────────── */}
      <div className="px-4 py-2 border-b border-black/10 bg-[#FAFAFA] flex items-center justify-between gap-3 text-xs shrink-0">
        <p className="text-textGray leading-snug">
          {t("chat.limitExplainer", { max: MAX_USER_TURNS })}
        </p>
        <p
          aria-label={t("chat.messageCount", {
            count: userTurnCount,
            max: MAX_USER_TURNS,
          })}
          className={
            limitReached
              ? "font-semibold text-orange-500 whitespace-nowrap"
              : userTurnCount >= MAX_USER_TURNS - 2
                ? "font-medium text-orange-500/80 whitespace-nowrap"
                : "text-textGray/70 whitespace-nowrap"
          }
        >
          {t("chat.messageCount", {
            count: userTurnCount,
            max: MAX_USER_TURNS,
          })}
        </p>
      </div>

      {/* ── Messages ─────────────────────────────────────────────────── */}
      <div
        ref={messagesContainerRef}
        data-lenis-prevent
        className="flex-1 overflow-y-auto px-4 py-5 space-y-4 min-h-0 overscroll-contain"
      >
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && AssistantAvatar}
            <div
              className={`max-w-[78%] px-4 py-3 font-geist text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-[var(--pf-ink,#0D1F1F)] text-[#FAFAFA]"
                  : "bg-white border border-black/10 text-black/80"
              }`}
            >
              {msg.role === "assistant" ? (
                <MessageText text={msg.content} />
              ) : (
                msg.content
              )}
            </div>
          </div>
        ))}

        {/* Streaming assistant message (live) */}
        {streamingText !== null && (
          <div className="flex justify-start">
            {AssistantAvatar}
            <div className="max-w-[78%] px-4 py-3 font-geist text-sm leading-relaxed whitespace-pre-wrap bg-white border border-black/10 text-black/80">
              <MessageText text={streamingText} />
              <span
                className="inline-block w-[2px] h-[1em] align-[-2px] bg-gray-500 ml-0.5 animate-cursor-blink"
                aria-hidden
              />
            </div>
          </div>
        )}

        {/* Typing indicator — shown before first token arrives */}
        {showTypingDots && (
          <div className="flex justify-start items-center gap-2">
            {AssistantAvatar}
            <div className="bg-white border border-black/10 px-4 py-3">
              <span className="flex gap-1 items-center h-5">
                <span className="w-1.5 h-1.5 bg-black/40 animate-bounce [animation-delay:-0.3s]" />
                <span className="w-1.5 h-1.5 bg-black/40 animate-bounce [animation-delay:-0.15s]" />
                <span className="w-1.5 h-1.5 bg-black/40 animate-bounce" />
              </span>
            </div>
            <button
              type="button"
              onClick={handleAbort}
              aria-label={t("chat.abort")}
              className="text-xs text-textGray hover:text-gray-700 underline underline-offset-2"
            >
              {t("chat.abort")}
            </button>
          </div>
        )}

        {error && (
          <div className="flex justify-center">
            <div className="max-w-[90%] text-center bg-red-50 border border-red-200 px-4 py-3 space-y-2">
              <p className="text-sm text-red-600">{error}</p>
              {(errorCode === "no_api_key" || errorCode === "rate_limited") && (
                <Link
                  href={`/${locale}/booking`}
                  className="inline-block text-sm font-semibold text-bgDark underline underline-offset-2 hover:text-gray-700"
                >
                  {t("chat.bookCallInstead")}
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Input area ───────────────────────────────────────────────── */}
      <div className="border-t border-black/10 bg-white px-4 py-3 shrink-0">
        <form onSubmit={handleSubmit} className="flex items-end gap-3">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder={t("chat.placeholder")}
            rows={1}
            disabled={isPending || limitReached}
            className="flex-1 resize-none overflow-y-hidden border border-black/15 bg-[#FAFAFA] px-4 py-3 font-geist text-sm text-[#171719] placeholder:text-black/40 focus:outline-hidden focus:border-[var(--pf-ink,#0D1F1F)] disabled:opacity-50 transition-all"
          />
          <button
            type="submit"
            disabled={!input.trim() || isPending || limitReached}
            className="shrink-0 h-[46px] px-5 bg-[var(--pf-ink,#0D1F1F)] text-[#FAFAFA] font-geist text-sm transition-colors duration-200 hover:bg-black disabled:opacity-50 disabled:pointer-events-none inline-flex items-center justify-center"
          >
            {isPending ? (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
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
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </button>
        </form>
        <p className="text-center text-xs text-textGray mt-2">
          {limitReached
            ? limitReachedMessage ?? t("chat.limitReached")
            : t("chat.hint")}
        </p>
        <p className="text-center text-[10px] text-textGray/60 mt-1 leading-snug">
          {tRecaptcha("prefix")}{" "}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-textGray"
          >
            {tRecaptcha("privacy")}
          </a>{" "}
          {tRecaptcha("and")}{" "}
          <a
            href="https://policies.google.com/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-textGray"
          >
            {tRecaptcha("terms")}
          </a>{" "}
          {tRecaptcha("suffix")}
        </p>
      </div>

      {/* ── Restart ──────────────────────────────────────────────────── */}
      {messages.length > 2 && (
        <div className="px-4 pb-3 flex justify-center border-t border-black/10 pt-3 shrink-0">
          <button
            onClick={handleRestart}
            className="text-xs text-textGray hover:text-gray-600 underline underline-offset-2 transition-colors"
          >
            {t("chat.restart")}
          </button>
        </div>
      )}
    </div>
  );
}
