import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { shopifyThemeInputSchema } from "@/lib/schemas/shopifyTheme";
import { ThemeStoreError, deleteTheme, updateTheme } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-themes" });

// Firestore auto IDs: 20 alphanumeric characters.
const idSchema = z.string().regex(/^[A-Za-z0-9]{20}$/);

type Params = { params: Promise<{ id: string }> };

const notFound = () => NextResponse.json({ error: "Theme not found" }, { status: 404 });

export async function PUT(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return notFound();

  const parsed = shopifyThemeInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some fields need attention", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    if (!(await updateTheme(id.data, parsed.data, auth.session.email ?? "admin"))) return notFound();
    await recordAudit("theme_update", { sid: auth.session.sid, id: id.data, slug: parsed.data.slug });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ThemeStoreError) {
      return NextResponse.json({ error: error.message, field: error.field }, { status: error.status });
    }
    logger.error("Failed to update theme", error);
    return NextResponse.json({ error: "Couldn't save the theme" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return notFound();

  try {
    const deleted = await deleteTheme(id.data);
    if (deleted === false) return notFound();
    await recordAudit("theme_delete", { sid: auth.session.sid, id: id.data, slug: deleted?.slug ?? "" });
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Failed to delete theme", error);
    return NextResponse.json({ error: "Couldn't delete the theme" }, { status: 500 });
  }
}
