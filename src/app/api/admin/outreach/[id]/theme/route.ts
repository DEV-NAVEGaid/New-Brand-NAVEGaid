import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { saveTheme, themeSite } from "@/lib/outreach/pipeline";
import { ConflictError } from "@/lib/outreach/store";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // reads and pushes the site on GitHub

const idSchema = z.string().regex(/^[a-z0-9-]{1,200}$/);

/** The theme editor's data: the published site (for the live preview) and its current theme. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  const id = idSchema.safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "Invalid prospect" }, { status: 400 });
  try {
    return NextResponse.json(await themeSite(id.data));
  } catch (error) {
    console.error("Admin outreach theme load error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load the site." }, { status: 400 });
  }
}

/** Save: publishes the site with the theme in its styles.css. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;
  const id = idSchema.safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "Invalid prospect" }, { status: 400 });
  try {
    const message = await saveTheme(id.data, await request.json().catch(() => null));
    await recordAudit("outreach_theme", { sid: auth.session.sid, id: id.data });
    return NextResponse.json({ message });
  } catch (error) {
    console.error("Admin outreach theme save error:", error);
    const status = error instanceof ConflictError ? 409 : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Something went wrong." }, { status });
  }
}
