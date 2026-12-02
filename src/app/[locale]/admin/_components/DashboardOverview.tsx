"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  AlertTriangle,
  ArrowRight,
  DollarSign,
  FileText,
  Inbox,
  MousePointerClick,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Skeleton } from "./Skeleton";
import { StatCard } from "./StatCard";
import { PeriodSwitch, formatPeriod } from "./PeriodSwitch";
import { formatStatus, type Stats } from "./types";

type Source = "cta" | "contact" | "pricing";
type Period = 7 | 30 | 90 | 365;

interface AnalyticsData {
  days: Period;
  bucket: "day" | "week";
  series: Array<{ date: string } & Record<Source, number>>;
  totals: Record<Source, Omit<Stats, "pending">>;
  previousTotal: number;
  recentSubmissions: Array<{
    id: string;
    email: string;
    name: string;
    status: string;
    source: Source;
    timestamp: string;
  }>;
}

interface DashboardOverviewProps {
  onLogout: () => void;
  onSwitchTab?: (tab: "hero" | "contact" | "pricing") => void;
  /** Bumped by the console's refresh button. */
  refreshToken: number;
}

const PERIODS: readonly Period[] = [7, 30, 90, 365];

const SOURCE_META: Record<
  Source,
  { label: string; tab: "hero" | "contact" | "pricing"; color: string; icon: LucideIcon }
> = {
  cta: { label: "CTA form", tab: "hero", color: "#18181B", icon: MousePointerClick },
  contact: { label: "Contact form", tab: "contact", color: "#71717A", icon: FileText },
  pricing: { label: "Pricing form", tab: "pricing", color: "#D4D4D8", icon: DollarSign },
};
const SOURCES = Object.keys(SOURCE_META) as Source[];

function formatTimeAgo(timestamp: string): string {
  const minutes = Math.floor((Date.now() - new Date(timestamp).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatChartDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-3 rounded-xl border border-ops-line bg-white p-5">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-7 w-14" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-ops-line bg-white p-5">
        <Skeleton className="mb-6 h-4 w-40" />
        <div className="flex h-[220px] items-end gap-1.5">
          {[40, 65, 30, 80, 55, 90, 45, 70, 35, 60, 75, 50].map((h, i) => (
            <div key={i} className="flex-1" style={{ height: `${h}%` }}>
              <Skeleton className="h-full rounded-sm" />
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-ops-line bg-white">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 border-b border-ops-line px-5 py-3.5 last:border-b-0">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-48" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** "▲ 12% vs previous 30 days" under the headline number. */
function Trend({ change, span }: { change: number | null; span: string }) {
  if (change === null) return <span className="block">No leads in the previous {span}</span>;
  if (change === 0) return <span className="block">Same as previous {span}</span>;
  const up = change > 0;
  return (
    <span className={`flex items-center gap-1.5 ${up ? "text-[#067647]" : "text-[#B42318]"}`}>
      <span aria-hidden className="text-[10px]">{up ? "▲" : "▼"}</span>
      <span className="sr-only">{up ? "Up" : "Down"}</span>
      {Math.abs(change)}% vs previous {span}
    </span>
  );
}

export default function DashboardOverview({ onLogout, onSwitchTab, refreshToken }: DashboardOverviewProps) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState<Period>(30);
  const fetchIdRef = useRef(0);

  // `fresh` skips the 60s browser cache the route sets, so Refresh actually refetches.
  const fetchAnalytics = useCallback(async (fresh = false) => {
    const fetchId = ++fetchIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/analytics?days=${period}`, {
        credentials: "same-origin",
        cache: fresh ? "no-cache" : "default",
      });
      if (fetchId !== fetchIdRef.current) return;
      if (response.status === 401) {
        onLogout();
        return;
      }
      if (!response.ok) throw new Error(`Couldn't load the dashboard (${response.status}).`);
      const result: AnalyticsData = await response.json();
      if (fetchId === fetchIdRef.current) setData(result);
    } catch (err) {
      if (fetchId === fetchIdRef.current) {
        setError(err instanceof Error ? err.message : "Couldn't load the dashboard.");
      }
    } finally {
      if (fetchId === fetchIdRef.current) setIsLoading(false);
    }
  }, [onLogout, period]);

  // A refresh (token > 0) bypasses the browser cache for this and later loads.
  useEffect(() => {
    fetchAnalytics(refreshToken > 0);
  }, [fetchAnalytics, refreshToken]);

  const span = formatPeriod(period);

  const controls = (
    <div className="mb-5">
      <PeriodSwitch value={period} options={PERIODS} onChange={setPeriod} />
    </div>
  );

  if (!data) {
    return (
      <div>
        {controls}
        {error ? (
          <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-ops-line bg-white px-6 py-14 text-center">
            <AlertTriangle className="h-6 w-6 text-[#B54708]" strokeWidth={1.75} />
            <p className="text-sm text-ops-ink">{error}</p>
            <Button variant="outline" size="sm" onClick={() => fetchAnalytics(true)}>
              Try again
            </Button>
          </div>
        ) : (
          <DashboardSkeleton />
        )}
      </div>
    );
  }

  const { series, totals, previousTotal, recentSubmissions, bucket } = data;
  const total = SOURCES.reduce((sum, s) => sum + totals[s].total, 0);
  const failed = SOURCES.reduce((sum, s) => sum + totals[s].failed, 0);
  const firstFailedSource = SOURCES.find((s) => totals[s].failed > 0);
  const change = previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null;
  const hasData = series.some((d) => d.cta + d.contact + d.pricing > 0);
  const chartData = series.map((d) => ({ ...d, label: formatChartDate(d.date) }));

  return (
    <div className={`transition-opacity duration-200 ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
      {controls}

      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-[#FEF3F2] px-3 py-2 text-sm text-[#B42318]">
          {error} Showing the last loaded data.
        </p>
      )}

      {/* Totals */}
      <div className="mb-6 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatCard label="All leads" icon={Users} value={total}>
          <Trend change={change} span={span} />
        </StatCard>
        {SOURCES.map((s) => (
          <StatCard
            key={s}
            onClick={() => onSwitchTab?.(SOURCE_META[s].tab)}
            icon={SOURCE_META[s].icon}
            label={
              <span className="flex items-center gap-2">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ backgroundColor: SOURCE_META[s].color }} />
                {SOURCE_META[s].label}
              </span>
            }
            value={totals[s].total}
          >
            <span className="flex items-center gap-1">
              {totals[s].sent} delivered
              <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </span>
          </StatCard>
        ))}
      </div>

      {failed > 0 && firstFailedSource && (
        <button
          type="button"
          onClick={() => onSwitchTab?.(SOURCE_META[firstFailedSource].tab)}
          className="mb-6 flex w-full items-center gap-3 rounded-xl border border-[#F2D58B] bg-[#FFF8E6] px-4 py-3 text-left text-sm text-[#7A4B00] transition-colors hover:bg-[#FFF1CC]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
          <span>
            <strong className="font-medium">{failed}</strong> {failed === 1 ? "email" : "emails"} failed to send in the last {span}. Review and retry.
          </span>
          <ArrowRight className="ml-auto h-4 w-4 shrink-0" />
        </button>
      )}

      {/* Chart */}
      <section className="mb-6 rounded-xl border border-ops-line bg-white p-5 md:p-6" aria-labelledby="chart-heading">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="chart-heading" className="text-[15px] font-semibold">
            Leads {bucket === "week" ? "per week" : "per day"}, last {span}
          </h2>
          <ul className="flex flex-wrap gap-4">
            {SOURCES.map((s) => (
              <li key={s} className="flex items-center gap-1.5 text-xs text-ops-muted">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: SOURCE_META[s].color }} />
                {SOURCE_META[s].label}
              </li>
            ))}
          </ul>
        </div>

        {!hasData ? (
          <div className="flex h-[220px] flex-col items-center justify-center gap-2 text-sm text-ops-muted">
            <Inbox className="h-6 w-6 text-ops-muted/60" strokeWidth={1.5} />
            No leads in the last {span}.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData} barCategoryGap="18%">
              <CartesianGrid strokeDasharray="3 3" stroke="#E4E4E7" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#71717A" }}
                tickLine={false}
                axisLine={{ stroke: "#E4E4E7" }}
                interval="preserveStartEnd"
                minTickGap={16}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#71717A" }}
                tickLine={false}
                axisLine={false}
                width={30}
              />
              <Tooltip
                cursor={{ fill: "rgba(24,24,27,0.04)" }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const value = (key: Source) =>
                    (payload.find((p) => p.dataKey === key)?.value as number) ?? 0;
                  return (
                    <div className="min-w-[160px] rounded-lg border border-ops-line bg-white p-3 text-xs shadow-[0_8px_24px_-8px_rgba(24,24,27,0.18)]">
                      <p className="mb-2 font-medium">
                        {bucket === "week" ? `Week of ${label}` : label}
                      </p>
                      <div className="space-y-1">
                        {SOURCES.map((s) => (
                          <div key={s} className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: SOURCE_META[s].color }} />
                            <span className="text-ops-muted">{SOURCE_META[s].label}</span>
                            <span className="ml-auto font-medium tabular-nums">{value(s)}</span>
                          </div>
                        ))}
                        <div className="mt-1 flex justify-between border-t border-ops-line pt-1">
                          <span className="text-ops-muted">Total</span>
                          <span className="font-medium tabular-nums">
                            {SOURCES.reduce((sum, s) => sum + value(s), 0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }}
              />
              {SOURCES.map((s, i) => (
                <Bar
                  key={s}
                  dataKey={s}
                  stackId="leads"
                  fill={SOURCE_META[s].color}
                  radius={i === SOURCES.length - 1 ? [3, 3, 0, 0] : undefined}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </section>

      {/* Recent */}
      <section className="overflow-hidden rounded-xl border border-ops-line bg-white" aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="border-b border-ops-line px-5 py-4 text-[15px] font-semibold">
          Latest leads
        </h2>
        {recentSubmissions.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-ops-muted">No leads in the last {span}.</p>
        ) : (
          <ul>
            {recentSubmissions.map((sub) => (
              <li key={`${sub.source}-${sub.id}`} className="border-b border-ops-line last:border-b-0">
                <button
                  type="button"
                  onClick={() => onSwitchTab?.(SOURCE_META[sub.source].tab)}
                  className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-zinc-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ops-ink/25"
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: SOURCE_META[sub.source].color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{sub.email || "No email"}</span>
                    <span className="block truncate text-xs text-ops-muted">
                      {sub.name ? `${sub.name} · ` : ""}
                      {SOURCE_META[sub.source].label}
                    </span>
                  </span>
                  <Badge variant={sub.status as BadgeProps["variant"]}>{formatStatus(sub.status)}</Badge>
                  <span className="hidden w-16 text-right text-xs text-ops-muted sm:block">
                    {formatTimeAgo(sub.timestamp)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
