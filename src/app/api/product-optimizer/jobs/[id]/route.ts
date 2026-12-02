import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedJob, jobToPublic, listJobResults } from "@/lib/product-optimizer/server";
import { readOptimizerToken } from "@/lib/product-optimizer/auth";
import { allowOptimizerResults } from "@/lib/product-optimizer/rateLimit";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const authorized = await getAuthorizedJob(id, readOptimizerToken(request));
  if (!authorized) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  const showResults =
    authorized.record.status === "complete" || authorized.record.status === "email_unlock_required";
  // Only finished polls list results, so in-progress polling never spends this budget.
  if (showResults && !(await allowOptimizerResults(id))) {
    return NextResponse.json({ error: "Too many requests for this job. Please try again later." }, { status: 429 });
  }
  const results = showResults ? await listJobResults(id) : undefined;
  if (results) results.sort((a, b) => b.fixCount - a.fixCount || a.index - b.index);
  return NextResponse.json(jobToPublic(id, authorized.record, results));
}
