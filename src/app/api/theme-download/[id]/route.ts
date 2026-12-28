import { NextRequest, NextResponse } from "next/server";
import { THEME_DOWNLOAD_ID } from "@/lib/themes/downloads";
import { listAllThemes } from "@/lib/themes/store";
import { themeZipResponse } from "@/lib/themes/zipResponse";
import { requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";

/**
 * Direct ZIP download by upload id, for admins only (drafts included). Visitors get a signed
 * link by email instead: /api/theme-download/t/{token}.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return new NextResponse(null, { status: 404 });

  const { id } = await params;
  if (!THEME_DOWNLOAD_ID.test(id)) return new NextResponse(null, { status: 404 });

  const theme = (await listAllThemes()).find((entry) => entry.download?.id === id);
  if (!theme?.download) return new NextResponse(null, { status: 404 });
  return themeZipResponse({ ...theme, download: theme.download });
}
