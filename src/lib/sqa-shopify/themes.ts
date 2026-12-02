import "server-only";
import { readThemeFiles, readThemes } from "./admin";
import { SqaError } from "./security";
import type { ShopifyTenant } from "./types";

export interface ThemeState {
  themeId: string;
  after: string | null;
  done: boolean;
  complete: boolean;
  bytes: number;
  files: { key: string; content: string; observedAt: string }[];
  notes: string[];
}

export async function startTheme(tenant: ShopifyTenant, requested: string | null): Promise<ThemeState> {
  const { themes } = await readThemes(tenant);
  const theme = themes.nodes.find((item) => requested ? item.id === requested : item.role === "MAIN");
  if (!theme) throw new SqaError(422, "The selected theme is unavailable for this shop.");
  return { themeId: theme.id, after: null, done: false, complete: true, bytes: 0, files: [], notes: [] };
}

export async function themePage(tenant: ShopifyTenant, state: ThemeState): Promise<ThemeState> {
  if (state.done) return state;
  const { theme } = await readThemeFiles(tenant, state.themeId, state.after);
  if (!theme) throw new SqaError(422, "The selected theme no longer exists.");
  const cap = 20 * 1024 * 1024;
  const files = [...state.files];
  const notes = [...state.notes];
  let bytes = state.bytes;
  let complete = state.complete;
  if (theme.files.userErrors.length) { complete = false; notes.push("Shopify could not return every selected theme file."); }
  for (const file of theme.files.nodes) {
    if (!/\.(liquid|json|css|js|html|txt|svg)$/i.test(file.filename)) continue;
    if (typeof file.body.content !== "string") { complete = false; notes.push(`Text body unavailable: ${file.filename}`); continue; }
    const size = Buffer.byteLength(file.body.content);
    if (bytes + size > cap) { complete = false; notes.push("Theme text exceeds the 20 MB inspection budget."); continue; }
    bytes += size;
    files.push({ key: `shopify-theme:${state.themeId.split("/").pop()}/${file.filename}`, content: file.body.content, observedAt: new Date().toISOString() });
  }
  if (theme.files.pageInfo.hasNextPage && (!theme.files.pageInfo.endCursor || theme.files.pageInfo.endCursor === state.after)) {
    throw new SqaError(502, "Shopify returned an invalid theme file cursor.");
  }
  return { ...state, after: theme.files.pageInfo.endCursor, done: !theme.files.pageInfo.hasNextPage, complete, bytes, files, notes: [...new Set(notes)] };
}

export function contentRules() {
  const read = (name: string): string[] => {
    if (!process.env[name]) return [];
    let value: unknown;
    try { value = JSON.parse(process.env[name]!); } catch { throw new SqaError(503, `${name} must be a JSON array of literal strings.`); }
    if (!Array.isArray(value) || value.length > 100 || value.some((item) => typeof item !== "string" || !item.trim() || item.length > 200)) {
      throw new SqaError(503, `${name} must contain at most 100 nonempty literal strings of at most 200 characters.`);
    }
    return [...new Set(value as string[])];
  };
  return { placeholderStrings: read("SQA_PLACEHOLDER_STRINGS"), disallowedWords: read("SQA_DISALLOWED_WORDS"), allowedWords: read("SQA_CONTENT_ALLOWLIST") };
}
