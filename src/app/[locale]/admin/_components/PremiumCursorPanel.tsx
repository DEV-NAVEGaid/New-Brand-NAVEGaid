"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, Copy, ImageUp, Loader2, MousePointer2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CURSOR_MAX_SIZE, PREMIUM_ATTRIBUTE, type PremiumCursor } from "@/lib/schemas/premiumCursor";
import { Skeleton } from "./Skeleton";
import { cursorImage } from "./themeImageTools";
import { formatDate } from "./types";

interface PremiumCursorPanelProps {
  csrfToken: string;
  onLogout: () => void;
  onToast: (message: string) => void;
}

/** The enlarged preview, so the click point can be picked precisely. */
const ZOOM = 4;

type Draft = { file: File; url: string; width: number; height: number };
type Hotspot = { hotspotX: number; hotspotY: number };

const checkerboard = {
  backgroundImage:
    "linear-gradient(45deg,#e8e8e8 25%,transparent 25%),linear-gradient(-45deg,#e8e8e8 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e8e8e8 75%),linear-gradient(-45deg,transparent 75%,#e8e8e8 75%)",
  backgroundSize: "16px 16px",
  backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
};

/**
 * One cursor for every theme demo store. Stores load /api/premium-cursor/css, which gives each
 * section marked data-navegaid-premium this image as its cursor.
 */
export default function PremiumCursorPanel({ csrfToken, onLogout, onToast }: PremiumCursorPanelProps) {
  const csrfRef = useRef(csrfToken);
  csrfRef.current = csrfToken;
  const inputRef = useRef<HTMLInputElement>(null);

  const [cursor, setCursor] = useState<PremiumCursor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [hotspot, setHotspot] = useState<Hotspot>({ hotspotX: 0, hotspotY: 0 });
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const send = useCallback(
    async <T,>(method: "GET" | "POST" | "PUT" | "DELETE", body?: FormData | Hotspot): Promise<T> => {
      const res = await fetch("/api/admin/premium-cursor", {
        method,
        headers:
          method === "GET"
            ? undefined
            : { "X-CSRF-Token": csrfRef.current, ...(body && !(body instanceof FormData) && { "Content-Type": "application/json" }) },
        body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
        credentials: "same-origin",
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        onLogout();
        throw new Error("Session ended. Sign in again.");
      }
      if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
      return data as T;
    },
    [onLogout],
  );

  useEffect(() => {
    send<{ cursor: PremiumCursor | null }>("GET")
      .then(({ cursor }) => {
        setCursor(cursor);
        if (cursor) setHotspot({ hotspotX: cursor.hotspotX, hotspotY: cursor.hotspotY });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load the cursor"))
      .finally(() => setLoading(false));
  }, [send]);

  // Free the local preview URL when it's replaced or the panel closes.
  useEffect(() => () => {
    if (draft) URL.revokeObjectURL(draft.url);
  }, [draft]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    try {
      const prepared = await cursorImage(file, CURSOR_MAX_SIZE);
      setDraft({ ...prepared, url: URL.createObjectURL(prepared.file) });
      setHotspot({ hotspotX: 0, hotspotY: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "That file can't be used");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  // What the preview shows: the new image while one is waiting to be saved, else the saved one.
  const shown = draft
    ? { url: draft.url, width: draft.width, height: draft.height }
    : cursor
      ? { url: `/api/premium-cursor?v=${cursor.version}`, width: cursor.width, height: cursor.height }
      : null;

  const pickHotspot = (event: MouseEvent<HTMLButtonElement>) => {
    if (!shown) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setHotspot({
      hotspotX: Math.min(shown.width - 1, Math.max(0, Math.floor((event.clientX - rect.left) / ZOOM))),
      hotspotY: Math.min(shown.height - 1, Math.max(0, Math.floor((event.clientY - rect.top) / ZOOM))),
    });
  };

  const hotspotChanged = cursor !== null && (hotspot.hotspotX !== cursor.hotspotX || hotspot.hotspotY !== cursor.hotspotY);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      if (draft) {
        const body = new FormData();
        body.append("file", draft.file);
        body.append("hotspotX", String(hotspot.hotspotX));
        body.append("hotspotY", String(hotspot.hotspotY));
        setCursor((await send<{ cursor: PremiumCursor }>("POST", body)).cursor);
        setDraft(null);
        onToast("Cursor saved. Demo stores pick it up within 5 minutes.");
      } else {
        setCursor((await send<{ cursor: PremiumCursor }>("PUT", hotspot)).cursor);
        onToast("Click point saved");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Remove the premium cursor? Demo stores go back to their normal cursor.")) return;
    setSaving(true);
    try {
      await send("DELETE");
      setCursor(null);
      setDraft(null);
      setHotspot({ hotspotX: 0, hotspotY: 0 });
      onToast("Cursor removed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't remove the cursor");
    } finally {
      setSaving(false);
    }
  };

  const origin = typeof window === "undefined" ? "https://www.navegaid.com" : window.location.origin;
  const snippets = {
    link: `<link rel="stylesheet" href="${origin}/api/premium-cursor/css">`,
    section: `<section ${PREMIUM_ATTRIBUTE} class="...">`,
  };
  const copy = async (key: keyof typeof snippets) => {
    try {
      await navigator.clipboard.writeText(snippets[key]);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setError("Couldn't copy. Select the text and copy it by hand.");
    }
  };

  if (loading) return <Skeleton className="h-80 w-full rounded-lg" />;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-ops-line bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-outfit text-base font-light">Premium cursor</h3>
            <p className="mt-0.5 max-w-xl text-xs text-ops-muted">
              One cursor for every theme demo store. It appears over the sections marked as premium, in the live preview on
              the detail page and on the store itself. Resized to fit {CURSOR_MAX_SIZE}×{CURSOR_MAX_SIZE}px and saved as PNG.
            </p>
          </div>
          {cursor && (
            <p className="text-xs text-ops-muted">
              Last saved {formatDate(cursor.updatedAt)} by {cursor.updatedBy}
            </p>
          )}
        </div>

        {error && <p className="mt-4 rounded-md bg-[#B42318]/[0.07] px-3 py-2 text-sm text-[#B42318]">{error}</p>}

        <div className="mt-5 grid gap-6 md:grid-cols-[auto_1fr]">
          {/* Enlarged image: click to set where the cursor points */}
          <div className="space-y-2">
            {shown ? (
              <button
                type="button"
                onClick={pickHotspot}
                className="relative block cursor-crosshair rounded-md border border-ops-line"
                style={{ ...checkerboard, width: shown.width * ZOOM + 2, height: shown.height * ZOOM + 2 }}
                aria-label="Set the click point"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shown.url} alt="" width={shown.width * ZOOM} height={shown.height * ZOOM} className="[image-rendering:pixelated]" draggable={false} />
                <span
                  aria-hidden
                  className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#B42318] shadow"
                  style={{ left: hotspot.hotspotX * ZOOM + ZOOM / 2 + 1, top: hotspot.hotspotY * ZOOM + ZOOM / 2 + 1 }}
                />
              </button>
            ) : (
              <div className="flex size-[258px] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-ops-line text-sm text-ops-muted">
                <MousePointer2 className="h-6 w-6" strokeWidth={1.5} />
                No cursor yet
              </div>
            )}
            {shown && (
              <p className="font-mono text-[11px] text-ops-muted">
                {shown.width} × {shown.height}px · click point {hotspot.hotspotX}, {hotspot.hotspotY}
              </p>
            )}
          </div>

          <div className="space-y-4">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/webp,image/svg+xml,image/jpeg"
              className="sr-only"
              aria-label="Choose a cursor image"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={saving}>
                <ImageUp className="h-4 w-4" />
                {cursor || draft ? "Choose another image" : "Choose image"}
              </Button>
              {cursor && !draft && (
                <Button type="button" variant="outline" size="sm" onClick={remove} disabled={saving}>
                  <Trash2 className="h-4 w-4" />
                  Remove
                </Button>
              )}
            </div>
            <p className="text-xs text-ops-muted">PNG or SVG with a transparent background works best.</p>

            {shown && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-ops-ink">Click point</p>
                <p className="text-xs text-ops-muted">Click the enlarged image where the tip should be, or pick a preset.</p>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setHotspot({ hotspotX: 0, hotspotY: 0 })}>
                    Top-left
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setHotspot({ hotspotX: Math.floor(shown.width / 2), hotspotY: Math.floor(shown.height / 2) })}
                  >
                    Center
                  </Button>
                </div>
              </div>
            )}

            {shown && (
              <div
                className="flex h-24 items-center justify-center rounded-md border border-dashed border-ops-line bg-ops-paper text-sm text-ops-muted"
                style={{ cursor: `url("${shown.url}") ${hotspot.hotspotX} ${hotspot.hotspotY}, auto` }}
              >
                Move the mouse here to try it
              </div>
            )}

            {(draft || hotspotChanged) && (
              <div className="flex gap-2">
                <Button type="button" onClick={save} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {draft ? "Save cursor" : "Save click point"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => {
                    setDraft(null);
                    setHotspot(cursor ? { hotspotX: cursor.hotspotX, hotspotY: cursor.hotspotY } : { hotspotX: 0, hotspotY: 0 });
                  }}
                >
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-ops-line bg-white p-5">
        <h3 className="font-outfit text-base font-light">Set up a theme</h3>
        <p className="mt-0.5 text-xs text-ops-muted">Once per Shopify theme. After that, new uploads here reach every store on their own.</p>
        <ol className="mt-4 space-y-4 text-sm">
          {(
            [
              ["link", "1. In layout/theme.liquid, add this line inside <head>:"],
              ["section", `2. Give each premium section the ${PREMIUM_ATTRIBUTE} attribute, next to its "Premium" badge:`],
            ] as const
          ).map(([key, label]) => (
            <li key={key} className="space-y-1.5">
              <p>{label}</p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-md bg-ops-paper px-3 py-2 font-mono text-xs">{snippets[key]}</code>
                <Button type="button" variant="outline" size="sm" onClick={() => copy(key)} aria-label={`Copy step ${key === "link" ? 1 : 2}`}>
                  {copied === key ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
