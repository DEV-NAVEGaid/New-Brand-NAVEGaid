// Shared estimator limits — importable from both server and client code.
// Keep this module free of server-only imports (next/headers,
// firebase-admin, node crypto, etc.) so it can be bundled into the client
// chat component.

export const MAX_MESSAGE_CHARS = 2000;

/** User-facing cap: how many messages the visitor can send in one chat session. */
export const MAX_USER_TURNS = 10;

/**
 * Defensive cap on the full messages[] array (initial assistant + MAX_USER_TURNS
 * user + MAX_USER_TURNS assistant = 21 in the normal case; 25 leaves headroom).
 */
export const MAX_CONVERSATION_MESSAGES = 25;

/** Includes Claude Haiku 5.5 adaptive thinking; visible replies stay ~55 words via the prompt. */
export const MAX_TOKENS_OUT = 4000;

export const DELIMITER = "\n---ESTIMATE---\n";
