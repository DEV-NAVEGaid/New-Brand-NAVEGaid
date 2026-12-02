// Shared loader for the self-hosted Chatwoot widget. The handoff view loads
// it on click; the bubble also loads it on page load for visitors who already
// have a Chatwoot session, so an agent's reply reaches them after a reload.

interface ChatwootApi {
  toggle(state?: "open" | "close"): void;
  setLocale(locale: string): void;
  setCustomAttributes(attributes: Record<string, string>): void;
}

declare global {
  interface Window {
    $chatwoot?: ChatwootApi;
    chatwootSDK?: { run(config: { websiteToken: string; baseUrl: string }): void };
    chatwootSettings?: {
      hideMessageBubble?: boolean;
      position?: "left" | "right";
      locale?: string;
      type?: "standard" | "expanded_bubble";
    };
  }
}

// The website token is public by design (it ships in every visitor's
// browser), so it lives here rather than in an env var.
const CHATWOOT_BASE_URL = "https://cs.navegaid.com";
const CHATWOOT_WEBSITE_TOKEN = "C9SAyGTFa9VkZ1sSpyYz5fdx";

/** Window event the bubble and handoff listen to: "opened" | "closed" | "failed". */
export const LIVE_CHAT_EVENT = "navegaid:livechat";

let status: "idle" | "loading" | "ready" | "failed" = "idle";

export function chatwootStatus() {
  return status;
}

/** Chatwoot sets this cookie the first time its widget loads for a visitor. */
export function hasChatwootSession(): boolean {
  return document.cookie.split("; ").some((c) => c.startsWith("cw_conversation="));
}

function emit(detail: "opened" | "closed" | "failed") {
  window.dispatchEvent(new CustomEvent(LIVE_CHAT_EVENT, { detail }));
}

/** Injects the SDK once per page load. Safe to call repeatedly. */
export function loadChatwoot(locale: string): void {
  if (status !== "idle") return;
  status = "loading";

  // Our orange bubble is the only launcher: Chatwoot's stays hidden and the
  // widget shows only when opened through the handoff (or an unread reply).
  window.chatwootSettings = { hideMessageBubble: true, position: "right", locale, type: "standard" };
  window.addEventListener("chatwoot:ready", () => {
    status = "ready";
  });
  window.addEventListener("chatwoot:opened", () => emit("opened"));
  window.addEventListener("chatwoot:closed", () => emit("closed"));

  const script = document.createElement("script");
  script.src = `${CHATWOOT_BASE_URL}/packs/js/sdk.js`;
  script.async = true;
  script.onload = () => {
    window.chatwootSDK?.run({ websiteToken: CHATWOOT_WEBSITE_TOKEN, baseUrl: CHATWOOT_BASE_URL });
  };
  script.onerror = () => {
    status = "failed";
    emit("failed");
  };
  document.head.appendChild(script);
}
