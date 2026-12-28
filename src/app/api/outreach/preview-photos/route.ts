import { NextResponse } from "next/server";
import { photoAuth, photoQueue } from "@/lib/outreach/previewPhotos";

export const dynamic = "force-dynamic";

/** The Screenshots workflow: which previews need a photo for the email (previewPhotos.ts). */
export async function GET(request: Request) {
  const auth = photoAuth(request.headers.get("authorization"));
  if (auth === "unset") return NextResponse.json({ error: "PREVIEW_PHOTO_SECRET is not set" }, { status: 503 });
  if (auth === "denied") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ previews: await photoQueue() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Preview photo queue error:", error);
    return NextResponse.json({ error: "Could not read the queue" }, { status: 503 });
  }
}
