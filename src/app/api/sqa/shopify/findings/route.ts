import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { apiResult, authenticatedShop, requestJson } from "@/lib/sqa-shopify/server";
import { SqaError } from "@/lib/sqa-shopify/security";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  return apiResult(async () => {
    const { ref, tenant } = await authenticatedShop(request);
    const after = request.nextUrl.searchParams.get("after");
    if (after && !/^[a-f0-9]{64}$/.test(after)) throw new SqaError(400, "Invalid findings cursor.");
    let query = ref.collection("findings").where("installationId", "==", tenant.installationId).orderBy("__name__").limit(100);
    if (after) query = query.startAfter(after);
    const docs = await query.get();
    return NextResponse.json({ findings: docs.docs.map((doc) => ({ id: doc.id, themeId: doc.data().themeId, ...doc.data().history })), nextCursor: docs.size === 100 ? docs.docs[99].id : null }, { headers: { "Cache-Control": "no-store" } });
  });
}
export async function PATCH(request: NextRequest) {
  return apiResult(async () => {
    const { ref, tenant } = await authenticatedShop(request);
    const body = await requestJson(request);
    if (typeof body.id !== "string" || !/^[a-f0-9]{64}$/.test(body.id) || typeof body.dismissed !== "boolean") throw new SqaError(400, "Finding ID and dismissed boolean are required.");
    if (body.reason !== undefined && (typeof body.reason !== "string" || body.reason.length > 500)) throw new SqaError(400, "Dismissal reason must be at most 500 characters.");
    const findingRef = ref.collection("findings").doc(body.id);
    await ref.firestore.runTransaction(async (transaction) => {
      const [doc, currentTenant] = await Promise.all([transaction.get(findingRef), transaction.get(ref)]);
      if (!doc.exists || doc.data()?.installationId !== tenant.installationId) throw new SqaError(404, "Finding not found.");
      if (!currentTenant.data()?.installed || currentTenant.data()?.installationId !== tenant.installationId) throw new SqaError(401, "Shop installation has changed.");
      transaction.update(findingRef, { "history.dismissed": body.dismissed,
        "history.dismissedAt": body.dismissed ? new Date().toISOString() : null, "history.dismissalReason": body.dismissed ? body.reason ?? null : null });
    });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  });
}
