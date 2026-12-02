import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/utils/adminSession";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { readRequestSchema } from "@/lib/schemas/admin";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin(request, { mutation: true });
    if (!auth.ok) return auth.response;

    const { ids, type, read } = readRequestSchema.parse(await request.json());

    const db = initFirebaseAdmin();
    const collectionName =
      type === "contact"
        ? "contact_submissions"
        : type === "pricing"
          ? "pricing_submissions"
          : "email_submissions";

    const refs = ids.map((id) => db.collection(collectionName).doc(id));
    const snaps = await db.getAll(...refs);

    const batch = db.batch();
    let updatedCount = 0;
    for (const snap of snaps) {
      if (!snap.exists) continue;
      batch.update(snap.ref, { read, readAt: read ? new Date() : null });
      updatedCount++;
    }
    if (updatedCount > 0) await batch.commit();

    return NextResponse.json({ success: true, updatedCount });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", issues: error.issues },
        { status: 400 },
      );
    }
    console.error("Mark read error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}
