import { NextRequest, NextResponse } from "next/server";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { categoryOrderSchema } from "@/lib/schemas/shopifyTheme";
import { ThemeStoreError, reorderCategories } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-theme-categories" });

/** Saves the drag-and-drop order of the category list. */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = categoryOrderSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid order" }, { status: 400 });
  }

  try {
    await reorderCategories(parsed.data.ids, auth.session.email ?? "admin");
    await recordAudit("theme_category_reorder", { sid: auth.session.sid, count: parsed.data.ids.length });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ThemeStoreError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    logger.error("Failed to reorder theme categories", error);
    return NextResponse.json({ error: "Couldn't save the order" }, { status: 500 });
  }
}
