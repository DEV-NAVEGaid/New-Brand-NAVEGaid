import "server-only";
import { NextResponse } from "next/server";
import { getPrivate } from "@/lib/firebase/storage";
import { createLogger } from "@/lib/monitoring/logger";
import type { ShopifyTheme } from "@/lib/schemas/shopifyTheme";
import { themeDownloadStoragePath } from "@/lib/themes/downloads";

const logger = createLogger({ module: "theme-download" });

/**
 * Streams a theme's ZIP part by part: a buffered reply would hit Vercel's response size cap.
 * Download links are per visitor, so nothing is cached on the way.
 */
export function themeZipResponse(theme: ShopifyTheme & { download: NonNullable<ShopifyTheme["download"]> }) {
  const { id, parts } = theme.download;
  const zip = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (let part = 0; part < parts; part += 1) {
          const bytes = await getPrivate(themeDownloadStoragePath(id, part));
          if (!bytes) throw new Error(`Theme ZIP ${id} is missing part ${part}`);
          controller.enqueue(new Uint8Array(bytes));
        }
        controller.close();
      } catch (error) {
        logger.error("Theme download failed", error);
        controller.error(error);
      }
    },
  });

  return new NextResponse(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${theme.slug}.zip"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}
