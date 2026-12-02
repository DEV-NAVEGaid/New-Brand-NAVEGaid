"use client";

import { ArrowDown, ArrowUp, Crown, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ThemeFeatureGroup } from "@/lib/schemas/shopifyTheme";
import ListEditor, { moveItem } from "./ListEditor";

const MAX_GROUPS = 8;

interface FeatureGroupsEditorProps {
  groups: ThemeFeatureGroup[];
  onChange: (groups: ThemeFeatureGroup[]) => void;
  /** Error for a field path inside the list, e.g. "0.name". */
  errorFor: (path: string) => string | undefined;
  /** Feature labels used by other themes, offered while typing. */
  suggestions: string[];
}

/** The full feature list on the detail page, in titled columns like "Cart and checkout". */
export default function FeatureGroupsEditor({ groups, onChange, errorFor, suggestions }: FeatureGroupsEditorProps) {
  const set = (index: number, next: ThemeFeatureGroup) => onChange(groups.map((g, i) => (i === index ? next : g)));

  return (
    <div className="space-y-3">
      {groups.length === 0 && (
        <p className="rounded-md border border-dashed border-ops-line px-4 py-6 text-center text-sm text-ops-muted">
          No feature groups yet. The section stays hidden until there is one.
        </p>
      )}
      <ol className="grid gap-3 md:grid-cols-2">
        {groups.map((group, index) => (
          <li key={index} className="space-y-3 rounded-md border border-ops-line p-4">
            <div className="flex items-start gap-2">
              <label className="block flex-1 space-y-1.5">
                <span className="text-sm font-medium text-ops-ink">Group name</span>
                <Input
                  id={`theme-feature-group-${index}-name`}
                  value={group.name}
                  maxLength={40}
                  onChange={(e) => set(index, { ...group, name: e.target.value })}
                  placeholder="Cart and checkout"
                />
                {errorFor(`${index}.name`) && <span className="block text-xs text-[#B42318]">{errorFor(`${index}.name`)}</span>}
              </label>
              <span className="mt-7 flex">
                <button
                  type="button"
                  onClick={() => onChange(moveItem(groups, index, index - 1))}
                  disabled={index === 0}
                  aria-label={`Move ${group.name || `group ${index + 1}`} earlier`}
                  className="rounded p-1 text-ops-muted hover:bg-ops-paper hover:text-ops-ink disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveItem(groups, index, index + 1))}
                  disabled={index === groups.length - 1}
                  aria-label={`Move ${group.name || `group ${index + 1}`} later`}
                  className="rounded p-1 text-ops-muted hover:bg-ops-paper hover:text-ops-ink disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(groups.filter((_, i) => i !== index))}
                  aria-label={`Remove ${group.name || `group ${index + 1}`}`}
                  className="rounded p-1 text-ops-muted hover:bg-ops-paper hover:text-[#B42318]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            </div>
            <ListEditor
              id={`theme-feature-group-${index}-items`}
              items={group.items}
              // A removed or renamed feature can't stay premium.
              onChange={(items) => set(index, { ...group, items, premium: group.premium.filter((item) => items.includes(item)) })}
              maxLength={60}
              placeholder="Quick buy, Slide-out cart, Sticky cart"
              suggestions={suggestions}
            />
            {group.items.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs text-ops-muted">Premium sections (click to mark; they get a &quot;Premium&quot; badge):</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => {
                    const premium = group.premium.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={premium}
                        onClick={() =>
                          set(index, {
                            ...group,
                            // Kept in list order, so the badge order matches the list.
                            premium: premium ? group.premium.filter((p) => p !== item) : group.items.filter((i) => i === item || group.premium.includes(i)),
                          })
                        }
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                          premium ? "border-[#B7791F] bg-[#FFF8E6] text-[#7A4B00]" : "border-ops-line text-ops-muted hover:text-ops-ink"
                        }`}
                      >
                        {premium && <Crown className="h-3 w-3" />}
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {(errorFor(`${index}.items`) || errorFor(`${index}.items.0`)) && (
              <p className="text-xs text-[#B42318]">{errorFor(`${index}.items`) || errorFor(`${index}.items.0`)}</p>
            )}
          </li>
        ))}
      </ol>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={groups.length >= MAX_GROUPS}
        onClick={() => onChange([...groups, { name: "", items: [], premium: [] }])}
      >
        <Plus className="h-4 w-4" />
        Add group
      </Button>
    </div>
  );
}
