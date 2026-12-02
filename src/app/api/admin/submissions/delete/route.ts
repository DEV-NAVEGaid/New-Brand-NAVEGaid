import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/utils/adminSession";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { deleteRequestSchema } from "@/lib/schemas/admin";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin(request, { mutation: true });
    if (!auth.ok) return auth.response;

    // Parse and validate body
    const body = await request.json();
    const { ids, type } = deleteRequestSchema.parse(body);

    const db = initFirebaseAdmin();
    const collectionName =
      type === "contact"
        ? "contact_submissions"
        : type === "pricing"
          ? "pricing_submissions"
          : "email_submissions";

    // Soft-delete via Firestore batch (max 500 ops, our max is 100)
    const batch = db.batch();
    let deletedCount = 0;
    const skippedIds: string[] = [];

    // Validate document existence before batch update
    for (const id of ids) {
      const docRef = db.collection(collectionName).doc(id);
      const docSnap = await docRef.get();
      if (!docSnap.exists) {
        skippedIds.push(id);
        continue;
      }
      batch.update(docRef, {
        status: "archived",
        archivedAt: new Date(),
      });
      deletedCount++;
    }

    if (deletedCount > 0) {
      await batch.commit();
    }

    return NextResponse.json({
      success: true,
      deletedCount,
      ...(skippedIds.length > 0 && { skippedIds }),
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", issues: error.issues },
        { status: 400 },
      );
    }
    console.error("Delete submissions error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}
