"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImageUp, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ThemeHighlight, ThemeScreenshot } from "@/lib/schemas/shopifyTheme";
import { moveItem } from "./ListEditor";

const MAX_HIGHLIGHTS = 3;

const EMPTY_HIGHLIGHT: ThemeHighlight = {
  image: { src: "", width: 0, height: 0 },
  title: { en: "", de: "" },
  body: { en: "", de: "" },
};

const textareaClass =
  "flex min-h-[72px] w-full rounded-md border border-ops-line bg-white px-3 py-2 text-sm text-ops-ink placeholder:text-ops-muted/70 transition-[border-color,box-shadow] focus:outline-none focus:border-ops-ink/50 focus:ring-2 focus:ring-ops-ink/10";

interface HighlightsEditorProps {
  highlights: ThemeHighlight[];
  onChange: (highlights: ThemeHighlight[]) => void;
  onUpload: (file: File) => Promise<ThemeScreenshot>;
  /** Error for a field path inside the list, e.g. "0.title.en". */
  errorFor: (path: string) => string | undefined;
}

/** Up to three image cards with a title and text, shown above the feature list on the detail page. */
export default function HighlightsEditor({ highlights, onChange, onUpload, errorFor }: HighlightsEditorProps) {
  const set = (index: number, next: ThemeHighlight) => onChange(highlights.map((h, i) => (i === index ? next : h)));

  return (
    <div className="space-y-3">
      {highlights.length === 0 && (
        <p className="rounded-md border border-dashed border-ops-line px-4 py-6 text-center text-sm text-ops-muted">
          No highlights yet. Add up to three selling points; the section stays hidden until there is one.
        </p>
      )}
      <ol className="space-y-3">
        {highlights.map((highlight, index) => (
          <li key={index} className="rounded-md border border-ops-line p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Highlight {index + 1}</span>
              <span className="flex">
                <button
                  type="button"
                  onClick={() => onChange(moveItem(highlights, index, index - 1))}
                  disabled={index === 0}
                  aria-label={`Move highlight ${index + 1} up`}
                  className="rounded p-1 text-ops-muted hover:bg-ops-paper hover:text-ops-ink disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveItem(highlights, index, index + 1))}
                  disabled={index === highlights.length - 1}
                  aria-label={`Move highlight ${index + 1} down`}
                  className="rounded p-1 text-ops-muted hover:bg-ops-paper hover:text-ops-ink disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(highlights.filter((_, i) => i !== index))}
                  aria-label={`Remove highlight ${index + 1}`}
                  className="rounded p-1 text-ops-muted hover:bg-ops-paper hover:text-[#B42318]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
              <HighlightImage
                id={`theme-highlight-${index}-image`}
                value={highlight.image}
                error={errorFor(`${index}.image.src`) || errorFor(`${index}.image.width`)}
                onUpload={async (file) => set(index, { ...highlight, image: await onUpload(file) })}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                {(["en", "de"] as const).map((lang) => (
                  <div key={lang} className="space-y-3">
                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-ops-ink">Title ({lang === "en" ? "English" : "German"})</span>
                      <Input
                        id={`theme-highlight-${index}-title-${lang}`}
                        value={highlight.title[lang]}
                        maxLength={80}
                        onChange={(e) => set(index, { ...highlight, title: { ...highlight.title, [lang]: e.target.value } })}
                        placeholder={lang === "en" ? "Buy once. Lifetime updates" : "Einmal kaufen. Updates für immer"}
                      />
                      {errorFor(`${index}.title.${lang}`) && <span className="block text-xs text-[#B42318]">{errorFor(`${index}.title.${lang}`)}</span>}
                    </label>
                    <label className="block space-y-1.5">
                      <span className="text-sm font-medium text-ops-ink">Text ({lang === "en" ? "English" : "German"})</span>
                      <textarea
                        className={textareaClass}
                        value={highlight.body[lang]}
                        maxLength={300}
                        onChange={(e) => set(index, { ...highlight, body: { ...highlight.body, [lang]: e.target.value } })}
                      />
                      {errorFor(`${index}.body.${lang}`) && <span className="block text-xs text-[#B42318]">{errorFor(`${index}.body.${lang}`)}</span>}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={highlights.length >= MAX_HIGHLIGHTS}
        onClick={() => onChange([...highlights, { ...EMPTY_HIGHLIGHT }])}
      >
        <Plus className="h-4 w-4" />
        {highlights.length >= MAX_HIGHLIGHTS ? "Three highlights is the maximum" : "Add highlight"}
      </Button>
    </div>
  );
}

function HighlightImage({
  id,
  value,
  error,
  onUpload,
}: {
  id: string;
  value: ThemeScreenshot;
  error?: string;
  onUpload: (file: File) => Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setUploadError("");
    try {
      await onUpload(file);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="relative block aspect-[4/3] w-full overflow-hidden rounded-md border border-ops-line bg-ops-paper"
        aria-label={value.src ? "Replace image" : "Upload image"}
      >
        {value.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value.src} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : uploading ? (
          <Loader2 className="absolute inset-0 m-auto h-5 w-5 animate-spin text-ops-muted" />
        ) : (
          <ImageUp className="absolute inset-0 m-auto h-5 w-5 text-ops-muted/60" strokeWidth={1.5} />
        )}
      </button>
      <input ref={inputRef} id={id} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => handleFile(e.target.files?.[0])} />
      <p className="text-[11px] text-ops-muted">{uploading ? "Optimizing and uploading" : "4:3 image, about 1200 × 900px."}</p>
      {(uploadError || error) && <p className="text-xs text-[#B42318]">{uploadError || (value.src ? error : "Upload an image")}</p>}
    </div>
  );
}
