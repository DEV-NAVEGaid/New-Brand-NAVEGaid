import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { isPluginKey, isReason, PLUGINS, REASONS } from "@/lib/schemas/pluginFeedback";
import { requireAdmin } from "@/lib/utils/adminSession";
import { parseTimestampToDate, type SubmissionData } from "@/lib/utils/submissionsQuery";

export const dynamic = "force-dynamic";

type Timestamped = SubmissionData["timestamp"];

/** Uninstall answers from /plugin-feedback: one document per plugin + store, newest first. */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    const [snap, t] = await Promise.all([
      // ponytail: newest 500, add paging if feedback ever outgrows that.
      initFirebaseAdmin().collection("plugin_feedback").orderBy("updatedAt", "desc").limit(500).get(),
      getTranslations({ locale: "en", namespace: "PluginFeedbackPage.reasons" }),
    ]);

    const feedback = snap.docs.map((doc) => {
      const data = doc.data();
      const plugin = String(data.plugin ?? "");
      const reason = String(data.reason ?? "");
      return {
        id: doc.id,
        plugin: isPluginKey(plugin) ? PLUGINS[plugin].name : plugin,
        merchant: typeof data.merchant === "string" ? data.merchant : null,
        reason,
        reasonLabel: isReason(reason) ? t(reason) : reason,
        details: typeof data.details === "string" ? data.details : "",
        updatedAt: (parseTimestampToDate(data.updatedAt as Timestamped) ?? new Date(0)).toISOString(),
      };
    });

    const response = NextResponse.json({
      stats: {
        total: feedback.length,
        reasons: REASONS.map((reason) => ({
          reason,
          label: t(reason),
          count: feedback.filter((entry) => entry.reason === reason).length,
        })),
      },
      feedback,
    });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    console.error("Admin plugin-feedback error:", error);
    return NextResponse.json({ error: "An unexpected error occurred. Please try again." }, { status: 500 });
  }
}
