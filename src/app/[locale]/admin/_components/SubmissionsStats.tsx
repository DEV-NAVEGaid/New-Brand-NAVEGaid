"use client";

import { CircleCheck, CircleX, Clock, Inbox } from "lucide-react";
import type { ListStats } from "./types";
import { Skeleton } from "./Skeleton";
import { StatCard } from "./StatCard";

interface SubmissionsStatsProps {
  stats: ListStats;
  loading?: boolean;
}

export default function SubmissionsStats({ stats, loading }: SubmissionsStatsProps) {
  const items = [
    { label: "Total", value: stats.total, icon: Inbox, hint: `${stats.unread} unread` },
    {
      label: "Sent",
      value: stats.sent,
      icon: CircleCheck,
      hint: stats.total > 0 ? `${Math.round((stats.sent / stats.total) * 100)}% of total` : null,
    },
    { label: "Pending", value: stats.pending, icon: Clock, hint: "Queued or retrying" },
    { label: "Failed", value: stats.failed, icon: CircleX, hint: null },
  ];

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
      {items.map(({ label, value, icon, hint }) => (
        <StatCard
          key={label}
          label={label}
          icon={icon}
          value={loading ? <Skeleton className="h-7 w-12" /> : value}
        >
          {hint && !loading && <p>{hint}</p>}
        </StatCard>
      ))}
    </div>
  );
}
