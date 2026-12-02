"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { Input } from "@/components/ui/input";

interface ListEditorProps {
  id: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
  maxLength?: number;
  describedBy?: string;
  /** Values used elsewhere, offered while typing so wording stays consistent. */
  suggestions?: string[];
}

/** Moves the item at `from` to `to`, keeping the rest in order. */
export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * An ordered list of short labels. Type and press Enter, or paste "a, b, c" to add
 * several at once. Reorder by dragging the handle or with the arrow buttons.
 */
export default function ListEditor({ id, items, onChange, placeholder, maxLength = 40, describedBy, suggestions = [] }: ListEditorProps) {
  const [draft, setDraft] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Duplicates (any casing) are dropped instead of rejected, so pasting a list just works.
  const add = (values: string[]) => {
    const seen = new Set(items.map((item) => item.toLowerCase()));
    const fresh: string[] = [];
    for (const value of values.map((v) => v.trim().slice(0, maxLength)).filter(Boolean)) {
      if (seen.has(value.toLowerCase())) continue;
      seen.add(value.toLowerCase());
      fresh.push(value);
    }
    if (fresh.length) onChange([...items, ...fresh]);
  };

  const handleChange = (value: string) => {
    if (!value.includes(",")) return setDraft(value);
    const parts = value.split(",");
    add(parts.slice(0, -1));
    setDraft(parts.at(-1) ?? "");
  };

  return (
    <div className="space-y-2">
      {items.length > 0 && (
        <ol className="divide-y divide-ops-line overflow-hidden rounded-md border border-ops-line">
          {items.map((item, index) => (
            <li
              key={item}
              draggable
              onDragStart={(e) => {
                setDragIndex(index);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragIndex === null || dragIndex === index) return;
                onChange(moveItem(items, dragIndex, index));
                setDragIndex(index);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`flex items-center gap-2 bg-white px-2 py-1.5 text-sm ${dragIndex === index ? "opacity-50" : ""}`}
            >
              <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-ops-muted/70" strokeWidth={1.75} aria-hidden />
              <span className="w-5 shrink-0 text-right font-mono text-[11px] text-ops-muted">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate">{item}</span>
              <button
                type="button"
                onClick={() => onChange(moveItem(items, index, index - 1))}
                disabled={index === 0}
                aria-label={`Move ${item} up`}
                className="rounded p-1 text-ops-muted transition-colors hover:bg-ops-paper hover:text-ops-ink disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChange(moveItem(items, index, index + 1))}
                disabled={index === items.length - 1}
                aria-label={`Move ${item} down`}
                className="rounded p-1 text-ops-muted transition-colors hover:bg-ops-paper hover:text-ops-ink disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== index))}
                aria-label={`Remove ${item}`}
                className="rounded p-1 text-ops-muted transition-colors hover:bg-[#B42318]/10 hover:text-[#B42318]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <Input
        ref={inputRef}
        id={id}
        value={draft}
        maxLength={maxLength * 20}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add([draft]);
            setDraft("");
          } else if (e.key === "Backspace" && !draft && items.length) {
            onChange(items.slice(0, -1));
          }
        }}
        onBlur={() => {
          add([draft]);
          setDraft("");
        }}
        placeholder={placeholder}
        aria-describedby={describedBy}
        list={suggestions.length ? `${id}-suggestions` : undefined}
      />
      {suggestions.length > 0 && (
        <datalist id={`${id}-suggestions`}>
          {suggestions
            .filter((s) => !items.some((item) => item.toLowerCase() === s.toLowerCase()))
            .map((s) => (
              <option key={s} value={s} />
            ))}
        </datalist>
      )}
      <p className="text-xs text-ops-muted">
        Press Enter or type a comma to add. {items.length > 0 && `${items.length} ${items.length === 1 ? "item" : "items"}.`}
      </p>
    </div>
  );
}
