"use client";

import { useState, type ReactNode } from "react";
import { Search, ArrowUpDown, X, CalendarDays, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Native date input, chrome stripped: the fieldset draws the border and icon.
const DATE_INPUT =
  "min-w-0 flex-1 cursor-pointer bg-transparent px-2 text-sm tabular-nums outline-hidden sm:w-[124px] sm:flex-none [&::-webkit-calendar-picker-indicator]:hidden";

const DAY_MS = 86_400_000;

/** Local calendar date as yyyy-mm-dd, the format the date inputs and API use. */
const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Preset → [from, to]. Empty strings mean unbounded. */
function presetRange(preset: string): [string, string] {
  const now = new Date();
  const today = isoDay(now);
  switch (preset) {
    case "today":
      return [today, today];
    case "7d":
      return [isoDay(new Date(now.getTime() - 6 * DAY_MS)), today];
    case "30d":
      return [isoDay(new Date(now.getTime() - 29 * DAY_MS)), today];
    case "month":
      return [isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), today];
    default:
      return ["", ""];
  }
}

/**
 * Select whose "all" value is the resting state. Any other value reads as an
 * applied filter: dark text and a clear button between the label and chevron.
 */
function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const active = value !== "all";
  return (
    <div className="relative min-w-[150px] flex-1 sm:flex-none">
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          aria-label={label}
          className={`h-10 w-full sm:w-auto sm:min-w-36 ${active ? "gap-9 text-ops-ink" : "gap-3 text-ops-muted"}`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
      {active && (
        <button
          type="button"
          onClick={() => onChange("all")}
          aria-label={`Clear ${label.toLowerCase()}`}
          className="absolute right-[34px] top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-ops-muted transition-colors hover:bg-ops-ink/[0.05] hover:text-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

interface SubmissionsFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  readFilter: string;
  onReadFilterChange: (value: string) => void;
  unreadCount: number;
  sortOrder: "asc" | "desc";
  onSortOrderToggle: () => void;
  dateFrom: string;
  dateTo: string;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onClearDates: () => void;
}

export default function SubmissionsFilters({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  readFilter,
  onReadFilterChange,
  unreadCount,
  sortOrder,
  onSortOrderToggle,
  dateFrom,
  dateTo,
  onDateFromChange,
  onDateToChange,
  onClearDates,
}: SubmissionsFiltersProps) {
  // Presets are a shortcut over dateFrom/dateTo; a range from the URL opens as "custom".
  const [datePreset, setDatePreset] = useState(
    dateFrom || dateTo ? "custom" : "all",
  );

  const handleDatePreset = (preset: string) => {
    setDatePreset(preset);
    if (preset === "custom") return;
    const [from, to] = presetRange(preset);
    onDateFromChange(from);
    onDateToChange(to);
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <div className="relative w-full sm:w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ops-muted" />
        <Input
          type="search"
          defaultValue={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by email or name"
          aria-label="Search submissions"
          className="h-10 pl-9"
        />
      </div>

      <FilterSelect label="Read state" value={readFilter} onChange={onReadFilterChange}>
        <SelectItem value="all">All messages</SelectItem>
        <SelectItem value="unread">
          Unread{unreadCount > 0 ? ` · ${unreadCount}` : ""}
        </SelectItem>
        <SelectItem value="read">Read</SelectItem>
      </FilterSelect>

      <FilterSelect label="Status" value={statusFilter} onChange={onStatusFilterChange}>
        <SelectItem value="all">All statuses</SelectItem>
        <SelectItem value="sent">Sent</SelectItem>
        <SelectItem value="queued">Queued</SelectItem>
        <SelectItem value="queued_for_retry">Retrying</SelectItem>
        <SelectItem value="failed">Failed</SelectItem>
        <SelectItem value="archived">Archived</SelectItem>
      </FilterSelect>

      <FilterSelect label="Date" value={datePreset} onChange={handleDatePreset}>
        <SelectItem value="all">Any time</SelectItem>
        <SelectItem value="today">Today</SelectItem>
        <SelectItem value="7d">Last 7 days</SelectItem>
        <SelectItem value="30d">Last 30 days</SelectItem>
        <SelectItem value="month">This month</SelectItem>
        <SelectItem value="custom">Custom range</SelectItem>
      </FilterSelect>

      {datePreset === "custom" && (
        <fieldset className="m-0 flex h-10 w-full min-w-0 items-center rounded-lg border border-ops-line bg-white pl-3 pr-1 transition-[border-color,box-shadow] focus-within:border-ops-ink/50 focus-within:ring-2 focus-within:ring-ops-ink/10 sm:w-auto">
          <legend className="sr-only">Date range</legend>
          <CalendarDays
            aria-hidden
            className="h-4 w-4 shrink-0 text-ops-muted"
            strokeWidth={1.75}
          />
          <input
            aria-label="Start date"
            type="date"
            value={dateFrom}
            max={dateTo || undefined}
            onChange={(e) => onDateFromChange(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
            className={`${DATE_INPUT} ${dateFrom ? "text-ops-ink" : "text-ops-muted"}`}
          />
          <ArrowRight
            aria-hidden
            className="h-3.5 w-3.5 shrink-0 text-ops-muted/60"
          />
          <input
            aria-label="End date"
            type="date"
            value={dateTo}
            min={dateFrom || undefined}
            onChange={(e) => onDateToChange(e.target.value)}
            onClick={(e) => e.currentTarget.showPicker?.()}
            className={`${DATE_INPUT} ${dateTo ? "text-ops-ink" : "text-ops-muted"}`}
          />
          <button
            type="button"
            onClick={() => {
              onClearDates();
              setDatePreset("all");
            }}
            aria-label="Clear dates"
            className="grid h-7 w-7 shrink-0 place-items-center rounded text-ops-muted transition-colors hover:bg-ops-paper hover:text-ops-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </fieldset>
      )}

      {/* The Date column header sorts on wider screens, where that column shows. */}
      <Button
        variant="outline"
        onClick={onSortOrderToggle}
        aria-label={`Sorted ${sortOrder === "desc" ? "newest" : "oldest"} first. Toggle order`}
        className="h-10 sm:hidden"
      >
        <ArrowUpDown className="h-4 w-4" />
        {sortOrder === "desc" ? "Newest" : "Oldest"}
      </Button>
    </div>
  );
}
