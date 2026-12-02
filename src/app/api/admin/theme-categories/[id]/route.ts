import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { themeCategoryInputSchema } from "@/lib/schemas/shopifyTheme";
import { ThemeStoreError, deleteCategory, updateCategory } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-theme-categories" });

// Firestore auto IDs: 20 alphanumeric characters.
const idSchema = z.string().regex(/^[A-Za-z0-9]{20}$/);

type Params = { params: Promise<{ id: string }> };

const notFound = () => NextResponse.json({ error: "Category not found" }, { status: 404 });

const storeError = (error: unknown, fallback: string) => {
  if (error instanceof ThemeStoreError) {
    return NextResponse.json({ error: error.message, field: error.field }, { status: error.status });
  }
  logger.error(fallback, error);
  return NextResponse.json({ error: fallback }, { status: 500 });
};

export async function PUT(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return notFound();

  const parsed = themeCategoryInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some fields need attention", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    if (!(await updateCategory(id.data, parsed.data, auth.session.email ?? "admin"))) return notFound();
    await recordAudit("theme_category_update", { sid: auth.session.sid, id: id.data, slug: parsed.data.slug });
    return NextResponse.json({ success: true });
  } catch (error) {
    return storeError(error, "Couldn't save the category");
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return notFound();

  // Optional ?moveTo={slug}: the category that takes over this one's themes.
  const moveToParam = request.nextUrl.searchParams.get("moveTo");
  const moveTo = moveToParam ? themeCategoryInputSchema.shape.slug.safeParse(moveToParam) : null;
  if (moveTo && !moveTo.success) {
    return NextResponse.json({ error: "Pick a category to move the themes to", field: "moveTo" }, { status: 400 });
  }

  try {
    const deleted = await deleteCategory(id.data, moveTo?.data);
    if (deleted === false) return notFound();
    await recordAudit("theme_category_delete", {
      sid: auth.session.sid,
      id: id.data,
      slug: deleted.category?.slug ?? "",
      movedTo: moveTo?.data ?? "",
      moved: deleted.moved,
    });
    return NextResponse.json({ success: true, moved: deleted.moved });
  } catch (error) {
    return storeError(error, "Couldn't delete the category");
  }
}
