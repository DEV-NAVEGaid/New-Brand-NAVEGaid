import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deletePublicAudit } from "@/lib/store-audit/maintenance";
import { storeAuditJobs } from "@/lib/store-audit/server";
import type { StoreAuditJobRecord } from "@/lib/store-audit/types";
import { requireAdmin } from "@/lib/utils/adminSession";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ ids: z.array(z.string().regex(/^[0-9a-f-]{36}$/i)).min(1).max(100) });

/**
 * Permanently deletes audits. Cached and joined audits reuse their source crawl's
 * report, so they are deleted with it instead of being left with a broken link.
 * Running audits are skipped: their worker would recreate state mid-delete.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin(request, { mutation: true });
    if (!auth.ok) return auth.response;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid request data" }, { status: 400 });

    const ids = [...new Set(parsed.data.ids)];
    const targets = new Map<string, StoreAuditJobRecord>();
    for (const snap of await Promise.all(ids.map((id) => storeAuditJobs().doc(id).get()))) {
      if (snap.exists) targets.set(snap.id, snap.data() as StoreAuditJobRecord);
    }
    // Firestore "in" accepts at most 30 values per query.
    for (let i = 0; i < ids.length; i += 30) {
      const chunk = ids.slice(i, i + 30);
      for (const field of ["cachedFromId", "followsId"]) {
        const dependents = await storeAuditJobs().where(field, "in", chunk).get();
        dependents.docs.forEach((doc) => targets.set(doc.id, doc.data() as StoreAuditJobRecord));
      }
    }

    let deleted = 0;
    let skipped = 0;
    for (const [id, record] of targets) {
      if (record.status === "queued" || record.status === "running") {
        skipped += 1;
        continue;
      }
      await deletePublicAudit(id, record);
      deleted += 1;
    }
    return NextResponse.json({ deleted, skipped });
  } catch (error) {
    console.error("Admin store-audit delete error:", error);
    return NextResponse.json({ error: "Could not delete the audits. Please try again." }, { status: 500 });
  }
}
