import { NextRequest, NextResponse } from "next/server";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { themeCategoryInputSchema } from "@/lib/schemas/shopifyTheme";
import { ThemeStoreError, createCategory, listCategoriesWithCounts } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-theme-categories" });

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    return NextResponse.json({ categories: await listCategoriesWithCounts() });
  } catch (error) {
    logger.error("Failed to list theme categories", error);
    return NextResponse.json({ error: "Couldn't load categories" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = themeCategoryInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some fields need attention", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const id = await createCategory(parsed.data, auth.session.email ?? "admin");
    await recordAudit("theme_category_create", { sid: auth.session.sid, id, slug: parsed.data.slug });
    return NextResponse.json({ id });
  } catch (error) {
    if (error instanceof ThemeStoreError) {
      return NextResponse.json({ error: error.message, field: error.field }, { status: error.status });
    }
    logger.error("Failed to create theme category", error);
    return NextResponse.json({ error: "Couldn't save the category" }, { status: 500 });
  }
}
