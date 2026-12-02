import { NextRequest, NextResponse } from "next/server";
import { draftMode } from "next/headers";
import { requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";

const slugSchema = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Opens a theme's detail page in preview mode, so drafts show as last saved.
 * GET /api/admin/themes/preview?slug=…&locale=en     → enter preview
 * GET /api/admin/themes/preview?exit=1&slug=…        → leave preview
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const slug = params.get("slug") ?? "";
  const locale = params.get("locale") === "de" ? "de" : "en";
  const target = slugSchema.test(slug) ? `/${locale}/our-shopify-themes/${slug}` : `/${locale}/admin?tab=themes`;

  const draft = await draftMode();
  if (params.get("exit")) {
    draft.disable();
    return NextResponse.redirect(new URL(target, request.url));
  }

  // Only admins may switch it on: preview mode reveals unpublished themes.
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  draft.enable();
  return NextResponse.redirect(new URL(target, request.url));
}
