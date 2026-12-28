import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: ReactNode;
  value: ReactNode;
  icon?: LucideIcon;
  /** Supporting lines under the value (trend, breakdown). */
  children?: ReactNode;
  /** Makes the whole card a button, e.g. to jump to the tab behind the number. */
  onClick?: () => void;
  /** The card's filter is the one applied to the list below it. */
  active?: boolean;
}

const CARD = "block min-w-0 rounded-xl border border-ops-line bg-white p-5 text-left";

/** KPI tile: label and icon on top, the number, then supporting lines. */
export function StatCard({ label, value, icon: Icon, children, onClick, active }: StatCardProps) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3 text-sm text-ops-muted">
        {label}
        {Icon && <Icon aria-hidden className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />}
      </div>
      <div className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-ops-ink">
        {value}
      </div>
      {children && <div className="mt-3 space-y-1 text-[13px] text-ops-muted">{children}</div>}
    </>
  );

  if (!onClick) return <div className={CARD}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${CARD} transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ops-ink/25 ${
        active ? "border-ops-ink ring-1 ring-ops-ink" : "hover:border-ops-ink/20 hover:bg-zinc-50"
      }`}
    >
      {body}
    </button>
  );
}
