import { NextRequest, NextResponse } from "next/server";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { themeBulkSchema } from "@/lib/schemas/shopifyTheme";
import { bulkUpdateThemes } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-themes" });

/** Publish, unpublish or delete several themes at once. */
export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = themeBulkSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid bulk action" }, { status: 400 });
  }

  try {
    const { ids, action } = parsed.data;
    const changed = await bulkUpdateThemes(ids, action, auth.session.email ?? "admin");
    await recordAudit(`theme_bulk_${action}`, { sid: auth.session.sid, count: changed });
    return NextResponse.json({ changed });
  } catch (error) {
    logger.error("Bulk theme action failed", error);
    return NextResponse.json({ error: "Couldn't update the themes" }, { status: 500 });
  }
}
