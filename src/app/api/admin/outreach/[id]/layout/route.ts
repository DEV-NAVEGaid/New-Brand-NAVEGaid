import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { demoTemplate, previewTemplate, saveTemplate } from "@/lib/outreach/pipeline";
import { ConflictError } from "@/lib/outreach/store";
import { recordAudit, requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";
export const maxDuration = 300; // the first switch of an older site reads its content back (engine: up to 280 s)

const idSchema = z.string().regex(/^[a-z0-9-]{1,200}$/);

/**
 * The theme editor's Layout picker. `{ template, preview: true }`: the site in that template for the preview,
 * nothing saved. `{ template, demo: true }`: that template with its example (dummy) content. `{ template, theme }`:
 * the site moves to that template and is published with the theme.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request, { mutation: true });
  if (!auth.ok) return auth.response;
  const id = idSchema.safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "Invalid prospect" }, { status: 400 });
  const body = (await request.json().catch(() => null)) as { preview?: unknown; demo?: unknown } | null;
  try {
    if (body?.demo === true) return NextResponse.json(await demoTemplate(id.data, body));
    if (body?.preview === true) return NextResponse.json(await previewTemplate(id.data, body));
    const message = await saveTemplate(id.data, body);
    await recordAudit("outreach_layout", { sid: auth.session.sid, id: id.data });
    return NextResponse.json({ message });
  } catch (error) {
    console.error("Admin outreach layout error:", error);
    const status = error instanceof ConflictError ? 409 : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Something went wrong." }, { status });
  }
}
