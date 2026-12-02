import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/utils/adminSession";
import { listThemeVersions } from "@/lib/themes/store";
import { createLogger } from "@/lib/monitoring/logger";

export const dynamic = "force-dynamic";

const logger = createLogger({ module: "admin-themes" });

const idSchema = z.string().regex(/^[A-Za-z0-9]{20}$/);

/** Earlier saved versions of a theme, newest first. Restoring happens in the form, then a normal save. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const id = idSchema.safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "Theme not found" }, { status: 404 });

  try {
    return NextResponse.json({ versions: await listThemeVersions(id.data) });
  } catch (error) {
    logger.error("Failed to list theme versions", error);
    return NextResponse.json({ error: "Couldn't load the history" }, { status: 500 });
  }
}
