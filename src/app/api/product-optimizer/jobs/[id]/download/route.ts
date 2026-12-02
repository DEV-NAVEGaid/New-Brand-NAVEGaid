import { NextRequest, NextResponse } from "next/server";
import { readOptimizerToken } from "@/lib/product-optimizer/auth";
import { getAuthorizedJob, readCsv } from "@/lib/product-optimizer/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const authorized = await getAuthorizedJob(id, readOptimizerToken(request));
  if (!authorized) return NextResponse.json({ error: "Job not found." }, { status: 404 });
  // The cleaned CSV exists at every stopping point (full completion, email
  // unlock boundary, sample boundary) and is always a free download.
  if (!authorized.record.cleanedPath) {
    return NextResponse.json({ error: "CSV not found." }, { status: 404 });
  }
  const filename = `${authorized.record.sourceName.replace(/\.csv$/i, "")}-cleaned.csv`.replace(/[^a-zA-Z0-9._-]/g, "_");
  return new NextResponse(await readCsv(authorized.record.cleanedPath), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
