import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { fetchEcbRates } from "@/lib/currency/rates";
import { createLogger } from "@/lib/monitoring/logger";

const logger = createLogger({ module: "exchange-rates" });

// Refreshed once a day. While the ECB is unreachable, unstable_cache keeps answering with the
// last rates it saved, because a thrown error is never stored.
const dailyRates = unstable_cache(fetchEcbRates, ["ecb-rates", "v1"], { revalidate: 86_400 });

export async function GET() {
  try {
    const rates = await dailyRates();
    return NextResponse.json({ rates }, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch (error) {
    logger.warn("No exchange rates available; prices stay in euros", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({ rates: null }, { headers: { "Cache-Control": "no-store" } });
  }
}
