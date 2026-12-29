import { NextRequest, NextResponse } from "next/server";
import { getClientIpHash } from "@/lib/actions/estimatorChat";
import { createLogger } from "@/lib/monitoring/logger";
import { diagnoseShopifyCatalog, parseShopifyCsv } from "@/lib/csv/shopifyCsv";
import { createOptimizerToken, hashOptimizerToken } from "@/lib/product-optimizer/auth";
import { checkOptimizerUpload } from "@/lib/product-optimizer/rateLimit";
import { createJobRecord, jobToPublic, optimizerPath, saveCsv } from "@/lib/product-optimizer/server";
import {
  ANONYMOUS_SAMPLE_PRODUCTS,
  CSV_SIZE_LIMIT,
  CSV_SIZE_LIMIT_MB,
  EMAIL_UNLOCK_MAX_PRODUCTS,
  parseRoundPrices,
  type OptimizerJobRecord,
} from "@/lib/product-optimizer/types";

export const runtime = "nodejs";
export const maxDuration = 60;
const logger = createLogger({ module: "product-optimizer-upload" });

export async function POST(request: NextRequest) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".csv")) {
      return NextResponse.json({ error: "Choose a Shopify CSV file." }, { status: 400 });
    }
    if (file.size > CSV_SIZE_LIMIT) {
      return NextResponse.json(
        { error: `Upload a CSV no larger than ${CSV_SIZE_LIMIT_MB} MB.`, code: "file_too_large" },
        { status: 413 },
      );
    }

    const source = await file.text();
    let catalog: ReturnType<typeof parseShopifyCsv>;
    try {
      catalog = parseShopifyCsv(source);
    } catch {
      return NextResponse.json({ error: "The CSV could not be read." }, { status: 400 });
    }
    if (catalog.products.length === 0) {
      return NextResponse.json({ error: "This CSV does not contain any Shopify products." }, { status: 400 });
    }
    // Checked before the rate limit so an oversized catalog never burns a free run.
    // 300+ catalogs are trimmed to the cap in the browser (PRD Journey B).
    if (catalog.products.length > EMAIL_UNLOCK_MAX_PRODUCTS) {
      return NextResponse.json(
        {
          error: `This catalog has ${catalog.products.length} products. The free tool handles up to ${EMAIL_UNLOCK_MAX_PRODUCTS}; contact our team for larger catalogs.`,
          code: "catalog_too_large",
          count: catalog.products.length,
        },
        { status: 400 },
      );
    }
    // Full catalog size before the browser trimmed it. Display and lead
    // routing only, so it is clamped rather than trusted.
    const claimedSize = Math.trunc(Number(form.get("catalogProducts")));
    const catalogProducts = Number.isFinite(claimedSize)
      ? Math.min(Math.max(claimedSize, catalog.products.length), 1_000_000)
      : catalog.products.length;

    const ipHash = await getClientIpHash();
    // Only the free sample consumes the shared daily product budget.
    const limit = await checkOptimizerUpload(
      ipHash,
      Math.min(catalog.products.length, ANONYMOUS_SAMPLE_PRODUCTS),
    );
    if (!limit.allowed) {
      const message =
        limit.reason === "burst"
          ? "You've run the free tool twice in the last 15 minutes. Take a short break and try again."
          : "You have reached today's free-run limit. Please try again tomorrow.";
      return NextResponse.json({ error: message, code: limit.reason }, { status: 429 });
    }

    const id = crypto.randomUUID();
    const token = createOptimizerToken();
    const now = new Date();
    const sourcePath = optimizerPath(id, "source");
    await saveCsv(sourcePath, source);

    const record: OptimizerJobRecord = {
      tokenHash: hashOptimizerToken(token),
      locale: String(form.get("locale") ?? "en") === "de" ? "de" : "en",
      sourceName: file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100),
      sourcePath,
      ipHash,
      status: "ready",
      totalProducts: catalog.products.length,
      catalogProducts,
      processedProducts: 0,
      diagnostics: diagnoseShopifyCatalog(catalog),
      roundPrices: parseRoundPrices(form.get("roundPrices")),
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    };
    await createJobRecord(id, record);

    return NextResponse.json({ token, ...jobToPublic(id, record) });
  } catch (error) {
    // The file was valid (parse errors return 400 above), so this is storage or Firestore:
    // a 5xx keeps Retry in the browser instead of telling the visitor their file is bad.
    logger.error("Optimizer upload failed", error);
    return NextResponse.json({ error: "The upload failed. Please try again." }, { status: 500 });
  }
}
