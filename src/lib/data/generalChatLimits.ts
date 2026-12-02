// Client-safe limits and types for the general-info chatbot.
// Keep this module free of server-only imports (next/headers,
// firebase-admin, node crypto, etc.) so it can be bundled into client
// components.

export const MAX_MESSAGE_CHARS = 1500;
export const MAX_USER_TURNS = 12;
export const MAX_CONVERSATION_MESSAGES = 30;
/** Includes thinking tokens; visible replies stay ~60 words via the prompt. */
export const MAX_TOKENS_OUT = 4096;

export type GeneralChatErrorCode =
  | "no_api_key"
  | "rate_limited"
  | "message_too_long"
  | "conversation_too_long"
  | "empty_message"
  | "blocked_input"
  | "bad_request"
  | "unknown";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
