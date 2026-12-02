import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import {
  type ChatMessage,
  MAX_MESSAGE_CHARS,
  MAX_CONVERSATION_MESSAGES,
  MAX_USER_TURNS,
  MAX_TOKENS_OUT,
  DELIMITER,
  checkAllLimits,
  getClientIpHash,
  isValidHistory,
  looksLikeAbuse,
  parseResponse,
  SYSTEM_PROMPT_EN,
  SYSTEM_PROMPT_DE,
  logger,
} from "@/lib/actions/estimatorChat";
import { verifyRecaptcha } from "@/lib/utils/recaptcha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RequestBody {
  messages: ChatMessage[];
  locale: string;
  sessionId: string;
  recaptchaToken?: string | null;
}

type ErrorCode =
  | "no_api_key"
  | "rate_limited"
  | "message_too_long"
  | "conversation_too_long"
  | "empty_message"
  | "blocked_input"
  | "bad_request"
  | "unknown";

function jsonError(code: ErrorCode, message: string, status = 400) {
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

  if (!isValidHistory(messages, MAX_CONVERSATION_MESSAGES * MAX_MESSAGE_CHARS)) {
    return jsonError("bad_request", "Invalid conversation.");
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return jsonError(
      "no_api_key",
      "The estimator is not available right now. Please book a call instead.",
      503,
    );
  }

  const lastMessage = messages[messages.length - 1];
  if (!lastMessage || !lastMessage.content?.trim()) {
    return jsonError("empty_message", "Message is empty.");
  }
  if (lastMessage.content.length > MAX_MESSAGE_CHARS) {
    return jsonError(
      "message_too_long",
      `Please keep messages under ${MAX_MESSAGE_CHARS} characters.`,
    );
  }
  if (messages.length > MAX_CONVERSATION_MESSAGES) {
    return jsonError(
      "conversation_too_long",
      "This conversation has grown quite long — please request a quote to continue.",
    );
  }

  // User-facing turn cap: how many visitor messages have been sent (including
  // the one arriving in this request). Shown as a counter in the UI.
  const userTurnCount = messages.filter((m) => m.role === "user").length;
  if (userTurnCount > MAX_USER_TURNS) {
    return jsonError(
      "conversation_too_long",
      `You've reached the ${MAX_USER_TURNS}-message limit for this chat. Please continue to the quote request below.`,
    );
  }

  // Cheap pre-filter: reject obvious prompt-injection before spending any tokens
  if (looksLikeAbuse(lastMessage.content)) {
    logger.warn("blocked_input: pre-filter", {
      sample: lastMessage.content.slice(0, 80),
    });
    return jsonError(
      "blocked_input",
      "Please describe your project so I can help estimate it.",
    );
  }

  // reCAPTCHA verification (fails closed, including a missing token, unless
  // Google itself is unreachable)
  const recap = await verifyRecaptcha(recaptchaToken, "estimator_chat");
  logger.info("recaptcha_verified", {
    passed: recap.passed,
    score: recap.score,
    confidence: recap.confidence,
    reason: recap.reason,
  });
  if (!recap.passed && recap.reason !== "service_error") {
    return jsonError(
      "blocked_input",
      "We couldn't verify your browser — please try again or book a call directly.",
    );
  }

  const ipHash = await getClientIpHash();
  const limit = await checkAllLimits(ipHash, sessionId || "anon");
  if (!limit.ok) {
    logger.warn("rate_limited", { reason: limit.reason, ipHash });
    return jsonError(
      "rate_limited",
      limit.reason === "global"
        ? "The estimator is unusually busy today. Please book a call instead."
        : "Too many messages. Please wait a few minutes and try again.",
      429,
    );
  }

  const client = new Anthropic({ apiKey });
  const systemText = locale === "de" ? SYSTEM_PROMPT_DE : SYSTEM_PROMPT_EN;

  const messagesParam = messages.map((m, idx) => {
    if (idx === messages.length - 1) {
      return {
        role: m.role,
        content: [
          {
            type: "text" as const,
            text: m.content,
            cache_control: { type: "ephemeral" as const },
          },
        ],
      };
    }
    return { role: m.role, content: m.content };
  });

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

      // Delta-splitting state: stream text up to (but never past) the first
      // occurrence of DELIMITER. Keep a safety tail while searching so we never
      // leak a partial delimiter to the UI.
      let accumulated = "";
      let emitted = 0;
      let delimiterFound = false;

      try {
        const anthropicStream = client.messages.stream({
          model: "claude-haiku-5-5",
          max_tokens: MAX_TOKENS_OUT,
          // Haiku 5.5 thinks adaptively by default; medium keeps tier math and
          // the hidden ESTIMATE block reliable without slowing the chat down.
          output_config: { effort: "medium" },
          // Stop the model from hallucinating additional "Visitor:" / "User:"
          // turns beyond its own reply — saves a few output tokens per response.
          stop_sequences: ["\n\nVisitor:", "\n\nUser:"],
          // Forward a stable per-user id so Anthropic's abuse detection can
          // identify patterns attributable to specific clients. ipHash is
          // already a non-reversible SHA-256 prefix — safe to share.
          metadata: { user_id: ipHash },
          system: [
            {
              type: "text",
              text: systemText,
              cache_control: { type: "ephemeral" },
            },
          ],
          messages: messagesParam,
        });

        anthropicStream.on("text", (delta) => {
          accumulated += delta;
          if (delimiterFound) return;

          const idx = accumulated.indexOf(DELIMITER);
          if (idx >= 0) {
            if (idx > emitted) {
              send({ type: "delta", text: accumulated.slice(emitted, idx) });
              emitted = idx;
            }
            delimiterFound = true;
            return;
          }

          const safeEnd = Math.max(0, accumulated.length - DELIMITER.length);
          if (safeEnd > emitted) {
            send({ type: "delta", text: accumulated.slice(emitted, safeEnd) });
            emitted = safeEnd;
          }
        });

        const finalMessage = await anthropicStream.finalMessage();

        // If there was no delimiter, flush whatever we held back
        if (!delimiterFound && emitted < accumulated.length) {
          send({ type: "delta", text: accumulated.slice(emitted) });
          emitted = accumulated.length;
        }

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

        if (finalMessage.stop_reason === "refusal") {
          send({
            type: "error",
            code: "blocked_input",
            message:
              "I can't help with that — let's focus on scoping your project.",
          });
          controller.close();
          return;
        }

        const textBlock = finalMessage.content.find((b) => b.type === "text");
        const fullText =
          textBlock && textBlock.type === "text" ? textBlock.text : accumulated;
        const { estimate } = parseResponse(fullText);

        send({ type: "done", estimate });
        controller.close();
      } catch (err) {
        if (err instanceof Anthropic.RateLimitError) {
          logger.warn("anthropic_rate_limit", {
            status: err.status,
            request_id: err.headers?.get?.("request-id"),
          });
          send({
            type: "error",
            code: "rate_limited",
            message: "The estimator is unusually busy. Please try again shortly.",
          });
        } else if (err instanceof Anthropic.APIError) {
          logger.error("anthropic_api_error", err, {
            status: err.status,
            request_id: err.headers?.get?.("request-id"),
          });
          send({
            type: "error",
            code: "unknown",
            message: "Something went wrong. Please try again.",
          });
        } else {
          logger.error("estimator_unknown_error", err);
          send({
            type: "error",
            code: "unknown",
            message: "Something went wrong. Please try again.",
          });
        }
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: sseHeaders });
}
