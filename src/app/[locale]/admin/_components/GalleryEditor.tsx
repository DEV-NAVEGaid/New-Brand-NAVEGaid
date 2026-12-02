"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ThemeScreenshot } from "@/lib/schemas/shopifyTheme";
import { moveItem } from "./ListEditor";

interface GalleryEditorProps {
  images: ThemeScreenshot[];
  onChange: (images: ThemeScreenshot[]) => void;
  onUpload: (file: File) => Promise<ThemeScreenshot>;
  error?: string;
}

/** Extra screenshots for the detail page, shown after the homepage and product page. */
export default function GalleryEditor({ images, onChange, onUpload, error }: GalleryEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // One at a time: each request stays under the 4 MB body limit, and a failure
  // keeps every image that already made it.
  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    setUploadError("");
    setUploading({ done: 0, total: list.length });
    let current = images;
    const failed: string[] = [];
    for (const [i, file] of list.entries()) {
      try {
        current = [...current, await onUpload(file)];
        onChange(current);
      } catch (err) {
        failed.push(`${file.name}: ${err instanceof Error ? err.message : "upload failed"}`);
      }
      setUploading({ done: i + 1, total: list.length });
    }
    setUploading(null);
    if (failed.length) setUploadError(failed.join(" · "));
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-3">
      {images.length > 0 ? (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.src}
              draggable
              onDragStart={(e) => {
                setDragIndex(index);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragIndex === null || dragIndex === index) return;
                onChange(moveItem(images, dragIndex, index));
                setDragIndex(index);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`group space-y-1.5 ${dragIndex === index ? "opacity-50" : ""}`}
            >
              <div className="relative h-40 cursor-grab overflow-hidden rounded-md border border-ops-line bg-ops-paper">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.src} alt="" className="absolute inset-x-0 top-0 w-full" draggable={false} />
                <span className="absolute left-1.5 top-1.5 rounded bg-ops-ink/80 px-1.5 py-0.5 font-mono text-[10px] text-white">
                  {index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => onChange(images.filter((_, i) => i !== index))}
                  aria-label={`Remove screenshot ${index + 1}`}
                  className="absolute right-1.5 top-1.5 rounded bg-white/90 p-1 text-ops-muted shadow-sm transition-colors hover:text-[#B42318]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-mono text-[11px] text-ops-muted">
                  {image.width} × {image.height}
                </span>
                <span className="flex">
                  <button
                    type="button"
                    onClick={() => onChange(moveItem(images, index, index - 1))}
                    disabled={index === 0}
                    aria-label={`Move screenshot ${index + 1} earlier`}
                    className="rounded p-1 text-ops-muted hover:bg-ops-paper hover:text-ops-ink disabled:opacity-30"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(moveItem(images, index, index + 1))}
                    disabled={index === images.length - 1}
                    aria-label={`Move screenshot ${index + 1} later`}
                    className="rounded p-1 text-ops-muted hover:bg-ops-paper hover:text-ops-ink disabled:opacity-30"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-md border border-dashed border-ops-line px-4 py-6 text-center text-sm text-ops-muted">
          No extra screenshots yet. They appear on the detail page after the homepage and product page.
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Add screenshots"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" disabled={uploading !== null} onClick={() => inputRef.current?.click()}>
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {uploading ? `Uploading ${uploading.done + 1} of ${uploading.total}` : "Add screenshots"}
        </Button>
        <p className="text-xs text-ops-muted">Select several files at once. Drag or use the arrows to reorder.</p>
      </div>
      {(uploadError || error) && <p className="text-xs text-[#B42318]">{uploadError || error}</p>}
    </div>
  );
}
