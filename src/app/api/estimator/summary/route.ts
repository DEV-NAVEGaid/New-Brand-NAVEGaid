import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import {
  type ChatMessage,
  MAX_CONVERSATION_MESSAGES,
  MAX_MESSAGE_CHARS,
  checkAllLimits,
  getClientIpHash,
  isValidHistory,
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
  | "conversation_too_long"
  | "empty_conversation"
  | "blocked_input"
  | "bad_request"
  | "unknown";

function jsonError(code: ErrorCode, message: string, status = 400) {
  return Response.json({ code, message }, { status });
}

const SYSTEM_PROMPT_EN = `You write concise project briefs for a web development agency's sales team.

Given a project-scoping chat between a visitor and the estimator assistant, produce a clean 3-6 sentence brief written in FIRST PERSON from the visitor's perspective — as if the visitor themselves were filling out a project description form.

Rules:
- First person voice ("I want…", "My site needs…").
- Include every concrete detail mentioned: type of site/app, pages, features, integrations, content volume, timeline, budget cues, constraints.
- Do NOT include the estimated price, time range, or confidence score.
- Do NOT add marketing language, greetings, or meta-commentary.
- Plain prose — no bullet points, no headings.
- If the visitor only gave minimal info, keep the brief short rather than inventing details.
- Output ONLY the brief — nothing before or after.`;

const SYSTEM_PROMPT_DE = `Du schreibst prägnante Projektbriefings für das Vertriebsteam einer Webentwicklungsagentur.

Aus einem Projekt-Scoping-Chat zwischen einem Besucher und dem Schätz-Assistenten erstellst du ein klares Briefing in 3-6 Sätzen, geschrieben in der ERSTEN PERSON aus Sicht des Besuchers — so, als würde der Besucher selbst ein Projektbeschreibungsformular ausfüllen.

Regeln:
- Ich-Perspektive ("Ich möchte…", "Meine Seite braucht…").
- Alle konkreten Details aufnehmen: Art der Seite/App, Seiten, Funktionen, Integrationen, Inhaltsumfang, Zeitplan, Budgethinweise, Einschränkungen.
- Preisschätzung, Zeitrahmen oder Konfidenzwert NICHT einbeziehen.
- Keine Marketing-Sprache, keine Begrüßungen, keine Meta-Kommentare.
- Fließtext — keine Aufzählungszeichen, keine Überschriften.
- Wenn der Besucher nur wenige Angaben gemacht hat, halte das Briefing kurz, statt Details zu erfinden.
- Gib NUR das Briefing aus — nichts davor oder danach.`;

export async function POST(req: NextRequest) {
  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return jsonError("bad_request", "Invalid request body.");
  }

  const { messages, locale, sessionId, recaptchaToken } = body;

  if (!isValidHistory(messages, MAX_CONVERSATION_MESSAGES * MAX_MESSAGE_CHARS)) {
    return jsonError("empty_conversation", "No messages to summarize.");
  }
  if (messages.length > MAX_CONVERSATION_MESSAGES) {
    return jsonError(
      "conversation_too_long",
      "Conversation is too long to summarize.",
    );
  }
  const hasUserTurn = messages.some((m) => m.role === "user" && m.content.trim());
  if (!hasUserTurn) {
    return jsonError("empty_conversation", "No user messages to summarize.");
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return jsonError(
      "no_api_key",
      "The summarizer is not available right now.",
      503,
    );
  }

  const recap = await verifyRecaptcha(recaptchaToken, "estimator_summary");
  if (!recap.passed && recap.reason !== "service_error") {
    return jsonError(
      "blocked_input",
      "We couldn't verify your browser — please try again.",
    );
  }

  const ipHash = await getClientIpHash();
  const limit = await checkAllLimits(ipHash, sessionId || "anon");
  if (!limit.ok) {
    logger.warn("summary_rate_limited", { reason: limit.reason, ipHash });
    return jsonError(
      "rate_limited",
      "Too many requests. Please wait a few minutes and try again.",
      429,
    );
  }

  const client = new Anthropic({ apiKey });
  const systemText = locale === "de" ? SYSTEM_PROMPT_DE : SYSTEM_PROMPT_EN;

  const transcript = messages
    .map(
      (m) =>
        `${m.role === "user" ? "Visitor" : "Assistant"}: ${m.content.trim()}`,
    )
    .join("\n\n");

  try {
    const response = await client.messages.create({
      model: "claude-haiku-5-5",
      // Includes adaptive thinking tokens; the brief itself is 3-6 sentences.
      max_tokens: 2000,
      output_config: { effort: "low" },
      metadata: { user_id: ipHash },
      system: systemText,
      messages: [
        {
          role: "user",
          content: `Here is the project-scoping conversation:\n\n${transcript}\n\nWrite the brief now.`,
        },
      ],
    });

    const textBlock = response.content.find((b) => b.type === "text");
    const summary =
      textBlock && textBlock.type === "text" ? textBlock.text.trim() : "";

    if (!summary) {
      return jsonError("unknown", "Could not generate summary.", 500);
    }

    logger.info("summary_usage", {
      ipHash,
      input: response.usage.input_tokens,
      output: response.usage.output_tokens,
    });

    return Response.json({ summary });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      logger.warn("summary_anthropic_rate_limit", { status: err.status });
      return jsonError(
        "rate_limited",
        "The summarizer is busy. Please try again shortly.",
        429,
      );
    }
    if (err instanceof Anthropic.APIError) {
      logger.error("summary_anthropic_api_error", err, { status: err.status });
      return jsonError("unknown", "Something went wrong.", 500);
    }
    logger.error("summary_unknown_error", err);
    return jsonError("unknown", "Something went wrong.", 500);
  }
}
