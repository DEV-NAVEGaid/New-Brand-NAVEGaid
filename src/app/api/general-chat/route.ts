import { NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import Anthropic from "@anthropic-ai/sdk";
import {
  type ChatMessage,
  type GeneralChatErrorCode,
  MAX_MESSAGE_CHARS,
  MAX_CONVERSATION_MESSAGES,
  MAX_USER_TURNS,
  MAX_TOKENS_OUT,
  checkAllLimits,
  getClientIpHash,
  isValidHistory,
  looksLikeAbuse,
  SYSTEM_PROMPT_EN,
  SYSTEM_PROMPT_DE,
  logger,
} from "@/lib/actions/generalChat";
import { verifyRecaptcha } from "@/lib/utils/recaptcha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Same key as the estimator chat, which runs on claude-haiku-5-5.
const MODEL = "claude-opus-5-5";

interface RequestBody {
  messages: ChatMessage[];
  locale: string;
  sessionId: string;
  recaptchaToken?: string | null;
}

function jsonError(code: GeneralChatErrorCode, message: string, status = 400) {
  return new Response(JSON.stringify({ type: "error", code, message }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export async function POST(req: NextRequest) {
  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return jsonError("bad_request", "Invalid request body.");
  }

  const { messages, locale, sessionId, recaptchaToken } = body;
  // The chat shows these messages as-is, so they follow the visitor's language.
  const t = await getTranslations({
    locale: locale === "de" ? "de" : "en",
    namespace: "ChatbotBubble.infoChat",
  });

  if (!isValidHistory(messages, MAX_CONVERSATION_MESSAGES * MAX_MESSAGE_CHARS)) {
    return jsonError("bad_request", t("errors.invalidConversation"));
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return jsonError("no_api_key", t("errors.unavailable"), 503);
  }

  const lastMessage = messages[messages.length - 1];
  if (!lastMessage || !lastMessage.content?.trim()) {
    return jsonError("empty_message", t("errors.emptyMessage"));
  }
  if (lastMessage.content.length > MAX_MESSAGE_CHARS) {
    return jsonError(
      "message_too_long",
      t("errors.messageTooLong", { max: MAX_MESSAGE_CHARS }),
    );
  }
  if (messages.length > MAX_CONVERSATION_MESSAGES) {
    return jsonError("conversation_too_long", t("errors.conversationTooLong"));
  }

  const userTurnCount = messages.filter((m) => m.role === "user").length;
  if (userTurnCount > MAX_USER_TURNS) {
    return jsonError(
      "conversation_too_long",
      t("errors.turnLimit", { max: MAX_USER_TURNS }),
    );
  }

  if (looksLikeAbuse(lastMessage.content)) {
    logger.warn("blocked_input: pre-filter", {
      sample: lastMessage.content.slice(0, 80),
    });
    return jsonError("blocked_input", t("errors.offTopic"));
  }

  const recap = await verifyRecaptcha(recaptchaToken, "general_chat");
  logger.info("recaptcha_verified", {
    passed: recap.passed,
    score: recap.score,
    confidence: recap.confidence,
    reason: recap.reason,
  });
  if (!recap.passed && recap.reason !== "service_error") {
    return jsonError("blocked_input", t("errors.browserCheckFailed"));
  }

  const ipHash = await getClientIpHash();
  const limit = await checkAllLimits(ipHash, sessionId || "anon");
  if (!limit.ok) {
    logger.warn("rate_limited", { reason: limit.reason, ipHash });
    return jsonError(
      "rate_limited",
      limit.reason === "global" ? t("errors.busy") : t("errors.tooManyMessages"),
      429,
    );
  }

  const client = new Anthropic({ apiKey });
  const systemText = locale === "de" ? SYSTEM_PROMPT_DE : SYSTEM_PROMPT_EN;

  // Cache breakpoints on the system prompt and the newest message: each turn
  // re-reads the prompt and the conversation so far at the cached rate.
  const messagesParam: Anthropic.MessageParam[] = messages.map((m, idx) =>
    idx === messages.length - 1
      ? {
          role: m.role,
          content: [{ type: "text", text: m.content, cache_control: { type: "ephemeral" } }],
        }
      : { role: m.role, content: m.content },
  );

  const sseHeaders = {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        const anthropicStream = client.messages.stream({
          model: MODEL,
          max_tokens: MAX_TOKENS_OUT,
          // Opus 5.5 always thinks; low effort keeps first-token latency chat-friendly.
          output_config: { effort: "low" },
          // Non-reversible hash, so Anthropic's abuse detection can tell clients apart.
          metadata: { user_id: ipHash },
          system: [{ type: "text", text: systemText, cache_control: { type: "ephemeral" } }],
          messages: messagesParam,
        });

        anthropicStream.on("text", (delta) => send({ type: "delta", text: delta }));
        const finalMessage = await anthropicStream.finalMessage();

        const u = finalMessage.usage;
        logger.info("usage", {
          ipHash,
          input: u.input_tokens,
          output: u.output_tokens,
          cache_read: u.cache_read_input_tokens ?? 0,
          cache_write: u.cache_creation_input_tokens ?? 0,
          stop_reason: finalMessage.stop_reason,
          turn: messages.length,
        });

        send(
          finalMessage.stop_reason === "refusal"
            ? { type: "error", code: "blocked_input", message: t("errors.offTopic") }
            : { type: "done" },
        );
        controller.close();
      } catch (err) {
        const status = err instanceof Anthropic.APIError ? err.status : undefined;
        logger.error("anthropic_error", err, { status });
        send(
          err instanceof Anthropic.RateLimitError
            ? { type: "error", code: "rate_limited", message: t("errors.busy") }
            : status === 401 || status === 402 || status === 403
              ? // Key rejected or credits spent: a retry can't help, so point to the contact form.
                { type: "error", code: "no_api_key", message: t("errors.unavailable") }
              : { type: "error", code: "unknown", message: t("errorMessage") },
        );
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: sseHeaders });
}
