import { NextRequest, NextResponse } from "next/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { requireAdmin } from "@/lib/utils/adminSession";
import {
  type SubmissionData,
  parseTimestampToDate,
} from "@/lib/utils/submissionsQuery";

export const dynamic = "force-dynamic";

const SOURCES = {
  cta: "email_submissions",
  contact: "contact_submissions",
  pricing: "pricing_submissions",
} as const;
type Source = keyof typeof SOURCES;
const SOURCE_KEYS = Object.keys(SOURCES) as Source[];

// Presets the dashboard offers; anything else falls back to 30.
const ALLOWED_DAYS = [7, 30, 90, 365];
const DAY_MS = 24 * 60 * 60 * 1000;

function toUTCDateString(date: Date): string {
  return date.toISOString().split("T")[0];
}

// Monday of the UTC week containing `date`.
function weekStart(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    const requested = parseInt(request.nextUrl.searchParams.get("days") || "30", 10);
    const days = ALLOWED_DAYS.includes(requested) ? requested : 30;
    // 12 months of daily bars is unreadable; group long ranges by week.
    const bucket: "day" | "week" = days > 90 ? "week" : "day";

    const now = new Date();
    const todayUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const periodStart = new Date(todayUTC - (days - 1) * DAY_MS);
    // Previous period of equal length, for the "vs previous" comparison.
    const previousStart = new Date(periodStart.getTime() - days * DAY_MS);

    const db = initFirebaseAdmin();
    const snapshots = await Promise.all(
      SOURCE_KEYS.map((source) =>
        db
          .collection(SOURCES[source])
          .where("timestamp", ">=", previousStart)
          .orderBy("timestamp", "desc")
          .get(),
      ),
    );

    const docs = snapshots.flatMap((snap, i) =>
      snap.docs.flatMap((doc) => {
        const data = doc.data() as SubmissionData;
        const timestamp = parseTimestampToDate(data.timestamp);
        // Archived submissions are excluded from stats.
        if (!timestamp || data.status === "archived") return [];
        return [{
          id: doc.id,
          email: data.email || "",
          name: data.name || "",
          status: data.status || "unknown",
          source: SOURCE_KEYS[i],
          timestamp,
        }];
      }),
    );

    const current = docs.filter((d) => d.timestamp >= periodStart);
    const previous = docs.filter((d) => d.timestamp < periodStart);

    // Pre-fill every bucket so the chart has no gaps.
    const bucketKey = (date: Date) =>
      toUTCDateString(bucket === "week" ? weekStart(date) : date);
    const series = new Map<string, Record<Source, number>>();
    for (let t = periodStart.getTime(); t <= todayUTC; t += DAY_MS) {
      const key = bucketKey(new Date(t));
      if (!series.has(key)) series.set(key, { cta: 0, contact: 0, pricing: 0 });
    }
    for (const doc of current) {
      const entry = series.get(bucketKey(doc.timestamp));
      if (entry) entry[doc.source]++;
    }

    const stats = (list: typeof docs) => ({
      total: list.length,
      sent: list.filter((d) => d.status === "sent").length,
      failed: list.filter((d) => d.status === "failed").length,
    });

    const response = NextResponse.json({
      days,
      bucket,
      series: Array.from(series.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, counts]) => ({ date, ...counts })),
      totals: Object.fromEntries(
        SOURCE_KEYS.map((s) => [s, stats(current.filter((d) => d.source === s))]),
      ),
      previousTotal: previous.length,
      recentSubmissions: [...current]
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, 8)
        .map((d) => ({ ...d, timestamp: d.timestamp.toISOString() })),
    });

    // Cache for 60s, allow stale for 5min while revalidating
    response.headers.set("Cache-Control", "private, max-age=60, stale-while-revalidate=300");
    return response;
  } catch (error) {
    console.error("Admin analytics error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}
