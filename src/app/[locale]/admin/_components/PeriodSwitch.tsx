/** "30 days", or "12 months" for the year option. */
export const formatPeriod = (days: number) => (days === 365 ? "12 months" : `${days} days`);

/** Segmented control for the date range a panel reports on. */
export function PeriodSwitch<P extends number>({
  value,
  options,
  onChange,
}: {
  value: P;
  options: readonly P[];
  onChange: (value: P) => void;
}) {
  return (
    <div role="group" aria-label="Period" className="inline-flex rounded-lg border border-ops-line bg-ops-paper/70 p-1">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={`rounded-md px-3 py-1 text-sm tabular-nums transition-[background-color,color,box-shadow] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25 ${
            option === value
              ? "bg-white font-medium text-ops-ink shadow-[0_1px_2px_rgba(24,24,27,0.08)]"
              : "text-ops-muted hover:text-ops-ink"
          }`}
        >
          {formatPeriod(option)}
        </button>
      ))}
    </div>
  );
}
