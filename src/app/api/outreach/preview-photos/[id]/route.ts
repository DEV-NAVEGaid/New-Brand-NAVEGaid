import { NextResponse } from "next/server";
import { photoAuth, receivePhoto } from "@/lib/outreach/previewPhotos";

export const dynamic = "force-dynamic";

/** The Screenshots workflow sends one preview's photo: POST image/jpeg, ?siteHash= the version it shows. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = photoAuth(request.headers.get("authorization"));
  if (auth === "unset") return NextResponse.json({ error: "PREVIEW_PHOTO_SECRET is not set" }, { status: 503 });
  if (auth === "denied") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  if (!/^[a-z0-9-]{1,200}$/.test(id)) return NextResponse.json({ error: "Unknown preview" }, { status: 404 });
  try {
    const { status, message } = await receivePhoto(id, new URL(request.url).searchParams.get("siteHash"), await request.arrayBuffer());
    return NextResponse.json({ message }, { status });
  } catch (error) {
    console.error("Preview photo error:", error);
    return NextResponse.json({ error: "Not saved" }, { status: 503 });
  }
}
