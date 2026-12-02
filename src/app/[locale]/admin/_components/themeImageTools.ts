// Browser-side image helpers for theme uploads.

/** Wide enough for the detail page (≈1000px column on a retina-ish screen) and the catalog card. */
const MAX_WIDTH = 1440;
const WEBP_QUALITY = 0.85;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve(img);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      reject(new Error("That file isn't a readable image"));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/** Fits an image inside `size`×`size` and encodes it as PNG (keeps transparency), for the premium cursor. */
export async function cursorImage(file: File, size: number): Promise<{ file: File; width: number; height: number }> {
  const img = await loadImage(file);
  const ratio = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * ratio));
  const height = Math.max(1, Math.round(img.naturalHeight * ratio));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't prepare the image");
  context.imageSmoothingQuality = "high";
  context.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("This browser can't prepare the image");
  return { file: new File([blob], "premium-cursor.png", { type: "image/png" }), width, height };
}

/**
 * Shrinks a screenshot to at most MAX_WIDTH and re-encodes it as WebP before upload,
 * so pages load faster and storage stays small. Keeps the original when that is
 * already smaller (or the browser can't encode WebP).
 */
export async function optimizeImage(file: File): Promise<{ file: File; width: number; height: number }> {
  const img = await loadImage(file);
  const width = Math.min(img.naturalWidth, MAX_WIDTH);
  const height = Math.round((img.naturalHeight * width) / img.naturalWidth);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return { file, width: img.naturalWidth, height: img.naturalHeight };
  context.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", WEBP_QUALITY));
  if (!blob || blob.type !== "image/webp" || blob.size >= file.size) {
    return { file, width: img.naturalWidth, height: img.naturalHeight };
  }
  const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
  return { file: new File([blob], name, { type: "image/webp" }), width, height };
}
