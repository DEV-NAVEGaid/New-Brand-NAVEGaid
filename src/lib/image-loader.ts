import variants from "./image-variants.json";

// next/image loader. Vercel Hobby caps /_next/image at 5K transformations a month
// (then 402s, and next/image shows alt text), so pick the smallest pre-built copy
// from scripts/image-variants.mjs that covers the requested width instead.
const VARIANTS: Record<string, number[]> = variants;

export default function imageLoader({ src, width }: { src: string; width: number }): string {
  const widths = VARIANTS[src];
  // A JPG/PNG source lists a WebP copy at its own width last, so it never falls back to the heavy original.
  const fit = widths?.find((w) => w >= width) ?? (src.endsWith(".webp") ? undefined : widths?.[widths.length - 1]);
  if (fit) return src.replace(/\.\w+$/, `-${fit}w.webp`);
  // No smaller copy: the file itself. The width param keeps the srcset entries distinct.
  return `${src}${src.includes("?") ? "&" : "?"}w=${width}`;
}
