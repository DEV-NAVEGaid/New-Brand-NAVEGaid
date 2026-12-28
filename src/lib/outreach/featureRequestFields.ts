/**
 * The feature request form's fields, shared by the preview page (previewPage.ts), the preview route's POST, the
 * store (featureRequests.ts) and the admin table. No server imports: the admin's client code loads it.
 */
export const CATEGORIES = ["design", "content", "feature", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<"en" | "de", Record<Category, string>> = {
  en: { design: "Design & look", content: "Text & content", feature: "New feature", other: "Other (your own)" },
  de: { design: "Design & Optik", content: "Texte & Inhalte", feature: "Neue Funktion", other: "Andere (eigene)" },
};

export const LIMITS = { name: 120, email: 200, category: 60, message: 2_000 } as const;
// Per preview, so a stuck script or a bored visitor can't fill the collection.
export const MAX_PER_PREVIEW = 30;
export const MAX_BODY_BYTES = 8_000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface FeatureRequestInput {
  name: string;
  email: string;
  category: Category;
  customCategory: string; // what the visitor typed when the category is "other"
  message: string;
}

export interface FeatureRequestDoc extends FeatureRequestInput {
  prospectId: string;
  business: string;
  token: string;
  createdAt: string;
}

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max) : "";

/** The form's fields, or why they can't be taken. `website` is a honeypot: people never see it. */
export function parseFeatureRequest(raw: unknown): { ok: true; data: FeatureRequestInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Invalid request." };
  const body = raw as Record<string, unknown>;
  if (clean(body.website, 200)) return { ok: false, error: "Invalid request." };
  const category = String(body.category ?? "") as Category;
  if (!CATEGORIES.includes(category)) return { ok: false, error: "Pick a category." };
  const data: FeatureRequestInput = {
    name: clean(body.name, LIMITS.name),
    email: clean(body.email, LIMITS.email),
    category,
    customCategory: category === "other" ? clean(body.customCategory, LIMITS.category) : "",
    message: clean(body.message, LIMITS.message),
  };
  if (category === "other" && !data.customCategory) return { ok: false, error: "Name your category." };
  if (data.message.length < 3) return { ok: false, error: "Write your request." };
  if (data.email && !EMAIL_RE.test(data.email)) return { ok: false, error: "Check the email address." };
  return { ok: true, data };
}

export interface FeatureRequestRow extends FeatureRequestInput {
  id: string;
  prospectId: string;
  business: string;
  createdAt: string;
}

