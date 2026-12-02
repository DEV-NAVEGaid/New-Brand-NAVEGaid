import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/utils/cronAuth";
import { deletePrivate } from "@/lib/firebase/storage";
import { initFirebaseAdmin } from "@/lib/firebase/admin";
import { advanceOptimizerJob } from "@/lib/product-optimizer/processor";
import { EMAIL_UNLOCK_MAX_PRODUCTS, type OptimizerJobRecord } from "@/lib/product-optimizer/types";

export const runtime = "nodejs";
export const maxDuration = 300;

// Leave margin for deletion work inside the 300s budget.
const RESUME_WINDOW_MS = 150_000;

/**
 * Daily maintenance: first resume email-unlocked jobs whose browser stopped
 * ticking (the browser tick is the fast path; this is the Hobby-plan fallback,
 * so an orphaned CSV can take up to ~24h to arrive), then purge expired jobs.
 */
export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!isCronAuthorized(authorization)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = initFirebaseAdmin();
  const startedAt = Date.now();
  let resumed = 0;
  let failed = 0;

  const unlocked = await db
    .collection("product_optimizer_jobs")
    .where("unlocked", "==", true)
    // Finished jobs stay unlocked for 24h; without this filter they fill the
    // page and newer orphans never resume.
    .where("status", "in", ["ready", "processing", "failed"])
    .limit(25)
    .get();
  for (const doc of unlocked.docs) {
    if (Date.now() - startedAt > RESUME_WINDOW_MS) break;
    const record = doc.data() as OptimizerJobRecord;
    const limit = Math.min(record.totalProducts, EMAIL_UNLOCK_MAX_PRODUCTS);
    if (record.processedProducts >= limit) continue;
    if ((record.leaseUntilMs ?? 0) > Date.now()) continue;

    const outcome = await advanceOptimizerJob(doc.id, doc.ref);
    if (!outcome.ok) {
      failed += 1;
      continue;
    }
    resumed += 1;
  }

  const expired = await db.collection("product_optimizer_jobs").where("expiresAt", "<=", new Date()).limit(100).get();
  for (const job of expired.docs) {
    const record = job.data() as OptimizerJobRecord;
    const paths = [record.sourcePath, record.cleanedPath].filter(
      (path): path is string => Boolean(path),
    );
    await deletePrivate(...paths);
    await db.recursiveDelete(job.ref);
  }
  return NextResponse.json({ resumed, failed, deleted: expired.size });
}
