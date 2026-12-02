import { NextRequest, NextResponse } from "next/server";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";
import { shopifyThemeInputSchema } from "@/lib/schemas/shopifyTheme";
import { ThemeStoreError, createTheme, listAllThemes } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-themes" });

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    return NextResponse.json({ themes: await listAllThemes() });
  } catch (error) {
    logger.error("Failed to list themes", error);
    return NextResponse.json({ error: "Couldn't load themes" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;

  const parsed = shopifyThemeInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some fields need attention", issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const id = await createTheme(parsed.data, auth.session.email ?? "admin");
    await recordAudit("theme_create", { sid: auth.session.sid, id, slug: parsed.data.slug });
    return NextResponse.json({ id });
  } catch (error) {
    if (error instanceof ThemeStoreError) {
      return NextResponse.json({ error: error.message, field: error.field }, { status: error.status });
    }
    logger.error("Failed to create theme", error);
    return NextResponse.json({ error: "Couldn't save the theme" }, { status: 500 });
  }
}
