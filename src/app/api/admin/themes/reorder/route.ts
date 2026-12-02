import { NextRequest, NextResponse } from "next/server";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { categoryOrderSchema } from "@/lib/schemas/shopifyTheme";
import { ThemeStoreError, reorderThemes } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-themes" });

/** Saves the Featured order dragged in the admin list (same shape as the category order). */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = categoryOrderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order" }, { status: 400 });
  }

  try {
    await reorderThemes(parsed.data.ids, auth.session.email ?? "admin");
    await recordAudit("theme_reorder", { sid: auth.session.sid, count: parsed.data.ids.length });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ThemeStoreError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logger.error("Failed to reorder themes", error);
    return NextResponse.json({ error: "Couldn't save the order" }, { status: 500 });
  }
}
